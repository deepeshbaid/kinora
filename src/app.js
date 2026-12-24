import { createDay } from "./day.js";
import { openChecker } from "./camera.js";
import { sessionTools } from "./session.js";
import { cueCard, instructions, guideHTML } from "./coach.js";
import { Studio } from "./render.js";
import {
  angle,
  points,
  viewAngle,
  sample,
  library,
  measures,
  byId,
  series,
  clamp,
  describe,
} from "./motion.js";
import { challenges, predict } from "./classifier.js";
import { videoPanel, experiment } from "./video.js";
import {
  createIcons,
  Compass,
  Columns2,
  ScanLine,
  Trophy,
  CircleHelp,
  Upload,
  Search,
  BookOpen,
  RotateCcw,
  Maximize,
  Minimize,
  Plus,
  Minus,
  Orbit,
  PersonStanding,
  BicepsFlexed,
  Bone,
  Waypoints,
  ClipboardList,
  ArrowDown,
  ArrowUp,
  Download,
  Trash2,
  StepBack,
  StepForward,
  Repeat2,
  X,
  Play,
  Pause,
  Activity,
  ChartSpline,
  MoveUpRight,
  Lightbulb,
  Info,
  ChevronRight,
  Focus,
  ChevronDown,
  Eye,
  ArrowRight,
  Check,
  Scan,
  Video,
  TriangleAlert,
  Mic,
  Shuffle,
  RefreshCw,
  ArrowLeft,
  ShieldCheck,
  Box,
} from "lucide";
const icons = {
  Compass,
  Columns2,
  ScanLine,
  Trophy,
  CircleHelp,
  Upload,
  Search,
  BookOpen,
  RotateCcw,
  Maximize,
  Minimize,
  Plus,
  Minus,
  Orbit,
  PersonStanding,
  BicepsFlexed,
  Bone,
  Waypoints,
  ClipboardList,
  ArrowDown,
  ArrowUp,
  Download,
  Trash2,
  StepBack,
  StepForward,
  Repeat2,
  X,
  Play,
  Pause,
  Activity,
  ChartSpline,
  MoveUpRight,
  Lightbulb,
  Info,
  ChevronRight,
  Focus,
  ChevronDown,
  Eye,
  ArrowRight,
  Check,
  Scan,
  Video,
  TriangleAlert,
  Mic,
  Shuffle,
  RefreshCw,
  ArrowLeft,
  ShieldCheck,
  Box,
};
const decorate = () =>
  createIcons({ icons, nameAttr: "data-i", attrs: { "stroke-width": 1.8 } });
const icon = (name) => '<i data-i="' + name + '"></i>';
const $ = (id) => document.getElementById(id),
  all = (s) => Array.from(document.querySelectorAll(s)),
  on = (id, fn) => ($(id).onclick = fn);
const active = (node, state) => node.setAttribute("aria-pressed", state);
const swapIcon = (id, name) => {
  const b = $(id);
  b.replaceChildren();
  const i = document.createElement("i");
  i.dataset.i = name;
  b.append(i);
  b.dataset.iName = name;
  decorate();
};
const num = (n) => (Number.isFinite(n) ? Math.round(n) + "°" : "—");
const pct = (t) => Math.round(t * 100) + "%";
const text = (id, t) => {
  const n = $(id);
  if (n && n.textContent !== t) n.textContent = t;
};
let mode = "explore",
  filter = "All",
  clip = library[0],
  saved = clip,
  other = byId("run"),
  left = false,
  metric = 0,
  t = clip.start,
  layer = 0,
  playing = false,
  loop = true,
  speed = 0.25,
  dirty = true,
  drag,
  hover = false;
let yaw = clip.yaw,
  pitch = 4,
  zoom = 1,
  panX = 0,
  panY = 0,
  studio,
  graphs,
  dispose = () => {};
let quiz,
  question = 0,
  answered = false,
  score = 0,
  botScore = 0,
  choices = [];
