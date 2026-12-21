import fs from "node:fs";
import { documents } from "./dump.mjs";
const selection = JSON.parse(fs.readFileSync("collections.json"));
const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
const wanted = new Map(selection.map((r, i) => [r[4], i]));
const found = new Set();
for (const d of documents()) {
  const i = wanted.get(d.title);
  if (
    i === undefined ||
    d.language !== "he" ||
    d.versionTitle !== selection[i][6]
  )
    continue;
  const { title, versionTitle, versionSource, license, chapter } = d;
  if (found.has(i)) throw Error(title);
  fs.writeFileSync(
    out + "/" + i + ".json",
    JSON.stringify({ title, versionTitle, versionSource, license, chapter }),
  );
  found.add(i);
}
console.log("Found", found.size);
if (found.size !== selection.length) throw Error("Missing editions");
const fd = fs.openSync(out + "/links.ndjson", "w");
const titles = [...wanted.keys()];
const pattern = new RegExp(
  "^(?:" +
    titles.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") +
    ")(?:, | [0-9])",
);
for (const link of documents(
  process.env.LINKS || "../ShassBrowser/.sefaria/dump/sefaria/links.bson",
)) {
  if (
    link.type === "commentary" &&
    link.refs?.length === 2 &&
    link.refs.some((t) => pattern.test(t))
  )
    fs.writeSync(fd, JSON.stringify(link.refs) + "\n");
}
fs.closeSync(fd);
