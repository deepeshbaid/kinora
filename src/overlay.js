import { checks } from "./form.js";
import { alignTime, colors, states, describeGap, summary } from "./reps.js";

const cyan = "#70ddff";
const violet = "#ceaaff";
const rad = Math.PI / 180;
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const joint = (key) => {
  const chain = checks[key][1];
  return chain.length === 3 ? chain[1] : key === "trunk" ? 3 : 0;
};

// An angular guide, anchored to the measured segment. Pick the closest
// rotation in image space so a mirrored front camera also mirrors the arc.
export function guide(points, row) {
  const ids = checks[row.key][1];
  const [a, b, c] = ids.map((i) => points[i]);
  const pivot = points[joint(row.key)];
  const tip = c || (row.key === "trunk" ? a : b);
  const base = c
    ? Math.atan2(b.y - a.y, b.x - a.x)
    : row.key === "trunk"
      ? -Math.PI / 2
      : Math.PI / 2;
  const from = Math.atan2(tip.y - pivot.y, tip.x - pivot.x);
  const sign = Math.sin(from - base) < 0 ? -1 : 1;
  const angle = Math.atan2(Math.sin(from - base), Math.cos(from - base));
  const to = from + sign * row.center * rad - angle;
  return {
    pivot,
    tip,
    from,
    to,
    length: Math.hypot(tip.x - pivot.x, tip.y - pivot.y),
  };
}

function line(ctx, a, b, color, width) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function circle(ctx, p, r, fill, stroke, width) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, 2 * Math.PI);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = width;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}
function box(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

export function drawPose(
  ctx,
  points,
  rows,
  focus = 0,
  showTarget = false,
  label = true,
  ghost,
) {
  const { width: w, height: h } = ctx.canvas;
  const u = Math.min(w, h) / 360;
  ctx.save();
  ctx.lineCap = "round";
  for (const [i, j] of [
    [0, 1],
    [1, 2],
    [0, 3],
    [3, 4],
    [4, 5],
  ]) {
    if (!points[i] || !points[j]) continue;
    line(ctx, points[i], points[j], "#071016aa", 5 * u);
    line(ctx, points[i], points[j], "#e9f0ffdd", 2 * u);
  }
  for (const p of points)
    if (p) circle(ctx, p, 3 * u, "#ecf2fc", "#0a0f16", 1.5 * u);
  const main = rows[focus];
  const color = colors[main.level] || "#cbd5e1";
  const { pivot, tip, from, to, length } = guide(points, main);
  if (ghost) {
    const other = guide(ghost.points, main);
    const scale = length / other.length;
    const pts = ghost.points.map(
      (p) =>
        p && {
          x: pivot.x + (p.x - other.pivot.x) * scale,
          y: pivot.y + (p.y - other.pivot.y) * scale,
        },
    );
    for (const [i, j] of [
      [0, 1],
      [1, 2],
      [0, 3],
      [3, 4],
      [4, 5],
    ]) {
      if (!pts[i] || !pts[j]) continue;
      line(ctx, pts[i], pts[j], "#170e29a0", 5 * u);
      line(ctx, pts[i], pts[j], violet, 2 * u);
    }
    for (const p of pts)
      if (p) circle(ctx, p, 3 * u, "#201628", violet, 1.5 * u);
  }
  line(ctx, pivot, tip, color, 3 * u);
  if (showTarget) {
    const finish = {
      x: pivot.x + Math.cos(to) * length,
      y: pivot.y + Math.sin(to) * length,
    };
    const radius = length * 0.73;
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.arc(pivot.x, pivot.y, radius, from, to, to < from);
    ctx.closePath();
    ctx.fillStyle = "#70ddff38";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, radius, from, to, to < from);
    ctx.strokeStyle = cyan;
    ctx.lineWidth = 2 * u;
    ctx.stroke();
    ctx.setLineDash([5 * u, 4 * u]);
    line(ctx, pivot, finish, cyan, 2.5 * u);
    ctx.setLineDash([]);
    circle(ctx, finish, 4 * u, "#111b25", cyan, 2 * u);
  }
  rows.forEach((r, i) => {
    const p = points[joint(r.key)];
    if (i !== focus && p !== pivot)
      circle(ctx, p, 4 * u, colors[r.level] || "#e5efff", "#111821", 1.6 * u);
  });
  circle(ctx, pivot, 13 * u, color + "30", color, 1.3 * u);
  circle(ctx, pivot, 6 * u, color, "#101720", 1.7 * u);
  if (label && main.current != null) {
    const dir = pivot.x > w / 2 ? -1 : 1;
    const size = 17 * u;
    const title = checks[main.key][0];
    const value = main.current + "°";
    ctx.font = "bold " + size + "px system-ui";
    const bw = Math.max(88 * u, ctx.measureText(value).width + 20 * u);
    const bh = 45 * u;
    const x = clamp(
      pivot.x + (dir > 0 ? 86 * u : -86 * u - bw),
      5 * u,
      w - bw - 5 * u,
    );
    const y = clamp(pivot.y - 72 * u, 46 * u, h - bh - 6 * u);
    const end = { x: x + (dir > 0 ? 0 : bw), y: y + bh * 0.55 };
    line(ctx, pivot, end, "#091018aa", 3.7 * u);
    line(ctx, pivot, end, color, 1.3 * u);
    box(ctx, x, y, bw, bh, 8 * u, "#071018f2");
    ctx.fillStyle = color;
    ctx.fillText(value, x + 9 * u, y + 36 * u);
    ctx.fillStyle = "#f1f5fa";
    ctx.font = "600 " + 11 * u + "px system-ui";
    ctx.fillText(title, x + 9 * u, y + 15 * u);
  }
  ctx.restore();
}

