import { createServer } from "node:http";
import { createReadStream } from "node:fs";
createServer((req, res) => {
  if (!["/", "/Kinora.html"].includes(req.url)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { "Content-Type": "text/html;charset=utf-8" });
  createReadStream("dist/Kinora.html").pipe(res);
}).listen(4185, "127.0.0.1", () => console.log("Kinora http://127.0.0.1:4185"));
