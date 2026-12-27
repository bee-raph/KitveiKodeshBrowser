import assert from "node:assert/strict";
import fs from "node:fs";
import { layoutPage } from "./public/spacing.js";
const read = (path) => JSON.parse(fs.readFileSync("public/" + path + ".json"));
const edition = read("edition"),
  prior = read("pages");
const works = [
  "Tur",
  "Beit Yosef",
  "Bach",
  "Prisha",
  "Drisha",
  "Darkhei Moshe",
];
const parts = ["Orach Chayim", "Yoreh Deah", "Even HaEzer", "Choshen Mishpat"];
const words = (raw) =>
  raw
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .trim()
    .split(/\s+/);
const report = [
  [
    "Chelek",
    "Volume",
    "PDF page",
    "Siman",
    "Reflowed groups",
    "Check",
    "Open page",
  ],
];
const counts = { pages: 0, simanim: 0, reflowed: 0, review: 0, words: 0 };
for (const [id, { part, starts, pages }] of Object.entries(edition)) {
  const { rows, headers } =
    id === "11"
      ? { rows: read("classic"), headers: read("folios").headers }
      : read("daf-" + id);
  const docs = {},
    sources = {},
    taken = {};
  let previous = 0;
  for (const [n, p] of Object.entries(starts)) {
    const key = part + "-" + n;
    assert.equal(prior[key][0], Number(id));
    assert.ok(pages.includes(p) && p >= previous, key);
    assert.ok(
      (part === 1 && n === "169") ||
        headers[p].chapters.some((c) => c[0] === +n),
      key,
    );
    previous = p;
    docs[n] = read("texts/" + key);
    counts.simanim++;
    for (const [k, w] of works.entries())
      for (const [j, s] of (docs[n][w] || []).entries()) {
        const key = [n, k, j].join("/");
        sources[key] = words(s).length;
        taken[key] = new Uint8Array(sources[key]);
      }
  }
  const identity = (lines, mid) => {
    const sequence = [];
    for (const [x, , z, , n, k, parts] of lines) {
      const side = k ? Math.sign(x + z - 2 * mid) : 0;
      for (const [j, a, b] of parts) {
        const prev = sequence.at(-1);
        if (
          prev &&
          prev[0] === n &&
          prev[1] === k &&
          prev[2] === side &&
          prev[3] === j &&
          prev[5] === a
        )
          prev[5] = b;
        else sequence.push([n, k, side, j, a, b]);
      }
    }
    return sequence;
  };
  for (const p of pages) {
    const tag = id + "/" + p;
    const audit = [];
    const { rows: display, header } = layoutPage(
      rows[p],
      headers[p],
      docs,
      words,
      audit,
    );
    assert.deepEqual(
      identity(display, header.center),
      identity(rows[p], header.center),
      tag,
    );
    assert.deepEqual(
      new Set(display.map((r) => r[5]).filter(Boolean)),
      new Set(header.works.map((w) => w[0])),
      tag,
    );
    for (const [x, y, z, , n, k, intervals] of display) {
      assert.ok(x >= 0 && x < z && z <= 1838 && y > 0 && y <= 2600, tag);
      for (const [j, a, b] of intervals) {
        const key = [n, k, j].join("/");
        assert.ok(a >= 0 && a < b && b <= sources[key], tag + " " + key);
        for (let i = a; i < b; i++)
          assert.equal(taken[key][i]++, 0, tag + " duplicate " + key + " " + i);
        counts.words += b - a;
      }
    }
    const n = Object.keys(starts)
      .filter((n) => starts[n] <= p)
      .at(-1);
    const reflows = audit.filter((s) => s === "reflow").length;
    const flags = new Set(audit.filter((s) => s !== "reflow" && s !== "band"));
    const y = Math.max(...display.filter((r) => !r[5]).map((r) => r[1]));
    const next = Math.min(
      ...display
        .filter(
          (r) =>
            r[5] &&
            r[1] > y &&
            r[0] < header.center + 175 &&
            r[2] > header.center - 175,
        )
        .map((r) => r[1]),
      ...header.works.filter((w) => w[2] > y).map((w) => w[2]),
    );
    // A centered siman title occupies the opening. Check BOTH sides of
    // each intervening title with the original spacing threshold.
    const centers = [
      y,
      ...header.chapters
        .map((c) => c[2])
        .filter((t) => t > y && t < next)
        .sort((a, b) => a - b),
      next,
    ];
    if (
      Number.isFinite(y) &&
      Number.isFinite(next) &&
      centers.some((t, i) => i && t - centers[i - 1] > 115)
    )
      flags.add("space below Tur");
    counts.pages++;
    if (reflows) counts.reflowed++;
    if (flags.size) counts.review++;
    if (reflows || flags.size)
      report.push([
        parts[part],
        id,
        p,
        n,
        reflows,
        [...flags].join(" / "),
        "http://127.0.0.1:8793/?layout=printed#0/" + part + "/" + n + "/" + p,
      ]);
  }
  console.log("Checked volume", id, "through PDF", pages.at(-1), counts.pages);
}
assert.equal(counts.simanim, Object.keys(prior).length);
fs.writeFileSync(
  "reports/tur-spacing.csv",
  report.map((row) => row.join(",")).join("\n") + "\n",
);
console.log(counts);