export function poseFrame(
  canvas,
  frame,
  index,
  image,
  target,
  label = true,
  ghost,
) {
  const { w, h } = frame;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext("2d");
  if (image) ctx.drawImage(image, 0, 0, w, h);
  else {
    const bg = ctx.createRadialGradient(
      w / 2,
      h / 2,
      0,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.7,
    );
    bg.addColorStop(0, "#263541");
    bg.addColorStop(1, "#0b1018");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#b2d9fd22";
    const step = Math.min(w, h) / 18;
    for (let x = 0; x < w; x += step)
      for (let y = 0; y < h; y += step) ctx.fillRect(x, y, 1.5, 1.5);
  }
  drawPose(ctx, frame.points, frame.rows, index, target, label, ghost);
}

export function drawTrace(canvas, rep, index, time, other) {
  const ctx = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  const { frames, peak } = rep;
  const start = frames[0].time,
    duration = frames.at(-1).time - start || 1;
  const x = (t) => 10 + ((w - 20) * (t - start)) / duration;
  const y = (deg) => h - 10 - ((h - 20) * deg) / 180;
  ctx.clearRect(0, 0, w, h);
  const path = frames.map((f) => ({
    x: x(f.time),
    y: y(f.rows[index].current),
  }));
  ctx.beginPath();
  for (const f of frames) ctx.lineTo(x(f.time), y(f.rows[index].range[1]));
  for (let i = frames.length - 1; i >= 0; i--)
    ctx.lineTo(x(frames[i].time), y(frames[i].rows[index].range[0]));
  ctx.closePath();
  ctx.fillStyle = "#70ddff25";
  ctx.fill();
  for (const f of frames) {
    if (f === frames[0]) ctx.beginPath();
    ctx.lineTo(x(f.time), y(f.rows[index].center));
  }
  ctx.setLineDash([8, 7]);
  ctx.strokeStyle = cyan;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);
  if (other) {
    ctx.beginPath();
    for (const f of other.frames)
      ctx.lineTo(x(alignTime(other, rep, f.time)), y(f.rows[index].current));
    ctx.strokeStyle = violet;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  for (let i = 1; i < path.length; i++)
    line(
      ctx,
      path[i - 1],
      path[i],
      index ? colors[frames[i].rows[index].level] : "#edf3fc",
      4,
    );
  const key = index ? rep.issue : peak;
  if (key)
    circle(
      ctx,
      { x: x(key.time), y: y(key.rows[index].current) },
      8,
      colors[key.rows[index].level],
      "#10141a",
      2,
    );
  line(ctx, { x: x(time), y: 1 }, { x: x(time), y: h }, "#ffffffaa", 2);
}

