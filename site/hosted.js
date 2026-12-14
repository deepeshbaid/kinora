// Injected only into the HTTPS build. The portable HTML never includes this file.
(() => {
  let promptEvent = null;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    promptEvent = event;
    document.getElementById("nativeInstall")?.removeAttribute("hidden");
  });
  const query = new URLSearchParams(location.search);
  const cameraOnly = query.has("form") || query.has("plan");
  if (cameraOnly) {
    const rules = document.createElement("meta");
    rules.httpEquiv = "Content-Security-Policy";
    rules.content =
      "worker-src 'self' blob:; connect-src 'self' blob: data:; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; img-src 'self' blob: data:";
    document.head.append(rules);
  }
  const storedKey = "kinora.analytics.v1";
  const $ = (id) => document.getElementById(id);
  let choice;
  try {
    choice = localStorage.getItem(storedKey);
  } catch {}
  function loadClarity() {
    if (window.clarity) return;
    (function (c, l, a, r, i, t, y) {
      c[a] =
        c[a] ||
        function () {
          (c[a].q = c[a].q || []).push(arguments);
        };
      t = l.createElement(r);
      t.async = 1;
      t.src = "https://www.clarity.ms/tag/" + i;
      y = l.getElementsByTagName(r)[0];
      y.parentNode.insertBefore(t, y);
    })(window, document, "clarity", "script", "zshbwrs4fx");
    window.clarity("consentv2", {
      ad_Storage: "denied",
      analytics_Storage: "granted",
    });
  }
  function decide(answer) {
    choice = answer;
    try {
      localStorage.setItem(storedKey, answer);
    } catch {}
    $("privacyBar").hidden = true;
    if (answer === "yes") loadClarity();
    else if (window.clarity) {
      window.clarity("consentv2", {
        ad_Storage: "denied",
        analytics_Storage: "denied",
      });
      location.reload();
    }
  }
  async function offline(command) {
    if (!("serviceWorker" in navigator)) throw Error();
    const channel = new MessageChannel();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(reject, command === "save" ? 120000 : 20000);
      channel.port1.onmessage = (e) => {
        clearTimeout(timer);
        channel.port1.close();
        if (e.data.error) reject();
        else resolve(e.data.ready);
      };
      navigator.serviceWorker.ready
        .then((reg) => reg.active.postMessage(command, [channel.port2]))
        .catch(reject);
    });
  }
  window.setupKinoraSite = (dialog) => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker
        .register("./sw.js", { updateViaCache: "none" })
        .catch(() => {});
    $("install").hidden = false;
    const standalone = () =>
      matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    if (standalone()) $("installLabel").textContent = "Offline";
    window.addEventListener("appinstalled", () => {
      promptEvent = null;
      if ($("nativeInstall")) $("nativeInstall").hidden = true;
      if ($("installHelp"))
        $("installHelp").textContent =
          "Kinora is installed. Open it from your home screen or app launcher.";
    });
    function privacy() {
      dialog(
        "Analytics settings",
        `<p>Microsoft Clarity can use analytics cookies and record page interactions such as clicks, scrolling and navigation to help improve Kinora. Microsoft processes that data. Ad storage is disabled.</p>
        <p>Kinora masks the video and session panels in Clarity. Video processing stays on your device. You can use every feature with analytics off.</p>
        <p>Current choice · <strong>${choice === "yes" ? "Allowed" : "Off"}</strong></p>
        <a href="https://privacy.microsoft.com/privacystatement" target="_blank" rel="noreferrer">Microsoft privacy statement</a>
        <div class="row"><button id="refuse" class="wide">Keep off${choice === "yes" ? " and reload" : ""}</button><button id="agree" class="wide">Allow analytics</button></div>`,
      );
      $("refuse").onclick = () => {
        $("dialog").close();
        decide("no");
      };
      $("agree").onclick = () => {
        $("dialog").close();
        decide("yes");
      };
    }
    if (cameraOnly) return { cameraOnly: true };
    if (choice === "yes") loadClarity();
    $("privacyBar").hidden = !!choice;
    $("aboutAnalytics").onclick = privacy;
    $("allow").onclick = () => decide("yes");
    $("decline").onclick = () => decide("no");
    $("install").onclick = () => {
      const apple =
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const android = /Android/.test(navigator.userAgent);
      const help = standalone()
        ? "Kinora is already running as an app."
        : apple
          ? "In Safari, open Share, then Add to Home Screen. Turn on Open as Web App if shown and tap Add."
          : android
            ? "Open this page in Chrome. In the ⋮ menu choose Add to Home screen, then Install."
            : "In Chrome or Edge, use the install icon in the address bar or Install Kinora in the browser menu. On a Mac, Safari also offers File → Add to Dock.";
      dialog(
        "Kinora on your device",
        `<h3>Open straight from your home screen</h3><p id="installHelp">${help}</p>
      <button id="nativeInstall" class="accent wide" ${promptEvent ? "" : "hidden"}>Install Kinora</button>
      <div class="panel"><h2>Train offline</h2><p>After the studio is saved, all 30 movements and session tools work without a connection. Save the AI files too for offline video analysis.</p>
      <p id="offlineStatus" role="status">Checking offline storage…</p>
      <button class="wide" id="saveModel" disabled>Save AI files · 21 MB</button></div>
      <a class="getZip" href="https://github.com/deepeshbaid/kinora/releases/latest/download/Kinora-offline.zip" rel="noreferrer">Download offline ZIP for desktop</a>
      <p>Extract the ZIP and open Kinora.html in Chrome. The ZIP includes all AI files.</p>`,
      );
      $("nativeInstall").onclick = async () => {
        const event = promptEvent;
        if (!event) return;
        promptEvent = null;
        $("nativeInstall").hidden = true;
        try {
          await event.prompt();
          await event.userChoice;
        } catch {
          /* The browser menu remains available. */
        }
      };
      const btn = $("saveModel"),
        status = $("offlineStatus");
      async function check(command) {
        btn.disabled = true;
        if (command === "save") status.textContent = "Saving AI files…";
        try {
          const ready = await offline(command);
          status.textContent = ready
            ? "Studio and AI ready offline."
            : "Studio ready offline. AI files need a connection.";
          btn.hidden = ready;
        } catch {
          status.textContent =
            "Could not confirm storage. Check your connection and free space, or use the desktop ZIP.";
        } finally {
          btn.disabled = false;
        }
      }
      btn.onclick = () => check("save");
      check("status");
    };
    return { privacy };
  };
})();
