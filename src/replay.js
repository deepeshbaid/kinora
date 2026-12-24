import { checks } from "./form.js";
import {
  alignTime,
  frameAt,
  colors,
  cueFor,
  describeGap,
  gap,
  historyLimit,
  states,
  summary,
} from "./reps.js";
import { drawTrace, exportCard, exportSet, poseFrame } from "./overlay.js";

export const replayHTML = `
<section id="review" hidden aria-label="Form replay">
  <div class="rp-top row spaced">
    <button id="rpBack"><i data-i="ArrowLeft"></i>Form check</button>
    <span id="rpSet"></span>
    <button id="rpClear" title="Delete this set from memory"><i data-i="Trash2"></i>Clear set</button>
  </div>
  <div class="rp-layout">
    <div class="rp-view">
      <div class="fc-stage">
        <canvas id="rpImage" aria-label="Rep still with the measured angle and a dashed cyan reference"></canvas>
        <span class="fc-tag" id="rpSource"></span>
        <span class="fc-tag fc-count" id="rpClock"></span>
        <span class="fc-tag" id="rpGhostAngle" hidden></span>
      </div>
      <div class="rp-chart">
        <div class="row spaced"><b id="rpTraceTitle"></b><span>┄ Target range</span></div>
        <canvas id="rpTrace" width="860" height="126" aria-hidden="true"></canvas>
        <input type="range" id="rpSeek" min="0" step="1" aria-label="Scrub joint replay">
      </div>
      <div class="rp-keys">
        <button id="rpPlay"><i data-i="Play"></i><span>Play joints</span></button>
        <button id="rpTurn">Turn</button>
        <button id="rpIssue">Check</button>
        <button id="rpGhost" aria-pressed="false" hidden></button>
      </div>
    </div>
    <section class="rp-card">
      <div class="row spaced"><b class="eyebrow" id="rpName"></b><span id="rpState"></span></div>
      <h3 id="rpFinding"></h3>
      <div class="rp-readings">
        <div><b id="rpAngle"></b><small id="rpLabel"></small></div>
        <div><b id="rpGoal"></b><small id="rpRange"></small></div>
      </div>
      <p id="rpTip"></p>
      <div class="row spaced rp-caption"><b>Set highlights</b><small id="rpCount"></small></div>
      <div id="rpStrip" aria-label="Choose a rep"></div>
      <div id="rpCompare"></div>
      <div class="rp-export">
        <label id="rpMask"><input id="rpPrivate" type="checkbox">Joints only</label>
        <button class="accent" id="rpSave"><i data-i="Download"></i>Save PNG</button>
        <button id="rpSaveSet">Save set</button>
      </div>
      <small id="rpDownload" role="status"></small>
    </section>
  </div>
  <p class="fc-privacy">Drag the chart to replay joint positions. Cyan shows the reference angle. The main target applies at the turn. Overlay aligns another rep at the same joint and syncs the turns. Smoothed 2D estimates depend on the camera view. Never force a target. The last ${historyLimit} reps stay in memory until you close the checker or start a new set.</p>
</section>`;

const $ = (id) => document.getElementById(id);
const put = (id, value) => {
  if ($(id).textContent !== value) $(id).textContent = value;
};
const seconds = (ms) => (ms / 1000).toFixed(2) + " s";
const current = (moment) => moment.rows[moment.index];

