import { chromium } from "playwright";
import { siteServer } from "../tools/site-server.js";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const server = siteServer().listen(0, "127.0.0.1");
await once(server, "listening");
let browser;
try {
  const url = "http://127.0.0.1:" + server.address().port + "/kinora/";
  browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const p = await browser.newPage({
    serviceWorkers: "block",
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  const errors = [],
    requests = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (r.url().startsWith("http")) requests.push(r.url());
  });
  const text = (id) => p.innerText("#" + id);
  const click = (id) => p.click("#" + id);
  async function png(id, width, height) {
    const promise = p.waitForEvent("download");
    await click(id);
    const item = await promise;
    assert.match(item.suggestedFilename(), /^Kinora-squat-.*\.png$/);
    const bytes = readFileSync(await item.path());
    assert.equal(bytes.toString("ascii", 1, 4), "PNG");
    assert.equal(bytes.readUInt32BE(16), width);
    assert.equal(bytes.readUInt32BE(20), height);
    return bytes;
  }
  await p.goto(url);
  await click("searchBtn");
  await p.fill("#search", "squat");
  assert.ok(await p.isVisible('[data-clip="squat"]'));
  assert.ok((await p.locator(".item").count()) < 30);
  await click("searchBtn");
  await click("showReplay");
  await p.waitForURL(url + "?form=squat&replay");
  await p.waitForSelector("#fcInstant");
  assert.match(await text("fcInstantGap"), /below target/);
  await p.waitForSelector("#review");
  assert.equal(await text("rpSet"), "1 of 2 flagged");
  assert.equal(await text("rpAngle"), "68°");
  assert.equal(await text("rpGoal"), "116°");
  assert.equal(await p.evaluate(() => typeof window.clarity), "undefined");
  assert.ok(requests.every((r) => r.startsWith(url) && !r.endsWith(".bin")));
  await click("rpGhost");
  assert.match(await text("rpGhostAngle"), /Rep 2 · 116°/);
  for (const width of [320, 375, 560, 768, 851, 960, 1280]) {
    await p.setViewportSize({ width, height: 800 });
    assert.ok(
      await p.evaluate(() =>
        ["dialog", "review", "rpSave", "rpSaveSet"].every((id) => {
          const el = document.getElementById(id);
          return el.scrollWidth <= el.clientWidth + 1;
        }),
      ),
      width + "px replay overflow",
    );
  }
  await click("rpPlay");
  await p.waitForSelector("#rpSave:disabled");
  assert.match(await text("rpSource"), /Joint replay/);
  await p.fill("#rpSeek", "250");
  assert.equal(await p.getAttribute("#rpPlay", "aria-pressed"), "false");
  await click("rpTurn");
  await p.click("#rpStrip button:last-child");
  assert.equal(await text("rpState"), "On track");
  await p.click("#rpStrip button:first-child");
  const normal = await png("rpSave", 1080, 1350);
  await click("rpPrivate");
  assert.match(await text("rpSource"), /Joints/);
  const masked = await png("rpSave", 1080, 1350);
  assert.ok(masked.length < normal.length);
  await png("rpSaveSet", 1080, 1030);
  await click("rpBack");
  await click("fcReview");
  assert.equal(await p.isChecked("#rpPrivate"), true);
  await click("rpClear");
  assert.equal(await text("fcReps"), "0");
  assert.equal(await p.locator("#rpStrip button").count(), 0);
  assert.ok(await p.isHidden("#fcReview"));
  console.log(
    "PASS mobile search, two-rep showcase, turn comparison, scrubbing, PNGs, memory cleanup and responsive review",
  );

  // Feed only the repository's rendered squat into the real video-mode detector.
  await p.evaluate(async (data) => {
    const player = document.createElement("video");
    player.muted = true;
    player.loop = true;
    player.src = URL.createObjectURL(
      new Blob([Uint8Array.fromBase64(data)], { type: "video/webm" }),
    );
    player.playbackRate = 0.5;
    await player.play();
    window.player = player;
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      configurable: true,
      value: async () => (window.stream = player.captureStream()),
    });
  }, readFileSync("tests/squat.webm").toString("base64"));
  for (const photos of [true, false]) {
    if (!photos) await click("fcPhotos");
    await click("fcStart");
    await p.waitForSelector("#fcReview");
    await click("fcStop");
    await p.waitForSelector("#review");
    assert.ok(
      await p.evaluate(
        () => window.stream.getVideoTracks()[0].readyState === "ended",
      ),
    );
    assert.equal(
      await text("rpSource"),
      photos ? "Camera · Still" : "Camera · Joints",
    );
    assert.equal(await p.isVisible("#rpMask"), photos);
    await png("rpSave", 1080, 1350);
    await click("rpClear");
  }
  assert.ok(requests.every((r) => r.startsWith(url)));
  assert.deepEqual(errors, []);
  console.log(
    "PASS synthetic camera through MediaPipe, still opt-out, download and stream shutdown",
  );
} finally {
  await browser?.close();
  server.close();
}
