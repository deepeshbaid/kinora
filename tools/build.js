import { speechWorker } from "./speech-worker.js";
import { createHash } from "node:crypto";
import { build } from "esbuild";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const read = (f) => readFileSync(f, "utf8"),
  b64 = (f) => readFileSync(f).toString("base64");
const mp = "node_modules/@mediapipe/tasks-vision/",
  font = "node_modules/@fontsource-variable/plus-jakarta-sans/";
const out = await build({
  entryPoints: ["src/app.js"],
  // Restrict MediaPipe's module-local fetch to embedded resources. The app
  // itself reads same-origin model files before creating the landmarker.
  plugins: [
    {
      name: "local-vision",
      setup(builder) {
        builder.onLoad({ filter: /vision_bundle\.mjs$/ }, ({ path }) => ({
          loader: "js",
          contents:
            `const fetch = (input, options) => {
          const source = typeof input === "string" ? input : input.url || input.href;
          if (!/^(blob:|data:)/.test(source))
            return Promise.reject(new Error("Remote vision requests disabled"));
          return globalThis.fetch(input,options);
        };\n` + read(path),
        }));
      },
    },
  ],
  bundle: true,
  write: false,
  minify: true,
  format: "iife",
  target: "es2022",
  legalComments: "inline",
  loader: { ".bin": "binary", ".webp": "dataurl" },
});
const speech = speechWorker();
const pack = (name) => b64("assets/voice-" + name + ".bin");
const parts = {
  VOICE: Buffer.from(speech).toString("base64"),
  EN: pack("en"),
  HI: pack("hi"),
  CODE: out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"),
  NOTICES: [
    "assets/ATTRIBUTION.md",
    "assets/VOICE.md",
    "node_modules/uuid/LICENSE.md",
    "assets/CC-BY-SA-4.0.txt",
    mp + "LICENSE",
    mp + "NOTICE",
    "node_modules/three/LICENSE",
    "node_modules/lucide/LICENSE",
    font + "LICENSE",
  ]
    .map((f) => f + "\n" + read(f))
    .join("\n\n")
    .replace(/<\/script/gi, "<\\/script"),
  STYLE: ["style", "day", "replay"]
    .map((name) => read("src/" + name + ".css"))
    .join("\n")
    .replace("@@FONT@@", () =>
      b64(font + "files/plus-jakarta-sans-latin-wght-normal.woff2"),
    ),
  LOADER: b64(mp + "wasm/vision_wasm_internal.js"),
  WASM: b64(mp + "wasm/vision_wasm_internal.wasm"),
  TASK: b64("assets/pose.task"),
};
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/Kinora.html",
  read("index.html").replace(/@@(\w+)@@/g, (_, key) => parts[key]),
);
mkdirSync("dist/site", { recursive: true });
const webParts = {
  ...parts,
  VOICE: "",
  EN: "",
  HI: "",
  LOADER: "",
  WASM: "",
  TASK: "",
};
writeFileSync(
  "dist/site/index.html",
  read("index.html")
    .replace(
      "script-src ",
      "manifest-src 'self';script-src https://www.clarity.ms https://scripts.clarity.ms ",
    )
    .replace(
      "connect-src blob:",
      "connect-src 'self' https://*.clarity.ms https://c.bing.com blob:",
    )
    .replace(
      "img-src data:",
      "img-src 'self' https://*.clarity.ms https://c.bing.com data:",
    )
    .replace("worker-src blob:", "worker-src 'self' blob:")
    .replace(
      "</head>",
      () => `<link rel="manifest" href="./manifest.webmanifest">
<link rel="apple-touch-icon" href="./icon-180.png">
<link rel="icon" href="./icon-192.png">
<meta name="theme-color" content="#101519">
<script>${read("site/hosted.js")}</script></head>`,
    )
    .replace(/@@(\w+)@@/g, (_, key) => webParts[key]),
);
for (const [id, source] of Object.entries({
  loader: mp + "wasm/vision_wasm_internal.js",
  wasm: mp + "wasm/vision_wasm_internal.wasm",
  task: "assets/pose.task",
}))
  copyFileSync(source, "dist/site/" + id + ".bin");
writeFileSync("dist/site/speech.bin", speech);
for (const name of ["voice-en.bin", "voice-hi.bin"])
  copyFileSync("assets/" + name, "dist/site/" + name);
const resources = [
  "manifest.webmanifest",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
];
for (const name of resources) copyFileSync("site/" + name, "dist/site/" + name);
const hash = createHash("sha256");
for (const file of [
  ...resources,
  "index.html",
  "loader.bin",
  "wasm.bin",
  "task.bin",
  "speech.bin",
  "voice-en.bin",
  "voice-hi.bin",
])
  hash.update(readFileSync("dist/site/" + file));
writeFileSync(
  "dist/site/sw.js",
  read("site/sw.js").replace("@@REVISION@@", hash.digest("hex").slice(0, 16)),
);
