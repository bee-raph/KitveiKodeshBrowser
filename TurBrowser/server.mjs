import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "application/javascript",
  ".mjs": "application/javascript",
  ".json": "application/json",
  ".bin": "application/octet-stream",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
};
createServer(async (req, res) => {
  const file =
    new URL(req.url, "http://localhost").pathname.slice(1) || "index.html";
  const type = mime[extname(file)];
  if (!type || !/^(?:(?:fonts|mefarshim|texts)\/)?[\w.-]+$/.test(file))
    return res.writeHead(404).end();
  try {
    const body = await readFile(new URL("public/" + file, import.meta.url));
    res.writeHead(200, { "Content-Type": type }).end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(8793, "127.0.0.1", () => console.log("http://127.0.0.1:8793"));
