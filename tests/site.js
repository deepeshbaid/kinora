import { chromium } from "playwright";
import { siteServer } from "../tools/site-server.js";
import { once } from "node:events";
import assert from "node:assert/strict";
const server = siteServer().listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port + "/kinora/";
let browser;
try {
  browser = await chromium.launchPersistentContext("", {
    reducedMotion: "reduce",
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const p = await browser.newPage();
  const errors = [],
    outside = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" && /policy|refused|security/i.test(m.text()))
      errors.push(m.text().slice(0, 200));
  });
  await p.context().route(/^https:/, (route) => {
    outside.push(route.request().url());
    // Never send automated sessions to the project.
    return route.fulfill({
      contentType: "application/javascript",
      body: "window.mockTagLoaded=true;",
    });
  });
  const click = (s) => p.click(s),
    txt = (s) => p.innerText(s);
  await p.goto(url);
  assert.equal(await txt("#count"), "30");
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  const cdp = await p.context().newCDPSession(p);
  const manifest = await cdp.send("Page.getAppManifest");
  assert.equal(JSON.parse(manifest.data).display, "standalone");
  const check = await cdp.send("Page.getInstallabilityErrors");
  assert.deepEqual(check.installabilityErrors, []);
  for (const width of [
    320, 375, 400, 560, 640, 768, 960, 1024, 1100, 1280, 1440,
  ]) {
    await p.setViewportSize({ width, height: 800 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      width + "px overflow",
    );
  }
  await click("#install");
  await p.waitForSelector("#saveModel:enabled");
  await click("#saveModel");
  await p.waitForFunction(() =>
    document
      .querySelector("#offlineStatus")
      .textContent.includes("AI ready offline"),
  );
  await click("#close");
  await click("#decline");
  await p.reload();
  assert.ok(await p.isHidden("#privacyBar"));
  assert.deepEqual(outside, []);
  await click("#tour");
  assert.equal(await p.locator("#viewsDemo canvas").count(), 2);
  assert.match(await txt("#viewsDemo"), /116°/);
  await click("#tryLab");
  await p.waitForFunction(() =>
    document.querySelector("#apparent")?.textContent.includes("8°"),
  );
  await click("#tour");
  await click("#privacySettings");
  await click("#agree");
  await p.waitForFunction(() => window.mockTagLoaded === true);
  assert.deepEqual(outside, ["https://www.clarity.ms/tag/zshbwrs4fx"]);
  assert.equal(
    await p.evaluate(() => window.clarity.q[0][1].ad_Storage),
    "denied",
  );
  assert.ok(
    await p.evaluate(() =>
      ["dialog", "live", "total", "search"].every(
        (id) => document.getElementById(id).dataset.clarityMask === "true",
      ),
    ),
  );
  const cam = await browser.newPage();
  cam.on("pageerror", (e) => errors.push(e.message));
  cam.on("console", (m) => {
    if (/refused|violates.*policy/i.test(m.text()))
      errors.push(m.text().slice(0, 150));
  });
  await cam.goto(url + "?plan");
  assert.match(await cam.innerText("#daySummary"), /60 min/);
  assert.equal(await cam.evaluate(() => typeof window.clarity), "undefined");
  await cam.click("#dayStart");
  await cam.click("#dayNext");
  await cam.click("#dayCheck");
  assert.equal(await cam.inputValue("#fcExercise"), "squat");
  await cam.click("#sessionReturn");
  await cam.click("#dayExit");
  await cam.goto(url + "?form=pushup");
  assert.equal(await cam.inputValue("#fcExercise"), "pushup");
  assert.equal(await cam.evaluate(() => typeof window.clarity), "undefined");
  assert.equal(outside.length, 1);
  await cam.close();
  await p.bringToFront();
  await click("#tour");
  await click("#privacySettings");
  await Promise.all([p.waitForEvent("load"), click("#refuse")]);
  assert.equal(outside.length, 1);
  console.log(
    "PASS installability, offline files, info experiment, phone layouts, Clarity opt-in and revocation with mock tag",
  );
  await p.context().setOffline(true);
  await p.goto(url + "?plan");
  await p.click('[data-example="1"]');
  assert.match(await txt("#daySummary"), /30 min/);
  await p.goto(url + "?form=calf");
  assert.equal(await p.inputValue("#fcExercise"), "squat");
  assert.match(await txt("#fcCue"), /Calf raise has no live check/);
  await click("#close");
  await p.waitForURL(url + "#calf");
  await p.click("#formCheck");
  await p.waitForURL(url + "?form=calf");
  await p.goto(url + "?cached=yes#calf");
  assert.equal(await txt("#title"), "Calf raise");
  await p.waitForFunction(() =>
    document.querySelector("#current").textContent.includes("121"),
  );
  await click("#analyse");
  await click("#example");
  await p.waitForSelector("#report b");
  assert.match(await txt("#report"), /Rig 3D/);
  assert.deepEqual(errors, []);
  console.log("PASS offline navigation and cached AI inference");
} finally {
  await browser?.close();
  server.close();
}
