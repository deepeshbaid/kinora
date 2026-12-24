import { test } from "node:test";
import assert from "node:assert/strict";
import {
  exercises,
  FormTracker,
  measure,
  observe,
  rigPoints,
  findExercise,
} from "../src/form.js";

const squat = findExercise("squat");
test("all 14 projected examples score green and count one cycle each", () => {
  assert.equal(exercises.length, 14);
  for (const m of exercises) {
    const tracker = new FormTracker(m);
    for (let i = 0; i <= 100; i++) {
      const result = tracker.read(rigPoints(m, i / 100), i * 40);
      assert.equal(result.rows.length, 3);
      assert.equal(result.level, 0, m.id + " " + result.cue);
    }
    assert.equal(tracker.reps, 1, m.id);
    assert.equal(tracker.lastRep.angle, tracker.goal, m.id);
  }
});
test("grade the turn, accept a custom goal and separate near and large gaps", () => {
  for (const [max, goal, expected] of [
    [0.215, 116, 2],
    [0.27, 116, 1],
    [0.27, 90, 0],
    [0.385, 90, 1],
  ]) {
    const tracker = new FormTracker(squat, goal);
    let r;
    for (let i = 0; i <= 100; i++) {
      const t = Math.min(1, i / 40, (100 - i) / 40) * max;
      r = tracker.read(rigPoints(squat, t), i * 40);
      if (i <= 40 && goal === 116) assert.equal(r.level, 0);
    }
    assert.equal(r.level, expected);
    assert.equal(r.reps, 1);
    if (expected) assert.match(r.cue, /Knee bend/);
  }
});
test("a paused short squat gets live feedback before the return", () => {
  const t = new FormTracker(squat);
  t.read(rigPoints(squat, 0), 0);
  let r;
  for (let i = 1; i <= 15; i++) r = t.read(rigPoints(squat, 0.215), 100 * i);
  assert.equal(r.phase, "Holding");
  assert.equal(r.level, 2);
  assert.equal(r.reps, 0);
  assert.equal(t.read(rigPoints(squat, 0.385), 1900).level, 0);
});
test("a graded short hold stays flagged through a gradual return", () => {
  const tracker = new FormTracker(squat);
  tracker.read(rigPoints(squat, 0), 0);
  for (let i = 1; i <= 15; i++) tracker.read(rigPoints(squat, 0.215), i * 100);
  for (let i = 1; i <= 28; i++) {
    const result = tracker.read(
      rigPoints(squat, Math.max(0, 0.215 - i * 0.009)),
      1500 + i * 100,
    );
    assert.equal(result.level, 2, "return frame " + i);
    assert.match(result.cue, /below target/);
  }
  assert.equal(tracker.reps, 1);
});
test("missing samples and mid-rep starts cannot create a rep", () => {
  const t = new FormTracker(squat);
  const top = rigPoints(squat, 0),
    bottom = rigPoints(squat, 0.4);
  assert.equal(t.read(bottom, 0).level, -1);
  t.read(top, 350);
  t.read(bottom, 700);
  assert.equal(t.read(top, 1500).reps, 0);
  bottom[5] = null;
  assert.equal(measure(bottom, "knee"), null);
  assert.equal(t.read(bottom, 1700), null);
  assert.equal(t.active, false);
});
function mockPose(spread) {
  const list = [];
  rigPoints(squat, 0).forEach(({ x, y }, j) => {
    const i = [11, 13, 15, 23, 25, 27][j];
    list[i] = { x: 0.45 + x * 0.4, y: 0.9 + y * 0.55, visibility: 0.99 };
    list[i + 1] = { ...list[i], x: list[i].x + spread, visibility: 0.91 };
  });
  return list;
}
test("side selection, view, number of people and occlusions gate scoring", () => {
  const side = mockPose(0.01),
    front = mockPose(0.18);
  const view = (poses, m = squat, selected) =>
    observe(poses, m, 640, 480, selected);
  assert.equal(view([side]).side, 0);
  assert.equal(view([side], squat, 1).side, 1);
  assert.match(view([]).reason, /Step/);
  assert.match(view([side, side]).reason, /one person/);
  assert.match(view([front]).reason, /sideways/);
  assert.match(view([side], findExercise("press")).reason, /Face/);
  side[25].visibility = 0.1;
  assert.equal(view([side]).side, 1);
  assert.match(view([side], squat, 0).reason, /Tracking/);
  side[26].x = 1.1;
  assert.match(view([side]).reason, /Tracking/);
});
