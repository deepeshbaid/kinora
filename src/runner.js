import { byId } from "./motion.js";
import { notes } from "./coach.js";
import { findExercise } from "./form.js";
import { clockText } from "./plan.js";
const $ = (id) => document.getElementById(id);

// One clock for the trainer and the checker. No time is charged for model setup.
export function dayRunner({
  showDemo,
  pauseDemo,
  leaveDemo,
  decorate,
  check,
  step,
}) {
  let plan,
    index,
    elapsed,
    remaining,
    deadline,
    paused,
    interval,
    back,
    skipped,
    completed,
    active,
    checking,
    segment,
    interrupted;
  const current = () => plan.steps[index];
  function hide() {
    if (document.hidden && active && !paused) pause();
  }
  function exit() {
    clearInterval(interval);
    active = false;
    document.removeEventListener("visibilitychange", hide);
    document.body.classList.remove("coaching", "daily");
    $("live").replaceChildren();
    leaveDemo();
    back();
  }
  function sync() {
    if (paused) return;
    const left = Math.max(0, deadline - performance.now());
    elapsed += Math.max(0, remaining - left);
    remaining = left;
  }
  function update() {
    if (!active) return;
    sync();
    if (remaining <= 0) {
      next(false);
      return;
    }
    const now = clockText(Math.ceil(remaining / 1000));
    if ($("dayClock").textContent !== now) $("dayClock").textContent = now;
    $("dayElapsed").textContent =
      clockText(Math.floor(elapsed / 1000)) + " elapsed";
    $("dayProgress").value = 1 - remaining / segment;
    $("dayPause").textContent = paused ? "Resume" : "Pause";
    if (checking && $("sessionClock")) {
      $("sessionClock").textContent = now;
      $("sessionPause").textContent = paused
        ? "Resume interval"
        : "Pause interval";
    }
  }
  function pause() {
    if (!active) return;
    sync();
    paused = true;
    pauseDemo();
    update();
  }
  function resume() {
    if (!active) return;
    paused = false;
    deadline = performance.now() + remaining;
    if (
      !checking &&
      current().stage !== "Rest" &&
      $("play").title.startsWith("Play") &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      $("play").click();
    update();
  }
  function toggle() {
    paused ? resume() : pause();
  }
  function next(skip) {
    if (!active) return;
    sync();
    active = false;
    if (checking) {
      checking = false;
      $("dialog").close();
    }
    if (interrupted) {
      const saved = interrupted;
      interrupted = null;
      draw(saved);
      return;
    }
    if (current().stage === "Move") {
      if (skip) skipped++;
      else completed++;
    }
    index += skip && current().stage === "Move" ? 2 : 1;
    draw();
  }
  function openForm() {
    pause();
    if (!active || current().stage !== "Move") return;
    checking = true;
    check(current().id, true);
    const panel = document.createElement("div");
    panel.className = "session-bar row";
    panel.innerHTML =
      '<b id="sessionClock"></b><button id="sessionPause">Resume interval</button><button id="sessionReturn">Back to set</button>';
    const head = $("dialog").querySelector(".dh");
    head.classList.add("timed-form");
    head.insertBefore(panel, $("close"));
    $("fcExercise").disabled = true;
    $("fc").addEventListener("review", pause);
    $("sessionPause").onclick = toggle;
    $("sessionReturn").onclick = () => $("dialog").close();
    $("dialog").addEventListener(
      "close",
      () => {
        panel.remove();
        head.classList.remove("timed-form");
        if (checking) {
          checking = false;
          pause();
        }
      },
      { once: true },
    );
    update();
  }
  function draw(resumeAt) {
    clearInterval(interval);
    const s = current();
    if (!s) {
      pauseDemo();
      $("live").innerHTML =
        `<div class="eyebrow">Session complete</div><h2>That’s a wrap</h2><div class="big">${clockText(Math.floor(elapsed / 1000))}</div><p>Timed activity and rest · ${completed} intervals finished · ${skipped} skipped</p><p>Intervals include any you ended early. Form check reps are separate.</p><button id="dayFinish" class="accent wide">Back to plan</button>`;
      $("dayFinish").onclick = exit;
      return;
    }
    const rest = !!interrupted || s.stage === "Rest",
      move = !rest && s.stage === "Move",
      up = plan.steps[index + 1],
      nextStep = plan.steps[index + (move ? 2 : 1)];
    const id = rest && !interrupted ? up.id : s.id,
      m = byId(id);
    showDemo(m);
    if (rest) pauseDemo();
    const canCheck = move && findExercise(id);
    const round =
      s.round && !interrupted
        ? " · Round " + s.round + " / " + plan.rounds
        : "";
    $("live").innerHTML = `
   <div class="row spaced"><b class="eyebrow">${interrupted ? "Extra rest" : s.stage}${round}</b><button id="dayExit">End session <i data-i="X"></i></button></div>
   <div class="row spaced"><small id="dayElapsed"></small><small>${index + 1} / ${plan.steps.length} intervals</small></div>
   <progress id="dayProgress" max="1" value="0" aria-label="Interval progress"></progress>
   <h2>${interrupted ? "Take a breather" : rest ? "Rest & set up" : m.name}</h2>
   <div class="big" id="dayClock"></div>
   <div class="row day-controls"><button class="accent" id="dayPause">Pause</button><button id="dayMore">${move ? "Rest 30s" : "+30s"}</button><button id="dayNext">${interrupted ? "Back to set" : rest ? "Skip rest" : move ? "Finish set" : "Finish early"}</button></div>
   <p id="dayNextUp">${interrupted ? "Resume " + m.name + " · " + clockText(Math.ceil(interrupted.remaining / 1000)) + " left" : rest ? "Up next · " + m.name : move ? up.seconds + "s rest · Then " + byId(nextStep.id).name : nextStep ? "Up next · " + byId(nextStep.id).name : "Last interval"}</p>
   ${canCheck ? '<button class="wide day-check" id="dayCheck"><i data-i="Video"></i>Live form check</button><small>Timer pauses for setup. Resume it inside the checker.</small>' : ""}
   ${rest ? "" : '<strong id="spoken">' + (move ? notes[id][0] : "Walk at a comfortable pace.") + "</strong>"}
   <div class="day-steps"><b>${rest ? "Preview the next move" : "Explore the movement"}</b><div class="row">${notes[
     id
   ]
     .slice(3, 6)
     .map(
       (label, i) => '<button data-day-step="' + i + '">' + label + "</button>",
     )
     .join("")}</div>
   <small>Pause at a step or change the anatomy layer on the model. Playback is illustrative.</small></div>
   ${move ? '<button id="daySkipMove" class="wide">Skip set and its rest</button>' : ""}`;
    $("dayPause").onclick = toggle;
    $("dayExit").onclick = exit;
    $("dayMore").onclick = () => {
      sync();
      if (move) {
        if (!remaining) return next(false);
        interrupted = { segment, remaining };
        draw();
        return;
      }
      remaining += 30000;
      segment += 30000;
      deadline += 30000;
      update();
    };
    $("dayNext").onclick = () => next(false);
    if (move) $("daySkipMove").onclick = () => next(true);
    if (canCheck) $("dayCheck").onclick = openForm;
    for (const b of $("live").querySelectorAll("[data-day-step]"))
      b.onclick = () => {
        pause();
        step(m, +b.dataset.dayStep);
      };
    decorate();
    $("live").scrollTop = 0;
    segment = resumeAt?.segment ?? (interrupted ? 30000 : s.seconds * 1000);
    remaining = resumeAt?.remaining ?? segment;
    active = true;
    paused = false;
    deadline = performance.now() + remaining;
    interval = setInterval(update, 200);
    update();
  }
  return {
    start(workout, done) {
      interrupted = null;
      plan = workout;
      back = done;
      index = elapsed = completed = skipped = 0;
      checking = false;
      document.body.classList.add("coaching", "daily");
      document.addEventListener("visibilitychange", hide);
      window.scrollTo(0, 0);
      draw();
    },
  };
}
