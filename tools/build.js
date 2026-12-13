import { build } from "esbuild";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const read = (f) => readFileSync(f, "utf8"),
  b64 = (f) => readFileSync(f).toString("base64");
const mp = "node_modules/@mediapipe/tasks-vision/",
  font = "node_modules/@fontsource-variable/plus-jakarta-sans/";
const out = await build({
  entryPoints: ["src/app.js"],
  bundle: true,
  write: false,
  minify: true,
  format: "iife",
  target: "es2022",
  legalComments: "inline",
  loader: { ".bin": "binary", ".webp": "dataurl" },
});
const parts = {
  CODE: out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script"),
  NOTICES: [
    "assets/ATTRIBUTION.md",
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
  STYLE: read("src/style.css").replace("@@FONT@@", () =>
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
const webParts = { ...parts, LOADER: "", WASM: "", TASK: "" };
writeFileSync(
  "dist/site/index.html",
  read("index.html")
    .replace("connect-src blob:", "connect-src 'self' blob:")
    .replace(/@@(\w+)@@/g, (_, key) => webParts[key]),
);
for (const [id, source] of Object.entries({
  loader: mp + "wasm/vision_wasm_internal.js",
  wasm: mp + "wasm/vision_wasm_internal.wasm",
  task: "assets/pose.task",
}))
  copyFileSync(source, "dist/site/" + id + ".bin");
