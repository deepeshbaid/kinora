import { byId, sample } from "./motion.js";
import { loadPose } from "./video.js";
import { notes } from "./coach.js";
import {
  FormTracker,
  exercises,
  findExercise,
  checks,
  observe,
  band,
  rigIndices,
} from "./form.js";

import {
  RepJournal,
  colors,
  states,
  summary,
  directionCue,
  describeGap,
} from "./reps.js";
import { replayHTML, replayPanel } from "./replay.js";
import { drawPose, poseFrame } from "./overlay.js";

const $ = (id) => document.getElementById(id);
const text = (id, s) => {
  if ($(id).textContent !== String(s)) $(id).textContent = s;
};
const meter = (range) => range[0] + "–" + range[1] + "°";
const frameHTML = `
<div id="fcLive"><div class="fc-top">
<label>Movement<select id="fcExercise">${exercises.map((m) => '<option value="' + m.id + '">' + m.clip.name + "</option>").join("")}</select></label>
<label>Body side<select id="fcSide"><option value="auto">Auto</option><option value="1">Right</option><option value="0">Left</option></select></label>
<label>Lens<select id="fcLens"><option value="user">Front</option><option value="environment">Rear</option></select></label>
</div>
<div class="fc-layout">
<section>
<div class="fc-stage">
<video id="fcVideo" playsinline muted hidden></video><canvas id="fcImage" width="640" height="480" aria-label="Pose preview with live joint indicators"></canvas>
<div class="fc-tag" id="fcMode">Preview</div>
<div class="fc-tag fc-count"><span id="fcReps">0</span> <span id="fcUnit">reps</span></div>
<div id="fcInstant" hidden><canvas id="fcStill"></canvas><div><b id="fcInstantLabel"></b><span id="fcInstantGap"></span></div></div>
<div id="fcProgress"></div>
</div>
<div id="fcSignal" role="status"><b id="fcState"></b><div><span id="fcCue"></span><small id="fcHint"></small></div></div>
<button id="fcReview" hidden><i data-i="ScanLine"></i><span id="fcReviewLabel"></span><i data-i="ChevronRight"></i></button>
<div class="fc-actions"><button id="fcStart" class="accent"><i data-i="Video"></i>Start camera</button><button id="fcStop" hidden>Stop</button><button id="fcDemo"><i data-i="Play"></i>Try demo</button><button id="fcShort" hidden>Try short rep</button></div>
<button id="fcShowcase"><i data-i="Play"></i><span><b>Spot the short rep</b><small>Watch two reps, then compare their stills · No camera</small></span><i data-i="ArrowRight"></i></button>
<label id="fcConsent"><input id="fcPhotos" type="checkbox" checked>Include camera stills in this set’s replay</label>
<small id="fcLocal">On this device only. Uncheck for joints only. New sets and closing the checker clear the replay.</small>
</section>
<section class="fc-panel">
<div id="fcView" class="eyebrow"></div>
<p id="fcSetup"></p>
<div class="fc-summary"><div class="row spaced"><b id="fcPhase">Ready</b><small id="fcTracking">2D estimates</small></div>
<div id="fcRows"></div>
<small id="fcLast"></small></div>
<details id="fcAdjust"><summary>Adjust your target</summary>
<label for="fcGoal" id="fcGoalLabel"></label>
<input type="range" id="fcGoal" step="1">
<button id="fcReset">Restore demo angle</button>
<p>Use a range agreed with your trainer. Changing the target starts a new set.</p></details>
<p id="fcNote"></p>
<div class="fc-key"><span>● Match</span><span>● Check</span><span>● Large gap</span></div>
</section></div>
<p class="fc-privacy">No video recording, audio or upload. Up to eight reps stay in memory for replay. Match the selected movement and camera view. These 2D estimates compare you with an illustration. They cannot confirm safe form. Never force a target.</p>
<details><summary>How to read the angles and colours</summary>
<p>A straight knee, elbow or hip reads near 0° of bend. Arm lift and torso tilt use vertical as zero. The numbers show your current angles. Kinora checks the first range when you pause or turn and keeps that result until the next rep. The other two ranges follow your movement. Auto selects one visible side. For a single-leg exercise, choose the moving leg.</p>
<p>Green means on track for the current phase. Yellow means up to 12° outside a displayed range. Red means a larger difference. Grey means get into position or improve visibility. The windows are demonstration settings. Camera placement and tracking errors can change the result.</p>
<p>A rep counts after you move away from the starting pose and return, including short reps. Replay marks the main angle at the turn and the largest sustained difference at a second joint. Cyan shows a comparison angle, not a full pose prediction. The demo uses projected 3D joints. The camera uses MediaPipe Pose estimates and does not identify the exercise for you.</p>
</details></div>${replayHTML}`;

