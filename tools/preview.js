import { build } from "esbuild";
import { writeFileSync, mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
mkdirSync("assets/poses", { recursive: true });
mkdirSync("shots", { recursive: true });
const r = await build({
  stdin: {
    contents: `import {Studio} from './src/render.js'
import {library} from './src/motion.js'
let a=document.createElement('canvas'),b=document.createElement('canvas')
let lab=new Studio(a,b)
window.go=(id,opts,size=350)=>{let clip=library[id]
lab.resize(size,size,1);lab.draw([{clip,t:clip.start,thumb:true,...opts}]);return a.toDataURL('image/webp',.92)}`,
    resolveDir: process.cwd(),
  },
  loader: { ".bin": "binary" },
  bundle: true,
  write: false,
  minify: true,
});
writeFileSync(
  "shots/preview.html",
  '<body style="background:#1c2129;color:white;margin:0"><script>' +
    r.outputFiles[0].text +
    "</script>",
);
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 920 } });
  p.on("pageerror", (e) => console.log(e.message.slice(0, 700)));
  p.on("console", (m) => console.log(m.text().slice(0, 500)));
  await p.goto(pathToFileURL("shots/preview.html").href);
  for (let i = 0; i < +(process.argv[2] || 14); i++) {
    const url = await p.evaluate(
      ([i, run]) => {
        const img = document.createElement("img");
        img.width = 300;
        img.src = window.go(run ? 0 : i, run ? { t: i / 12 } : {});
        document.body.append(img);
        return img.src;
      },
      [i, !!process.argv[3]],
    );
    if (!process.argv[3])
      writeFileSync(
        "assets/poses/" + i + ".webp",
        Buffer.from(url.split(",")[1], "base64"),
      );
  }
  await p.screenshot({ path: "shots/grid.png", fullPage: true });
} finally {
  await browser.close();
}
