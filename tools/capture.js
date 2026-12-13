// Acclaim ASF/AMC to world orientations, one sample per four 120 Hz frames.
import { Quaternion, Euler, Vector3 } from "three";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
const clips = [
  "09_01",
  "09_02",
  "09_05",
  "07_01",
  "07_03",
  "07_05",
  "10_01",
  "10_03",
  "10_05",
  "124_01",
  "124_02",
  "124_03",
  "124_05",
  "124_07",
  "124_11",
];
const out = {};
mkdirSync("raw", { recursive: true });
function file(id, name) {
  if (!existsSync("raw/" + name))
    execFileSync("curl", [
      "-fsSL",
      "--retry",
      "2",
      "https://mocap.cs.cmu.edu/subjects/" + id + "/" + name,
      "-o",
      "raw/" + name,
    ]);
  return readFileSync("raw/" + name, "utf8").replaceAll("\r", "");
}
const rad = Math.PI / 180;
const rot = (x = 0, y = 0, z = 0) =>
  new Quaternion().setFromEuler(new Euler(x * rad, y * rad, z * rad, "ZYX"));
for (const name of clips) {
  const id = name.split("_")[0],
    asf = file(id, id + ".asf");
  const bones = {},
    parents = {};
  for (const s of asf
    .split(":bonedata")[1]
    .split(":hierarchy")[0]
    .split(/\bbegin\b/)
    .slice(1)) {
    const axis = s
      .match(/axis\s+(.+?)\s+XYZ/)[1]
      .split(/\s+/)
      .map(Number);
    const dof = (s.match(/dof (.+)/)?.[1] || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    bones[s.match(/name (\w+)/)[1]] = { q: rot(...axis), dof };
  }
  for (const l of asf.split(":hierarchy")[1].trim().split("\n").slice(1, -1)) {
    const [p, ...children] = l.trim().split(/\s+/);
    for (const c of children) parents[c] = p;
  }
  const frames = file(id, name + ".amc")
    .split(/\n\d+ *\n/)
    .slice(1)
    .filter((_, i) => i % 4 === 0);
  const raw = frames.map((f) => {
    const values = {};
    for (const l of f.trim().split("\n")) {
      const [k, ...nums] = l.trim().split(/\s+/);
      values[k] = nums.map(Number);
    }
    const q = { root: rot(...values.root.slice(3)) };
    for (const [k, parent] of Object.entries(parents)) {
      const { q: axis, dof } = bones[k],
        r = [0, 0, 0];
      dof.forEach((v, i) => (r["xyz".indexOf(v[1])] = values[k][i]));
      q[k] = q[parent]
        .clone()
        .multiply(axis)
        .multiply(rot(...r))
        .multiply(axis.clone().invert())
        .normalize();
    }
    const world = [q.root, q.thorax, q.head];
    for (const [s, sign] of [
      ["l", 1],
      ["r", -1],
    ]) {
      const orient = (part, offset) =>
        q[s + part]
          .clone()
          .multiply(bones[s + part].q)
          .multiply(offset);
      const arm = rot(0, 180);
      world.push(
        orient("femur", rot(0, 0, sign * 2)),
        orient("tibia", rot(0, 0, sign * -1)),
        q[s + "foot"].clone().multiply(rot(2, 0, sign * 20)),
        orient("humerus", arm.clone().multiply(rot(0, 0, -11 * sign))),
        orient("radius", arm.clone().multiply(rot(5, 0, -10 * sign))),
        orient("radius", arm.clone().multiply(rot(4, 0, -9 * sign))),
      );
    }
    return { world, y: (values.root[1] * 0.0254) / 0.45 };
  });
  out[name] = raw.map(({ world, y }) =>
    [y, ...world.flatMap((q) => q.toArray())].map((n) => Math.round(n * 10000)),
  );
  const print = (fn) =>
    raw
      .filter((_, i) => i % 10 === 0)
      .map(fn)
      .map((x) => Math.round(x))
      .join(" ");
  console.log(
    name,
    raw.length,
    "y",
    print((r) => r.y * 100),
    "dir",
    print((r) => {
      let d = new Vector3(0, 0, 1).applyQuaternion(r.world[1]);
      return Math.atan2(d.x, d.z) / rad;
    }),
  );
}
writeFileSync("assets/clips.json", JSON.stringify(out));
