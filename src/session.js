import { library, byId, clamp } from "./motion.js";
import { findExercise } from "./form.js";
import { shuffleMoves } from "./plan.js";
import { notes } from "./coach.js";

const key = "kinora.session.1";
const options = [...library]
  .sort((a, b) => a.name.localeCompare(b.name))
  .map((m) => `<option value="${m.id}">${m.name}</option>`)
  .join("");
const defaults = { sets: 2, reps: 8, kg: 0, rest: 45 };
const bounds = { sets: [1, 20], reps: [1, 200], kg: [0, 999], rest: [0, 600] };
function limit(field, n) {
  return clamp(
    Number.isFinite(n)
      ? field === "kg"
        ? Math.round(100 * n) / 100
        : Math.round(n)
      : defaults[field],
    ...bounds[field],
  );
}
export function restoreSession(data) {
  if (!Array.isArray(data)) return [];
  return data
    .filter((row) => byId(row?.id))
    .map((row) => ({
      id: row.id,
      sets: limit("sets", row.sets),
      reps: limit("reps", row.reps),
      kg: limit("kg", row.kg),
      rest: limit("rest", row.rest),
      cue: typeof row.cue === "string" ? row.cue.slice(0, 120) : "",
    }));
}
const loadText = (r) => (r.kg ? " · " + r.kg + " kg" : "");
export function sessionSheet(plan) {
  return [
    "KINORA  /  Session plan",
    "",
    ...plan.map((r, i) =>
      [
        i + 1 + ". " + byId(r.id).name,
        r.sets +
          " sets x " +
          r.reps +
          " reps" +
          loadText(r) +
          "  ·  " +
          r.rest +
          " s rest",
        "Cue — " + (r.cue || notes[r.id][0]),
        notes[r.id][1],
        Array(r.sets).fill("[   ]").join("  ") + "\n",
      ].join("\n"),
    ),
    "Demo settings only. Adjust with your trainer.",
  ].join("\n");
}
const $ = (id) => document.getElementById(id);
const on = (id, fn) => ($(id).onclick = fn);
export function sessionTools({
  dialog,
  decorate,
  showDemo,
  leaveDemo,
  pauseDemo,
  check,
  planDay,
}) {
  let plan = [],
    persisted = true;
  try {
    plan = restoreSession(JSON.parse(localStorage.getItem(key)));
  } catch {
    persisted = false;
  }
  function save() {
    $("total").textContent = plan.length || "";
    try {
      localStorage.setItem(key, JSON.stringify(plan));
      persisted = true;
    } catch {
      persisted = false;
    }
    if ($("storeMsg"))
      $("storeMsg").textContent = persisted
        ? "Saved in this browser · Keep client details out of cues."
        : "Browser storage unavailable · Save a sheet before leaving.";
  }
  function add(id) {
    plan.push({ id, ...defaults, cue: "" });
    save();
    open();
    $("rows").lastElementChild.scrollIntoView({ block: "nearest" });
  }
  function open() {
    const buttons = plan.length
      ? `<div class="row planBtns"><button class="wide" id="download"><i data-i="Download"></i>Save sheet</button><button class="wide accent" id="start"><i data-i="Play"></i>Run session</button></div>`
      : "";
    dialog(
      "Session builder",
      `
      <p>Build a workout to demonstrate on screen. Adjust the example settings and leave kg at zero for unweighted movements. Log sets manually and time each rest.</p>
      <button class="wide day-check" id="planDay"><i data-i="Mic"></i>Plan my day · Hindi or English</button>
      ${plan.length > 1 ? '<button class="wide" id="mixPlan"><i data-i="Shuffle"></i>Shuffle movements</button>' : ""}
      <div class="row picker"><select aria-label="Add movement" id="pick">${options}</select><button id="append"><i data-i="Plus"></i>Add</button></div>
      ${plan.length ? "" : `<div class="panel"><h2>Try a starter session</h2><p>Squat, hip hinge, push-up and bent-over row. See how four movement patterns fit together.</p><button id="starter" class="accent wide">Load example</button></div>`}
      <div id="rows">${plan
        .map(
          (r, i) => `<article class="exercise" data-row="${i}">
      <div class="row spaced"><b>${i + 1}. ${byId(r.id).name}</b><div class="row">
      <button data-dir="-1" class="ic" aria-label="Move up" ${i === 0 ? "disabled" : ""}><i data-i="ArrowUp"></i></button>
      <button data-dir="1" class="ic" aria-label="Move down" ${i === plan.length - 1 ? "disabled" : ""}><i data-i="ArrowDown"></i></button>
      <button data-dir="0" class="ic" aria-label="Remove movement"><i data-i="Trash2"></i></button></div></div>
      <div class="numbers">${Object.keys(defaults)
        .map(
          (field, k) =>
            `<label>${["Sets", "Reps", "Kg", "Rest (s)"][k]}<input data-field="${field}" type="number" step="${field === "kg" ? 0.01 : 1}" min="${bounds[field][0]}" max="${bounds[field][1]}" value="${r[field]}"></label>`,
        )
        .join("")}</div>
      <label>Coaching cue<input data-field="cue" maxlength="120" placeholder="${notes[r.id][0]}"></label></article>`,
        )
        .join("")}</div>
      <p id="storeMsg"></p>${buttons}`,
    );
    on("planDay", () => {
      $("dialog").close();
      planDay();
    });
    if ($("mixPlan"))
      on("mixPlan", () => {
        plan = shuffleMoves(plan);
        open();
      });
    $("pick").value = "squat";
    on("append", () => add($("pick").value));
    save();
    if (!plan.length) {
      on("starter", () => {
        plan = restoreSession(
          ["squat", "hinge", "pushup", "row"].map((id) => ({ id })),
        );
        open();
      });
      return;
    }
    document.querySelectorAll(".exercise").forEach((node, i) => {
      node.querySelectorAll("input").forEach((input) => {
        const field = input.dataset.field;
        input.value = plan[i][field];
        input.oninput = () => {
          plan[i][field] =
            field === "cue" ? input.value : limit(field, input.valueAsNumber);
          save();
        };
        input.onchange = () => (input.value = plan[i][field]);
      });
      node.querySelectorAll("[data-dir]").forEach(
        (b) =>
          (b.onclick = () => {
            const step = +b.dataset.dir;
            const [row] = plan.splice(i, 1);
            if (step) plan.splice(i + step, 0, row);
            open();
            $("rows").children[i + step]?.scrollIntoView({ block: "nearest" });
          }),
      );
    });
    on("download", () => {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([sessionSheet(plan)], { type: "text/plain;charset=utf-8" }),
      );
      link.download = "Kinora-workout.txt";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    });
    on("start", () => {
      $("dialog").close();
      queue = plan.flatMap((row, i) =>
        Array.from({ length: row.sets }, (_, set) => ({
          row,
          i,
          set: set + 1,
        })),
      );
      document.body.classList.add("coaching");
      index = 0;
      run();
      window.scrollTo(0, 0);
    });
  }
  let index = 0,
    queue = [],
    timer;
  function exit() {
    clearInterval(timer);
    document.body.classList.remove("coaching");
    $("live").innerHTML = "";
    leaveDemo();
    open();
  }
  function panel(html) {
    $("live").innerHTML =
      `<div class="row spaced"><b class="eyebrow">Trainer view</b><button id="exitRun">Exit <i data-i="X"></i></button></div>
      <progress value="${index}" max="${queue.length}" aria-label="Sets logged"></progress>
      <small>${index} of ${queue.length} sets logged</small>${html}`;
    on("exitRun", exit);
    decorate();
    $("live").scrollTop = 0;
  }
  function run() {
    clearInterval(timer);
    if (index === queue.length) {
      pauseDemo();
      panel(`<h2>Session complete</h2><p>You logged ${queue.length} sets across ${plan.length} movements.</p>
      ${plan.map((r) => `<div class="row spaced recap"><b>${byId(r.id).name}</b>${r.sets} × ${r.reps}${loadText(r)}</div>`).join("")}
      <button class="accent wide" id="finish">Back to plan</button>`);
      on("finish", exit);
      return;
    }
    const { row, i, set } = queue[index],
      movement = byId(row.id);
    showDemo(movement);
    panel(`<h2>${movement.name}</h2><div class="row spaced"><b>Set ${set} / ${row.sets}</b><small>Move ${i + 1} / ${plan.length}</small></div>
      <div class="big">${row.reps} reps</div>${row.kg ? `<b class="weight">${row.kg} kg</b>` : ""}<strong id="spoken"></strong>
      <button class="accent wide" id="doneSet"><i data-i="Check"></i>Log set</button>
      ${findExercise(row.id) ? '<button class="wide day-check" id="manualCheck"><i data-i="Video"></i>Live form check</button>' : ""}
      <p>${index + 1 === queue.length ? "Last set" : row.rest + " s rest · Next up · " + byId(queue[index + 1].row.id).name}</p>
      <div class="panel"><b>Show your client</b><p>${notes[row.id][1]}</p><p>${movement.cue}</p></div>
      <small>Playback is a demonstration. Log the set when your client finishes.</small>`);
    $("spoken").textContent = "“" + (row.cue || notes[row.id][0]) + "”";
    if ($("manualCheck"))
      on("manualCheck", () => {
        pauseDemo();
        check(row.id, true);
      });
    on("doneSet", () => {
      index++;
      if (index === queue.length || !row.rest) run();
      else rest(row.rest);
    });
  }
  function rest(seconds) {
    pauseDemo();
    const next = queue[index];
    panel(`<h2>Rest</h2><div class="big" id="clock"></div>
      <p>Up next · ${byId(next.row.id).name}<br>Set ${next.set} / ${next.row.sets} · ${next.row.reps} reps${loadText(next.row)}</p>
      <button id="skip" class="wide accent">Skip rest</button>
      <button class="wide" id="extendRest">Add 30s</button><button id="hold" class="wide">Pause timer</button><button id="undoSet" class="wide">Undo last set</button>`);
    let remaining = seconds * 1000,
      end = Date.now() + remaining,
      paused = false;
    function tick() {
      if (paused) return;
      remaining = Math.max(0, end - Date.now());
      if (!remaining) return run();
      const s = Math.ceil(remaining / 1000);
      $("clock").textContent =
        Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    }
    on("extendRest", () => {
      remaining += 30000;
      end += 30000;
      const s = Math.ceil(remaining / 1000);
      $("clock").textContent =
        Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
    });
    on("skip", run);
    on("hold", () => {
      paused = !paused;
      if (!paused) end = Date.now() + remaining;
      $("hold").textContent = paused ? "Resume timer" : "Pause timer";
    });
    on("undoSet", () => {
      index--;
      run();
    });
    timer = setInterval(tick, 150);
    tick();
  }
  save();
  return { open, add };
}
