// Refuse cloud fallback. Language pack installation is an explicit second tap.
export function localSpeech({ button, language, status, accept, busy }) {
  let generation = 0,
    current = null,
    installLang = null,
    timeout;
  const say = (s) => (status.textContent = s);
  function label(value) {
    button.querySelector("span").textContent = value;
  }
  function reset() {
    generation++;
    clearTimeout(timeout);
    const old = current;
    current = null;
    button.disabled = false;
    button.setAttribute("aria-pressed", "false");
    language.disabled = false;
    label("Speak");
    installLang = null;
    busy(false);
    try {
      old?.abort();
    } catch {}
  }
  function fail(reason) {
    reset();
    say(reason);
  }
  function cancel() {
    if (current || button.disabled || installLang)
      fail("Voice off. You can type or use the examples.");
  }
  const fallback =
    "Local speech is unavailable for this language. Try updated Chrome, type below or use an example.";
  language.onchange = () => {
    cancel();
    say(
      "Speak in " +
        language.selectedOptions[0].text +
        ". Audio stays on this device.",
    );
  };
  button.onclick = async () => {
    if (current) {
      cancel();
      return;
    }
    const Recognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    const token = ++generation;
    const lang = language.value;
    try {
      if (
        !Recognition?.available ||
        !("processLocally" in Recognition.prototype)
      )
        return fail(fallback);
      language.disabled = true;
      button.disabled = true;
      busy(true);
      if (installLang?.lang === lang) {
        say("Downloading the browser’s speech pack. Keep this page open.");
        const ok = await Recognition.install({
          langs: [installLang.selected],
          processLocally: true,
        });
        if (token !== generation) return;
        return fail(
          ok
            ? "Speech pack ready. Tap Speak again."
            : "Could not install the pack. Type or try an example.",
        );
      }
      say("Checking for an on-device speech pack…");
      let selected = lang;
      const check = (code) =>
        Recognition.available({ langs: [code], processLocally: true });
      let available = await check(lang);
      if (lang === "en-IN" && available !== "available") {
        const alt = await check("en-US");
        if (alt === "available" || available === "unavailable") {
          available = alt;
          selected = "en-US";
        }
      }
      if (token !== generation) return;
      if (available === "downloadable" && Recognition.install) {
        reset();
        label("Get voice pack");
        say(
          "One-time browser download for " +
            selected +
            ". Tap Get voice pack, then Speak. You can also type.",
        );
        // Keep the fallback language for browsers without an Indian English pack.
        installLang = { lang, selected };
        return;
      }
      if (available !== "available")
        return fail(
          available === "downloading"
            ? "Speech pack downloading. Try again shortly."
            : fallback,
        );
      const rec = (current = new Recognition());
      rec.processLocally = true;
      if (rec.processLocally !== true) return fail(fallback);
      rec.lang = selected;
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onresult = (event) => {
        if (token !== generation) return;
        const results = Array.from(event.results);
        const transcript = results
          .map((r) => r[0].transcript)
          .join(" ")
          .trim()
          .slice(0, 400);
        if (!transcript) return;
        if (!results.at(-1).isFinal) {
          say(transcript);
          return;
        }
        reset();
        say("Voice off. Check the words and the plan before you start.");
        accept(transcript);
      };
      rec.onerror = (e) => {
        if (token !== generation) return;
        fail(
          e.error === "not-allowed"
            ? "Microphone permission denied. Type or use an example."
            : e.error === "no-speech"
              ? "I didn’t hear anything. Tap Speak to retry."
              : fallback,
        );
      };
      rec.onend = () => {
        if (token === generation)
          fail("Voice off. Try again or type your request.");
      };
      button.disabled = false;
      button.setAttribute("aria-pressed", "true");
      label("Cancel");
      say("Listening… Describe your day, then pause to finish.");
      timeout = setTimeout(() => {
        if (token === generation)
          fail("Voice timed out. Try one short sentence.");
      }, 25000);
      rec.start();
    } catch {
      if (token === generation) fail(fallback);
    }
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancel();
  });
  window.addEventListener("pagehide", cancel);
  return cancel;
}
