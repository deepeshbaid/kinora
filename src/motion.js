import { Vector3 as V, Quaternion as Q, Matrix4, Euler } from "three";
import clips from "../assets/clips.json" with { type: "json" };
export const rad = Math.PI / 180;
export const rot = (x = 0, y = 0, z = 0) =>
  new Q().setFromEuler(new Euler(x * rad, y * rad, z * rad, "YXZ"));
export const clamp = (x, l = 0, h = 1) => Math.max(l, Math.min(h, x));
const ease = (t) => t * t * (3 - 2 * t);
export const bind = [
  [0, 0.89, 0],
  [0, 1.002, 0],
  [0, 1.49, 0],
  ...[1, -1].flatMap((s) => [
    [0.088 * s, 0.89, 0],
    [0.079 * s, 0.454, 0.001],
    [0.073 * s, 0.073, -0.003],
    [0.162 * s, 1.392, -0.002],
    [0.217 * s, 1.114, -0.008],
    [0.258 * s, 0.887, 0.014],
  ]),
].map((a) => new V(...a));
export const parents = [-1, 0, 1, 0, 3, 4, 1, 6, 7, 0, 9, 10, 1, 12, 13];
const yAxis = new V(0, 1, 0);
function skeleton(q, y, z = 0) {
  const joints = [],
    matrices = [];
  for (let i = 0; i < 15; i++) {
    const p = parents[i];
    const j =
      i === 0
        ? new V(0, y, z)
        : bind[i].clone().sub(bind[p]).applyQuaternion(q[p]).add(joints[p]);
    joints.push(j);
    const shift = j.clone().sub(bind[i].clone().applyQuaternion(q[i]));
    matrices.push(
      new Matrix4().makeRotationFromQuaternion(q[i]).setPosition(shift),
    );
  }
  const toes = [5, 11].flatMap((i) =>
    [new V(0, -0.05, 0.18), new V(0, -0.066, -0.034)].map((v) =>
      v.applyQuaternion(q[i]).add(joints[i]),
    ),
  );
  const floor = Math.min(...toes.map((p) => p.y));
  return { joints, matrices, q, floor, toes };
}
export function degrees(a, b, c) {
  const u = b.clone().sub(a),
    v = c.clone().sub(b);
  if (Math.min(u.length(), v.length()) < 0.000001) return null;
  return u.angleTo(v) / rad;
}
export const measures = [
  "Knee bend",
  "Elbow bend",
  "Hip angle",
  "Arm elevation",
  "Ankle angle",
];
export function points(pose, metric = 0, left = false) {
  const j = pose.joints,
    k = left ? 3 : 9;
  switch (metric) {
    case 0:
      return [j[k], j[k + 1], j[k + 2]];
    case 1:
      return [j[k + 3], j[k + 4], j[k + 5]];
    case 2:
      return [j[k + 3], j[k], j[k + 1]];
    case 4:
      return [
        j[k + 1],
        j[k + 2],
        new V(0, 0, 0.13).applyQuaternion(pose.q[k + 2]).add(j[k + 2]),
      ];
    case 3:
      return [j[k + 3].clone().multiplyScalar(2).sub(j[k]), j[k + 3], j[k + 4]];
  }
}
export function angle(pose, metric, left) {
  const bend = degrees(...points(pose, metric, left));
  return metric === 4 && bend !== null ? 180 - bend : bend;
}
const cached = new Map();
function take(id) {
  if (!cached.has(id))
    cached.set(
      id,
      clips[id].map((row) => {
        const v = row.map((a) => a / 1e4);
        return {
          y: v[0],
          q: bind.map((_, i) => new Q().fromArray(v, 1 + i * 4).normalize()),
        };
      }),
    );
  return cached.get(id);
}
function motion(clip, t) {
  const frames = take(clip.take);
  const f = clip.a + t * (clip.b - clip.a),
    i = Math.floor(f),
    a = frames[i],
    b = frames[Math.min(frames.length - 1, i + 1)];
  const q = a.q.map((v, j) => v.clone().slerp(b.q[j], f - i));
  const height = a.y + (b.y - a.y) * (f - i);
  const s = skeleton(q, height);
  // Retarget to the atlas' leg length and ground the lowest foot except during flight.
  const air = clip.air ? clip.air(t, height, s) : 0;
  const shift = air - s.floor;
  s.floor = air;
  s.toes.forEach((v) => (v.y += shift));
  s.joints.forEach((v) => (v.y += shift));
  s.matrices.forEach((m) => (m.elements[13] += shift));
  return s;
}
const pushPhases = [
  { at: 0, name: "Lower" },
  { at: 0.46, name: "Bottom" },
  { at: 0.54, name: "Press" },
];
// Push-ups form a closed chain. Anchor the forefeet and hands in world space,
// rotate one rigid plank from the ankles, then solve both arms to the floor.
function pushUp(t) {
  const depth = ease(clamp(Math.min(t, 1 - t) / pushPhases[1].at));
  const bend = (4 + 121 * depth) * rad;
  const roll = 54 + 40 * depth;
  const ball = new V(0, -0.056, 0.113);
  const pivot = new V(bind[5].x, 0.014, -0.79);
  const ankle = pivot.clone().sub(ball.clone().applyQuaternion(rot(roll)));
  const wrist = new V(0.237, 0.047, 0.417);
  const upper = bind[6].distanceTo(bind[7]),
    lower = bind[7].distanceTo(bind[8]);
  const reach2 = upper ** 2 + lower ** 2 + 2 * upper * lower * Math.cos(bend);
  // In profile the shoulder lies on two circles, centred at the ankle and wrist.
  const span = bind[6].clone().sub(bind[5]);
  const radius = Math.hypot(span.y, span.z);
  const offset = wrist.clone().sub(ankle);
  const baseline = Math.hypot(offset.y, offset.z);
  const side = wrist.x - bind[6].x;
  const arc = Math.acos(
    clamp(
      (radius ** 2 + baseline ** 2 + side ** 2 - reach2) /
        (2 * radius * baseline),
      -1,
      1,
    ),
  );
  const tilt =
    (Math.atan2(offset.z, offset.y) - arc - Math.atan2(span.z, span.y)) / rad;
  const plank = rot(tilt);
  const root = bind[0].clone().sub(bind[5]).applyQuaternion(plank).add(ankle);
  const shoulder = span.applyQuaternion(plank).add(ankle);
  const axis = wrist.clone().sub(shoulder).normalize();
  const pole = new V(0.68, 0, -1);
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  const along = (upper ** 2 - lower ** 2 + reach2) / (2 * Math.sqrt(reach2));
  const elbow = shoulder
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, upper ** 2 - along ** 2)));
  const q = bind.map(() => plank);
  const forefeet = [];
  for (const i of [5, 11]) {
    const s = i === 5 ? 1 : -1;
    const align = rot(0, -s * 25);
    q[i] = rot(roll).multiply(align);
    const turn = rot(168).multiply(align);
    const base = bind[i]
      .clone()
      .add(ball.clone().applyQuaternion(align.clone().invert()));
    const contact = pivot.clone();
    contact.x *= s;
    forefeet.push(
      new Matrix4()
        .makeRotationFromQuaternion(turn)
        .setPosition(contact.clone().sub(base.applyQuaternion(turn))),
    );
    const aim = (k, a, b, twist) => {
      const dir = b.clone().sub(a);
      dir.x *= s;
      const from = bind[k + 1].clone().sub(bind[k]).normalize();
      const swing = new Q().setFromUnitVectors(from, dir.normalize());
      return swing.multiply(new Q().setFromAxisAngle(from, s * twist * rad));
    };
    q[i + 1] = aim(i + 1, shoulder, elbow, 28);
    q[i + 2] = aim(i + 2, elbow, wrist, 114);
    q[i + 3] = rot(110, 180);
  }
  const pose = skeleton(q, root.y, root.z);
  pose.forefeet = forefeet;
  pose.toes = forefeet.map((m, index) =>
    bind[index ? 11 : 5]
      .clone()
      .add(new V(index ? -0.076 : 0.076, -0.064, 0.151))
      .applyMatrix4(m),
  );
  pose.floor = 0;
  return pose;
}
// Solve the thigh and shin for a fixed stance. The pole sets the knee direction.
function plant(q, i, target, pole, facing) {
  const axis = target.clone().normalize(),
    distance = target.length();
  const upper = bind[i + 1].clone().sub(bind[i]),
    lower = bind[i + 2].clone().sub(bind[i + 1]);
  const along =
    (upper.lengthSq() - lower.lengthSq() + distance ** 2) / (2 * distance);
  const side = pole.addScaledVector(axis, -axis.dot(pole)).normalize();
  const knee = axis
    .multiplyScalar(along)
    .addScaledVector(
      side,
      Math.sqrt(Math.max(0, upper.lengthSq() - along ** 2)),
    );
  const turn = (from, to) =>
    new Q()
      .setFromUnitVectors(
        from.applyQuaternion(facing).normalize(),
        to.normalize(),
      )
      .multiply(facing);
  q[i] = turn(upper, knee.clone());
  q[i + 1] = turn(lower, target.sub(knee));
  q[i + 2] = facing;
}
function designed(clip, t) {
  if (clip.id === "pushup") return pushUp(t);
  const w = ease(clamp(Math.min(t, 1 - t) * 2.6));
  const q = bind.map(() => rot());
  const arm = (i, a, b = a) => {
    const s = i === 6 ? 1 : -1;
    q[i] = a.multiply(rot(0, 0, -11 * s));
    q[i + 1] = (b === a ? a.clone().multiply(rot(0, 0, 11 * s)) : b).multiply(
      rot(5, 0, -10 * s),
    );
    q[i + 2] = q[i + 1].clone();
  };
  for (const i of [3, 9]) {
    const s = i === 3 ? 1 : -1;
    if (clip.id === "sprint") {
      // Opposite arms and legs. Periodic hip swing with recovery folded at the knee.
      const phase = (t + (s === 1 ? 0.5 : 0)) % 1;
      const track = [
        [0, -73, -5, 1],
        [0.1, -60, -8, 0],
        [0.21, -34, -10, -6],
        [0.27, -21, -2, 0],
        [0.32, -13, 12, 1],
        [0.38, 0, 24, 7],
        [0.45, 18, 28, 36],
        [0.5, 26, 46, 61],
        [0.6, 18, 82, 88],
        [0.71, -1, 109, 106],
        [0.77, -24, 95, 89],
        [0.82, -42, 71, 65],
        [0.88, -62, 36, 34],
        [0.95, -73, 6, 9],
        [1, -73, -5, 1],
      ];
      const k = track.findIndex((row) => row[0] > phase);
      const A = track[k - 1],
        B = track[k],
        f = (phase - A[0]) / (B[0] - A[0]);
      const value = (i) => A[i] + (B[i] - A[i]) * f;
      q[0] = rot(12, 7 * Math.cos(t * 2 * Math.PI));
      q[1] = rot(23, -10 * Math.cos(t * 2 * Math.PI));
      q[2] = rot(6, -3 * Math.cos(t * 2 * Math.PI));
      q[i] = rot(value(1), 0, 3 * s);
      q[i + 1] = rot(value(2), 0, s * 2);
      q[i + 2] = rot(value(3), 0, s * 2);
      const front = Math.cos(phase * 2 * Math.PI);
      const a = 6 + 61 * front;
      arm(i + 3, rot(a, 0, s * 11), rot(a - 86 + 9 * front, -s * 14, 5 * s));
    } else if (clip.id === "squat" || clip.id === "chair") {
      const yoga = clip.id === "chair",
        bend = (yoga ? 76 : 115) * w;
      q[0] = rot(18 * w);
      q[1] = rot((yoga ? 22 : 34) * w);
      q[2] = rot(6 * w);
      q[i] = rot(-bend * 0.72);
      q[i + 1] = rot(bend * 0.28);
      arm(i + 3, rot((yoga ? -150 : -90) * w, 0, s * 7));
    } else if (clip.id === "curl") {
      arm(i + 3, rot(-7, 0, s * 7), rot(-12 - 125 * w, 0, s * 8));
    } else if (clip.id === "raise") {
      arm(i + 3, rot(-6 * w, 0, s * (11 + 81 * w)));
    } else if (clip.id === "mountain") {
      arm(i + 3, rot(0, 0, s * (12 + 159 * w)));
    } else if (clip.id === "warrior") {
      const span = 1.08,
        length = bind[3].distanceTo(bind[4]) + bind[4].distanceTo(bind[5]);
      const back = span / 2 + 0.144 * w,
        height = Math.sqrt(length ** 2 - back ** 2);
      q[2] = rot(0, 70 * w);
      plant(
        q,
        i,
        new V(i === 3 ? span - back : -back, -height, 0),
        new V(1, 0, 0),
        rot(0, i === 3 ? 90 : 7),
      );
      arm(i + 3, rot(0, 0, s * (11 + 79 * w)));
    } else if (clip.id === "tree") {
      if (i === 3) {
        q[i] = rot(-46 * w, 81 * w);
        q[i + 1] = rot(83 * w, 81 * w);
        q[i + 2] = rot(83 * w * w, 81 * w, -48 * w * w);
      } else {
        q[i] = q[i + 1] = rot(0, 0, 4 * w);
      }
      arm(i + 3, rot(0, 0, s * (12 + 139 * w)), rot(0, 0, s * (12 + 194 * w)));
    } else if (["hinge", "row", "fly"].includes(clip.id)) {
      const hinge = clip.id === "hinge",
        depth = hinge ? w : 1;
      q[0] = rot(39 * depth);
      q[1] = q[2] = rot(56 * depth);
      q[i] = rot(-27 * depth);
      q[i + 1] = rot(5 * depth);
      if (clip.id === "fly")
        arm(i + 3, rot(0, 0, s * (9 + 75 * w)), rot(-10, 0, s * (10 + 64 * w)));
      else if (hinge) arm(i + 3, rot(10 * w, 0, s * 9));
      else arm(i + 3, rot(70 * w, 0, s * 12), rot(-12 * w, 0, s * 9));
    } else if (clip.id === "press") {
      arm(i + 3, rot(0, 0, s * (70 + 96 * w)), rot(0, 0, s * (162 + 16 * w)));
    } else if (clip.id === "front") {
      arm(i + 3, rot(-92 * w, 0, s * 6), rot(-6 - 92 * w, 0, s * 6));
    } else if (clip.id === "extend") {
      arm(i + 3, rot(-168, 0, s * 6), rot(-268 + 98 * w, 0, s * 7));
    } else if (clip.id === "wide") {
      q[0] = rot(14 * w);
      q[1] = rot(26 * w);
      q[2] = rot(6 * w);
      plant(
        q,
        i,
        new V(0.215 * s, -(0.788 - 0.292 * w), 0.172 * w),
        new V(s * 0.67, 0, 1),
        rot(0, s * 33),
      );
      arm(i + 3, rot(-15 - 63 * w, 0, s * 8));
    } else if (clip.id === "balance") {
      q[0] = q[1] = q[2] = rot(78 * w);
      if (i === 9) {
        q[i] = q[i + 1] = rot(85 * w);
        q[i + 2] = rot(85 * w * w);
      } else q[i] = q[i + 1] = rot(6 * w, 0, -5 * w);
      arm(i + 3, rot(0, 0, s * (10 + 80 * w)));
    } else if (clip.id === "calf") {
      q[i + 2] = rot(32 * w);
      arm(i + 3, rot(0, 0, s * 10));
    } else if (["drive", "legcurl", "sideleg"].includes(clip.id)) {
      if (i === 9) {
        if (clip.id === "drive") q[i] = rot(-92 * w);
        if (clip.id === "legcurl") {
          q[i] = rot(5 * w);
          q[i + 1] = rot(105 * w);
          q[i + 2] = rot(105 * w * w);
        }
        if (clip.id === "sideleg")
          q[i] = q[i + 1] = q[i + 2] = rot(0, 0, -40 * w);
      } else q[i] = q[i + 1] = rot(0, 0, -(clip.id === "sideleg" ? 9 : 5) * w);
      arm(i + 3, rot(0, 0, s * (11 + 56 * w)));
    } else if (clip.keys) {
      const keys = clip.keys;
      let k = 0;
      while (k < keys.length - 2 && t > keys[k + 1][0]) k++;
      const a = keys[k],
        b = keys[k + 1],
        f = ease(clamp((t - a[0]) / (b[0] - a[0])));
      const turn = (n) => rot(...a[n]).slerp(rot(...b[n]), f);
      q[0] = turn(1);
      q[1] = turn(2);
      q[2] = turn(3);
      const j = i === 3 ? 4 : 8;
      q[i] = turn(j);
      q[i + 1] = turn(j + 1);
      q[i + 2] = rot(
        Math.max(0, a[j + 1][0] + (b[j + 1][0] - a[j + 1][0]) * f) * 0.73,
      );
      arm(i + 3, turn(j + 2), turn(j + 3));
    }
  }
  const a = skeleton(q, 0.89);
  if (clip.id === "sprint")
    return skeleton(
      q,
      Math.max(
        0.89 - a.floor,
        0.877 + 0.048 * Math.cos(4 * Math.PI * (t - 0.075)),
      ),
    );
  if (clip.id === "calf") {
    const ball = new V(0, -0.056, 0.113);
    const shift = ball.clone().sub(ball.clone().applyQuaternion(q[5]));
    const base = skeleton(
      bind.map(() => rot()),
      0.883,
    );
    const pose = skeleton(q, 0.883 + shift.y, shift.z);
    pose.forefeet = [base.matrices[5], base.matrices[11]];
    pose.toes[0] = base.toes[0];
    pose.toes[2] = base.toes[2];
    pose.floor = 0;
    return pose;
  }
  if (clip.keys) return skeleton(q, 0.89 - a.floor);
  const support = clip.id === "tree" ? 11 : 5;
  const anchor = a.joints[support];
  const z = clip.id === "warrior" || clip.id === "wide" ? 0 : -0.003;
  const pose = skeleton(q, 0.89 - a.floor, z - anchor.z);
  // Translate the entire rig, including the skin, over the planted leg.
  const x =
    clip.id === "warrior"
      ? 0.628 - anchor.x
      : clip.id === "wide"
        ? 0
        : bind[support].x - anchor.x;
  for (const v of [...pose.joints, ...pose.toes]) v.x += x;
  for (const m of pose.matrices) m.elements[12] += x;
  return pose;
}
const sports = "Sport",
  yoga = "Yoga",
  gym = "Fitness";
