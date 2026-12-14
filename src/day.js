import { byId } from "./motion.js";
import {
  groups,
  interpret,
  pickMoves,
  schedule,
  shuffleMoves,
  sportLabel,
  optionsFor,
  clockText,
} from "./plan.js";
import { findExercise } from "./form.js";
import { localSpeech } from "./voice.js";
import { dayRunner } from "./runner.js";
import { notes } from "./coach.js";

const $ = (id) => document.getElementById(id);
const icon = (s) => '<i data-i="' + s + '"></i>';
const examples = [
  ["Tired · 20 min", "I’m tired. Give me 20 minutes of legs and glutes."],
  ["हाथ में दर्द", "मेरे हाथ में दर्द है। आज ३० मिनट पैरों की कसरत करनी है।"],
  ["Cricket day", "I feel energetic. I want to play cricket for 45 minutes."],
  ["Back + arms", "I have 30 minutes to work on my back and arms."],
];
const warnings = {
  urgent:
    "Pause your workout. Kinora can’t assess these symptoms. Seek urgent medical advice. For severe symptoms, persistent chest pain or difficulty breathing, seek emergency help now.",
  pain: "Pause training. Kinora can’t assess pain or injury. Stop movements that hurt and ask a qualified clinician about returning to exercise.",
  rest: "Rest day. No exercise planned. Come back when you want to train.",
  duration:
    "Choose a workout from 5 to 90 minutes. Edit the request or use the time control.",
  empty:
    "These choices leave too few matching movements for this time. Try a shorter duration or a different focus.",
};
const template = `
<div class="day-shell">
 <div class="row spaced day-nav"><button id="dayHome">${icon("ArrowLeft")} Kinora studio</button><span>${icon("ShieldCheck")} Private · on this device</span></div>
 <div class="day-grid">
  <div class="day-edit">
    <div class="eyebrow">Daily planner</div>
    <h1>How do you feel <em>today?</em></h1>
    <p>Tell Kinora your mood, goals and time. Or start with a balanced hour.</p>
    <button id="dayJump">See my 60 min workout ↓</button>
    <div class="day-input">
      <textarea id="dayText" maxlength="4000" rows="2" aria-label="Describe today’s workout in Hindi or English" placeholder="I have half an hour. Let’s work legs and core."></textarea>
      <div class="row"><select id="dayLanguage" aria-label="Voice language"><option value="en-IN">English</option><option value="hi-IN">हिन्दी</option></select>
       <button id="daySpeak" aria-pressed="false">${icon("Mic")}<span>Speak</span></button>
       <span id="dayVoiceTime" hidden>0:00</span>
       <button id="dayVoicePause" hidden>Pause</button>
       <button id="dayDiscard" hidden>Discard</button>
       <button id="dayApply" class="accent">Plan it ${icon("ArrowRight")}</button>
      </div>
    </div>
    <small id="dayStatus" role="status">Tap Speak, then Stop to build your plan. First use may download a local voice pack (41–47 MB).</small>
    <div class="day-pills day-examples">${examples.map(([label], i) => '<button data-example="' + i + '">' + label + "</button>").join("")}</div>
    <div class="day-line row spaced"><b>Target areas & activities</b><button id="dayClear">Reset all</button></div>
    <div class="day-pills" id="dayFocus">${Object.entries(groups)
      .map(
        ([name, [label]]) =>
          '<button data-focus="' +
          name +
          '" aria-pressed="false">' +
          label +
          "</button>",
      )
      .join("")}</div>
    <div class="day-line row spaced"><label for="dayMinutes">Time available</label><b id="dayDuration"></b></div>
    <input type="range" min="5" max="90" step="1" value="60" id="dayMinutes">
    <div class="day-pills day-time">${[10, 20, 30, 45, 60, 90].map((n) => '<button data-min="' + n + '">' + n + " min</button>").join("")}</div>
    <div class="day-line"><b>Pace</b></div>
    <div class="day-pills day-pace">${["easy", "steady", "brisk"].map((name) => '<button data-pace="' + name + '">' + name + "</button>").join("")}</div>
    <details class="day-help"><summary>How Kinora plans your day</summary>
      <p>Local speech recognition turns your words into text. A small language classifier estimates pace from examples in English, Hindi and Hinglish. Rules match your time, focus and exclusions to 30 illustrated movements. You can override the choices.</p>
      <p>Check the transcript and each movement. Kinora can miss restrictions and cannot assess symptoms. Stop if anything hurts. This page uses no session analytics. It keeps your request in memory only.</p>
    </details>
  </div>
  <section class="day-preview" id="dayPreview" aria-label="Workout preview" tabindex="-1">
    <div class="row spaced"><b class="eyebrow">Your workout</b><button id="dayShuffle">${icon("Shuffle")} Shuffle</button></div>
    <div id="daySummary" aria-live="polite"></div>
    <div id="dayNotice" role="status"></div>
    <div id="dayPlayable">
     <div class="row day-buttons"><button id="dayStart" class="accent">${icon("Play")} Start workout</button><button id="daySheet" title="Download workout" aria-label="Download workout">${icon("Download")}</button></div>
     <div id="dayTimeline"></div>
    </div>
  </section>
 </div>
</div>`;
export function createDay(api) {
  const page = $("day");
  page.innerHTML = template;
  const text = $("dayText");
  let pref = interpret(""),
    moves = pickMoves(pref),
    plan,
    pending = false,
    listening = false;
  const runner = dayRunner(api);
  const focusButtons = () => page.querySelectorAll("[data-focus]");
  const disableStart = () => {
    $("dayStart").disabled = pending || listening || !plan;
    $("daySheet").disabled = $("dayStart").disabled;
    $("dayApply").hidden = listening || (!pending && !!text.value);
  };
  const cancel = localSpeech({
    button: $("daySpeak"),
    language: $("dayLanguage"),
    status: $("dayStatus"),
    field: text,
    accept: apply,
    busy: (value) => {
      listening = value;
      disableStart();
    },
  });
  function refresh(reset = true) {
    if (reset) moves = pickMoves(pref);
    plan = schedule(pref, moves);
    const blocked = pref.blocked || (!plan ? "empty" : null);
    const active = (b, v) => b.setAttribute("aria-pressed", String(v));
    for (const b of focusButtons()) {
      const key = b.dataset.focus;
      active(b, pref.focus.includes(key));
      b.disabled = pref.excluded.includes(key);
    }
    for (const b of page.querySelectorAll("[data-min]"))
      active(b, +b.dataset.min === pref.minutes);
    for (const b of page.querySelectorAll("[data-pace]")) {
      active(b, b.dataset.pace === pref.pace);
      b.disabled = pref.handOnly && b.dataset.pace !== "easy";
    }
    $("dayMinutes").value = pref.minutes;
    $("dayDuration").textContent = pref.minutes + " min";
    $("dayJump").textContent = blocked
      ? "Review notes ↓"
      : "See my " + pref.minutes + " min workout ↓";
    $("dayShuffle").disabled = !plan || moves.length < 2;
    $("dayPlayable").hidden = !!blocked;
    disableStart();
    const selected = pref.focus.map((k) =>
      k === "sports" && pref.sport ? sportLabel(pref.sport) : groups[k][0],
    );
    const title = selected.join(" + ") || "Full body";
    const notice = $("dayNotice");
    notice.className = blocked || pref.handOnly ? "day-warning" : "";
    notice.textContent = "";
    if (blocked) {
      $("daySummary").innerHTML =
        "<h2>" +
        (blocked === "rest"
          ? "Time to rest"
          : blocked === "duration" || blocked === "empty"
            ? "Adjust your plan"
            : "Take a pause") +
        "</h2>";
      notice.textContent = warnings[blocked];
      $("dayTimeline").replaceChildren();
      return;
    }
    const { work, rest, extra, rounds, bookend } = plan;
    const restText = rest + (extra ? "–" + (rest + 1) : "") + "s";
    $("daySummary").innerHTML =
      `<h2>${title}</h2><div class="day-stats"><b>${pref.minutes} min</b> · ${moves.length} moves × ${rounds} round${rounds === 1 ? "" : "s"} · <span>${pref.pace}</span></div>
   <div class="day-bar"><i style="width:${(100 * bookend) / plan.seconds}%"></i><i style="width:${(100 * work * moves.length * rounds) / plan.seconds}%"></i><i></i><i style="width:${(100 * bookend) / plan.seconds}%"></i></div>
   <div class="day-key"><span>Walk in & out · ${clockText(bookend * 2)}</span><span>Move · ${work}s</span><span>Rest & set up · ${restText}</span></div>`;
    const messages = [];
    if (pref.handOnly)
      messages.push(
        "Hand or wrist pain mentioned. This lower-body example omits gripping and hand support. Walking and leg demos still move the arms. Kinora cannot assess pain or clear you to exercise. Avoid painful movements and seek professional advice if unsure.",
      );
    else if (pref.avoidHands)
      messages.push(
        "Lower body only. No gripping or hand support. The demos include arm movement.",
      );
    else if (pref.excluded.length)
      messages.push(
        "Excluded groups · " +
          pref.excluded.map((g) => groups[g][0]).join(", ") +
          ".",
      );
    if (pref.lowImpact) messages.push("Jumping and running drills omitted.");
    if (pref.focus.includes("sports"))
      messages.push(
        "Rehearse sports skills without equipment. Use the 3D replay to study each phase.",
      );
    if (
      pref.focus.length &&
      !pref.focus.includes("sports") &&
      moves.some(
        (id) => !pref.focus.some((k) => groups[k][1].split(" ").includes(id)),
      )
    )
      messages.push("Includes supporting movements for variety.");
    messages.push("Review the plan before starting. Stop if anything hurts.");
    notice.textContent = messages.join(" ");

    $("dayStart").innerHTML =
      icon("Play") + " Start " + pref.minutes + " min workout";
    const book = (label) =>
      '<div class="day-book"><b>' +
      label +
      " · Easy walk</b><span>" +
      clockText(bookend) +
      "</span></div>";
    const alternatives = optionsFor(pref).filter((id) => !moves.includes(id));
    const rows = moves
      .map((id, i) => {
        const m = byId(id);
        const action = (name, ic, label, disabled) =>
          `<button data-action="${name}" class="ic" title="${label}" aria-label="${label} · ${m.name}" ${disabled ? "disabled" : ""}>${icon(ic)}</button>`;
        return `<div class="day-move" data-index="${i}"><img alt="" src="${api.image(id)}"><div class="day-name"><b>${m.name}</b><small>${findExercise(id) ? "Live form check" : "3D replay"}</small></div>
    <div class="row">${action("swap", "RefreshCw", "Swap movement", !alternatives.length)}${action("up", "ArrowUp", "Move up", !i)}${action("down", "ArrowDown", "Move down", i === moves.length - 1)}</div></div>`;
      })
      .join("");
    $("dayTimeline").innerHTML =
      book("Warm-up") +
      '<div class="day-caption">Circuit · ' +
      rounds +
      "× <span>Rest after each move</span></div>" +
      rows +
      book("Cool-down") +
      "<small>Use the 3D demo, switch anatomy layers or check your form on supported moves. Timers pause during setup.</small>";
    $("dayTimeline")
      .querySelectorAll("[data-action]")
      .forEach(
        (b) =>
          (b.onclick = () => {
            const i = +b.closest("[data-index]").dataset.index;
            const action = b.dataset.action;
            if (action === "swap") {
              const allowed = optionsFor(pref),
                start = allowed.indexOf(moves[i]);
              const alt = allowed
                .slice(start + 1)
                .concat(allowed.slice(0, start))
                .find((id) => !moves.includes(id));
              if (alt) moves[i] = alt;
            } else {
              const j = i + (action === "up" ? -1 : 1);
              [moves[i], moves[j]] = [moves[j], moves[i]];
            }
            refresh(false);
          }),
      );
    api.decorate();
  }
  function showPreview() {
    if (innerWidth <= 850) {
      $("dayPreview").focus({ preventScroll: true });
      $("dayPreview").scrollIntoView({ block: "start" });
    }
  }
  function apply(phrase) {
    cancel();
    text.value = phrase;
    pref = interpret(phrase);
    pending = false;
    refresh();
    $("dayStatus").textContent = !phrase
      ? "Your default is a 60-minute full-body session."
      : plan
        ? "Your workout is ready. Edit the text to make changes."
        : "Review the notes before planning.";
    showPreview();
  }
  text.oninput = () => {
    cancel();
    pending = true;
    disableStart();
    $("dayStatus").textContent =
      "Tap Plan it or press Enter to update your workout.";
    $("dayJump").textContent = "Update my plan ↓";
  };
  text.onkeydown = (e) => {
    if (!listening && e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      apply(text.value);
    }
  };
  $("dayJump").onclick = () => (pending ? apply(text.value) : showPreview());
  $("dayApply").onclick = () => apply(text.value);
  $("dayClear").onclick = () => apply("");
  for (const b of page.querySelectorAll("[data-example]"))
    b.onclick = () => apply(examples[+b.dataset.example][1]);
  for (const b of focusButtons())
    b.onclick = () => {
      const k = b.dataset.focus;
      pref.focus = pref.focus.includes(k)
        ? pref.focus.filter((x) => x !== k)
        : [...pref.focus, k];
      if (k === "sports") pref.sport = null;
      refresh();
    };
  for (const b of page.querySelectorAll("[data-pace]"))
    b.onclick = () => {
      pref.pace = b.dataset.pace;
      refresh();
    };
  function minutes(n) {
    pref.minutes = n;
    if (pref.blocked === "duration") pref.blocked = null;
    refresh();
  }
  for (const b of page.querySelectorAll("[data-min]"))
    b.onclick = () => minutes(+b.dataset.min);
  $("dayMinutes").oninput = (e) => minutes(+e.target.value);
  $("dayShuffle").onclick = () => {
    moves = shuffleMoves(moves);
    refresh(false);
  };
  $("dayHome").onclick = () => {
    cancel();
    document.body.classList.remove("planning");
    api.home();
  };
  $("daySheet").onclick = () => {
    if (!plan) return;
    const sheet = [
      "Kinora · " + pref.minutes + " min",
      "",
      ...plan.steps.map(
        (s) =>
          clockText(s.seconds) +
          "  " +
          s.stage +
          (s.stage === "Rest"
            ? ""
            : " · " +
              byId(s.id).name +
              (s.round ? " · Round " + s.round : "") +
              "\n" +
              notes[s.id][0]),
      ),
      "",
      "Illustrated plan. Stop if anything hurts.",
    ].join("\n");
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(
      new Blob([sheet], { type: "text/plain;charset=utf-8" }),
    );
    anchor.download = "Kinora-day.txt";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 4000);
  };
  $("dayStart").onclick = () => {
    if (!plan || pending || listening) return;
    cancel();
    document.body.classList.remove("planning");
    runner.start(plan, () => {
      open(false);
      showPreview();
    });
  };
  function open(reset = true) {
    api.pauseDemo();
    document.body.classList.add("planning");
    if (reset) refresh(false);
    window.scrollTo(0, 0);
  }
  return { open };
}
