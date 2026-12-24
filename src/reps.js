import { checks } from "./form.js";

// Only the turn and one sustained secondary deviation can have an image.
// Everything else in the replay is a small set of landmark coordinates.
export const historyLimit = 8;
export const colors = ["#bffa67", "#ffcf56", "#ff747d"];
export const states = ["On track", "Check form", "Outside range"];

// Align each half of the movement separately. A long hold or a faster
// return should not put one athlete at the start while the other turns.
export function alignTime(from, to, time) {
  const edge = time < from.peak.time ? 0 : -1;
  const span = from.frames.at(edge).time - from.peak.time;
  const progress = span ? (time - from.peak.time) / span : 0;
  return to.peak.time + progress * (to.frames.at(edge).time - to.peak.time);
}

export function frameAt(rep, time) {
  return rep.frames.reduce(
    (a, b) => (Math.abs(b.time - time) < Math.abs(a.time - time) ? b : a),
    rep.peak,
  );
}

export function gap({ current, range: [lo, hi] }) {
  return Math.max(0, lo - current, current - hi);
}

export function atTurn(row) {
  const distance = gap(row);
  return {
    ...row,
    delta: row.current - row.center,
    level: !distance ? 0 : distance <= 12 ? 1 : 2,
  };
}

export function describeGap(row) {
  const diff = row.current - row.center;
  return !diff
    ? "On target"
    : Math.abs(diff) + "° " + (diff < 0 ? "below" : "above") + " target";
}

export function directionCue(row) {
  const high = row.current > row.center;
  const part = {
    knee: "knee",
    hip: "hip",
    elbow: "elbow",
    arm: "arm",
    trunk: "torso",
  }[row.key];
  const change =
    row.key === "arm"
      ? high
        ? "lower"
        : "higher"
      : row.key === "trunk"
        ? high
          ? "more upright"
          : "more tilted"
        : high
          ? "straighter"
          : "more bent";
  return "The reference " + part + " is " + change + " here.";
}

export function cueFor(row) {
  if (!gap(row))
    return "Inside the comparison range. Keep your own comfortable pace.";
  return (
    directionCue(row) + " Check the camera view and use a comfortable range."
  );
}

export class RepJournal {
  constructor() {
    this.clear();
  }
  clear() {
    this.reps = [];
    this.reset();
  }
  reset() {
    this.frames = [];
    this.peak = this.issue = null;
    this.since = [];
  }
  record(result, points, time, side, w, h, snapshot) {
    if (result.interrupted || result.level < 0) this.reset();
    if (result.level < 0) return;
    const rows = result.rows.map((row, i) =>
      !i && (result.returning || result.lastRep) ? { ...row, level: 0 } : row,
    );
    const frame = { time, points, rows, side, phase: result.phase, w, h };
    const frames = this.frames;
    frames.push(frame);
    if (!result.active && !result.completed) {
      while (frames.length > 1 && time - frames[0].time > 700) frames.shift();
      return;
    }
    // Bound even very long holds. Key stills are kept independently.
    if (frames.length > 240) this.frames = frames.filter((_, i) => i % 2 === 0);
    if (result.peakChanged) {
      const turn = atTurn(rows[0]);
      this.peak = {
        ...frame,
        rows: [turn, ...rows.slice(1)],
        phase: "Turn",
        index: 0,
        image: snapshot(this.peak?.image),
      };
    }
    for (let i = 1; i < rows.length; i++) {
      const distance = gap(rows[i]);
      if (!distance) {
        this.since[i] = null;
        continue;
      }
      this.since[i] ??= time;
      if (time - this.since[i] < 150 || distance <= (this.issue?.distance ?? 0))
        continue;
      this.issue = {
        ...frame,
        index: i,
        distance,
        image: snapshot(this.issue?.image),
      };
    }
    if (!result.completed || !this.peak) return;
    const { peak, issue } = this;
    const focus = issue && issue.distance > gap(peak.rows[0]) ? issue : peak;
    const rep = {
      number: result.reps,
      peak,
      issue,
      focus,
      frames: this.frames,
    };
    this.reps.push(rep);
    if (this.reps.length > historyLimit) this.reps.shift();
    this.reset();
    this.frames.push(frame);
    return rep;
  }
}

export function summary(rep) {
  const row = rep.focus.rows[rep.focus.index];
  return {
    row,
    label: checks[row.key][0],
    status: states[row.level],
    color: colors[row.level],
  };
}
