import { createServer } from "node:http";
import { createReadStream, existsSync } from "node:fs";
// Allow only built site files, with the same path prefix used by Pages.
export function siteServer() {
  return createServer((req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
    const name = path.slice("/kinora/".length) || "index.html";
    const file = "dist/site/" + name;
    if (
      !path.startsWith("/kinora/") ||
      !/^[-a-z0-9]+\.[a-z]+$/.test(name) ||
      !existsSync(file)
    ) {
      res.writeHead(404);
      res.end();
      return;
    }
    const mime = {
      html: "text/html;charset=utf-8",
      webmanifest: "application/manifest+json",
      png: "image/png",
      js: "application/javascript",
    };
    res.writeHead(200, {
      "Content-Type": mime[name.split(".").pop()] || "application/octet-stream",
    });
    createReadStream(file).pipe(res);
  });
}
