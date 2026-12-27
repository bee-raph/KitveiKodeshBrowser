import { layoutPage } from "./public/spacing.js";
import fs from "node:fs";
import assert from "node:assert/strict";
const read = (f) => JSON.parse(fs.readFileSync(f + ".json"));
const { counts } = read("public/texts/catalog");
assert.deepEqual(counts, [
  [697, 697],
  [403, 403],
  [178, 178],
  [426, 427],
]);
const pages = read("public/pages"),
  volumes = read("volumes");
let total = 0;
for (const [p, [tur, sa]] of counts.entries()) {
  let prev;
  for (let n = 1; n <= sa; n++) {
    const k = p + "-" + n,
      doc = read("public/texts/" + k);
    if (n <= tur) assert.ok(doc.Tur.some(Boolean), k);
    if (p !== 1 || n !== 169) assert.ok(doc["Shulchan Arukh"].some(Boolean), k);
    if (n > tur) continue;
    const [v, q] = pages[k];
    assert.equal(volumes[v].part, p);
    assert.ok(q > 0 && q <= volumes[v].count, k);
    if (prev?.[0] === v)
      assert.ok(q >= prev[1], k + " " + prev + " " + pages[k]);
    prev = pages[k];
    total++;
  }
}
assert.equal(total, Object.keys(pages).length);
console.log(total, "scan links");
const classic = read("public/classic");
const { starts, last, headers } = read("public/folios");
assert.equal(starts.length, 128);
assert.equal(last, 548);
assert.equal(Object.keys(classic).length, last - 74);
for (let n = 1; n < starts.length; n++) {
  assert.ok(starts[n] >= starts[n - 1]);
  assert.ok(
    headers[starts[n]].chapters.some(([chapter]) => chapter === n) &&
      [starts[n], starts[n] + 1].some((p) =>
        classic[p]?.some((r) => r[4] === n && r[5] === 0),
      ),
    "Missing Tur opening for " + n,
  );
}
const works = ["Tur", "Beit Yosef", "Bach", "Prisha", "Drisha"];
const docs = [
  null,
  ...Array.from({ length: starts.length - 1 }, (_, i) =>
    read("public/texts/0-" + (i + 1)),
  ),
];
const intervals = new Set(),
  totals = works.map(() => 0);
for (let page = 75; page <= last; page++) {
  const original = classic[page];
  const { rows: regions, header } = layoutPage(
    original,
    headers[page],
    docs,
    (raw) =>
      raw
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .trim()
        .split(/\s+/),
  );
  const identities = (rows) =>
    rows
      .filter((r) => r[5])
      .flatMap(([x, , z, , n, k, parts]) =>
        parts.flatMap(([j, a, b]) =>
          Array.from({ length: b - a }, (_, i) => [
            n,
            k,
            j,
            a + i,
            (x + z) / 2 < header.center,
          ]),
        ),
      );
  assert.deepEqual(
    identities(regions),
    identities(original),
    "Commentary changed on " + page,
  );
  if (page === 75)
    for (const k of [1, 2]) {
      const bottom = Math.max(...regions.filter((r) => !r[5]).map((r) => r[1]));
      const next = regions.find(
        (r) => r[5] === k && r[1] > bottom && r[2] - r[0] > 700,
      );
      assert.ok(next && next[1] - bottom <= 65);
    }
  const tur = (rows) =>
    rows
      .filter((r) => !r[5])
      .flatMap((r) =>
        r[6].flatMap(([j, a, b]) =>
          Array.from({ length: b - a }, (_, i) => [r[4], j, a + i]),
        ),
      );
  assert.deepEqual(tur(regions), tur(original), "Tur changed on " + page);
  assert.ok(regions.length);
  assert.deepEqual(
    new Set(headers[page].works.map((r) => r[0])),
    new Set(regions.map((r) => r[5]).filter(Boolean)),
    "Untitled commentary on " + page,
  );
  for (const [n, x, y] of header.chapters) {
    assert.equal(starts[n], page);
    assert.ok(
      !regions.some(
        ([l, t, r]) => Math.abs(t - y) < 40 && r > x - 110 && l < x + 110,
      ),
      "Siman heading collision on " + page,
    );
  }
  for (const [i, [x, y, r, h, n, k, parts]] of regions.entries()) {
    assert.ok(x >= 0 && y > 0 && r > x && r <= 1838 && y <= 2600);
    for (const [x2, y2, r2] of regions.slice(0, i))
      assert.ok(
        Math.abs(y - y2) >= 25 || Math.min(r2, r) - Math.max(x, x2) <= 12,
        "overlap on " + page,
      );
    for (const [j, a, b] of parts) {
      const words = docs[n][works[k]][j]
        .replace(/<[^>]*>/g, "")
        .replace(/&nbsp;/g, " ")
        .trim()
        .split(/\s+/);
      assert.ok(a >= 0 && b <= words.length && a < b);
      for (let u = a; u < b; u++) {
        const id = [n, k, j, u].join("/");
        assert.ok(!intervals.has(id), id);
        intervals.add(id);
        totals[k]++;
      }
    }
  }
}
assert.equal(
  [...intervals].filter((id) => {
    const [n, k] = id.split("/");
    return Number(n) <= 10 && k === "0";
  }).length,
  1788,
);
assert.ok(totals[0] >= 27500);
console.log(
  "Mapped Sefaria words",
  Object.fromEntries(works.map((k, i) => [k, totals[i]])),
);
