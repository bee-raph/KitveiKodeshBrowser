const fs = require("node:fs");
module.exports = function servePDF(req, res, file) {
  const size = fs.statSync(file).size;
  let start = 0,
    end = size - 1;
  const range = req.headers.range;
  if (range) {
    const match = /^bytes=(\d+)-(\d*)$/.exec(range);
    if (!match || +match[1] >= size || (match[2] && +match[2] < +match[1]))
      return res.writeHead(416, { "Content-Range": "bytes */" + size }).end();
    start = +match[1];
    if (match[2]) end = Math.min(+match[2], end);
    res.setHeader("Content-Range", "bytes " + start + "-" + end + "/" + size);
  }
  res.writeHead(range ? 206 : 200, {
    "Content-Type": "application/pdf",
    "Content-Length": end - start + 1,
    "Accept-Ranges": "bytes",
  });
  const stream = fs.createReadStream(file, { start, end });
  res.on("close", () => stream.destroy());
  stream.on("error", () => res.destroy()).pipe(res);
};
