// Audio flows only from the microphone to this in-memory worker.
// A silent output keeps the AudioWorklet connected without playing the mic.
const processor = `
class MonoInput extends AudioWorkletProcessor{
 constructor(){
   super();
   this.data=new Float32Array(1600);
   this.used=0;
   this.port.onmessage=()=>{
     this.flush();
     this.port.postMessage(null);
   };
 }
 flush(){
   if(!this.used)return;
   const chunk=this.data.slice(0,this.used);
   this.port.postMessage(chunk,[chunk.buffer]);
   this.used=0;
 }
 process(inputs){
   const samples=inputs[0]?.[0];
   if(samples)for(const s of samples){
     this.data[this.used++]=s*32768;
     if(this.used===this.data.length)this.flush();
   }
   return true;
 }
}
registerProcessor("kinora-input",MonoInput);`;
const blobURL = (parts, type) => URL.createObjectURL(new Blob(parts, { type }));
async function asset(id, signal, progress) {
  const inline = document.getElementById(id).textContent;
  if (inline) {
    const data = Uint8Array.fromBase64
      ? Uint8Array.fromBase64(inline)
      : Uint8Array.from(atob(inline), (c) => c.charCodeAt(0));
    return new Blob([data]);
  }
  const res = await fetch("./" + id + ".bin", {
    signal,
    credentials: "omit",
    redirect: "error",
  });
  if (!res.ok) throw Error("Voice download failed");
  const reader = res.body.getReader(),
    chunks = [];
  let bytes = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    chunks.push(value);
    bytes += value.length;
    progress(bytes);
  }
  return new Blob(chunks);
}

export function embeddedSpeech(lang, signal, { say, partial, final, fail }) {
  const controller = new AbortController();
  const sampleRate = 16000;
  let worker, context, input, source, stream, ready, drain, loading;
  const urls = new Set();
  const url = (parts, type) => {
    const u = blobURL(parts, type);
    urls.add(u);
    return u;
  };
  function release(u) {
    if (u) {
      URL.revokeObjectURL(u);
      urls.delete(u);
    }
  }
  function send(action, data) {
    worker?.postMessage(
      { action, recognizerId: "day", sampleRate, data },
      data ? [data.buffer] : [],
    );
  }
  function releaseMic() {
    if (stream)
      for (const track of stream.getTracks()) {
        track.onended = null;
        track.stop();
      }
    stream = null;
    source?.disconnect();
    source = null;
  }
  function releaseAudio() {
    releaseMic();
    if (input) {
      if (input.port) {
        input.port.onmessage = null;
        input.port.close();
      } else input.onaudioprocess = null;
      input.disconnect();
      input = null;
    }
    context?.close().catch(() => {});
    context = null;
  }
  function cleanup() {
    controller.abort();
    releaseAudio();
    worker?.terminate();
    worker = null;
    for (const u of urls) release(u);
    ready?.reject(Error("Cancelled"));
    ready = null;
    drain?.();
    drain = null;
  }
  signal.addEventListener("abort", cleanup, { once: true });
  function error() {
    if (signal.aborted) return;
    if (ready) ready.reject(Error("Could not open speech pack"));
    else fail("Local speech stopped. Review your text and retry.");
  }
  async function load() {
    const id = lang.startsWith("hi") ? "voice-hi" : "voice-en";
    const inline = !!document.getElementById(id).textContent;
    const total = id === "voice-hi" ? 47 : 41;
    say(
      inline
        ? "Preparing local voice…"
        : "Loading local voice · about " + total + " MB on first use. Mic off.",
    );
    let sizes = [0, 0];
    const [code, pack] = await Promise.all(
      ["speech", id].map((name, i) =>
        asset(name, controller.signal, (bytes) => {
          if (signal.aborted) return;
          sizes[i] = bytes;
          say(
            "Loading local voice · " +
              ((sizes[0] + sizes[1]) / 1048576).toFixed(1) +
              " MB · Mic off",
          );
        }),
      ),
    );
    signal.throwIfAborted();
    say("Preparing local voice… Mic off.");
    const workerURL = url([code], "application/javascript");
    worker = new Worker(workerURL);
    release(workerURL);

    worker.onerror = error;
    worker.onmessage = ({ data }) => {
      if (!data || signal.aborted) return;
      const { event, result } = data;
      if (event === "load") {
        if (!result) return error();
        send("create");
        ready?.resolve();
        ready = null;
      } else if (event === "partialresult") partial(result.partial);
      else if (event === "result" || event === "finished") {
        final(result.text);
        if (event === "finished") {
          drain?.();
          drain = null;
        }
      } else if (event === "error") error();
    };
    return new Promise((resolve, reject) => {
      ready = { resolve, reject };
      worker.postMessage({ action: "set", key: "logLevel", value: -1 });
      worker.postMessage({ action: "load", modelUrl: id, archive: pack });
    });
  }
  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext)
      return fail(
        "Microphone input is unavailable. Open Kinora over HTTPS in a recent browser or type your request.",
      );
    // Construct during the button gesture, before downloading any pack.
    context = new AudioContext({ sampleRate });
    const moduleURL = url([processor], "application/javascript");
    // File URLs have opaque origins in Edge and cannot import a blob worklet.
    const init =
      location.protocol !== "file:" && context.audioWorklet
        ? context.audioWorklet.addModule(moduleURL).then(
            () => true,
            () => false,
          )
        : false;
    loading ??= load();
    const [worklet] = await Promise.all([init, loading]);
    signal.throwIfAborted();
    release(moduleURL);
    say("Allow microphone access to start speaking.");
    const incoming = await navigator.mediaDevices.getUserMedia({
      video: false,
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
      },
    });
    if (signal.aborted) {
      incoming.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = incoming;
    stream.getAudioTracks()[0].onended = () =>
      fail("Microphone disconnected. Your draft is still available.");
    await context.resume();
    signal.throwIfAborted();
    source = context.createMediaStreamSource(stream);
    if (!worklet) {
      input = context.createScriptProcessor(2048, 1, 1);
      input.onaudioprocess = (event) => {
        if (!stream || signal.aborted) return;
        const data = event.inputBuffer.getChannelData(0).map((n) => n * 32768);
        send("audioChunk", data);
      };
      source.connect(input).connect(context.destination);
      return;
    }
    input = new AudioWorkletNode(context, "kinora-input");
    input.port.onmessage = ({ data }) => {
      if (signal.aborted) return;
      if (data === null) {
        releaseAudio();
        send("retrieveFinalResult");
        return;
      }
      send("audioChunk", data);
    };
    source.connect(input).connect(context.destination);
  }
  function stop() {
    releaseMic();
    return new Promise((resolve) => {
      if (!input) return resolve();
      drain = resolve;
      if (input.port) input.port.postMessage("finish");
      else {
        releaseAudio();
        send("retrieveFinalResult");
      }
    });
  }
  return { start, stop };
}