export function replayPanel({ journal, back, clear }) {
  let rep,
    selected,
    movement,
    demo,
    raf,
    playing = false,
    shown,
    other,
    overlay = false;
  const seek = $("rpSeek");
  function pause() {
    cancelAnimationFrame(raf);
    playing = false;
    $("rpPlay").setAttribute("aria-pressed", "false");
    $("rpPlay").querySelector("span").textContent = "Play joints";
  }
  function draw(frame) {
    shown = frame;
    const i = selected.index,
      row = frame.rows[i],
      still = frame === selected;
    const image = still && !$("rpPrivate").checked && frame.image;
    const compare = overlay && other;
    const ghost = compare && frameAt(other, alignTime(rep, other, frame.time));
    $("rpGhostAngle").hidden = !compare;
    if (ghost)
      put(
        "rpGhostAngle",
        "Rep " + other.number + " · " + ghost.rows[i].current + "°",
      );
    poseFrame($("rpImage"), frame, i, image, still || !!i, true, ghost);
    const time = frame.time - rep.frames[0].time;
    put("rpClock", seconds(time));
    put(
      "rpSource",
      (demo ? "Demo" : "Camera") +
        " · " +
        (still ? (image ? "Still" : "Joints") : "Joint replay"),
    );
    seek.value = Math.round(time);
    seek.setAttribute(
      "aria-valuetext",
      seconds(time) + " · " + row.current + "°",
    );
    put("rpTraceTitle", checks[row.key][0] + " · " + row.current + "°");
    drawTrace($("rpTrace"), rep, i, frame.time, compare);
    $("rpSave").disabled = !still;
    for (const [id, key] of [
      ["rpTurn", rep.peak],
      ["rpIssue", rep.issue],
    ])
      $(id).setAttribute("aria-pressed", still && key === selected);
    put(
      "rpDownload",
      still
        ? compare
          ? "Saves this rep and its guide without the overlay."
          : image
            ? "Includes this still and angle guide."
            : "Saves the joint diagram without a photo."
        : "Tap a highlighted moment to save its image.",
    );
  }
  function scrub(t) {
    draw(frameAt(rep, t));
  }
  function select(moment) {
    pause();
    selected = moment;
    const row = current(moment);
    const at = moment.index ? "mid-rep" : "at the " + movement.peak;
    $("review").style.setProperty("--finding", colors[row.level]);
    put("rpName", movement.clip.name + " · Rep " + rep.number);
    put("rpState", states[row.level]);
    put("rpFinding", (gap(row) ? describeGap(row) : "In range") + " " + at);
    put("rpAngle", row.current + "°");
    put("rpLabel", checks[row.key][0]);
    put("rpGoal", row.center + "°");
    put("rpRange", "Target · " + row.range.join("–") + "°");
    put("rpTip", cueFor(row));
    draw(moment);
  }
  function choose(item) {
    rep = item;
    seek.max = Math.round(rep.frames.at(-1).time - rep.frames[0].time);
    $("rpIssue").hidden = !rep.issue;
    if (rep.issue) put("rpIssue", checks[current(rep.issue).key][0]);
    put("rpTurn", "Turn · " + current(rep.peak).current + "°");
    for (const el of $("rpStrip").children)
      el.setAttribute("aria-pressed", +el.dataset.rep === rep.number);
    const best = journal.reps
      .filter((r) => r !== rep && r.peak.side === rep.peak.side)
      .sort(
        (a, b) =>
          Math.abs(current(a.peak).delta) - Math.abs(current(b.peak).delta),
      )[0];
    other = best;
    $("rpGhost").hidden = !other;
    if (other) put("rpGhost", "Overlay rep " + other.number);
    const row = current(rep.peak);
    const delta =
      best && Math.abs(row.delta) - Math.abs(current(best.peak).delta);
    put(
      "rpCompare",
      best
        ? delta
          ? Math.abs(delta) +
            "° " +
            (delta < 0 ? "closer to" : "farther from") +
            " the turn target than rep " +
            best.number +
            "."
          : "Same turn gap as rep " + best.number + "."
        : "Turn at " +
            seconds(rep.peak.time - rep.frames[0].time) +
            " · " +
            seconds(+seek.max) +
            " tracked",
    );
    select(rep.focus);
  }
  function thumbnails() {
    const strip = $("rpStrip");
    strip.replaceChildren();
    for (const item of journal.reps) {
      const el = document.createElement("button");
      const { row, color, label, status } = summary(item);
      el.style.setProperty("--rep", color);
      el.dataset.rep = item.number;
      el.setAttribute(
        "aria-label",
        "Rep " +
          item.number +
          " · " +
          label +
          " " +
          row.current +
          "° · " +
          status,
      );
      const thumb = document.createElement("canvas");
      poseFrame(
        thumb,
        item.focus,
        item.focus.index,
        !$("rpPrivate").checked && item.focus.image,
        true,
        false,
      );
      const note = document.createElement("span");
      note.innerHTML =
        "Rep " +
        item.number +
        "<b>" +
        (gap(row)
          ? Math.abs(row.delta) + "° " + (row.delta < 0 ? "low" : "high")
          : "In range") +
        "</b>";
      el.append(thumb, note);
      el.onclick = () => choose(item);
      strip.append(el);
    }
  }
  function open(m, isDemo, initial) {
    movement = m;
    demo = isDemo;
    $("review").hidden = false;
    $("fcLive").hidden = true;
    put("dialogTitle", "Form replay");
    const count = journal.reps.length;
    $("rpSaveSet").hidden = count < 2;
    const flagged = journal.reps.filter(
      (item) => current(item.focus).level,
    ).length;
    put("rpSet", flagged + " of " + count + " flagged");
    put(
      "rpCount",
      count + " rep" + (count === 1 ? "" : "s") + " · tap to inspect",
    );
    $("rpMask").hidden = !initial.focus.image;
    if (!initial.focus.image) $("rpPrivate").checked = true;
    thumbnails();
    choose(initial);
    const strip = $("rpStrip");
    const active = strip.querySelector('[aria-pressed="true"]');
    strip.scrollLeft =
      active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
    $("dialog").scrollTop = 0;
    $("rpBack").focus({ preventScroll: true });
  }
  function close() {
    pause();
    $("review").hidden = true;
    $("fcLive").hidden = false;
    put("dialogTitle", "Live form check");
    $("dialog").scrollTop = 0;
    $("rpStrip").replaceChildren();
    for (const id of ["rpImage", "rpTrace"]) $(id).width = $(id).width;
    shown = rep = selected = movement = other = null;
    overlay = false;
    $("rpGhost").setAttribute("aria-pressed", "false");
  }
  $("rpTurn").onclick = () => select(rep.peak);
  $("rpGhost").onclick = () => {
    overlay = !overlay;
    $("rpGhost").setAttribute("aria-pressed", overlay);
    draw(shown);
  };
  $("rpIssue").onclick = () => select(rep.issue);
  $("rpPrivate").onchange = () => {
    thumbnails();
    for (const el of $("rpStrip").children)
      el.setAttribute("aria-pressed", +el.dataset.rep === rep.number);
    select(selected);
  };
  $("rpPlay").onclick = () => {
    if (playing) {
      pause();
      return;
    }
    playing = true;
    $("rpPlay").setAttribute("aria-pressed", "true");
    $("rpPlay").querySelector("span").textContent = "Pause";
    const offset =
      shown === selected || +seek.value >= +seek.max ? 0 : +seek.value;
    const start = performance.now();
    const tick = (now) => {
      const elapsed = offset + (now - start) * 0.65;
      if (elapsed >= +seek.max) {
        select(selected);
        return;
      }
      scrub(rep.frames[0].time + elapsed);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };
  seek.oninput = () => {
    pause();
    scrub(rep.frames[0].time + Number(seek.value));
  };
  $("rpBack").onclick = () => {
    close();
    back();
  };
  $("rpClear").onclick = () => {
    close();
    clear();
  };
  function download(card, name) {
    const link = document.createElement("a");
    link.download = "Kinora-" + movement.id + "-" + name + ".png";
    link.href = card.toDataURL("image/png");
    link.click();
    put("rpDownload", "PNG ready · Check your downloads.");
  }
  $("rpSave").onclick = () => {
    if (shown !== selected) return;
    download(
      exportCard(movement, rep, selected, !$("rpPrivate").checked, demo),
      "rep-" + rep.number + "-" + current(selected).key,
    );
  };
  $("rpSaveSet").onclick = () => {
    download(
      exportSet(movement, journal.reps, !$("rpPrivate").checked, demo),
      "set",
    );
  };
  return { open, close };
}
