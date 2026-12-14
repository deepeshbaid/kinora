import { embeddedSpeech } from "./local-dictation.js";

// Only use the browser service when it can guarantee on-device recognition.
// A completed phrase never submits a request or closes the mic.
async function nativeLanguage(Recognition, lang) {
  if (!Recognition?.available || !("processLocally" in Recognition.prototype))
    return null;
  for (const code of lang === "en-IN" ? [lang, "en-US"] : [lang]) {
    try {
      if (
        (await Recognition.available({
          langs: [code],
          processLocally: true,
        })) === "available"
      )
        return code;
    } catch {}
  }
  return null;
}
function nativeSpeech(Recognition, lang, signal, { partial, final, fail }) {
  let current,
    restart,
    stopping,
    attempts = 0,
    started;
  function clear() {
    clearTimeout(restart);
    const rec = current;
    current = null;
    try {
      rec?.abort();
    } catch {}
    stopping?.();
    stopping = null;
  }
  signal.addEventListener("abort", clear, { once: true });
  function start() {
    if (signal.aborted) return;
    const rec = (current = new Recognition());
    rec.processLocally = true;
    if (rec.processLocally !== true) throw Error("Local speech required");
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let count = 0,
      interim = "";
    rec.onresult = (e) => {
      if (rec !== current) return;
      attempts = 0;
      const list = Array.from(e.results);
      while (list[count]?.isFinal) final(list[count++][0].transcript);
      interim = list
        .slice(count)
        .map((row) => row[0].transcript)
        .join(" ");
      if (interim || list.length) partial(interim);
    };
    rec.onerror = (e) => {
      if (rec !== current || stopping || e.error === "no-speech") return;
      fail(
        e.error === "not-allowed"
          ? "Microphone permission denied. Allow the mic in site settings or type your request."
          : "Browser speech failed. Tap Speak to retry with the built-in engine.",
        true,
      );
    };
    rec.onend = () => {
      if (rec !== current) return;
      current = null;
      if (interim.trim()) final(interim);
      if (stopping) {
        stopping();
        stopping = null;
        return;
      }
      // Some implementations end on silence even in continuous mode.
      if (performance.now() - started < 1000) attempts++;
      else attempts = 0;
      if (attempts > 3)
        return fail(
          "Browser speech keeps disconnecting. Tap Speak to retry with the built-in engine.",
          true,
        );
      restart = setTimeout(() => {
        try {
          start();
        } catch {
          fail(
            "Could not restart local speech. Tap Speak to retry with the built-in engine.",
            true,
          );
        }
      }, 250);
    };
    started = performance.now();
    rec.start();
  }
  function stop() {
    clearTimeout(restart);
    return new Promise((resolve) => {
      if (!current) return resolve();
      stopping = resolve;
      try {
        current.stop();
      } catch {
        clear();
      }
    });
  }
  return { start, stop };
}
export function localSpeech({ button, language, status, field, accept, busy }) {
  const $ = (id) => document.getElementById(id);
  const pause = $("dayVoicePause"),
    discard = $("dayDiscard"),
    counter = $("dayVoiceTime");
  let state = "idle",
    session,
    engine,
    original = "",
    done = "",
    draft = "",
    started = 0,
    elapsed = 0,
    ticking,
    forced = false;
  const say = (msg) => (status.textContent = msg);
  const label = (msg) => (button.querySelector("span").textContent = msg);
  const combine = (a, b) =>
    [a, b]
      .map((x) => x.trim())
      .filter(Boolean)
      .join(" ");
  function render() {
    const phrase = combine(done, draft);
    field.value = phrase || original;
    field.scrollTop = field.scrollHeight;
  }
  function timer() {
    const seconds = Math.floor(
      (elapsed + (state === "listening" ? performance.now() - started : 0)) /
        1000,
    );
    counter.textContent =
      Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  }
  function setState(next) {
    clearInterval(ticking);
    if (state === "listening") elapsed += performance.now() - started;
    state = next;
    const active = state !== "idle",
      live = state === "listening";
    busy(active);
    field.readOnly = active;
    language.disabled = active;
    language.hidden = active;
    $("dayJump").disabled = active;
    button.disabled = state === "finishing";
    button.setAttribute("aria-pressed", String(live));
    button.dataset.state = state;
    pause.hidden = counter.hidden = ![
      "listening",
      "paused",
      "finishing",
    ].includes(state);
    pause.disabled = state === "finishing";
    pause.textContent = state === "paused" ? "Resume" : "Pause";
    discard.hidden = !active || state === "preparing";
    label(
      !active
        ? "Speak"
        : state === "preparing"
          ? "Cancel"
          : state === "finishing"
            ? "Finishing…"
            : "Stop",
    );
    if (live) {
      started = performance.now();
      ticking = setInterval(timer, 500);
    }
    timer();
  }
  function close(outcome, message) {
    const phrase = combine(done, draft);
    session?.abort();
    session = null;
    engine = null;
    field.value = original;
    setState("idle");
    if (phrase && outcome === "plan") return accept(phrase);
    if (phrase && outcome === "draft") {
      field.value = phrase;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
    say(message || "Mic off. No words detected. Try again or type.");
  }
  function cancel() {
    if (session)
      close("discard", "Voice discarded. Your original text is unchanged.");
  }
  function fail(message, force = false) {
    if (force) forced = true;
    close("draft", message);
  }
  async function listen(resume) {
    if (!resume) {
      original = field.value;
      done = draft = "";
      elapsed = 0;
      session = new AbortController();
    }
    const { signal } = session;
    setState("preparing");
    say("Preparing on-device speech…");
    try {
      if (!resume) {
        const Recognition =
          window.SpeechRecognition || window.webkitSpeechRecognition;
        const selected = forced
          ? null
          : await nativeLanguage(Recognition, language.value);
        if (signal.aborted) return;
        const callbacks = {
          say,
          partial(value) {
            if (!signal.aborted) {
              draft = value || "";
              render();
            }
          },
          final(value) {
            if (!signal.aborted) {
              done = combine(done, value || "");
              draft = "";
              render();
            }
          },
          fail(msg, force) {
            if (!signal.aborted) fail(msg, force);
          },
        };
        engine = selected
          ? nativeSpeech(Recognition, selected, signal, callbacks)
          : embeddedSpeech(language.value, signal, callbacks);
      }
      await engine.start();
      if (signal.aborted) return;
      setState("listening");
      say("Listening on this device. Tap Stop to build your plan.");
    } catch (e) {
      if (signal.aborted) return;
      fail(
        e.name === "NotAllowedError"
          ? "Microphone permission denied. Allow it in site settings or type."
          : e.name === "NotFoundError"
            ? "No microphone found. Connect one or type."
            : "Could not start local voice. Check your connection for the first download and retry.",
        true,
      );
    }
  }
  async function finish(hold) {
    if (state === "paused") return close("plan");
    if (state !== "listening") return;
    const { signal } = session;
    setState("finishing");
    say("Mic off. Finishing your last phrase…");
    let timeout;
    try {
      // A bound on the post-stop flush only. Listening has no timer limit.
      const stalled = await Promise.race([
        engine.stop(),
        new Promise((resolve) => {
          timeout = setTimeout(() => resolve(true), 4500);
        }),
      ]);
      if (signal.aborted) return;
      if (stalled)
        return close(
          "draft",
          "Mic off. Check the end of your draft before planning.",
        );
      if (!hold) return close("plan");
      done = combine(done, draft);
      draft = "";
      setState("paused");
      say("Mic paused. Resume to add more or Stop to build your plan.");
    } catch {
      if (!signal.aborted) close("draft", "Mic off. Check your draft.");
    } finally {
      clearTimeout(timeout);
    }
  }
  button.onclick = () =>
    state === "idle"
      ? listen(false)
      : state === "preparing"
        ? cancel()
        : finish(false);
  pause.onclick = () => (state === "paused" ? listen(true) : finish(true));
  discard.onclick = cancel;
  language.onchange = () =>
    say(
      "Speak in " +
        language.selectedOptions[0].text +
        ". Tap Stop to build your plan.",
    );
  function hide() {
    if (session)
      close("draft", "Mic off because you left the page. Check your draft.");
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hide();
  });
  window.addEventListener("pagehide", hide);
  return cancel;
}