const stage = $("screen");
function list() {
  const term = $("search").value.toLowerCase().trim();
  const priority = [
    "sprint",
    "squat",
    "pushup",
    "hinge",
    "row",
    "press",
    "warrior",
    "run",
  ];
  const order = (m) =>
    priority.includes(m.id) ? priority.indexOf(m.id) : priority.length;
  const matches = [...library]
    .sort((a, b) => order(a) - order(b))
    .filter(
      (m) =>
        (filter === "All" || m.type === filter) &&
        (m.name + " " + m.cat).toLowerCase().includes(term),
    );
  $("count").textContent = matches.length;
  $("list").innerHTML =
    matches
      .map((m) => {
        const i = library.indexOf(m);
        const src = require("../assets/poses/" + i + ".webp");
        return (
          '<button class="item" data-clip="' +
          m.id +
          '" aria-pressed="' +
          (m === clip) +
          '"><img alt="" src="' +
          src +
          '"><span><b>' +
          m.name +
          "</b><small>" +
          m.cat +
          "</small></span>" +
          (m === clip ? icon("Activity") : "") +
          "</button>"
        );
      })
      .join("") ||
    '<p style="padding:15px">No movements found. Try another search or category.</p>';
  all(".item").forEach(
    (b) =>
      (b.onclick = () => {
        selectClip(byId(b.dataset.clip));
        if (innerWidth <= 950)
          $("stage").scrollIntoView({ behavior: "smooth" });
      }),
  );
  all("#filters button").forEach((b) => active(b, b.textContent === filter));
  decorate();
}
all("#filters button").forEach(
  (b) =>
    (b.onclick = () => {
      filter = b.textContent;
      $("list").scrollTop = 0;
      $("list").scrollLeft = 0;
      list();
    }),
);
on("searchBtn", () => {
  $("search").hidden = !$("search").hidden;
  $("searchBtn").setAttribute("aria-expanded", !$("search").hidden);
  $("searchBtn").setAttribute(
    "aria-label",
    $("search").hidden ? "Search movements" : "Close search",
  );
  if ($("search").hidden) {
    $("search").value = "";
    list();
  } else $("search").focus();
});
$("search").oninput = list;
function play(value) {
  playing = value;
  if (playing && t >= 1) t = 0;
  if (playing) all("[data-freeze]").forEach((btn) => active(btn, false));
  $("play").setAttribute("aria-label", playing ? "Pause" : "Play");
  $("play").title = playing ? "Pause · Space" : "Play · Space";
  if ($("play").dataset.iName !== (playing ? "Pause" : "Play"))
    swapIcon("play", playing ? "Pause" : "Play");
  dirty = true;
}
function seek(value) {
  t = clamp(value);
  play(false);
}
function setZoom(f) {
  zoom = clamp(f, 0.7, 2.7);
  dirty = true;
}
function reset() {
  yaw = mode === "lab" ? -90 : clip.yaw;
  pitch = mode === "lab" ? 0 : 4;
  panX = panY = 0;
  zoom = 1;
  dirty = true;
}
function clearPart() {
  $("structure").hidden = true;
  if (studio) studio.selected = 0;
  dirty = true;
}
on("structure", clearPart);
function setLayer(i) {
  clearPart();
  layer = i;
  all("#layers button").forEach((n, k) => active(n, i === k));
  dirty = true;
}
all("#layers button").forEach((b, i) => (b.onclick = () => setLayer(i)));
on("prev", () => seek(t - 1 / (clip.duration * 30)));
on("next", () => seek(t + 1 / (clip.duration * 30)));
on("play", () => play(!playing));
on("plus", () => setZoom(zoom * 1.18));
on("minus", () => setZoom(zoom / 1.18));
on("reset", reset);
function expand(on) {
  document.body.classList.toggle("expanded", on);
  swapIcon("expand", on ? "Minimize" : "Maximize");
  $("expand").title = on ? "Exit focus view" : "Expand viewer";
  $("expand").setAttribute("aria-label", $("expand").title);
  dirty = true;
}
on("expand", () => expand(!document.body.classList.contains("expanded")));
on("loop", () => {
  loop = !loop;
  active($("loop"), loop);
});
const trainer = {
  dialog,
  decorate,
  showDemo(m) {
    if (mode !== "explore") change("explore");
    expand(false);
    selectClip(m);
    t = 0;
    loop = true;
    active($("loop"), true);
    speed = m.type === "Sport" ? 0.5 : 1;
    $("speed").value = speed === 1 ? "1" : ".5";
    play(!matchMedia("(prefers-reduced-motion: reduce)").matches);
  },
  pauseDemo: () => play(false),
  leaveDemo: () => change("explore"),
  check: showChecker,
  step(m, i) {
    if (m === clip) all("#steps [data-freeze]")[i]?.click();
  },
  image(id) {
    const i = library.indexOf(byId(id));
    return require("../assets/poses/" + i + ".webp");
  },
  home() {
    if (site?.cameraOnly) location.replace("./");
    else {
      dirty = true;
      window.scrollTo(0, 0);
    }
  },
};
const sessions = sessionTools({ ...trainer, planDay });
let day;
function planDay() {
  if (site && !site.cameraOnly) {
    location.assign("./?plan");
    return;
  }
  expand(false);
  day ??= createDay(trainer);
  day.open();
}
on("dayLink", planDay);
on("session", sessions.open);
on("addMove", () => sessions.add(clip.id));
$("speed").onchange = (e) => (speed = +e.target.value);
$("seek").oninput = (e) => seek(+e.target.value / 1000);
stage.onwheel = (e) => {
  if (e.ctrlKey) return;
  e.preventDefault();
  setZoom(zoom * Math.exp(-e.deltaY * 0.0015));
};
stage.onpointerdown = (e) => {
  stage.setPointerCapture(e.pointerId);
  drag = {
    x: e.clientX,
    y: e.clientY,
    yaw,
    pitch,
    panX,
    panY,
    move: e.shiftKey || e.button === 2,
  };
};
stage.oncontextmenu = (e) => e.preventDefault();
stage.onpointermove = (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (drag.move) {
    panX = drag.panX + dx;
    panY = drag.panY + dy;
  } else {
    yaw = drag.yaw - dx * 0.48;
    pitch = clamp(drag.pitch + dy * 0.35, -65, 65);
  }
  dirty = true;
};
stage.onpointerup = (e) => {
  if (!drag) return;
  if (
    Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6 &&
    ["explore", "compare"].includes(mode)
  ) {
    const b = stage.getBoundingClientRect();
    const hits = studio.hits
      .map((h) => ({
        ...h,
        d: Math.hypot(h.x - e.clientX + b.left, h.y - e.clientY + b.top),
      }))
      .sort((a, b) => a.d - b.d);
    if (hits[0]?.d < 13) {
      clearPart();
      metric = hits[0].m;
      left = hits[0].l;
      insights();
    } else if (mode === "explore" && layer !== 3) {
      play(false);
      const part = studio.pick(e.clientX - b.left, e.clientY - b.top);
      if (part) {
        text("tissue", part[1] === "skeleton" ? part[2] : part[1]);
        text("part", part[0]);
        $("structure").hidden = false;
      } else clearPart();
    }
  }
  drag = null;
};
stage.onpointercancel = () => (drag = null);
document.addEventListener("keydown", (e) => {
  if (
    $("dialog").open ||
    document.body.classList.contains("planning") ||
    ["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)
  )
    return;
  if (e.key === "Escape") expand(false);
  if (e.code === "Space" && e.target.tagName !== "BUTTON") {
    e.preventDefault();
    play(!playing);
  }
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    const sign = e.key === "ArrowLeft" ? -1 : 1;
    if (e.shiftKey) {
      yaw += sign * 10;
      dirty = true;
    } else seek(t + sign / (30 * clip.duration));
  }
});
function selectClip(m) {
  clearPart();
  saved = clip = m;
  $("info").scrollTop = 0;
  left = ["tree", "warrior", "balance"].includes(m.id);
  metric = m.metric;
  t = m.start;
  if (other === m) other = byId(m.id === "run" ? "sprint" : "run");
  play(false);
  reset();
  list();
  layout();
}
function change(next) {
  if (mode === next && next !== "explore") return;
  expand(false);
  mode = next;
  document.body.dataset.mode = mode;
  $("info").scrollTop = 0;
  all("nav button").forEach((b) => active(b, b.dataset.mode === mode));
  play(false);
  setLayer(0);
  text("purpose", instructions[mode]);
  if (mode === "quiz") {
    startQuiz();
    return;
  }
  speed = 0.25;
  $("speed").value = ".25";
  if (mode === "lab") {
    clip = byId("squat");
    t = 0.5;
    metric = 0;
    left = false;
  } else {
    clip = saved;
    t = clip.start;
    left = ["tree", "warrior", "balance"].includes(clip.id);
    metric = clip.metric;
    if (mode === "compare")
      other = byId(
        {
          sprint: "run",
          run: "walk",
          walk: "run",
          chair: "squat",
          squat: "chair",
          serve: "bowl",
          bowl: "serve",
          kick: "run",
          raise: "mountain",
          mountain: "raise",
        }[clip.id] || "sprint",
      );
    list();
  }
  reset();
  layout();
}
all("nav button").forEach((b) => (b.onclick = () => change(b.dataset.mode)));
on("brand", () => {
  filter = "All";
  $("search").value = "";
  $("search").hidden = true;
  saved = library[0];
  change("explore");
  $("list").scrollTop = 0;
});
const provenance = (m) =>
  m.take ? "CMU capture · " + m.take : "Illustrative movement";
