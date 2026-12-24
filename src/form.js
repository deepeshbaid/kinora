import { byId, sample, clamp } from "./motion.js";

// Index the visible shoulder, elbow, wrist, hip, knee and ankle in that order.
// The third column describes a suggested tolerance around the projected rig.
// These windows are UI heuristics, not clinical thresholds.
export const checks = {
  knee: ["Knee bend", [3, 4, 5], 15, "Compare how far your knee folds."],
  hip: [
    "Hip bend",
    [0, 3, 4],
    18,
    "Compare the angle where your thigh meets your torso.",
  ],
  elbow: ["Elbow bend", [0, 1, 2], 15, "Check how far your elbow bends."],
  arm: ["Arm lift", [0, 1], 16, "Check the height of your upper arm."],
  trunk: ["Torso tilt", [0, 3], 14, "Compare the lean of your torso."],
};
const movements = [
  ["squat", "side", "bottom", "knee", "hip", "trunk"],
  ["pushup", "side", "bottom", "elbow", "hip", "knee"],
  ["hinge", "side", "hinge", "hip", "knee", "trunk"],
  ["curl", "side", "curl", "elbow", "arm", "trunk"],
  ["row", "side", "pull", "elbow", "trunk", "knee"],
  ["press", "front", "reach", "arm", "elbow", "trunk"],
  ["raise", "front", "lift", "arm", "elbow", "trunk"],
  ["front", "side", "lift", "arm", "elbow", "trunk"],
  ["extend", "side", "reach", "elbow", "arm", "trunk"],
  ["legcurl", "side", "curl", "knee", "hip", "trunk"],
  ["drive", "side", "lift", "hip", "knee", "trunk"],
  ["sideleg", "front", "lift", "hip", "knee", "trunk"],
  ["chair", "side", "hold", "knee", "hip", "trunk"],
  ["mountain", "front", "reach", "arm", "elbow", "trunk"],
];
export const exercises = movements.map(([id, view, peak, ...metrics]) => ({
  id,
  view,
  peak,
  metrics,
  clip: byId(id),
}));
export const findExercise = (id) => exercises.find((m) => m.id === id);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const direction = (a, b) => (Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI;
export function measure(points, key) {
  const [a, b, c] = checks[key][1].map((i) => points[i]);
  if (
    !a ||
    !b ||
    dist(a, b) < 1e-6 ||
    (checks[key][1].length === 3 && (!c || dist(b, c) < 1e-6))
  )
    return null;
  const degree = Math.abs(direction(a, b) - (c ? direction(b, c) : 0));
  return Math.min(degree, 360 - degree);
}
export const rigIndices = [12, 13, 14, 9, 10, 11];
export function rigPoints(m, t) {
  const pose = sample(m.clip, t);
  return rigIndices.map((i) => ({
    x: pose.joints[i][m.view === "side" ? "z" : "x"],
    y: -pose.joints[i].y,
  }));
}
export function reference(m) {
  const table = Array.from({ length: 41 }, (_, i) => {
    const coords = rigPoints(m, (i / 40) * (m.id === "pushup" ? 0.46 : 0.385));
    return m.metrics.map((key) => measure(coords, key));
  });
  const start = table[0][0],
    goal = table.at(-1)[0];
  return { table, start, goal, sign: Math.sign(goal - start) };
}
export function band(goal, tolerance) {
  return [
    Math.round(Math.max(0, goal - tolerance)),
    Math.round(Math.min(180, goal + tolerance)),
  ];
}
const reliable = (p) =>
  p &&
  p.visibility >= 0.6 &&
  p.x >= 0.01 &&
  p.x <= 0.99 &&
  p.y >= 0.01 &&
  p.y <= 0.99;
export function observe(poses, m, width, height, side) {
  if (!poses.length)
    return { reason: "Step into view. Keep your whole body in frame." };
  if (poses.length > 1)
    return { reason: "More than one person in view. Frame just one athlete." };
  const ls = poses[0];
  const px = (i) => ({ x: ls[i].x * width, y: ls[i].y * height });
  const required = [...new Set(m.metrics.flatMap((key) => checks[key][1]))];
  const limbs = [0, 1].map((s) => {
    const ids = [11, 13, 15, 23, 25, 27].map((i) => i + s);
    const valid = required.every((i) => reliable(ls[ids[i]]));
    const points = ids.map((i) => (reliable(ls[i]) ? px(i) : null));
    const score = valid
      ? Math.min(...required.map((i) => ls[ids[i]].visibility))
      : 0;
    return { score, points, side: s };
  });
  let selected = side;
  if (selected == null) {
    selected = limbs[0].score > limbs[1].score ? 0 : 1;
    if (
      ["drive", "sideleg", "legcurl"].includes(m.id) &&
      limbs.every((l) => l.score)
    ) {
      const joint = m.metrics[0];
      selected =
        measure(limbs[0].points, joint) > measure(limbs[1].points, joint)
          ? 0
          : 1;
    }
  }
  const best = limbs[selected];
  if (!best?.score)
    return {
      reason:
        "Tracking unclear. Show the selected side and keep all measured joints visible.",
    };
  const p = best.points,
    torso = dist(p[0], p[3]);
  if (torso < Math.min(width, height) * 0.12)
    return { reason: "Move closer while keeping your body in frame." };
  if (
    m.metrics.some((key) => {
      const ids = checks[key][1];
      return ids
        .slice(1)
        .some((id, i) => dist(p[ids[i]], p[id]) < torso * 0.18);
    })
  )
    return {
      reason:
        "A limb is pointing toward the lens or hidden. Adjust the camera.",
    };
  const widths = [
    [11, 12],
    [23, 24],
  ]
    .filter((pair) => pair.every((i) => reliable(ls[i])))
    .map(([a, b]) => dist(px(a), px(b)) / torso);
  if (!widths.length)
    return {
      reason: "Show both shoulders or hips so Kinora can check the view.",
    };
  const spread = Math.max(...widths);
  if (m.view === "side" && spread > 0.46)
    return { reason: "Turn sideways to the camera. Keep the lens level." };
  if (
    m.view === "front" &&
    (!reliable(ls[11]) ||
      !reliable(ls[12]) ||
      dist(px(11), px(12)) / torso < 0.42)
  )
    return {
      reason: "Face the camera squarely. Keep both shoulders in frame.",
    };
  if (m.id === "pushup" && measure(p, "trunk") < 50)
    return { reason: "Set up in a high plank with the camera at your side." };
  if (m.id !== "pushup" && p[0].y >= p[3].y)
    return {
      reason: "Keep the camera upright and show your starting position.",
    };
  return best;
}

// Only count a cycle after the start, excursion and return are observed.
// Assess range after a pause or at the turn. A rep still requires a return.
export class FormTracker {
  constructor(m, goal) {
    this.m = m;
    this.ref = reference(m);
    this.goal = goal ?? Math.round(this.ref.goal);
    this.tolerance = Math.min(
      15,
      Math.round(Math.abs(this.goal - this.ref.start) * 0.22),
    );
    this.reps = 0;
    this.reset();
  }
  reset() {
    this.filtered = null;
    this.started = false;
    this.active = false;
    this.turn = false;
    this.held = false;
    this.peak = 0;
    this.depth = 0;
    this.lastTime = null;
    this.lastRep = null;
  }
  read(p, now) {
    const interrupted = this.lastTime !== null && now - this.lastTime > 500;
    if (interrupted) this.reset();
    const dt = this.lastTime === null ? 100 : Math.max(1, now - this.lastTime);
    this.lastTime = now;
    const raw = this.m.metrics.map((k) => measure(p, k));
    if (raw.some((v) => v === null || !Number.isFinite(v))) {
      this.reset();
      return null;
    }
    const alpha = 1 - Math.exp(-dt / 75);
    const values = raw.map((v, i) =>
      this.filtered ? this.filtered[i] + (v - this.filtered[i]) * alpha : v,
    );
    this.filtered = values;
    const { start, sign, table } = this.ref;
    const span = Math.abs(this.goal - start);
    const travel = sign * (values[0] - start);
    const progress = travel / span;
    const home = travel <= Math.min(20, span * 0.23) && travel >= -22;
    if (home) this.started = true;
    if (this.started && !this.active && progress > 0.32) {
      this.active = true;
      this.turn = false;
      this.held = false;
      this.peak = 0;
      this.holdAngle = values[0];
      this.holdSince = now;
      this.lastRep = null;
    }
    let peakChanged = false,
      completed = false;
    if (this.active) {
      if (Math.abs(values[0] - this.holdAngle) > 3) {
        this.holdAngle = values[0];
        this.holdSince = now;
      }
      if (travel > this.peak) {
        peakChanged = true;
        this.peak = travel;
        this.depth = values[0];
      }
      // Once a hold has been graded, keep that result as the joint leaves
      // the hold window. A deeper excursion can still replace the turn.
      const retreat = this.peak - travel;
      if (now - this.holdSince >= 750 && retreat <= 3) this.held = true;
      this.turn = retreat > (this.held ? 3 : Math.min(10, span * 0.15));
      if (this.turn && home) {
        completed = true;
        this.reps++;
        this.lastRep = {
          angle: Math.round(this.depth),
          delta: Math.round(this.depth) - this.goal,
        };
        this.active = false;
      }
    }
    const holding = this.active && !this.turn && now - this.holdSince >= 750;
    let target = table[0];
    const rawTarget = values[0];
    for (const row of table)
      if (Math.abs(row[0] - rawTarget) < Math.abs(target[0] - rawTarget))
        target = row;
    const rows = values.map((value, i) => {
      const key = this.m.metrics[i],
        tol = i ? checks[key][2] : this.tolerance;
      const center = i ? target[i] : this.goal;
      const range = band(center, tol);
      const current = Math.round(value);
      // Increasing and decreasing actions (e.g. triceps extension) share a signed path.
      const delta = i
        ? current - Math.round(center)
        : this.active && this.turn
          ? Math.round(this.depth) - this.goal
          : holding
            ? current - this.goal
            : this.lastRep
              ? this.lastRep.delta
              : travel > span
                ? current - this.goal
                : travel < 0
                  ? current - Math.round(start)
                  : 0;
      const gap = Math.abs(delta) - tol;
      return {
        key,
        current,
        center: Math.round(center),
        range,
        delta,
        level: gap <= 0 ? 0 : gap <= 12 ? 1 : 2,
      };
    });
    const worst = rows.reduce((a, b) => (b.level > a.level ? b : a));
    let level = worst.level,
      phase = home
        ? "Start"
        : holding
          ? "Holding"
          : this.active && this.turn
            ? "Return"
            : Math.abs(travel - span) <= this.tolerance
              ? this.m.peak
              : "Moving";
    if (!this.started) {
      level = -1;
      phase = "Set up";
    }
    let cue = "Within the demo range";
    if (level === -1)
      cue =
        "Begin at " +
        checks[rows[0].key][0].toLowerCase() +
        " near " +
        Math.round(start) +
        "°.";
    else if (level > 0) {
      if (worst === rows[0]) {
        const peak =
          this.lastRep?.angle ??
          (this.turn ? Math.round(this.depth) : worst.current);
        cue =
          checks[worst.key][0] +
          (this.turn || this.lastRep ? " at " + this.m.peak + " " : " ") +
          peak +
          "° · " +
          Math.abs(peak - this.goal) +
          "° " +
          (peak > this.goal ? "above" : "below") +
          " target";
      } else
        cue =
          checks[worst.key][0] +
          " " +
          Math.abs(worst.delta) +
          "° " +
          (worst.delta > 0 ? "above" : "below") +
          " the demo.";
    } else if (this.lastRep)
      cue = "Last rep " + this.lastRep.angle + "° · in range";
    else if (this.active)
      cue =
        progress < 1 - this.tolerance / span && !this.turn
          ? checks[rows[0].key][0] +
            " target · " +
            this.goal +
            "° at " +
            this.m.peak
          : "Return with control.";
    else cue = home ? "Start position matched" : "Move at a comfortable pace.";
    return {
      rows,
      level,
      phase,
      interrupted,
      completed,
      peakChanged,
      active: this.active,
      returning: this.active && this.turn,
      focus: rows.indexOf(worst),
      cue,
      reps: this.reps,
      progress: clamp(progress),
      lastRep: this.lastRep,
    };
  }
}
