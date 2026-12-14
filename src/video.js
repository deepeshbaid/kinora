import { PoseLandmarker } from "@mediapipe/tasks-vision";
import { Vector3 } from "three";
import { byId, sample, angle, degrees, points, viewAngle } from "./motion.js";
let detector;
const el = (id) => document.getElementById(id);
const bytes = async (id) => {
  const s = el(id).textContent;
  if (!s) {
    const response = await fetch("./" + id + ".bin");
    if (!response.ok) throw new Error("Could not load the local pose model");
    return new Uint8Array(await response.arrayBuffer());
  }
  return Uint8Array.fromBase64
    ? Uint8Array.fromBase64(s)
    : Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
};
export async function loadPose(live = false) {
  const [loader, wasm, task] = await Promise.all(
    ["loader", "wasm", "task"].map(bytes),
  );
  const make = (buffer, type) =>
    URL.createObjectURL(new Blob([buffer], { type }));
  const wasmLoaderPath = make(loader, "text/javascript"),
    wasmBinaryPath = make(wasm, "application/wasm");
  try {
    return await PoseLandmarker.createFromOptions(
      { wasmLoaderPath, wasmBinaryPath },
      {
        baseOptions: { modelAssetBuffer: task },
        numPoses: live ? 2 : 1,
        runningMode: live ? "VIDEO" : "IMAGE",
      },
    );
  } finally {
    [wasmLoaderPath, wasmBinaryPath].forEach((url) => URL.revokeObjectURL(url));
  }
}
// Keep the 3D, ideal projected and learned measurements separate.
export function experiment(content, studio, t, redraw) {
  const clip = byId("squat"),
    pose = sample(clip, t),
    truth = angle(pose, 0, false);
  const format = (x) => (x == null ? "—" : x.toFixed(1) + "°");
  const rows = [],
    angles = [-90, -75, -60, -45, -30, -15, 0];
  content.innerHTML =
    "<p>One frozen squat, seven camera views. The rig’s right knee stays at <strong>" +
    format(truth) +
    '</strong>. MediaPipe receives only a rendered image for each view.</p><div id="frames" class="samples"></div><table class="results"><thead><tr><th>View</th><th>Rig 3D</th><th>Projected</th><th>AI 2D</th><th>AI vs 2D</th></tr></thead><tbody id="views"></tbody></table><p role="status" id="result">Preparing the on-device model…</p><p>Projected is the exact angle on the flat image. AI vs 2D is the absolute gap between that projection and the pose estimate. A dash marks a hidden or uncertain joint. This synthetic test is specific to this pose and renderer.</p><button id="csv" class="wide accent" disabled>Save measurements · CSV</button>';
  let cancelled = false;
  el("csv").onclick = () => {
    const link = document.createElement("a");
    const csv =
      "view_degrees,rig_degrees,projection_degrees,estimate_degrees,absolute_2D_error_degrees\n" +
      rows
        .map((r) => r.map((v) => (v === null ? "" : v.toFixed(3))).join(","))
        .join("\n");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = "kinora-camera-test.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  async function run() {
    detector ??= loadPose().catch((e) => {
      detector = null;
      throw e;
    });
    const model = await detector;
    for (const yaw of angles) {
      await new Promise(requestAnimationFrame);
      if (cancelled) return;
      const c = document.createElement("canvas");
      c.width = 400;
      c.height = 400;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      studio.resize(400, 400, 1);
      studio.draw([{ clip, t, yaw, pitch: 0, thumb: true }]);
      const projection = viewAngle(points(pose), studio.camera);
      ctx.fillStyle = "#353b45";
      ctx.fillRect(0, 0, 400, 400);
      ctx.drawImage(studio.canvas, 0, 0);
      const ls = model.detect(c).landmarks[0],
        ids = [24, 26, 28];
      const valid = ids.every(
        (id) =>
          ls?.[id]?.visibility >= 0.6 &&
          ls[id].x >= 0 &&
          ls[id].x <= 1 &&
          ls[id].y >= 0 &&
          ls[id].y <= 1,
      );
      const tri = valid
        ? ids.map((id) => new Vector3(ls[id].x * 400, ls[id].y * 400, 0))
        : null;
      const ai = valid ? degrees(...tri) : null;
      if (tri) {
        ctx.strokeStyle = "#c0f96a";
        ctx.lineWidth = 6;
        ctx.beginPath();
        tri.forEach((v) => ctx.lineTo(v.x, v.y));
        ctx.stroke();
      }
      el("frames").append(c);
      const row = [
        -yaw,
        truth,
        projection,
        ai,
        ai === null || projection === null ? null : Math.abs(ai - projection),
      ];
      rows.push(row);
      el("views").insertAdjacentHTML(
        "beforeend",
        "<tr><th>" +
          -yaw +
          "°</th>" +
          row
            .slice(1)
            .map((v) => "<td>" + format(v) + "</td>")
            .join("") +
          "</tr>",
      );
      el("result").textContent = "Analysing view " + rows.length + " / 7";
    }
    const errors = rows.map((r) => r[4]).filter((x) => x !== null);
    el("result").textContent = errors.length
      ? errors.length +
        " of 7 views measured. Mean gap from the projected angle was " +
        format(errors.reduce((a, b) => a + b, 0) / errors.length) +
        "."
      : "No views passed the visibility threshold.";
    el("csv").disabled = false;
    redraw();
  }
  run().catch((e) => {
    if (!cancelled) {
      console.error(e);
      el("result").textContent = "Unable to run the model in this browser.";
      redraw();
    }
  });
  return () => {
    cancelled = true;
    redraw();
  };
}
export function videoPanel(content, studio, redraw) {
  content.innerHTML =
    '<p>See how the pose model reads one frame at a time. Try the 3D squat or choose a short clip of one person with their whole body visible.</p><div class="row uploadRow"><button id="example" class="accent">Try sample</button><button id="upload" class="outline">Choose video</button></div><input id="file" type="file" accept="video/*" hidden><video id="local" muted playsinline hidden></video><p id="msg" role="status">Up to 30 seconds · 100 MB · Processed on this device</p><div id="analysis" hidden><canvas id="analysisFrame"></canvas><div class="row spaced"><button class="ic" id="less" aria-label="Back one step">−</button><input type="range" id="pointer" min="0" max="100" aria-label="Frame position"><button class="ic" id="more" aria-label="Forward one step">+</button></div><div class="row spaced"><span class="mono" id="at"></span><select id="sideSelect" aria-label="Analysis side"><option value="1">Right side</option><option value="0">Left side</option></select></div><div class="videoReport" id="report"></div></div><p class="muted">These are projected 2D angles. Camera position and hidden joints can change the result. A dash means the landmarks were unclear.</p>';
  const video = el("local"),
    c = el("analysisFrame"),
    ctx = c.getContext("2d", { willReadFrequently: true }),
    range = el("pointer"),
    msg = el("msg"),
    panel = el("analysis");
  let url,
    dead = false,
    demo = false,
    model,
    raf,
    serial = 0,
    landmarks,
    pose,
    ready = false;
  function reset() {
    serial++;
    cancelAnimationFrame(raf);
    ready = false;
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (url) URL.revokeObjectURL(url);
    url = null;
    panel.hidden = true;
    el("report").innerHTML = "";
  }
  const warn = () => {
    msg.textContent = "Could not read this clip. Try a short MP4 or WebM file.";
    panel.hidden = true;
  };
  async function begin(file) {
    reset();
    const version = serial;
    demo = !file;
    if (file && file.size > 100 * 1024 * 1024) {
      msg.textContent = "Choose a clip smaller than 100 MB.";
      return;
    }
    msg.textContent = "Loading the local pose model…";
    try {
      detector ??= loadPose().catch((e) => {
        detector = null;
        throw e;
      });
      model = await detector;
      if (dead || version !== serial) return;
      if (demo) {
        c.width = 520;
        c.height = 440;
        range.value = 70;
        ready = true;
        panel.hidden = false;
        draw();
        return;
      }
      msg.textContent = "Opening your video…";
      url = URL.createObjectURL(file);
      video.onloadeddata = () => {
        if (serial !== version || dead) return;
        if (
          video.duration > 30 ||
          !Number.isFinite(video.duration) ||
          !video.videoWidth
        ) {
          msg.textContent = "Choose a playable video up to 30 seconds.";
          return;
        }
        const f = Math.min(
          1,
          760 / Math.max(video.videoWidth, video.videoHeight),
        );
        c.width = Math.round(video.videoWidth * f);
        c.height = Math.round(video.videoHeight * f);
        range.value = 0;
        ready = true;
        panel.hidden = false;
        draw();
      };
      video.onerror = () => {
        if (!dead && serial === version) warn();
      };
      video.onseeked = () => {
        if (!dead && serial === version && !video.seeking && ready) draw();
      };
      video.src = url;
    } catch (e) {
      if (!dead && serial === version) {
        console.error(e);
        msg.textContent =
          "The pose model could not start. Try recent desktop Chrome with WebGL enabled.";
      }
    }
  }
  function draw() {
    if (dead || !ready) return;
    const w = c.width,
      h = c.height;
    if (demo) {
      const clip = byId("squat"),
        t = +range.value * 0.00385;
      pose = sample(clip, t);
      studio.resize(w, h, 1);
      studio.draw([{ clip, t, yaw: -77, pitch: 0, layer: 0, thumb: true }]);
      ctx.fillStyle = "#353b45";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(studio.canvas, 0, 0);
      redraw();
      el("at").textContent = "Rendered squat · " + range.value + "% depth";
    } else {
      ctx.drawImage(video, 0, 0, w, h);
      el("at").textContent =
        video.currentTime.toFixed(2) +
        " s / " +
        video.duration.toFixed(2) +
        " s";
    }
    try {
      landmarks = model.detect(c).landmarks[0];
    } catch (e) {
      console.error(e);
      warn();
      return;
    }
    const usable = (i) => {
      const l = landmarks?.[i];
      return (
        l && l.visibility >= 0.6 && l.x >= 0 && l.x <= 1 && l.y >= 0 && l.y <= 1
      );
    };
    const px = (i) => new Vector3(landmarks[i].x * w, landmarks[i].y * h, 0);
    let count = 0;
    for (const chain of [
      [11, 12, 24, 23, 11],
      [11, 13, 15],
      [12, 14, 16],
      [23, 25, 27],
      [24, 26, 28],
    ]) {
      for (let k = 0; k < chain.length; k++) {
        const i = chain[k];
        if (!usable(i)) continue;
        count++;
        const { x, y } = px(i);
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#c2fa54";
        if (k && usable(chain[k - 1])) {
          const b = px(chain[k - 1]);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fillStyle = "#13201c";
        ctx.fill();
        ctx.stroke();
      }
    }
    msg.textContent = count
      ? "MediaPipe Pose · Drag the slider to inspect another frame."
      : "No reliable pose in this frame. Try another position.";
    const side = +el("sideSelect").value;
    el("report").innerHTML = [
      [23, 25, 27],
      [11, 13, 15],
      [11, 23, 25],
    ]
      .map((ns, i) => {
        const ids = ns.map((j) => j + side);
        const value = ids.every(usable) ? degrees(...ids.map(px)) : null;
        return (
          "<div><small>" +
          ["Knee", "Elbow", "Hip"][i] +
          " · 2D</small><b>" +
          (value === null ? "—" : Math.round(value) + "°") +
          "</b>" +
          (demo
            ? "<small>Rig 3D · " +
              Math.round(angle(pose, i, !side)) +
              "°</small>"
            : "") +
          "</div>"
        );
      })
      .join("");
    if (count && !el("report").textContent.includes("°") && !demo)
      msg.textContent =
        "This side is unclear. Switch sides or choose another frame.";
  }
  function seek() {
    if (!ready) return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (demo) draw();
      else
        video.currentTime = Math.min(
          Math.max(0, video.duration - 0.001),
          (video.duration * range.value) / 100,
        );
    });
  }
  el("example").onclick = () => begin(null);
  el("upload").onclick = () => el("file").click();
  el("file").onchange = (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) begin(f);
  };
  el("less").onclick = () => {
    range.stepDown();
    seek();
  };
  el("more").onclick = () => {
    range.stepUp();
    seek();
  };
  el("sideSelect").onchange = draw;
  range.oninput = seek;
  return () => {
    dead = true;
    reset();
    redraw();
  };
}
