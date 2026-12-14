import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
try {
  const p = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1366, height: 768 },
  });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  p.on("console", (m) => {
    if (
      m.type() === "error" &&
      !m.text().includes("feedback_manager") &&
      !m.text().startsWith("INFO: Created TensorFlow Lite XNNPACK")
    )
      errors.push(m.text().slice(0, 180));
  });
  await p.context().setOffline(true);
  await p.goto(pathToFileURL("dist/Kinora.html").href);
  await p.evaluate(() => document.fonts.ready);
  const click = (s) => p.click(s),
    txt = (s) => p.innerText(s),
    ready = () =>
      p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
  assert.ok(await p.isHidden("#fatal"));
  assert.equal(await p.locator(".item").count(), 30);
  assert.ok(
    await p.evaluate(() =>
      Array.from(document.images).every((i) => i.naturalWidth > 5),
    ),
  );
  await click("#layers button:nth-child(2)");
  await ready();
  const b = await p.locator("#screen").boundingBox();
  await p.mouse.click(b.x + b.width * 0.52, b.y + b.height * 0.36);
  assert.ok((await txt("#part")).includes("Right"));
  await click("#structure");
  await click("#layers button:nth-child(3)");
  await click("#layers button:nth-child(4)");
  await click("#layers button:first-child");
  await click("#play");
  await p.waitForTimeout(420);
  await click("#play");
  assert.notEqual(await p.inputValue("#seek"), "24");
  await click("#teach");
  await click("[data-freeze]:last-child");
  await ready();
  assert.equal(await p.inputValue("#seek"), "730");
  await click("#expand");
  await p.keyboard.press("Escape");
  await click("#searchBtn");
  await p.fill("#search", "bowl");
  assert.equal(await p.locator(".item").count(), 1);
  await click(".item");
  assert.equal(await txt("#title"), "Fast bowling");
  await click("#searchBtn");
  await click("#filters button:nth-child(3)");
  assert.equal(await p.locator(".item").count(), 5);
  await click("[data-clip=tree]");
  await click("#sides button:last-child");
  await click("#explain");
  await click("#close");
  console.log(
    "PASS offline launch, thumbnails, anatomy picking, layers, playback, filters, joint selection",
  );
  await click("[data-mode=compare]");
  await p.selectOption("#one", "squat");
  await p.selectOption("#second", "chair");
  await p.fill("#seek", "450");
  await ready();
  assert.notEqual(await txt("#current"), await txt("#current2"));
  await click("[data-mode=lab]");
  await ready();
  const stored = await txt("#truth"),
    side = await txt("#apparent");
  await click(".buttons button:last-child");
  await ready();
  assert.equal(await txt("#truth"), stored);
  assert.notEqual(await txt("#apparent"), side);
  await click("#aiTest");
  await p.waitForSelector("#csv:enabled");
  assert.equal(await p.locator("#views tr").count(), 7);
  assert.match(await txt("#result"), /of 7 views measured/);
  const [file] = await Promise.all([p.waitForEvent("download"), click("#csv")]);
  assert.equal(
    readFileSync(await file.path(), "utf8")
      .trim()
      .split("\n").length,
    8,
  );
  console.log(
    "PASS synced comparison, projection, benchmark CSV.",
    await txt("#result"),
  );
  await click("#close");
  await click("[data-mode=quiz]");
  for (let i = 0; i < 5; i++) {
    await click(".guess:first-of-type");
    assert.ok(await p.isVisible("#advance"));
    await click("#advance");
  }
  assert.equal(await txt("#dialogTitle"), "Final score");
  await click("#return");
  await click("#analyse");
  await click("#example");
  await p.waitForSelector("#report b");
  assert.match(await txt("#report"), /Rig 3D/);
  await p.fill("#pointer", "25");
  await ready();
  assert.match(await txt("#at"), /25%/);
  await p.selectOption("#sideSelect", "0");
  await p.setInputFiles("#file", "tests/squat.webm");
  await p.waitForFunction(() =>
    document.querySelector("#at").textContent.includes(" s / "),
  );
  await p.fill("#pointer", "50");
  await p.waitForFunction(
    () => parseFloat(document.querySelector("#at").textContent) > 0.7,
  );
  await p.selectOption("#sideSelect", "1");
  assert.match(await txt("#report"), /\d+°/);
  assert.doesNotMatch(await txt("#report"), /Rig/);
  await p.setInputFiles("#file", {
    name: "invalid.webm",
    mimeType: "video/webm",
    buffer: Buffer.from("bad"),
  });
  await p.waitForFunction(() =>
    document.querySelector("#msg").innerText.startsWith("Could not read"),
  );
  await click("#close");
  console.log(
    "PASS all five challenge rounds, built-in pose inference, generated WebM decoding, seeking and invalid clip handling",
  );
  await click("#brand");
  for (const id of await p
    .locator(".item")
    .evaluateAll((nodes) => nodes.map((node) => node.dataset.clip))) {
    await click("[data-clip=" + id + "]");
    await ready();
    assert.equal(await p.locator(".joint").count(), 5);
    assert.match(await txt("#current"), /\d+°/);
    await click("#teach");
    assert.equal(await p.locator("[data-freeze]").count(), 3);
  }
  console.log("PASS all 30 viewer entries, coach steps and five joint metrics");
  await click("[data-clip=pushup]");
  await ready();
  assert.equal(await p.inputValue("#seek"), "0");
  await click("#phases button:nth-child(2)");
  await ready();
  assert.equal(await txt("#phase"), "Bottom");
  assert.equal(await txt("#current"), "125°");
  await click("#tour");
  await click("#tryPair");
  assert.equal(await p.inputValue("#second"), "hinge");
  await click("[data-mode=explore]");
  await click("#addMove");
  await p.fill("[data-field=sets]", "1");
  await p.fill("[data-field=kg]", "12.5");
  await p.fill("[data-field=cue]", "<test> custom cue");
  await p.selectOption("#pick", "row");
  await click("#append");
  await click("[data-row='1'] [data-dir='-1']");
  await p.fill('[data-row="0"] [data-field=sets]', "1");
  await p.fill('[data-row="0"] [data-field=rest]', "4");
  await click("#close");
  await p.reload();
  await click("#session");
  const [sheet] = await Promise.all([
    p.waitForEvent("download"),
    click("#download"),
  ]);
  assert.match(
    readFileSync(await sheet.path(), "utf8"),
    /1\. Bent-over row[\s\S]*<test> custom cue/,
  );
  await click("#start");
  assert.equal(await txt("#title"), "Bent-over row");
  await click("#doneSet");
  await click("#hold");
  assert.equal(await txt("#hold"), "Resume timer");
  await click("#undoSet");
  await click("#doneSet");
  await click("#skip");
  assert.equal(await txt("#live .weight"), "12.5 kg");
  assert.match(await txt("#spoken"), /<test> custom cue/);
  await click("#doneSet");
  assert.match(await txt("#live"), /Session complete/);
  await click("#finish");
  for (let i = 0; i < 2; i++) await click("[data-dir='0']");
  await click("#starter");
  assert.equal(await p.locator(".exercise").count(), 4);
  await click("#close");
  console.log(
    "PASS trainer tour, session editing, storage, download, set logs, timer, undo, starter plan",
  );
  await click("#brand");
  await click("#formCheck");
  assert.equal(await p.locator("#fcExercise option").count(), 14);
  await p.selectOption("#fcExercise", "squat");
  await click("#fcDemo");
  await p.waitForSelector('#fc[data-level="0"]');
  await click("#fcShort");
  await p.waitForSelector('#fc[data-level="2"]');
  assert.match(await txt("#fcCue"), /below target/);
  await click("#fcStop");
  await p.evaluate(() => {
    const camera = (value) =>
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        value,
        configurable: true,
      });
    window.camera = camera;
    camera(async () => {
      throw new DOMException("denied", "NotAllowedError");
    });
  });
  await click("#fcStart");
  await p.waitForFunction(() =>
    document.querySelector("#fcCue").textContent.includes("denied"),
  );
  await p.evaluate(() =>
    window.camera(
      () =>
        new Promise((resolve) => {
          window.late = resolve;
        }),
    ),
  );
  await click("#fcStart");
  await click("#fcStop");
  await p.evaluate(() => {
    window.delayed = document.createElement("canvas").captureStream();
    window.late(window.delayed);
  });
  await p.waitForFunction(
    () => window.delayed.getTracks()[0].readyState === "ended",
  );
  await p.evaluate(() => {
    const copy = document.createElement("canvas");
    copy.width = 640;
    copy.height = 480;
    const ctx = copy.getContext("2d");
    ctx.drawImage(document.querySelector("#fcImage"), 0, 0);
    window.testCopy = copy;
    window.trackFeeds = () => {
      ctx.fillStyle = "#222";
      ctx.fillRect(0, 0, 5, 5);
    };
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async (options) => {
        window.options = options;
        window.mockStream = copy.captureStream(20);
        window.int = setInterval(window.trackFeeds, 60);
        return window.mockStream;
      },
    });
  });
  await p.click("#fcStart");

  await p.waitForFunction(() =>
    document.querySelector("#fcAngle0").textContent.includes("°"),
  );
  assert.equal(await p.evaluate(() => window.options.audio), false);
  assert.equal(await txt("#fcMode"), "Live · local");
  await click("#close");
  await p.waitForFunction(
    () => window.mockStream.getTracks()[0].readyState === "ended",
  );
  await p.evaluate(() => clearInterval(window.int));
  console.log(
    "PASS live form demo, blocked and delayed permission, generated video inference and stream shutdown",
  );
  for (const width of [320, 375, 768, 960, 1280]) {
    await p.setViewportSize({ width, height: 800 });
    await click("#formCheck");
    assert.ok(
      await p.evaluate(() =>
        ["dialog", "fc"].every((id) => {
          const el = document.getElementById(id);
          return el.scrollWidth <= el.clientWidth + 1;
        }),
      ),
      width + "px form check overflow",
    );
    await click("#close");
    for (const mode of ["explore", "compare", "lab", "quiz"]) {
      await click("[data-mode=" + mode + "]");
      await ready();
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        width + "px overflow " + mode,
      );
    }
  }
  console.log("PASS four modes at five widths");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
