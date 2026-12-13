import { parts } from "./read.js";
import { MeshoptSimplifier as opt } from "meshoptimizer";
import { writeFileSync } from "node:fs";
import { Box3 } from "three";
await opt.ready;
// Assign limb segments by structure and use a soft transition for muscles across a joint.
function bind(m) {
  const b = new Box3().setFromObject(m),
    u = m.userData;
  const mid = (v) => (b.max[v] + b.min[v]) * 0.5;
  const n = u.name.toLowerCase(),
    bone = u.layer === "skeleton",
    h = mid("y"),
    s = u.side === "right" ? 9 : 3;
  const rigid = (i) => () => [i, i, 0];
  const seg =
    (arr, axis = 1) =>
    (...xyz) => {
      const v = Math.abs(xyz[axis]);
      let i = arr[0];
      for (let j = 1; j < arr.length; j += 3) {
        const [a, b, k] = arr.slice(j, j + 3);
        if (v <= a) return [i, i, 0];
        if (v < b) {
          let w = (v - a) / (b - a);
          return [i, k, w * w * (3 - 2 * w)];
        }
        i = k;
      }
      return [i, i, 0];
    };
  if (/hip bone|sacrum|coccyx/.test(n)) return rigid(0);
  if (/scapula|clavicle|sternum|rib |costal/.test(n)) return rigid(1);
  if (/humerus/.test(n)) return rigid(s + 3);
  if (/^\w+ (ulna|radius)$/.test(n)) return rigid(s + 4);
  if (/(left|right) (femur|patella)$/.test(n)) return rigid(s);
  if (/(left|right) (tibia|fibula)$/.test(n)) return rigid(s + 1);
  if (bone) {
    if (h < 0.25) return rigid(s + 2);
    if (h < 1.03 && Math.abs(mid("x")) > 0.18) return rigid(s + 5);
    return rigid(h > 1.49 ? 2 : h < 1 ? 0 : 1);
  }
  if (
    /deltoid|teres (major|minor)|pectoralis|infraspinatus|supraspinatus|subscapularis|latissimus/.test(
      n,
    )
  )
    return seg([1, 0.125, 0.202, s + 3], 0);
  if (/gluteus|psoas|iliacus|fasciae latae/.test(n))
    return seg([s, 0.806, 0.977, 0]);
  if (/biceps brachii|triceps brachii|brachialis|coracobrachialis/.test(n))
    return seg([s + 4, 1.07, 1.165, s + 3, 1.35, 1.438, 1]);
  if (
    (Math.abs(mid("x")) > 0.172 && h > 0.6 && h < 1.27) ||
    /carpi|hand|pollicis|brachioradialis|anconeus|supinator|pronator/.test(n)
  )
    return seg([s + 5, 0.86, 0.923, s + 4, 1.069, 1.15, s + 3]);
  if (
    h < 0.81 ||
    /femoris|sartorius|gracilis|adductor|semimembranosus|semitendinosus|pectineus|vastus/.test(
      n,
    )
  )
    return seg([s + 2, 0.049, 0.13, s + 1, 0.395, 0.517, s, 0.84, 0.986, 0]);
  return seg([0, 0.9, 1.19, 1, 1.435, 1.556, 2]);
}
const all = await parts();
const data = [],
  atlas = [];
for (const isBone of [true, false]) {
  const idx = [],
    verts = [];
  for (const m of all.filter(
    (m) => (m.userData.layer === "skeleton") === isBone,
  )) {
    const g = m.geometry,
      { position: p, normal: n, color: c } = g.attributes;
    const count = g.index.count;
    const [tri] = opt.simplify(
      new Uint32Array(g.index.array),
      Float32Array.from(
        { length: p.count * 3 },
        (_, i) => p.getComponent(Math.floor(i / 3), i % 3) * 0.0001,
      ),
      3,
      Math.max(3, Math.floor((count * (isBone ? 0.21 : 0.29)) / 3) * 3),
      0.028,
    );
    const map = new Map(),
      rig = bind(m);
    const uid = atlas.push([
      m.userData.name,
      m.userData.layer,
      m.userData.tissue || "muscle",
      isBone ? 0 : 1,
    ]);
    for (const i of tri) {
      if (!map.has(i)) {
        const j = verts.length / 16;
        map.set(i, j);
        const a = p.getX(i),
          b = p.getY(i),
          z = p.getZ(i);
        const [f, k, w] = rig(a * 0.0001, b * 0.0001, z * 0.0001);
        verts.push(
          a & 255,
          a >> 8,
          b & 255,
          b >> 8,
          z & 255,
          z >> 8,
          ...[n.getX(i), n.getY(i), n.getZ(i)].map((x) => Math.round(127 * x)),
          f,
          k,
          Math.round(w * 255),
          ...[c.getX(i), c.getY(i), c.getZ(i)].map((x) => Math.round(255 * x)),
          uid & 255,
        );
      }
      idx.push(map.get(i));
    }
    atlas[uid - 1].push(verts.length / 16);
  }
  console.log(isBone, verts.length / 16, idx.length / 3);
  data.push(
    Buffer.from(new Uint32Array([verts.length / 16, idx.length]).buffer),
    Buffer.from(verts),
    Buffer.from(new Uint32Array(idx).buffer),
  );
}
writeFileSync("assets/body.bin", Buffer.concat(data));
writeFileSync("assets/atlas.json", JSON.stringify(atlas));