function layout() {
  const duo = mode === "compare",
    lab = mode === "lab",
    test = mode === "quiz";
  text(
    "hint",
    mode === "explore" ? "Drag to rotate · Tap to inspect" : "Drag to rotate",
  );
  text(
    "tag",
    test
      ? "Challenge  /  " + (question + 1) + " of 5"
      : lab
        ? "Camera lab  /  Projection"
        : duo
          ? "Compare  /  Shared timeline"
          : clip.type + "  /  " + clip.cat,
  );
  text(
    "title",
    test
      ? "Guess the movement"
      : lab
        ? "Perspective check"
        : duo
          ? "Side by side"
          : clip.name,
  );
  $("two").hidden = !duo;
  if (duo)
    $("two").innerHTML =
      "<div>" + clip.name + "</div><div>" + other.name + "</div>";
  $("layers").hidden = test && !answered;
  $("addMove").hidden = mode !== "explore";
  $("viewer").classList.toggle("floorDemo", !duo && clip.id === "pushup");
  const cycle = ["sprint", "walk", "run"].includes(clip.id);
  const phases = !duo && !test && clip.phases;
  const labels = phases
    ? phases.map((p) => p.name)
    : duo || test
      ? ["0%", "25%", "50%", "75%", "100%"]
      : cycle
        ? ["First step", "Mid-stride", "Second step", "Recovery"]
        : !clip.take && !clip.keys
          ? ["Entry", "Hold", "Return"]
          : ["Preparation", "Action", "Follow-through"];
  const loc = phases
    ? phases.map((p) => p.at)
    : duo || test
      ? [0, 0.25, 0.5, 0.75, 1]
      : cycle
        ? [0, 0.25, 0.5, 0.75]
        : !clip.take && !clip.keys
          ? [0, 0.38, 0.62]
          : [0, 0.35, 0.68];
  $("phases").innerHTML = labels
    .map((s, i) => '<button data-t="' + loc[i] + '">' + s + "</button>")
    .join("");
  all("#phases button").forEach((b) => (b.onclick = () => seek(+b.dataset.t)));
  if (test) quizInfo();
  else if (lab) labInfo();
  else insights();
  dirty = true;
  decorate();
}
const options = (m) =>
  library
    .map(
      (c) =>
        '<option value="' +
        c.id +
        '" ' +
        (c === m ? "selected" : "") +
        ">" +
        c.name +
        "</option>",
    )
    .join("");
