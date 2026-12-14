import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1366, height: 800 },
  });
  p.setDefaultTimeout(11000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/^http/.test(r.url())) errors.push(r.url());
  });
  await p.context().setOffline(true);
  await p.goto(pathToFileURL("dist/Kinora.html").href);
  const click = (id) => p.click("#" + id),
    txt = (id) => p.innerText("#" + id);
  const moves = () => p.locator(".day-name b").allInnerTexts();
  await click("dayLink");
  assert.match(await txt("daySummary"), /60 min/);
  const initial = await moves();
  await click("dayShuffle");
  const shuffled = await moves();
  assert.deepEqual(shuffled.toSorted(), initial.toSorted());
  assert.notDeepEqual(shuffled, initial);
  await p.click('[data-index="0"] [data-action="down"]');
  assert.equal((await moves())[1], shuffled[0]);
  await p.click('[data-index="1"] [data-action="swap"]');
  assert.notEqual((await moves())[1], shuffled[0]);
  await p.click('[data-focus="legs"]');
  await p.click('[data-focus="glutes"]');
  assert.match(await txt("daySummary"), /Legs . Glutes/);
  await p.fill("#dayText", "my hands hurt, I want to do legs for 30 minutes");
  assert.ok(await p.isDisabled("#dayStart"));
  await click("dayApply");
  assert.match(await txt("dayNotice"), /Hand or wrist/);
  assert.ok(await p.isDisabled('[data-focus="arms"]'));
  await p.fill("#dayText", "I have knee pain");
  await click("dayApply");
  assert.ok(await p.isHidden("#dayStart"));
  await click("dayClear");
  // Simulate only the browser interface. No audio, pack install or device permission.
  await p.evaluate(() => {
    class Speech {
      static async available(opts) {
        window.checked = opts;
        return "available";
      }
      stop() {
        this.onend?.();
      }
      get processLocally() {
        return !!this.local;
      }
      set processLocally(v) {
        this.local = v;
      }
      start() {
        window.rec = this;
      }
      abort() {
        this.aborted = true;
        this.onend?.();
      }
    }
    Object.defineProperty(window, "SpeechRecognition", {
      value: Speech,
      configurable: true,
    });
    window.say = (t) =>
      window.rec.onresult({
        results: [Object.assign([{ transcript: t }], { isFinal: true })],
      });
  });
  await p.selectOption("#dayLanguage", "hi-IN");
  await click("daySpeak");
  assert.equal(await p.evaluate(() => window.rec.continuous), true);
  assert.equal(
    await p.evaluate(() => window.rec.processLocally && window.rec.lang),
    "hi-IN",
  );
  await p.evaluate(() => window.say("आज मैं थका हूँ बीस मिनट पैरों की कसरत"));
  assert.ok(await p.isHidden("#dayApply"));
  assert.equal(await txt("daySpeak"), "Stop");
  await click("daySpeak");
  assert.ok(await p.isHidden("#dayApply"));
  assert.ok(await p.isEnabled("#dayStart"));
  assert.match(await txt("daySummary"), /20 min/);
  assert.equal(
    await p.getAttribute('[data-pace="easy"]', "aria-pressed"),
    "true",
  );
  await p.selectOption("#dayLanguage", "en-IN");
  await click("daySpeak");
  assert.equal(await p.evaluate(() => window.rec.lang), "en-IN");
  await p.evaluate(() => window.say("I want to play cricket"));
  await p.evaluate(() => {
    window.prior = window.rec;
    window.rec.onend();
  });
  await p.waitForFunction(() => window.prior !== window.rec);
  await p.evaluate(() => window.say("for 45 minutes"));
  await click("dayVoicePause");
  assert.equal(await txt("dayVoicePause"), "Resume");
  assert.match(await txt("daySummary"), /20 min/);
  await click("dayVoicePause");
  await p.evaluate(() => window.say("today"));
  await click("daySpeak");
  assert.equal(
    await p.inputValue("#dayText"),
    "I want to play cricket for 45 minutes today",
  );
  assert.ok(await p.isEnabled("#dayStart"));
  assert.match(await txt("daySummary"), /45 min/);
  assert.ok((await moves()).includes("Fast bowling"));
  assert.equal(
    await p.evaluate(() => JSON.stringify(localStorage).includes("cricket")),
    false,
  );
  await click("daySpeak");
  await p.evaluate(() => window.say("new text"));
  await click("dayDiscard");
  await p.evaluate(() => window.say("I want a rest day"));
  assert.equal(
    await p.inputValue("#dayText"),
    "I want to play cricket for 45 minutes today",
  );
  assert.match(await txt("daySummary"), /45 min/);
  await click("daySpeak");
  await click("daySpeak");
  assert.match(await txt("dayStatus"), /No words/);
  assert.match(await txt("daySummary"), /45 min/);
  await click("daySpeak");
  await p.evaluate(() => window.say("10 minutes of yoga"));
  await click("dayVoicePause");
  await click("daySpeak");
  assert.match(await txt("daySummary"), /10 min/);
  await click("daySpeak");
  await p.evaluate(() => window.say("30 minutes of arms"));
  await p.evaluate(() => window.rec.onerror({ error: "not-allowed" }));
  assert.match(await txt("daySummary"), /10 min/);
  assert.ok(await p.isVisible("#dayApply"));
  assert.match(await txt("dayStatus"), /permission denied/);

  await p.fill("#dayText", "5 minutes of legs");
  await click("dayApply");
  for (const width of [320, 390, 768, 900, 1024, 1440]) {
    await p.setViewportSize({ width, height: 800 });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      width + "px overflow",
    );
  }
  await click("dayStart");
  assert.match(await txt("live"), /Walking/);
  await click("dayNext");
  assert.equal(await txt("title"), "Squat");
  await p.click('[data-day-step="1"]');
  await p.waitForFunction(
    () => document.getElementById("seek").value === "500",
  );
  assert.equal(await txt("dayPause"), "Resume");
  const old = await txt("dayClock");
  await click("dayMore");
  assert.match(await txt("live"), /Take a breather/);
  assert.equal(await txt("dayClock"), "0:30");
  await click("dayNext");
  assert.equal(await txt("dayClock"), old);
  await click("dayCheck");
  assert.equal(await p.inputValue("#fcExercise"), "squat");
  assert.ok(await p.isDisabled("#fcExercise"));
  assert.equal(await txt("sessionClock"), old);
  await click("fcDemo");
  await click("sessionPause");
  await p.waitForFunction(
    (initial) =>
      document.getElementById("sessionClock").textContent !== initial,
    old,
  );
  await click("sessionReturn");
  await p.waitForFunction(
    () => document.getElementById("dayPause").textContent === "Resume",
  );
  await click("dayNext");
  assert.equal(await txt("dayNext"), "Skip rest");
  await click("dayPause");
  const previous = await txt("dayClock");
  await click("dayMore");
  const seconds = (t) => t.split(":").reduce((a, b) => a * 60 + Number(b), 0);
  assert.equal(seconds(await txt("dayClock")), seconds(previous) + 30);
  await click("dayNext");
  await click("daySkipMove");
  await click("daySkipMove");
  assert.match(await txt("live"), /Walking/);
  await click("dayNext");
  assert.match(await txt("live"), /2 skipped/);
  await click("dayFinish");
  await click("dayHome");
  assert.ok(await p.isVisible("#dayLink"));
  assert.deepEqual(errors, []);
  console.log(
    "PASS daily planner, private speech interface, time controls, form check return and responsive layouts",
  );
} finally {
  await browser.close();
}
