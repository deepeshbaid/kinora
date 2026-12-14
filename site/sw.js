// Only Kinora files enter this cache. Never handle blobs, videos or analytics.
const prefix = "kinora-studio-" + self.registration.scope + "-";
const version = prefix + "@@REVISION@@";
const resolve = (path) => new URL(path, self.registration.scope).href;
const shell = [
  "./",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png",
  "icon-180.png",
].map(resolve);
const speech = ["speech.bin", "voice-en.bin", "voice-hi.bin"].map(resolve);
const models = ["loader.bin", "wasm.bin", "task.bin"].map(resolve);
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await cache.addAll(
        shell.map((url) => new Request(url, { cache: "reload" })),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const id of await caches.keys())
        if (id.startsWith(prefix) && id !== version) await caches.delete(id);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  url.search = "";
  url.hash = "";
  const path = url.href === resolve("index.html") ? shell[0] : url.href;
  if (!shell.includes(path) && !models.includes(path) && !speech.includes(path))
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(version);
      const stored = await cache.match(path);
      if (req.mode === "navigate") {
        try {
          const result = await fetch(req);
          if (result.ok || !stored) return result;
        } catch (err) {
          if (!stored) throw err;
        }
        return stored;
      }
      if (stored) return stored;
      const res = await fetch(req);
      if (res.ok)
        try {
          await cache.put(path, res.clone());
        } catch {
          /* Storage limits must not block online use. */
        }
      return res;
    })(),
  );
});
self.addEventListener("message", (event) => {
  if (!["status", "save"].includes(event.data) || !event.ports[0]) return;
  event.waitUntil(
    (async () => {
      const port = event.ports[0];
      try {
        const cache = await caches.open(version);
        const missing = [];
        for (const url of models)
          if (!(await cache.match(url))) missing.push(url);
        if (event.data === "save" && missing.length)
          await cache.addAll(missing);
        port.postMessage({ ready: !missing.length || event.data === "save" });
      } catch {
        port.postMessage({ error: true });
      }
    })(),
  );
});
