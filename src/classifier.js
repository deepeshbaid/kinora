import { library, byId, sample, angle } from "./motion.js";
// Different capture trials from the same subjects. Training labels only live in templates.
export const challenges = [
  ["run", "09_02", 0, 22],
  ["walk", "07_03", 18, 55],
  ["kick", "10_05", 47, 104],
  ["shot", "124_03", 80, 148],
  ["pitch", "124_02", 47, 125],
  ["run", "09_05", 4, 26],
  ["walk", "07_05", 22, 60],
  ["kick", "10_01", 135, 192],
].map(([id, take, a, b]) => ({
  ...byId(id),
  take,
  a,
  b,
  duration: (b - a) / 30,
}));
const features = (m) =>
  Array.from({ length: 32 }, (_, i) => {
    const p = sample(m, i / 31);
    return [0, 1, 2, 3].flatMap((j) => [angle(p, j, false), angle(p, j, true)]);
  });
export function distance(a, b) {
  const costs = Array.from({ length: a.length + 1 }, () =>
    new Array(b.length + 1).fill(Infinity),
  );
  costs[0][0] = 0;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const loss =
        a[i - 1].reduce((v, x, k) => v + (x - b[j - 1][k]) ** 2, 0) /
        a[0].length;
      costs[i][j] =
        loss + Math.min(costs[i - 1][j], costs[i][j - 1], costs[i - 1][j - 1]);
    }
  return Math.sqrt(costs[a.length][b.length] / Math.max(a.length, b.length));
}
const templates = library
  .filter((m) => ["run", "kick", "walk", "shot", "pitch"].includes(m.id))
  .map((m) => ({ name: m.name, values: features(m) }));
export function predict(m) {
  const v = features(m);
  return templates
    .map(({ name, values }) => ({ name, cost: distance(v, values) }))
    .sort((a, b) => a.cost - b.cost);
}