const comparisons = () =>
  '<label for="one">First movement</label><select id="one">' +
  options(clip) +
  '</select><label for="second">Compare with</label><select id="second">' +
  options(other) +
  "</select>";
function insights() {
  const duo = mode === "compare";
  const angles = [
    "Between the thigh and lower leg. A straight knee is near 0°.",
    "Between the upper arm and forearm. A straight elbow is near 0°.",
    "Between the trunk and the thigh, relative to a straight line.",
    "Upper arm relative to the side of the trunk. Overhead is near 180°.",
    "Between the shin pointing up from the ankle and the forward axis of the foot. Standing flat is close to 90°.",
  ];
  $("info").innerHTML =
    (duo ? "" : cueCard(clip)) +
    '<div class="heading"><h2>' +
    icon(duo ? "Columns2" : "Activity") +
    (duo ? "Compare motions" : "Joint insights") +
    '</h2><button id="explain" class="ic" aria-label="About angles">' +
    icon("Info") +
    "</button></div>" +
    (duo ? comparisons() + "<hr>" : "") +
    '<div class="segment" id="sides"><button>Left side</button><button>Right side</button></div>' +
    '<div class="panel"><div class="row spaced"><div class="caption">' +
    measures[metric] +
    '</div><span class="mono" id="phase"></span></div><div class="row spaced"><span class="big" id="current"></span>' +
    (duo
      ? '<span class="big" id="current2" style="color:var(--cyan)"></span>'
      : "") +
    '</div><canvas id="chart" aria-label="Angle curve. Click to seek"></canvas><div class="row spaced mono" id="range"></div></div>' +
    '<div class="row spaced"><h3>Joint angles</h3><span class="muted" style="font-size:11px">At this frame</span></div><div style="margin-top:10px">' +
    measures
      .map(
        (s, i) =>
          '<button class="joint" aria-pressed="' +
          (i === metric) +
          '"><span class="row">' +
          icon(
            [
              "Waypoints",
              "BicepsFlexed",
              "PersonStanding",
              "MoveUpRight",
              "Activity",
            ][i],
          ) +
          s +
          '</span><b id="m' +
          i +
          '"></b></button>',
      )
      .join("") +
    "</div><hr>" +
    '<div class="note"><h3>' +
    icon("Lightbulb") +
    (duo ? "Compare the curves" : "What to watch") +
    "</h3><p>" +
    (duo
      ? "Both movements share a 0–100% timeline. Compare the timing of peak angles, even when durations differ."
      : clip.cue) +
    "</p></div>" +
    '<button class="source" id="origin">' +
    icon("BookOpen") +
    (duo ? "Sources and timing" : provenance(clip)) +
    "</button>";
  if (!duo) {
    on("teach", () => {
      $("steps").hidden = !$("steps").hidden;
      $("teach").setAttribute("aria-expanded", !$("steps").hidden);
      $("teach").firstChild.nodeValue = $("steps").hidden
        ? "Show steps "
        : "Hide steps ";
    });
    all("[data-freeze]").forEach(
      (b) =>
        (b.onclick = () => {
          seek(+b.dataset.freeze);
          all("[data-freeze]").forEach((btn) => active(btn, btn === b));
        }),
    );
  }
  graphs = [series(clip, metric, left)];
  if (duo) {
    graphs.push(series(other, metric, left));
    $("one").onchange = (e) => {
      clip = byId(e.target.value);
      if (clip === other)
        other = byId(clip.id === "sprint" ? "walk" : "sprint");
      metric = clip.metric;
      left = ["tree", "warrior", "balance"].includes(clip.id);
      reset();
      layout();
    };
    $("second").onchange = (e) => {
      other = byId(e.target.value);
      layout();
    };
  }
  const arr = graphs[0],
    peak = arr.indexOf(Math.max(...arr));
  $("range").innerHTML = duo
    ? "<span>0%</span><span>50%</span><span>100%</span>"
    : "<span>Min " +
      num(Math.min(...arr)) +
      "</span><span>Max " +
      num(arr[peak]) +
      "</span>";
  all("#sides button").forEach((b, i) => {
    active(b, i === Number(!left));
    b.onclick = () => {
      left = i === 0;
      insights();
    };
  });
  all(".joint").forEach(
    (b, i) =>
      (b.onclick = () => {
        metric = i;
        insights();
      }),
  );
  $("chart").onclick = (e) => seek(e.offsetX / e.target.clientWidth);
  on("origin", () => credits(duo));
  on("explain", () =>
    dialog(
      "Reading the angles",
      "<p>These measurements come from the 3D rig. Changing the camera does not change them. The highlighted arc shows the projected bend, which may look different. Try Camera lab to see why.</p>" +
        measures
          .map((m, i) => "<h3>" + m + "</h3><p>" + angles[i] + "</p>")
          .join("") +
        "<p>Left and right follow the athlete. These are model angles for exploration, not clinical measurements.</p>",
    ),
  );
  decorate();
  dirty = true;
}
function graph() {
  const el = $("chart"),
    w = el.clientWidth,
    h = el.clientHeight,
    d = devicePixelRatio || 1;
  if (!w) return;
  if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) {
    el.width = Math.round(w * d);
    el.height = Math.round(h * d);
  }
  const g = el.getContext("2d");
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = "#ffffff12";
    g.fillRect(0, 6 + ((h - 12) * i) / 3, w, 1);
  }
  const hi = Math.max(...graphs.flat()),
    lo = Math.min(...graphs.flat()),
    y = (v) => h - 6 - ((v - lo) * (h - 12)) / Math.max(hi - lo, 8);
  graphs.forEach((values, k) => {
    const c = k ? "#70ddff" : "#c0f96a";
    g.beginPath();
    values.forEach((v, i) => g.lineTo((w * i) / (values.length - 1), y(v)));
    g.lineWidth = 2;
    g.strokeStyle = c;
    g.stroke();
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.closePath();
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, c + "41");
    grad.addColorStop(1, c + "01");
    g.fillStyle = grad;
    g.fill();
    g.fillStyle = c + "88";
    g.fillRect(w * t, 0, 1, h);
    const f = t * (values.length - 1),
      i = Math.floor(f),
      v = values[i] + ((values[i + 1] ?? values[i]) - values[i]) * (f - i);
    g.beginPath();
    g.arc(clamp(w * t, 4, w - 4), y(v), 4, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
  });
}
function labInfo() {
  $("info").innerHTML =
    "<h2>" +
    icon("ScanLine") +
    ' One pose, two angles</h2><p>Does a squat look deeper from the side or the front? Rotate the camera and watch the orange number change.</p><div class="panel"><div class="caption">3D knee bend</div><div class="big" id="truth"></div><hr><div class="caption">Apparent 2D bend</div><div class="big" id="apparent" style="color:#ffae71"></div><p id="diff"></p></div><div class="row spaced"><label for="yaw">Camera rotation</label><span class="mono" id="rotation"></span></div><input type="range" min="-180" max="180" id="yaw" step="1"><div class="row buttons"><button>Side</button><button>Diagonal</button><button>Front</button></div><label for="depth">Squat depth</label><input id="depth" type="range" min="0" max="100"><button id="aiTest" class="wide accent">Test AI across 7 views ' +
    icon("ScanLine") +
    "</button><hr><h3>Why it changes</h3><p>In a flat image we lose depth. A joint viewed end-on can look almost straight. These angles use the same three model points before and after projection.</p>";
  on("aiTest", () => {
    dialog("Camera benchmark", "");
    dispose = experiment($("content"), studio, t, () => (dirty = true));
  });
  $("yaw").oninput = (e) => {
    yaw = +e.target.value;
    pitch = 0;
    dirty = true;
  };
  $("depth").oninput = (e) => seek(+e.target.value * 0.00385);
  all(".buttons button").forEach(
    (b, i) =>
      (b.onclick = () => {
        yaw = [-90, -45, 0][i];
        pitch = 0;
        dirty = true;
      }),
  );
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function startQuiz() {
  quiz = shuffle([...new Set(challenges.map((c) => c.id))]).map(
    (id) => shuffle(challenges.filter((c) => c.id === id))[0],
  );
  question = score = botScore = 0;
  newRound();
}
function newRound() {
  clip = quiz[question];
  answered = false;
  choices = shuffle(quiz.map((m) => m.name));
  metric = clip.metric;
  setLayer(2);
  reset();
  t = 0;
  loop = true;
  active($("loop"), true);
  speed = 0.5;
  $("speed").value = ".5";
  layout();
  play(true);
}
function quizInfo() {
  const result = predict(clip);
  $("info").innerHTML =
    "<h2>" +
    icon("Trophy") +
    ' You vs the model</h2><div class="row spaced panel"><b>You · ' +
    score +
    '/5</b><b style="color:var(--cyan)">Model · ' +
    botScore +
    "/5</b></div><p>" +
    (answered
      ? "The recorded movement was <strong>" + clip.name + "</strong>."
      : "Watch the replay. Which movement is the athlete performing?") +
    "</p>" +
    choices
      .map(
        (name, i) =>
          '<button class="guess wide" ' +
          (answered ? "disabled" : "") +
          ' data-ok="' +
          (answered && name === clip.name) +
          '" data-bad="' +
          (answered === name && name !== clip.name) +
          '"><span>' +
          name +
          "</span>" +
          icon(
            answered && name === clip.name
              ? "Check"
              : answered === name
                ? "X"
                : "ChevronRight",
          ) +
          "</button>",
      )
      .join("") +
    (answered
      ? '<button id="advance" class="wide accent">' +
        (question < 4 ? "Next round" : "See results") +
        icon("ArrowRight") +
        '</button><div class="note"><h3>Model chose ' +
        result[0].name +
        "</h3><p>Closest match by joint motion. Lower distance means more similar.</p></div>" +
        result
          .slice(0, 3)
          .map(
            (r) =>
              '<div class="row spaced mono" style="margin-top:8px"><span>' +
              r.name +
              "</span><span>" +
              r.cost.toFixed(1) +
              "</span></div>",
          )
          .join("")
      : "") +
    "<details><summary>How the model guesses</summary><p>A nearest-neighbour classifier compares eight joint-angle traces against five separate reference recordings using dynamic time warping. These examples come from the same motion library and can share performers. This is a small demonstration, not a general sports classifier.</p></details>";
  all(".guess").forEach(
    (b, i) =>
      (b.onclick = () => {
        if (answered) return;
        answered = choices[i];
        if (answered === clip.name) score++;
        if (result[0].name === clip.name) botScore++;
        play(false);
        layout();
      }),
  );
  if (answered)
    on("advance", () => {
      if (question < 4) {
        question++;
        newRound();
      } else {
        dialog(
          "Final score",
          '<div class="panel row spaced"><div>You<div class="big">' +
            score +
            '/5</div></div><div>Model<div class="big" style="color:var(--cyan)">' +
            botScore +
            "/5</div></div></div><p>" +
            quiz.map((m) => m.name).join(" · ") +
            '</p><button id="again" class="accent wide">Play again</button><button class="wide" id="return">Explore movements</button>',
        );
        on("again", () => {
          $("dialog").close();
          startQuiz();
        });
        on("return", () => {
          $("dialog").close();
          change("explore");
        });
      }
    });
  decorate();
}
function update() {
  const duo = mode === "compare",
    lab = mode === "lab";
  const w = stage.clientWidth,
    h = stage.clientHeight;
  if (!w || !h) return;
  studio.resize(w, h, Math.min(devicePixelRatio, 1.6));
  const p = {
    clip,
    t,
    yaw,
    pitch,
    zoom,
    layer,
    metric,
    left,
    mark: mode !== "quiz" || !!answered,
    lab,
    duo,
    panX,
    panY,
  };
  studio.draw(duo ? [p, { ...p, clip: other }] : [p]);
  const pose = sample(clip, t);
  if (lab) {
    const a = angle(pose, 0, false),
      b = studio.projected;
    text("truth", num(a));
    text("apparent", num(b));
    text(
      "diff",
      b == null
        ? "Joint hidden"
        : num(Math.abs(a - b)) + " difference at this view",
    );
    const r = Math.round(((((yaw + 180) % 360) + 360) % 360) - 180);
    text("rotation", r + "°");
    $("yaw").value = r;
    $("depth").value = Math.min(100, (Math.min(t, 1 - t) / 0.385) * 100);
  } else if (mode !== "quiz") {
    text("current", num(angle(pose, metric, left)));
    text("phase", duo ? pct(t) : describe(clip, t));
    const pos2 = duo ? sample(other, t) : null;
    if (duo) text("current2", num(angle(pos2, metric, left)));
    for (let i = 0; i < measures.length; i++)
      text(
        "m" + i,
        num(angle(pose, i, left)) +
          (duo ? " / " + num(angle(pos2, i, left)) : ""),
      );
    graph();
  }
  $("seek").value = t * 1000;
  $("seek").style.setProperty("--pct", t * 100 + "%");
  const phaseButtons = all("#phases button"),
    k = phaseButtons.findLastIndex((b) => +b.dataset.t <= t);
  phaseButtons.forEach((b, i) => active(b, i === k));
  $("time").innerHTML = duo
    ? "<b>" + pct(t) + "</b> synced"
    : "<b>" +
      (t * clip.duration).toFixed(2) +
      "</b> / " +
      clip.duration.toFixed(2) +
      " s";
}
let prev = 0,
  intro = false,
  progress = 0;
function cancelIntro(e) {
  if (intro) {
    intro = false;
    if (!e?.target?.closest?.("#play")) play(false);
  }
}
for (const event of ["pointerdown", "keydown", "wheel"])
  window.addEventListener(event, cancelIntro, { capture: true, passive: true });
function tick(now) {
  if (playing && !document.hidden) {
    const dt = Math.min(0.1, (now - prev) / 1000);
    const step =
      (dt * speed) /
      (mode === "compare"
        ? Math.max(clip.duration, other.duration)
        : clip.duration);
    t += step;
    if (intro) {
      progress += step;
      if (progress >= 1) {
        cancelIntro();
        t = clip.start;
      }
    }
    if (t >= 1) {
      if (loop) t = t % 1;
      else {
        t = 1;
        play(false);
      }
    }
    dirty = true;
  }
  prev = now;
  if (dirty) {
    dirty = false;
    update();
  }
  requestAnimationFrame(tick);
}
function dialog(title, html) {
  play(false);
  dispose();
  dispose = () => {};
  text("dialogTitle", title);
  $("content").innerHTML = html;
  decorate();
  $("dialog").showModal();
  $("dialog").scrollTop = 0;
}
on("close", () => $("dialog").close());
$("dialog").addEventListener("close", () => {
  if (!$("dialog").open) {
    dispose();
    dispose = () => {};
  }
});
$("dialog").onclick = (e) => {
  if (e.target === $("dialog")) {
    const r = e.target.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      e.target.close();
  }
};
function credits(duo = false) {
  dialog(
    "Movement sources",
    "<h3>" +
      clip.name +
      " · " +
      provenance(clip) +
      "</h3><p>" +
      clip.duration.toFixed(2) +
      " seconds" +
      (duo
        ? " · Compared with " +
          other.name +
          " (" +
          provenance(other) +
          ", " +
          other.duration.toFixed(2) +
          " s)"
        : "") +
      '</p><h3>Motion</h3><p>Recorded trials are sampled from the Carnegie Mellon University Graphics Lab Motion Capture Database at mocap.cs.cmu.edu (NSF EIA-0196217), converted to 30 fps and retargeted to a fixed-size rig. Horizontal travel is removed. Other movements use authored rotations. Phases are illustrative. These models do not measure muscle activation or diagnose injuries.</p><h3>Anatomy</h3><p>Écorché by Charleeh (github.com/Charleeh/ecorche), from BodyParts3D (© The Database Center for Life Science) and Z-Anatomy by Gauthier Kervyn. Kinora simplified the geometry, rigged, shaded and posed it. Anatomy derivatives are shared under CC BY-SA 4.0. The stylized body shows surface musculature. Soft tissue and joint motion are approximations.</p><details><summary>Attribution and licences</summary><pre id="legal"></pre></details>',
  );
  $("legal").textContent = $("notices").textContent;
}
on("sources", () => credits());
const site = window.setupKinoraSite?.(dialog);
function showChecker(id, fromSession = false, showcase = false) {
  const exercise = byId(id)?.id || "squat";
  // Navigate into a fresh document when hosted. This page never initialises analytics.
  if (site && !site.cameraOnly) {
    if (fromSession)
      window.open("./?form=" + exercise, "_blank", "noopener,noreferrer");
    else location.assign("./?form=" + exercise + (showcase ? "&replay" : ""));
    return;
  }
  dispose = openChecker({
    id: exercise,
    showcase,
    studio,
    dialog,
    redraw: () => {
      dirty = true;
    },
  });
}
on("formCheck", () => showChecker(clip.id));
on("showReplay", () => showChecker("squat", false, true));
on("tour", () => $("guide").click());
function showComparison() {
  saved = byId("squat");
  change("explore");
  change("compare");
  other = byId("hinge");
  t = 0.5;
  layout();
}
// Render the same frozen rig from two cameras, using the lab's projection math.
function demonstratePerspective() {
  const model = byId("squat"),
    pose = sample(model, 0.5);
  text("fixedBend", num(angle(pose, 0)));
  const size = 340;
  for (const side of [true, false]) {
    studio.resize(size, size, 1);
    studio.draw([
      { clip: model, t: 0.5, yaw: side ? -90 : 0, pitch: 0, thumb: true },
    ]);
    const surface = document.createElement("canvas");
    surface.width = surface.height = size;
    const ctx = surface.getContext("2d");
    ctx.drawImage(studio.canvas, 0, 0);
    const tri = points(pose);
    const apparent = num(viewAngle(tri, studio.camera));
    const face = side ? "Side" : "Front";
    const coords = tri
      .map((v) => v.clone().project(studio.camera))
      .map((v) => [((1 + v.x) * size) / 2, ((1 - v.y) * size) / 2]);
    ctx.strokeStyle = ctx.fillStyle = side ? "#c0f96a" : "#70ddff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (const [x, y] of coords) ctx.lineTo(x, y);
    ctx.stroke();
    for (const [x, y] of coords) {
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    const card = document.createElement("div");
    card.append(surface);
    const label = document.createElement("b");
    label.textContent = face + " · 2D " + apparent;
    card.append(label);
    $("viewsDemo").append(card);
  }
  dirty = true;
}
on("guide", () => {
  dialog(
    "Why Kinora?",
    guideHTML +
      (site?.privacy
        ? '<button class="wide" id="privacySettings">Analytics settings</button>'
        : ""),
  );
  demonstratePerspective();
  if (site?.privacy) on("privacySettings", site.privacy);
  on("tryLab", () => {
    $("dialog").close();
    change("lab");
    reset();
    seek(0.5);
    yaw = 0;
    dirty = true;
  });
  on("tryPair", () => {
    $("dialog").close();
    showComparison();
  });
  all("[data-go]").forEach(
    (b) =>
      (b.onclick = () => {
        $("dialog").close();
        const task = b.dataset.go;
        if (
          ["analyse", "session", "formCheck", "dayLink", "showReplay"].includes(
            task,
          )
        )
          $(task).click();
        else change(task);
      }),
  );
  on("details", () => {
    $("dialog").close();
    credits();
  });
});
on("analyse", () => {
  dialog("Analyse video", "");
  dispose = videoPanel($("content"), studio, () => (dirty = true));
});
try {
  studio = new Studio($("model"), $("marks"));
  active($("loop"), true);
  change("explore");
  new ResizeObserver(() => (dirty = true)).observe(stage);
  document.fonts.ready.then(() => (dirty = true));
  const destination = location.hash.slice(1);
  const form = new URLSearchParams(location.search).get("form");
  if (
    new URLSearchParams(location.search).has("plan") ||
    destination === "plan"
  )
    planDay();
  else if (form !== null || destination === "form") {
    if (byId(form)) selectClip(byId(form));
    showChecker(
      form,
      false,
      new URLSearchParams(location.search).has("replay"),
    );
    if (site?.cameraOnly)
      $("dialog").addEventListener(
        "close",
        () => location.replace("./#" + (byId(form)?.id || "squat")),
        { once: true },
      );
  } else if (destination === "squat-vs-hinge") showComparison();
  else if (destination === "session") sessions.open();
  else if (destination === "guide") $("guide").click();
  else if (byId(destination)) selectClip(byId(destination));
  else if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    intro = true;
    play(true);
  }
  requestAnimationFrame(tick);
} catch (e) {
  console.error(e);
  $("fatal").hidden = false;
  text(
    "fatal",
    "Kinora needs WebGL 2. Enable hardware acceleration in a recent browser and reopen this file.",
  );
}
