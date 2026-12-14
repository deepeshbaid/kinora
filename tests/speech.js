import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { siteServer } from "../tools/site-server.js";
import { once } from "node:events";
const server = siteServer().listen(0, "127.0.0.1");
await once(server, "listening");
const origin = "http://127.0.0.1:" + server.address().port;
let b;
try {
  b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await b.newPage({ viewport: { width: 375, height: 812 } });
  const errors = [],
    requests = [];
  page.on("request", (request) => {
    const url = request.url();
    if (/^https?:/.test(url)) {
      requests.push(url);
      if (!url.startsWith(origin + "/kinora/") || request.method() !== "GET")
        errors.push(url);
    }
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(origin + "/kinora/?plan");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  assert.ok(
    !requests.some((s) => s.includes("voice-") || s.includes("speech.bin")),
  );
  // Edge may expose the interface while offering no local language packs.
  // Run both real decoders with synthetic microphone tracks, never a system mic.
  const useSyntheticMic = () =>
    page.evaluate(() => {
      Object.defineProperty(window, "SpeechRecognition", {
        value: class {
          static async available() {
            return "unavailable";
          }
          get processLocally() {
            return false;
          }
          start() {
            throw Error("Unexpected native recognition");
          }
        },
      });
      window.tracks = [];
      window.fakeAudio = new AudioContext();
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        value: async (opts) => {
          if (opts.video !== false || !opts.audio)
            throw Error("Unexpected capture request");
          const stream = window.fakeAudio.createMediaStreamDestination().stream;
          window.tracks.push(stream.getAudioTracks()[0]);
          return stream;
        },
      });
    });
  await useSyntheticMic();
  const click = (id) => page.click("#" + id);
  const wait = (state) =>
    page.waitForSelector('#daySpeak[data-state="' + state + '"]');
  const released = () =>
    page.evaluate(() => window.tracks.every((t) => t.readyState === "ended"));
  for (const lang of ["en-IN", "hi-IN"]) {
    await page.selectOption("#dayLanguage", lang);
    await click("daySpeak");
    await wait("listening");
    assert.equal(await released(), false);
    await page.waitForTimeout(350);
    await click("dayVoicePause");
    await wait("paused");
    assert.ok(await released());
    await click("dayVoicePause");
    await wait("listening");
    assert.equal(await released(), false);
    await click("daySpeak");
    await wait("idle");
    assert.ok(await released());
    assert.match(await page.innerText("#dayStatus"), /Mic off/);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  assert.equal(await page.evaluate(() => window.tracks.length), 4);
  await page.context().setOffline(true);
  await click("daySpeak");
  await wait("listening");
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await wait("idle");
  assert.ok(await released());
  await page.goto(pathToFileURL("dist/Kinora.html").href);
  await useSyntheticMic();
  await click("dayLink");
  await click("daySpeak");
  await wait("listening");
  await click("dayDiscard");
  assert.ok(await released());
  assert.deepEqual(errors, []);
  console.log(
    "PASS local English and Hindi speech engines, microphone release, offline cache and visibility changes",
  );
} finally {
  await b?.close();
  server.close();
}