export function openChecker({ id, studio, dialog, redraw, showcase = false }) {
  dialog(
    "Live form check",
    '<div id="fc" data-clarity-mask="true">' + frameHTML + "</div>",
  );
  const host = $("fc"),
    video = $("fcVideo"),
    canvas = $("fcImage");
  const ctx = canvas.getContext("2d", { alpha: false });
  const dialogEl = $("dialog");
  dialogEl.classList.add("form-checker");
  let m = findExercise(id) || exercises[0],
    tracker,
    mode = "preview",
    stream,
    detector,
    raf,
    serial = 0,
    dead = false;
  let demoTime = 0,
    tour = false,
    demoSet = false,
    short = false,
    lastDraw = 0,
    previousTime = -1,
    lastValid = 0,
    lockedSide = null;
  const journal = new RepJournal();
  const review = replayPanel({
    journal,
    back: () => {
      buttons();
      $("fcReview").focus({ preventScroll: true });
    },
    clear: () => {
      resetSet();
      $("rpPrivate").checked = false;
      preview();
      blank("Start a new set when you’re ready.", "Set cleared");
      $("fcStart").focus({ preventScroll: true });
    },
  });
  $("fcExercise").value = m.id;
  function setSignal(level, label, cue) {
    host.style.setProperty("--signal", colors[level] || "#c5ccd5");
    host.dataset.level = level;
    text("fcState", label);
    text("fcCue", cue);
    if (level < 1) text("fcHint", "");
  }
  function ranges() {
    const goal = tracker.goal;
    text(
      "fcGoalLabel",
      checks[m.metrics[0]][0] + " at " + m.peak + " · " + goal + "°",
    );
    text("fcBand0", meter(band(goal, tracker.tolerance)) + " at " + m.peak);
    for (let i = 1; i < 3; i++) {
      const goal = tracker.ref.table[0][i];
      text(
        "fcBand" + i,
        meter(band(goal, checks[m.metrics[i]][2])) + " at start",
      );
    }
  }
  function blank(message, label = "Get ready") {
    setSignal(-1, label, message);
    text("fcNote", "Coach’s cue · " + notes[m.id][0]);
    text("fcPhase", "Waiting");
    text("fcTracking", "2D estimates");
    for (let i = 0; i < 3; i++) {
      text("fcAngle" + i, "—");
      $("fcAngle" + i).style.color = "";
    }
    text("fcLast", "");
    ranges();
  }
  function configure() {
    tracker = new FormTracker(m);
    lockedSide = null;
    $("fcRows").innerHTML = m.metrics
      .map(
        (key, i) =>
          `<div class="fc-metric"><div><b>${checks[key][0]}</b><small id="fcBand${i}"></small></div><strong id="fcAngle${i}">—</strong></div>`,
      )
      .join("");
    const input = $("fcGoal");
    input.min = tracker.ref.sign > 0 ? Math.ceil(tracker.ref.start + 30) : 0;
    input.max =
      tracker.ref.sign > 0
        ? Math.min(180, tracker.goal + 30)
        : Math.floor(tracker.ref.start - 30);
    input.value = tracker.goal;
    text(
      "fcView",
      m.view === "side"
        ? "Side view · lens level"
        : "Front view · face the camera",
    );
    text(
      "fcSetup",
      m.view === "side"
        ? "Stand side-on with your whole body visible. Start in the pose shown."
        : "Face the lens with both shoulders, hands and feet in frame. Start as shown.",
    );
    if (m.id === "pushup")
      text(
        "fcSetup",
        "Place the camera at your side near floor level. Begin in a high plank with hands and feet visible.",
      );
    text("fcReps", 0);
    blank("Watch for the highlighted joint and the cyan target line.", "Ready");
    preview();
  }
  function buttons() {
    const busy = mode === "camera" || mode === "loading",
      demo = mode === "demo";
    $("fcStart").hidden = busy || demo;
    $("fcShowcase").hidden =
      mode !== "preview" ||
      !!journal.reps.length ||
      tracker.goal !== Math.round(tracker.ref.goal);
    $("fcConsent").hidden = $("fcLocal").hidden = mode !== "preview";
    $("fcReview").hidden = !journal.reps.length || tour;
    $("fcExercise").disabled = tour || !!$("sessionClock");
    $("fcGoal").disabled = $("fcReset").disabled = tour;
    $("fcLens").disabled = busy || demo;
    $("fcStop").hidden = mode === "preview";
    $("fcDemo").hidden = demo || busy;
    $("fcShort").hidden = !demo || tour;

    $("fcSide").disabled = demo;
    text(
      "fcStop",
      mode === "loading" ? "Cancel" : busy ? "Stop camera" : "Stop demo",
    );
    text("fcShort", short ? "Try full rep" : "Try short rep");
    text(
      "fcMode",
      busy
        ? mode === "loading"
          ? "Preparing"
          : "Live · local"
        : demo
          ? tour
            ? short
              ? "1 / 2 · Short rep"
              : "2 / 2 · Full rep"
            : short
              ? "Demo · short rep"
              : "Demo · full rep"
          : "Starting pose · " + m.view + " view",
    );
  }
  function snapshot(old) {
    if (mode === "camera" && !$("fcPhotos").checked) return null;
    const still = old || document.createElement("canvas");
    if (still.width !== canvas.width || still.height !== canvas.height) {
      still.width = canvas.width;
      still.height = canvas.height;
    }
    still.getContext("2d").drawImage(canvas, 0, 0);
    return still;
  }
  function instant(frame, label) {
    const row = frame.rows[frame.index];
    const tag = $("fcInstant");
    tag.hidden = false;
    tag.style.setProperty("--mark", colors[row.level]);
    text("fcInstantLabel", label + " · " + row.current + "°");
    text("fcInstantGap", describeGap(row));
    poseFrame($("fcStill"), frame, frame.index, frame.image, true, false);
  }
  function clearMoment() {
    $("fcInstant").hidden = true;
    $("fcStill").width = 1;
    $("fcProgress").style.transform = "scaleX(0)";
  }
  function report(p, now, side) {
    const result = tracker.read(p, now);
    if (!result) {
      journal.reset();
      clearMoment();
      blank("Show the measured joints clearly.");
      return;
    }
    const item = journal.record(
      result,
      p,
      now,
      side,
      canvas.width,
      canvas.height,
      snapshot,
    );
    if (result.interrupted || result.level < 0) clearMoment();
    if (item) {
      const { status, label } = summary(item);
      instant(item.focus, "Rep " + item.number);
      text(
        "fcReviewLabel",
        "Review set · Rep " + item.number + " · " + label + " · " + status,
      );
      buttons();
    } else if (result.returning && journal.peak) {
      if ($("fcInstant").hidden) instant(journal.peak, "Turn");
    } else if (result.active && !$("fcInstant").hidden) clearMoment();
    const historical = result.returning || !!result.lastRep;
    const live = result.rows.map((r, i) =>
      result.level < 0 || (i === 0 && historical) ? { ...r, level: -1 } : r,
    );
    const focus = live.findIndex((r) => r.level === 2);
    const index =
      focus >= 0
        ? focus
        : Math.max(
            0,
            live.findIndex((r) => r.level === 1),
          );
    drawPose(
      ctx,
      p,
      live,
      index,
      result.level >= 0 && (index !== 0 || !historical),
    );
    $("fcProgress").style.transform =
      "scaleX(" + (result.level < 0 ? 0 : result.progress) + ")";
    const last = result.lastRep && journal.reps.at(-1);
    const missed = last && result.level === 0 && last.focus.index !== 0;
    const issue = missed ? summary(last).row : result.rows[result.focus];
    const signal = missed ? issue.level : result.level;
    setSignal(
      signal,
      signal === -1 ? "Set up" : states[signal],
      missed
        ? "Last rep · " + checks[issue.key][0] + " " + describeGap(issue)
        : result.cue,
    );
    if (signal > 0)
      text(
        "fcHint",
        directionCue({ ...issue, current: issue.center + issue.delta }),
      );
    text(
      "fcNote",
      signal > 0
        ? "Check the camera view and stay within your comfortable range."
        : "Coach’s cue · " + notes[m.id][0],
    );
    text("fcPhase", result.phase);
    text("fcReps", result.reps);
    text("fcUnit", result.reps === 1 ? "rep" : "reps");
    text("fcTracking", side + " · 2D");
    result.rows.forEach((r, i) => {
      text("fcAngle" + i, r.current + "°");
      $("fcAngle" + i).style.color = colors[live[i].level] || "";
      if (i) text("fcBand" + i, meter(r.range) + " now");
    });
    text(
      "fcLast",
      result.lastRep
        ? "Last rep · " + result.lastRep.angle + "° at " + m.peak
        : "",
    );
  }
  function renderRig(t) {
    if (canvas.width !== 640 || canvas.height !== 480) {
      canvas.width = 640;
      canvas.height = 480;
    }
    const w = canvas.width,
      h = canvas.height;
    studio.resize(w, h, 1);
    studio.draw([
      {
        clip: m.clip,
        t,
        yaw: m.view === "side" ? -90 : 0,
        pitch: 0,
        thumb: true,
      },
    ]);
    const bg = ctx.createRadialGradient(
      w * 0.5,
      h * 0.48,
      0,
      w * 0.5,
      h * 0.48,
      w * 0.66,
    );
    bg.addColorStop(0, "#343f4b");
    bg.addColorStop(1, "#0e1218");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(studio.canvas, 0, 0);
    const pose = sample(m.clip, t);
    return rigIndices.map((i) => {
      const v = pose.joints[i].clone().project(studio.camera);
      return { x: (w * (1 + v.x)) / 2, y: (h * (1 - v.y)) / 2 };
    });
  }
  function preview() {
    drawPose(
      ctx,
      renderRig(0),
      m.metrics.map((key) => ({ key, level: -1, center: 0 })),
    );
    buttons();
  }
  function stop(restore = true) {
    serial++;
    cancelAnimationFrame(raf);
    if (stream)
      for (const track of stream.getTracks()) {
        track.onended = null;
        track.stop();
      }
    stream = null;
    video.pause();
    video.srcObject = null;
    detector?.close();
    detector = null;
    mode = "preview";
    tour = false;
    journal.reset();
    clearMoment();
    lockedSide = null;
    previousTime = -1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (restore && !dead) {
      preview();
      blank(
        journal.reps.length
          ? "Review your set or start again to clear it."
          : "Start again for a new set.",
        "Stopped",
      );
    }
  }
  function resetSet() {
    tracker = new FormTracker(m, +$("fcGoal").value);
    lockedSide = null;
    text("fcReps", 0);
    text("fcLast", "");
    text("fcUnit", "reps");
    clearMoment();
    journal.clear();
    $("rpPrivate").checked = false;
    $("fcReview").hidden = true;
    demoTime = 0;
    lastDraw = 0;
    lastValid = 0;
    ranges();
  }
  function showReview(first = false) {
    host.dispatchEvent(new Event("review"));
    stop();
    if (journal.reps.length)
      review.open(m, demoSet, first ? journal.reps[0] : journal.reps.at(-1));
  }
  function demo(paired = false) {
    stop(false);
    dialogEl.scrollTop = 0;
    mode = "demo";
    tour = paired;
    demoSet = true;
    if (tour) {
      short = true;
      $("fcGoal").value = Math.round(tracker.ref.goal);
    }
    resetSet();
    buttons();
    const duration = tour ? 3300 : 4400;
    // Advance by rendered time. A slow GPU should still show the beginning,
    // turn and return instead of skipping a whole phase of the demo.
    const tick = (now) => {
      if (mode !== "demo" || dead) return;
      if (!lastDraw || now - lastDraw >= 40) {
        if (lastDraw) demoTime += Math.min(140, now - lastDraw);
        lastDraw = now;
        const phase = (demoTime % duration) / duration;
        const t = short
          ? Math.min(1, Math.min(phase, 1 - phase) / 0.3) * 0.215
          : phase;
        report(renderRig(t), demoTime, "Model");
        if (tour && journal.reps.length === 1 && short) {
          short = false;
          demoTime = duration;
          buttons();
        }
        if (tour && journal.reps.length === 2) {
          showReview(true);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  function lost(now, message) {
    if (now - lastValid > 350) {
      tracker.reset();
      journal.reset();
      clearMoment();
      lockedSide = null;
    }
    blank(message, "No score");
  }
  function processFrame(now) {
    if (mode !== "camera" || dead) return;
    try {
      if (
        video.readyState >= 2 &&
        video.videoWidth &&
        video.currentTime !== previousTime &&
        now - lastDraw >= 55
      ) {
        previousTime = video.currentTime;
        lastDraw = now;
        const scale = Math.min(
          1,
          800 / Math.max(video.videoWidth, video.videoHeight),
        );
        const w = Math.round(video.videoWidth * scale),
          h = Math.round(video.videoHeight * scale);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        ctx.drawImage(video, 0, 0, w, h);
        const poses = detector.detectForVideo(canvas, now).landmarks;
        const side = $("fcSide").value;
        const observation = observe(
          poses,
          m,
          w,
          h,
          side === "auto" ? lockedSide : +side,
        );
        if ($("fcLens").value === "user") {
          ctx.save();
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(video, 0, 0, w, h);
          ctx.restore();
          observation.points?.forEach((p) => {
            if (p) p.x = w - p.x;
          });
        }
        if (observation.reason) lost(now, observation.reason);
        else {
          lastValid = now;
          if (lockedSide !== null && lockedSide !== observation.side) {
            tracker.reset();
            journal.reset();
          }
          report(observation.points, now, observation.side ? "Right" : "Left");
          if (tracker.active || !["drive", "legcurl", "sideleg"].includes(m.id))
            lockedSide = observation.side;
          else lockedSide = null;
        }
      } else if (now - lastDraw > 850)
        lost(now, "Waiting for a fresh camera frame.");
    } catch {
      stop();
      blank(
        "Camera analysis stopped. Retry in an updated browser or try the demo.",
        "Unavailable",
      );
      return;
    }
    raf = requestAnimationFrame(processFrame);
  }
  async function start() {
    stop(false);
    dialogEl.scrollTop = 0;
    mode = "loading";
    demoSet = false;
    resetSet();
    buttons();
    const token = serial,
      stale = () => dead || token !== serial;
    blank("Allow camera access. No microphone is requested.", "Starting");
    if (!navigator.mediaDevices?.getUserMedia || !isSecureContext) {
      stop();
      blank(
        "Open the HTTPS site in Chrome or Safari for camera access.",
        "Unavailable",
      );
      return;
    }
    try {
      const incoming = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: $("fcLens").value },
          width: { ideal: 960 },
          height: { ideal: 720 },
          frameRate: { ideal: 24 },
        },
      });
      if (stale()) {
        incoming.getTracks().forEach((t) => t.stop());
        return;
      }
      stream = incoming;
      stream.getVideoTracks()[0].onended = () => {
        if (!stale()) stop();
      };
      video.srcObject = stream;
      await video.play();
      if (stale()) return;
      blank("Loading the pose model on this device…", "Starting");
      const model = await loadPose(true);
      if (stale()) {
        model.close();
        return;
      }
      detector = model;
      mode = "camera";
      buttons();
      lastDraw = performance.now();
      raf = requestAnimationFrame(processFrame);
    } catch (error) {
      if (stale()) return;
      const opened = !!stream;
      stop();
      const reason =
        error.name === "NotAllowedError"
          ? "Camera access denied. Allow camera in site settings or try the demo."
          : opened
            ? "Could not start the model. Connect once to save AI files or try Chrome."
            : "No camera available. Close other camera apps or try the demo.";
      blank(reason, "Camera off");
    }
  }
  $("fcStart").onclick = start;
  $("fcStop").onclick = () => {
    if (mode === "camera" && journal.reps.length) showReview();
    else stop();
  };
  $("fcReview").onclick = () => showReview();
  $("fcShowcase").onclick = () => demo(true);
  $("fcDemo").onclick = () => {
    short = false;
    demo();
  };
  $("fcShort").onclick = () => {
    short = !short;
    tracker.reset();
    journal.reset();
    clearMoment();
    demoTime = 0;
    lastDraw = 0;
    buttons();
  };
  $("fcExercise").onchange = () => {
    const running = mode;
    m = findExercise($("fcExercise").value);
    if (running === "loading") stop(false);
    configure();
    resetSet();
    if (running === "demo") demo();
    else buttons();
  };
  $("fcGoal").oninput = () => {
    resetSet();
    buttons();
    blank("Use the selected goal at the turn.", "Target updated");
  };
  $("fcReset").onclick = () => {
    $("fcGoal").value = Math.round(tracker.ref.goal);
    $("fcGoal").oninput();
  };
  $("fcSide").onchange = () => {
    resetSet();
    buttons();
    blank("Begin in the starting pose.", "Side updated");
  };
  function hide() {
    if (document.hidden) {
      if (mode !== "preview") stop();
      if (!$("review").hidden) {
        review.close();
        buttons();
      }
    }
  }
  const leave = () => {
    if (!$("review").hidden) review.close();
    stop();
    resetSet();
    buttons();
  };
  document.addEventListener("visibilitychange", hide);
  window.addEventListener("pagehide", leave);
  configure();
  if (!findExercise(id) && byId(id))
    blank(
      byId(id).name +
        " has no live check yet. Choose from " +
        exercises.length +
        " movements above.",
      "Squat selected",
    );
  if (showcase) demo(true);
  return () => {
    dead = true;
    review.close();
    journal.clear();
    stop(false);
    window.removeEventListener("pagehide", leave);
    document.removeEventListener("visibilitychange", hide);
    dialogEl.classList.remove("form-checker");
    redraw();
  };
}