// In joints-only mode no camera pixels are drawn to either canvas.
function sheet(height, credit) {
  const out = document.createElement("canvas");
  out.width = 1080;
  out.height = height;
  const ctx = out.getContext("2d");
  const label = (s, x, y, size, fill = "#f3f5f9", weight = 700, max = 960) => {
    ctx.fillStyle = fill;
    ctx.font = weight + " " + size + "px Jakarta, system-ui";
    ctx.fillText(s, x, y, max);
  };
  ctx.fillStyle = "#10151c";
  ctx.fillRect(0, 0, 1080, height);
  label(
    "2D comparison only. Never force an angle to match a target.",
    52,
    height - 140,
    26,
    "#ced6e2",
    500,
  );
  if (credit) {
    label(
      "Adapted Écorché by Charleeh · BodyParts3D / Z-Anatomy · CC BY-SA 4.0",
      52,
      height - 85,
      23,
      "#a6b1c2",
      500,
    );
    label(
      "github.com/deepeshbaid/kinora/blob/main/assets/ATTRIBUTION.md",
      52,
      height - 45,
      22,
      "#a6b1c2",
      500,
    );
  } else
    label("deepeshbaid.github.io/kinora", 52, height - 66, 25, "#a6b1c2", 600);
  return { out, ctx, label };
}

export function exportCard(m, rep, moment, withPhoto, demo) {
  const { out, ctx, label } = sheet(1350, demo && withPhoto);
  const row = moment.rows[moment.index],
    color = colors[row.level];
  label("Kinora   /   FORM REPLAY", 52, 75, 31, "#bffa67", 800);
  label("REP " + String(rep.number).padStart(2, "0"), 888, 75, 30);
  label(m.clip.name + "   ·   " + checks[row.key][0], 52, 150, 52);
  box(ctx, 52, 192, 976, 730, 28, "#090e14");
  const frame = document.createElement("canvas");
  poseFrame(frame, moment, moment.index, withPhoto && moment.image, true);
  const s = Math.min(976 / frame.width, 730 / frame.height);
  ctx.drawImage(
    frame,
    540 - (frame.width * s) / 2,
    557 - (frame.height * s) / 2,
    frame.width * s,
    frame.height * s,
  );
  label(states[row.level] + "   /   " + describeGap(row), 52, 993, 40, color);
  label(row.current + "° measured", 52, 1062, 38);
  label(row.center + "° target", 535, 1062, 38, cyan);
  label(
    "Range " +
      row.range.join("–") +
      "°   ·   " +
      (moment.index ? "During movement" : "At " + m.peak) +
      "   ·   " +
      (demo ? "Illustrated demo" : moment.side + " side"),
    52,
    1127,
    30,
    "#b5c4d2",
    600,
  );
  return out;
}

export function exportSet(m, reps, withPhoto, demo) {
  const { out, ctx, label } = sheet(
    420 + Math.ceil(reps.length / 2) * 610,
    demo && withPhoto,
  );
  const flagged = reps.filter((r) => summary(r).row.level).length;
  label("Kinora   /   SET HIGHLIGHTS", 52, 70, 30, "#bffa67", 800);
  label(m.clip.name, 52, 144, 52);
  label(
    reps.length +
      " recent reps   ·   " +
      flagged +
      " flagged   ·   " +
      (demo ? "Illustrated demo" : "Camera estimates"),
    52,
    202,
    30,
    "#bfccdb",
  );
  const frame = document.createElement("canvas");
  reps.forEach((rep, i) => {
    const { row, label: name, color, status } = summary(rep);
    const x = 52 + 500 * (i % 2),
      y = 238 + Math.floor(i / 2) * 610;
    box(ctx, x, y, 476, 585, 20, "#1a222c");
    label("Rep " + rep.number, x + 20, y + 48, 30);
    label(status, x + 190, y + 48, 26, color);
    poseFrame(
      frame,
      rep.focus,
      rep.focus.index,
      withPhoto && rep.focus.image,
      true,
    );
    const s = Math.min(436 / frame.width, 360 / frame.height);
    ctx.drawImage(
      frame,
      x + 238 - (frame.width * s) / 2,
      y + 260 - (frame.height * s) / 2,
      frame.width * s,
      frame.height * s,
    );
    label(name + "   " + row.current + "°", x + 20, y + 486, 32, color);
    label(
      "Target " + row.center + "°   ·   " + row.range.join("–") + "° range",
      x + 20,
      y + 545,
      25,
      cyan,
      600,
      436,
    );
  });
  return out;
}
