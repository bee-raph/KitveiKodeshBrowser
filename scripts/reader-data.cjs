// Desktop-only. Keep the reader URLs and parsed values identical to the web edition.
const { readFile } = require("node:fs/promises");
const { join } = require("node:path");

const folders = ["texts", "geometry", "margins"];

async function sendResource(res, root, file, type) {
  // Called after the server checks the request path. Commentary .bin files
  // have their own decompression in the worker and must stay opaque here.
  const gzip = file.endsWith(".json") && folders.includes(file.split("/")[0]);
  const data = await readFile(join(root, gzip ? file + ".gz" : file));
  const headers = { "Content-Type": type, "Content-Length": data.length };
  if (gzip) headers["Content-Encoding"] = "gzip";
  res.writeHead(200, headers).end(data);
}

module.exports = { folders, sendResource };
