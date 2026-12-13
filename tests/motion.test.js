import { test } from "node:test";
import assert from "node:assert/strict";
import { OrthographicCamera, Vector3 as V } from "three";
import {
  sample,
  measures,
  library,
  angle,
  points,
  viewAngle,
  byId,
  degrees,
  parents,
  bind,
  rad,
} from "../src/motion.js";
import { predict, challenges, distance } from "../src/classifier.js";
import atlas from "../assets/atlas.json" with { type: "json" };
import { readFileSync } from "node:fs";
test("Bend convention and degenerate inputs", () => {
  const a = new V(0, 1, 0),
    b = new V();
  assert.equal(degrees(a, b, new V(0, -1, 0)), 0);
  assert.equal(degrees(a, b, new V(1, 0, 0)), 90);
  assert.equal(degrees(a, b, b), null);
});
test("Every pose retains segment lengths, finite angles and joint attachment", () => {
  assert.equal(library.length, 30);
  for (const clip of [...library, ...challenges])
    for (let n = 0; n <= 100; n++) {
      const p = sample(clip, n / 100);
      for (let i = 1; i < 15; i++) {
        const parent = parents[i];
        assert.ok(
          Math.abs(
            p.joints[i].distanceTo(p.joints[parent]) -
              bind[i].distanceTo(bind[parent]),
          ) < 1e-6,
          clip.id,
        );
        assert.ok(
          bind[i].clone().applyMatrix4(p.matrices[i]).distanceTo(p.joints[i]) <
            1e-6,
        );
      }
      for (const l of [true, false])
        for (let k = 0; k < measures.length; k++) {
          const v = angle(p, k, l);
          assert.ok(Number.isFinite(v) && v >= 0 && v <= 180, clip.id);
        }
    }
});
test("Orthographic angle responds to camera rotation with constant 3D geometry", () => {
  const p = sample(byId("squat"), 0.5);
  const a = angle(p, 0);
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  const result = [-90, -45, 0].map((t) => {
    cam.position.set(Math.sin(t * rad), 0, Math.cos(t * rad));
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();
    return viewAngle(points(p), cam);
  });
  assert.ok(Math.abs(result[0] - a) < 1);
  assert.ok(result[1] > result[2] && result[1] < result[0]);
  assert.equal(a, angle(p, 0));
});
test("Template matcher uses motion features and separate query captures", () => {
  assert.equal(
    distance(
      [
        [1, 2],
        [3, 4],
      ],
      [
        [1, 2],
        [1, 2],
        [3, 4],
      ],
    ),
    0,
  );
  assert.equal(challenges.length, 8);
  for (const c of challenges) {
    assert.ok(!library.some((m) => m.take === c.take));
    const r = predict({ ...c, id: "hidden", name: "hidden", cat: "hidden" });
    assert.equal(r[0].name, c.name);
  }
});
test("All anatomical mesh IDs point to complete indexed geometry", () => {
  const d = readFileSync("assets/body.bin");
  let off = 0;
  assert.equal(atlas.length, 634);
  for (let l = 0; l <= 1; l++) {
    let prev = 0;
    for (const row of atlas.filter((a) => a[3] === l)) {
      assert.ok(row[4] > prev);
      prev = row[4];
    }
    assert.equal(prev, d.readUInt32LE(off));
    const n = d.readUInt32LE(off + 4);
    assert.equal(n % 3, 0);
    off += 8 + prev * 16;
    for (let i = 0; i < n; i++) assert.ok(d.readUInt32LE(off + i * 4) < prev);
    off += n * 4;
  }
  assert.equal(off, d.length);
});
import { notes } from "../src/coach.js";
import { restoreSession, sessionSheet } from "../src/session.js";
test("Every demo has a coaching script, three stops and movement", () => {
  assert.equal(new Set(library.map((c) => c.id)).size, library.length);
  for (const clip of library) {
    assert.equal(notes[clip.id].length, 6, clip.name);
    const a = sample(clip, 0),
      b = sample(clip, clip.start || 0.5);
    assert.ok(
      a.joints.some((p, i) => p.distanceTo(b.joints[i]) > 0.015),
      clip.name,
    );
  }
});
test("Push-up stays planted with one rigid plank through the full rep", () => {
  const clip = byId("pushup"),
    top = sample(clip, 0);
  const footToShoulder = top.joints[5].distanceTo(top.joints[6]);
  for (let i = 0; i <= 100; i++) {
    const pose = sample(clip, i / 100);
    for (const side of [0, 1]) {
      const offset = side * 6,
        j = pose.joints;
      // Both wrist orientation and position matter. The old animation slid 19 cm.
      assert.ok(j[8 + offset].distanceTo(top.joints[8 + offset]) < 1e-6);
      assert.ok(pose.toes[side].distanceTo(top.toes[side]) < 1e-6);
      const finger = new V(side ? -0.277 : 0.277, 0.738, 0.107).applyMatrix4(
        pose.matrices[8 + offset],
      );
      assert.ok(
        finger.y >= 0 && finger.y < 0.02 && finger.z > j[8 + offset].z + 0.15,
      );
      assert.ok(
        Math.abs(j[5 + offset].distanceTo(j[6 + offset]) - footToShoulder) <
          1e-6,
      );
      assert.ok(angle(pose, 0, side === 0) < 3);
      assert.ok(Math.abs(angle(pose, 1, true) - angle(pose, 1, false)) < 1e-5);
    }
    if (i > 0 && i <= 50)
      assert.ok(
        pose.joints[6].y <= sample(clip, (i - 1) / 100).joints[6].y + 1e-8,
      );
    assert.ok(
      pose.joints[6].distanceTo(sample(clip, 1 - i / 100).joints[6]) < 1e-6,
    );
  }
  const low = sample(clip, 0.5);
  assert.ok(angle(top, 1) < 6 && angle(low, 1) > 100);
  assert.ok(low.joints[6].y < 0.22 && low.joints[6].y > 0.15);
  assert.ok(low.joints[7].z < low.joints[8].z);
});
test("Restore a bounded workout and export the trainer cue", () => {
  const plan = restoreSession([
    null,
    { id: "invalid" },
    { id: "squat", sets: -1, reps: 9999, rest: -24, cue: "Watch the hips" },
  ]);
  assert.deepEqual(plan, [
    { id: "squat", sets: 1, reps: 200, kg: 0, rest: 0, cue: "Watch the hips" },
  ]);
  assert.match(sessionSheet(plan), /Watch the hips/);
  assert.deepEqual(restoreSession("bad data"), []);
});
test("Planted feet stay still in gym and yoga demonstrations", () => {
  for (const clip of library.filter(
    (m) => m.type !== "Sport" && !["pushup", "calf"].includes(m.id),
  )) {
    const fixed =
      clip.id === "tree"
        ? [11]
        : ["balance", "sideleg", "drive", "legcurl"].includes(clip.id)
          ? [5]
          : [5, 11];
    const start = sample(clip, 0);
    for (let n = 0; n <= 100; n++) {
      const p = sample(clip, n / 100);
      for (const j of fixed) {
        assert.ok(
          p.joints[j].distanceTo(start.joints[j]) < 0.001,
          clip.id + " ankle drift",
        );
        assert.ok(Math.abs(p.joints[j].y - 0.066) < 0.001, clip.id + " floor");
        assert.ok(p.q[j].angleTo(start.q[j]) < 1e-5, clip.id + " foot turns");
      }
    }
  }
});
test("Each movement highlights a changing joint on its teaching side", () => {
  for (const m of library) {
    const values = Array.from({ length: 101 }, (_, i) =>
      angle(
        sample(m, i / 100),
        m.metric,
        ["tree", "warrior", "balance"].includes(m.id),
      ),
    );
    assert.ok(Math.max(...values) - Math.min(...values) > 10, m.id);
  }
});
test("Calf raise rolls around the forefoot. The jump checkpoint is airborne.", () => {
  const calf = byId("calf"),
    a = sample(calf, 0),
    b = sample(calf, 0.5);
  assert.ok(angle(b, 4) - angle(a, 4) > 30);
  for (const i of [0, 2]) {
    assert.ok(a.toes[i].distanceTo(b.toes[i]) < 1e-6);
    assert.ok(b.toes[i + 1].y > 0.06);
  }
  const jump = byId("jump");
  assert.ok(sample(jump, jump.start).floor > 0.1);
  assert.equal(sample(jump, 1).floor, 0);
});