const recorded = (id, name, cat, take, a, b, yaw, start, metric, cue, air) => ({
  id,
  name,
  cat,
  type: sports,
  take,
  a,
  b,
  duration: (b - a) / 30,
  yaw,
  start,
  metric,
  cue,
  air,
});
const custom = (id, name, type, cat, yaw, metric, cue, keys) => ({
  id,
  name,
  cat,
  type,
  yaw,
  metric,
  cue,
  keys,
  duration: keys ? 2.4 : type === yoga ? 5 : 3,
  start: keys ? 0.6 : 0.5,
});
// Absolute segment rotations for illustrative actions, ordered by normalized phase.
const bowl = [
  [0, [2], [6], [0], [-25], [8], [-10], [-27], [11], [44], [8], [-10]],
  [
    0.31,
    [3, -19],
    [1, -33],
    [0],
    [-69],
    [12],
    [-137],
    [-160],
    [2],
    [12],
    [55],
    [26],
  ],
  [
    0.48,
    [7, -15],
    [1, -27],
    [-3],
    [-39],
    [-8],
    [-163],
    [-154],
    [14],
    [48],
    [115],
    [117],
  ],
  [
    0.63,
    [10],
    [15, 4, -13],
    [0],
    [-22],
    [-16],
    [9],
    [-60],
    [23],
    [52],
    [182],
    [183],
  ],
  [
    0.76,
    [13, 13],
    [44, 22, -11],
    [18],
    [-12],
    [16],
    [42],
    [-6],
    [41],
    [72],
    [264],
    [262],
  ],
  [1, [10], [19, 38], [9], [16], [49], [22], [-19], [-26], [15], [-20], [-63]],
];
const serve = [
  [
    0,
    [2, -23],
    [10, -29],
    [2],
    [-7],
    [10],
    [-41],
    [-61],
    [8],
    [12],
    [-20],
    [-52],
  ],
  [
    0.38,
    [0, -42],
    [-22, -44, 6],
    [-21],
    [-46],
    [20],
    [-166],
    [-169],
    [-26, -18],
    [28],
    [19, 0, -94],
    [94, 0, -124],
  ],
  [
    0.54,
    [0, -25],
    [-17, -14, -7],
    [-24],
    [-16],
    [1],
    [-106],
    [-137],
    [-7],
    [18],
    [158],
    [65],
  ],
  [
    0.64,
    [9, 5],
    [13, 17, -14],
    [-18],
    [2],
    [5],
    [15],
    [-85],
    [19],
    [29],
    [190],
    [196],
  ],
  [
    0.79,
    [12, 29],
    [45, 42, -13],
    [14],
    [-15],
    [12],
    [45],
    [-73],
    [46],
    [84],
    [-73, -29],
    [-101, -47],
  ],
  [1, [8, 5], [18, 23], [8], [-12], [12], [25], [-13], [4], [43], [-15], [-62]],
];
export const library = [
  {
    ...custom(
      "sprint",
      "Sprint",
      sports,
      "Athletics",
      -68,
      0,
      "Watch the opposite arm and leg drive forward. Select a joint to follow its angle through the stride.",
    ),
    duration: 0.65,
    start: 0.024,
  },
  recorded(
    "run",
    "Running",
    "Athletics",
    "09_01",
    0,
    21,
    -70,
    0.34,
    0,
    "Follow the trailing heel as the knee folds, then watch the lower leg swing forward.",
    (t, h, s) => clamp(s.floor - 0.075, 0, 0.12),
  ),
  custom(
    "bowl",
    "Fast bowling",
    sports,
    "Cricket",
    -51,
    1,
    "Track the bowling arm through its overhead arc. This is an illustrative action without ball tracking.",
    bowl,
  ),
  recorded(
    "kick",
    "Football kick",
    "Football",
    "10_03",
    2,
    66,
    -57,
    0.55,
    0,
    "Compare the planted leg with the kicking leg. Scrub slowly through the swing.",
  ),
  recorded(
    "shot",
    "Jump shot",
    "Basketball",
    "124_05",
    68,
    129,
    -18,
    0.56,
    1,
    "Notice when the shooting arm straightens relative to the jump.",
    (t, h) => clamp(h - 1.015, 0, 0.38),
  ),
  custom(
    "squat",
    "Squat",
    gym,
    "Lower body",
    -68,
    0,
    "Track the knee and hip together on the way down. Compare the two sides at the bottom.",
  ),
  custom(
    "warrior",
    "Warrior II",
    yoga,
    "Virabhadrasana II",
    12,
    0,
    "Follow the bend in the front knee while the arms reach in opposite directions.",
  ),
  custom(
    "serve",
    "Tennis serve",
    sports,
    "Tennis",
    -31,
    1,
    "Compare the bend in the hitting elbow with the overhead arc in fast bowling.",
    serve,
  ),
  recorded(
    "pitch",
    "Baseball pitch",
    "Baseball",
    "124_01",
    46,
    139,
    5,
    0.64,
    1,
    "Watch the torso turn as the throwing arm moves from a bend toward extension.",
  ),
  recorded(
    "jump",
    "Broad jump",
    "Athletics",
    "124_11",
    22,
    65,
    -73,
    0.71,
    0,
    "Compare the knee bend before takeoff with the bend on landing.",
    (t, h) => clamp(h - 1.01, 0, 0.4),
  ),
  recorded(
    "swing",
    "Bat swing",
    "Baseball",
    "124_07",
    92,
    144,
    12,
    0.55,
    3,
    "Rotate to see how the arms cross the body as the torso turns.",
  ),
  recorded(
    "walk",
    "Walking",
    "Gait",
    "07_01",
    12,
    48,
    -64,
    0.44,
    2,
    "Compare this stride with running. Watch how far the trailing knee bends.",
  ),
  custom(
    "tree",
    "Tree pose",
    yoga,
    "Vrikshasana",
    14,
    0,
    "Watch the lifted leg turn out as the hands reach overhead.",
  ),
  custom(
    "chair",
    "Chair pose",
    yoga,
    "Utkatasana",
    -60,
    2,
    "Compare the angle between the trunk and thigh with the squat.",
  ),
  custom(
    "mountain",
    "Upward salute",
    yoga,
    "Urdhva Hastasana",
    6,
    3,
    "Watch both arms rise from the sides to an overhead reach.",
  ),
  custom(
    "curl",
    "Biceps curl",
    gym,
    "Upper body",
    -60,
    1,
    "Watch the forearm pivot around the elbow while the upper arm stays nearly still.",
  ),
  custom(
    "raise",
    "Lateral raise",
    gym,
    "Upper body",
    16,
    3,
    "Observe arm elevation from the front. Rotate to see how a side view hides the arc.",
  ),
  {
    ...custom(
      "pushup",
      "Push-up",
      gym,
      "Chest & arms",
      -79,
      1,
      "Track the elbow as it bends back and out. The chest and hips move together while the hands stay planted.",
    ),
    start: 0,
    phases: pushPhases,
  },
  custom(
    "hinge",
    "Hip hinge",
    gym,
    "Hips & legs",
    -72,
    2,
    "Compare with a squat. The trunk tips farther forward and the knees bend less.",
  ),
  custom(
    "row",
    "Bent-over row",
    gym,
    "Back & arms",
    -50,
    1,
    "Follow the elbow behind the ribs as the wrist rises toward the torso.",
  ),
  custom(
    "press",
    "Overhead press",
    gym,
    "Shoulders",
    16,
    1,
    "As the arms reach overhead, the elbows open. Watch the two paths from the front.",
  ),
  custom(
    "wide",
    "Wide squat",
    gym,
    "Lower body",
    -27,
    0,
    "Rotate to the front and compare the outward path of both knees with the narrower squat.",
  ),
  custom(
    "drive",
    "Knee drive",
    gym,
    "Hips & balance",
    -59,
    2,
    "The right thigh rises while the standing leg stays long. Follow the right hip angle.",
  ),
  custom(
    "legcurl",
    "Standing leg curl",
    gym,
    "Back of thigh",
    -68,
    0,
    "Follow the right heel up behind the hip while the thigh stays in place.",
  ),
  custom(
    "sideleg",
    "Side leg lift",
    gym,
    "Outer hip",
    -12,
    2,
    "From the front, track the right ankle out and back. Watch the level of the shoulders.",
  ),
  custom(
    "fly",
    "Reverse fly",
    gym,
    "Upper back",
    -29,
    3,
    "With the trunk tipped forward, both elbows move out to the sides.",
  ),
  custom(
    "front",
    "Front raise",
    gym,
    "Shoulders",
    -52,
    3,
    "Compare with a lateral raise. A similar elevation can follow a different path.",
  ),
  custom(
    "extend",
    "Triceps extension",
    gym,
    "Upper arms",
    -63,
    1,
    "Watch the elbows open while the upper arms stay near the ears.",
  ),
  custom(
    "calf",
    "Calf raise",
    gym,
    "Lower legs",
    -63,
    4,
    "Watch the angle between the shin and the foot widen as the heels lift. The toes stay planted.",
  ),
  custom(
    "balance",
    "Warrior III",
    yoga,
    "Virabhadrasana III",
    -66,
    2,
    "Switch to the left hip. Follow the trunk as it tilts forward and the right leg reaches back.",
  ),
];
export const byId = (id) => library.find((m) => m.id === id);
export const sample = (clip, t) =>
  clip.take ? motion(clip, clamp(t)) : designed(clip, clamp(t));
export const series = (clip, m, left, count = 81) =>
  Array.from({ length: count }, (_, i) =>
    angle(sample(clip, i / (count - 1)), m, left),
  );
export const viewAngle = (triplet, camera) =>
  degrees(
    ...triplet.map((v) => {
      const a = v.clone().applyMatrix4(camera.matrixWorldInverse);
      a.z = 0;
      return a;
    }),
  );
export function describe(m, t) {
  if (m.phases) return m.phases.findLast((p) => p.at <= t)?.name;
  if (m.id === "sprint" || m.id === "run" || m.id === "walk")
    return ["First step", "Mid-stride", "Second step", "Recovery"][
      Math.min(3, Math.floor(t * 4))
    ];
  if (!m.take && !m.keys)
    return t < 0.38 ? "Entry" : t < 0.62 ? "Hold" : "Return";
  return t < 0.35 ? "Preparation" : t < 0.68 ? "Action" : "Follow-through";
}
