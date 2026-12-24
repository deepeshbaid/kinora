import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FormTracker,
  exercises,
  findExercise,
  rigPoints,
  measure,
} from "../src/form.js";
import {
  RepJournal,
  alignTime,
  frameAt,
  gap,
  historyLimit,
  summary,
} from "../src/reps.js";
import { guide } from "../src/overlay.js";

const squat = findExercise("squat");

function session(m = squat, goal, photos = true) {
  const journal = new RepJournal(),
    tracker = new FormTracker(m, goal);
  let now = 0;
  function read(t, dt = 45, edit) {
    now += dt;
    const points = rigPoints(m, t);
    edit?.(points);
    const result = tracker.read(points, now);
    return journal.record(result, points, now, "Right", 640, 480, (old) =>
      photos ? Object.assign(old || {}, { captured: now }) : null,
    );
  }
  function cycle(short = false) {
    for (let i = 0; i <= 100; i++) {
      const phase = i / 100;
      read(
        short ? Math.min(1, Math.min(phase, 1 - phase) / 0.39) * 0.215 : phase,
      );
    }
    return journal.reps.at(-1);
  }
  return { journal, tracker, cycle, read };
}

test("all 14 demos flag short turns, retain the correct still and clear for full turns", () => {
  for (const m of exercises) {
    const { cycle, tracker } = session(m);
    const short = cycle(true);
    assert.equal(short.number, 1, m.id);
    assert.equal(short.peak.image.captured, short.peak.time);
    assert.equal(short.peak.rows[0].current, tracker.lastRep.angle);
    assert.ok(gap(summary(short).row) > 0, m.id);
    assert.equal(Math.sign(summary(short).row.delta), -tracker.ref.sign);
    assert.ok(short.peak.time < short.frames.at(-1).time);
    assert.ok(short.frames.every((f) => !f.image));
    const full = cycle();
    assert.equal(full.number, 2);
    assert.equal(summary(full).row.level, 0, m.id);
    assert.equal(full.issue, null);
    assert.equal(alignTime(short, full, short.peak.time), full.peak.time);
    for (const index of [0, -1])
      assert.equal(
        frameAt(full, alignTime(short, full, short.frames.at(index).time)).time,
        full.frames.at(index).time,
      );
  }
});

test("only sustained secondary deviations get their own still, even with an in-range turn", () => {
  const { read, journal } = session();
  for (let i = 0; i <= 100; i++)
    read(i / 100, 45, (p) => {
      if (i >= 30 && i <= 52) p[0] = { x: p[3].x - 0.7, y: p[3].y - 0.2 };
    });
  const rep = journal.reps[0];
  assert.ok(rep.issue);
  assert.equal(rep.focus, rep.issue);
  assert.equal(rep.peak.rows[0].level, 0);
  assert.equal(rep.focus.image.captured, rep.issue.time);
  assert.notEqual(rep.issue.image, rep.peak.image);
  assert.equal(summary(rep).row.level, 2);
  for (let i = 0; i <= 100; i++)
    read(i / 100, 45, (p) => {
      if (i === 50) p[0] = { x: p[3].x - 0.7, y: p[3].y - 0.2 };
    });
  assert.equal(journal.reps[1].issue, null);
});

test("lost tracking abandons stills, long holds stay bounded and history evicts old reps", () => {
  const { journal, read, cycle } = session();
  read(0);
  for (let i = 0; i < 550; i++) read(0.4);
  assert.ok(journal.peak);
  assert.ok(journal.frames.length <= 240);
  read(0, 600);
  assert.equal(journal.peak, null);
  assert.equal(journal.reps.length, 0);
  for (let i = 0; i < historyLimit + 1; i++) cycle();
  assert.equal(journal.reps.length, historyLimit);
  assert.equal(journal.reps[0].number, 2);
  journal.clear();
  assert.deepEqual(journal.reps, []);
  assert.equal(journal.frames.length, 0);
});

test("joints-only option holds no stills and custom goals apply to review", () => {
  const { cycle } = session(squat, 70, false);
  const rep = cycle(true);
  assert.equal(rep.peak.image, null);
  assert.equal(summary(rep).row.center, 70);
  assert.equal(summary(rep).row.level, 0);
  assert.equal(rep.peak.rows[0].current, 68);
});

test("angular guide reconstructs the reference angle in mirrored and unmirrored frames", () => {
  for (const m of exercises)
    for (const key of m.metrics)
      for (const sign of [1, -1]) {
        const points = rigPoints(m, 0.23).map((p) => ({ ...p, x: p.x * sign }));
        const center = measure(rigPoints(m, 0.4), key);
        const { pivot, tip, to, length } = guide(points, { key, center });
        tip.x = pivot.x + Math.cos(to) * length;
        tip.y = pivot.y + Math.sin(to) * length;
        assert.ok(
          Math.abs(measure(points, key) - center) < 1e-6,
          m.id + " " + key,
        );
      }
});
