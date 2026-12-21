import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ranges } from "./public/ranges.js";
const json = (name) => JSON.parse(readFileSync("public/" + name + ".json"));
const { books } = json("catalog");
test("all chapters have aligned text, Rashi editions and continuous verse ranges", () => {
  let chapters = 0,
    verses = 0,
    spreads = 0;
  assert.equal(books.length, 39);
  for (const [i, b] of books.entries()) {
    assert.ok(b.works[2]);
    if (i < 5) for (let j = 0; j <= 11; j++) assert.ok(b.works[j]);
    for (const [c, count] of b.counts.entries()) {
      const rows = json("texts/" + i + "-" + c);
      assert.equal(rows.length, count);
      chapters++;
      verses += count;
      const stops = ranges(rows);
      assert.equal(stops[0], 0);
      assert.equal(stops.at(-1), count);
      for (let k = 1; k < stops.length; k++) {
        spreads++;
        const slice = rows.slice(stops[k - 1], stops[k]);
        assert.ok(slice.length);
        assert.ok(
          slice.some((r) => Object.keys(r).some((j) => +j > 2 && +j !== 12)),
        );
        for (const row of slice) {
          assert.ok(row[0][0].trim());
          if (i < 5) assert.ok(row[1][0].trim());
          for (const j in row) assert.ok(b.works[j]);
        }
      }
    }
  }
  assert.equal(chapters, 929);
  assert.equal(verses, 23206);
  console.log({ chapters, verses, spreads });
});
import {
  readingAt,
  adjacent,
  readingLimits,
  contains,
} from "./public/readings.js";
test("All readings fit the local verse numbering and follow their parts in order", () => {
  const readings = json("readings");
  assert.equal(readings.filter((r) => !r.category).length, 61);
  assert.equal(readings.filter((r) => r.category).length, 46);
  const verses = new Set();
  for (const [index, r] of readings.entries()) {
    assert.ok(r.name);
    for (const key of ["torah", "ashkenaz", "sepharad", "chabad"]) {
      if (key === "torah")
        for (const [n, choice] of (r.variants ?? []).entries()) {
          let route = readingAt(readings, key, index, 0, n);
          for (const range of choice.torah) {
            assert.deepEqual(route.range, range);
            const [i, c, v, e, w] = range;
            assert.ok(
              i < 5 && books[i].counts[c] > v && books[i].counts[e] > w,
            );
            route = adjacent(readings, route, true);
          }
          assert.equal(route, null);
        }
      let route = readingAt(readings, key, index),
        n = 0;
      while (route) {
        assert.equal(n++, route.part);
        const [i, c, v, end, last] = route.range;
        assert.ok(books[i].counts[c] > v && books[i].counts[end] > last);
        assert.ok(
          contains(route.range, i, c, v) && contains(route.range, i, end, last),
        );
        for (let ch = c; ch <= end; ch++) {
          const [start, stop] = readingLimits(route, ch);
          for (let x = start; x <= Math.min(stop, books[i].counts[ch] - 1); x++)
            if (key === "torah" && index < 54) {
              const ref = [i, ch, x].join(":");
              assert.ok(!verses.has(ref), ref);
              verses.add(ref);
            }
        }
        route = adjacent(readings, route, true);
      }
      assert.ok(n > 0 && n === r[key].length);
    }
  }
  assert.equal(
    verses.size,
    books
      .slice(0, 5)
      .flatMap((b) => b.counts)
      .reduce((a, b) => a + b),
  );
});

test("Chabad readings for Vayetze and Shemot", () => {
  const readings = json("readings");
  assert.deepEqual(readings[6].chabad, [[14, 10, 6, 11, 13]]);
  assert.deepEqual(readings[12].chabad, [
    [11, 26, 5, 27, 12],
    [11, 28, 21, 28, 22],
  ]);
  assert.deepEqual(readings[12].sepharad, [[12, 0, 0, 1, 2]]);
});

test("Community readings are scoped to documented ranges and missing entries stay missing", () => {
  const all = json("readings");
  for (const key of ["yemen", "italy", "iraq", "tunis", "romaniote"]) {
    for (const [i, r] of all.entries()) {
      if (!r[key]) {
        assert.equal(readingAt(all, key, i), null);
        continue;
      }
      for (const variant of [null, ...(r.variants ?? []).keys()]) {
        const parts = r.variants?.[variant]?.[key] ?? r[key];
        let route = readingAt(all, key, i, 0, variant);
        for (const range of parts) {
          assert.deepEqual(route.range, range);
          const [b, c, v, e, l] = range;
          assert.ok(
            b >= 5 &&
              b < 26 &&
              books[b].counts[c] > v &&
              books[b].counts[e] > l,
          );
          if (route.opening) assert.equal(readingLimits(route, c)[1], Infinity);
          route = adjacent(all, route, true);
        }
        assert.equal(route, null);
      }
    }
  }
  for (const key of ["yemen", "italy", "iraq"])
    assert.ok(all.slice(79, 95).every((r) => r[key]?.length));
  assert.equal(readingAt(all, "romaniote", 68), null);
  assert.deepEqual(all[12].iraq, [[13, 15, 0, 15, 12]]);
  assert.deepEqual(all[12].tunis, [[13, 15, 0, 15, 12]]);
  assert.deepEqual(all[12].yemen, [[13, 15, 0, 15, 13]]);
  assert.deepEqual(all[14].tunis, [[11, 18, 0, 18, 24]]);
  assert.equal(all[82].italy.length, 3);
  assert.equal(all[77].variants[0].yemen.length, 2);
  assert.deepEqual(all[80].iraq, [[12, 30, 1, 30, 19]]);
});

test("the four full editions align with all 929 chapters and leave page ranges unchanged", () => {
  const catalog = json("translations");
  assert.equal(catalog.length, books.length);
  for (const [i, b] of books.entries()) {
    const editions = Object.entries(catalog[i]);
    assert.deepEqual(
      editions.map(([, w]) => w.lang),
      ["en", "fr", "es", "de"],
    );
    assert.equal(editions.filter(([, w]) => !w.local).length, 1);
    for (const [c, count] of b.counts.entries()) {
      const data = json("texts/tr-" + i + "-" + c);
      for (const [id, w] of editions) {
        if (!w.local) {
          assert.equal(data[id], undefined);
          continue;
        }
        assert.equal(data[id].length, count);
        assert.ok(
          data[id].every((text) => typeof text === "string" && text.trim()),
        );
      }
    }
  }
  assert.match(json("texts/tr-5-20")[101][35], /Bécer/);
  assert.match(json("texts/tr-5-20")[101][36], /Kedémot/);
});

import { weekly } from "./public/weekly.js";
test("weekly calendar includes Saturday and distinguishes regional readings", () => {
  for (const [date, il, abroad] of [
    ["2022-04-23", 28, 92],
    ["2022-04-24", 29, 28],
    ["2023-10-07", 87, 86],
    ["2026-05-23", 34, 94],
    ["2026-12-20", 11, 11],
  ]) {
    const result = weekly(Date.parse(date));
    assert.equal(result.israel.index, il);
    assert.equal(result.diaspora.index, abroad);
    assert.equal(new Date(result.saturday).getUTCDay(), 6);
  }
});
test("every weekly calendar link resolves to a Torah passage", async () => {
  const { readingAt } = await import("./public/readings.js");
  const data = json("readings");
  const codes = new Set();
  for (let d = Date.UTC(1900, 0, 1); d < Date.UTC(2201, 0, 1); d += 604800000) {
    const { israel, diaspora } = weekly(d);
    for (const { index, variant } of [israel, diaspora]) {
      codes.add(index);
      assert.ok(readingAt(data, "torah", index, 0, variant));
    }
  }
  for (let i = 54; i <= 60; i++) assert.ok(codes.has(i));
});

import { gunzipSync } from "node:zlib";
test("offline commentary slices and verse indexes agree across all 39 parts", () => {
  const load = (key) =>
    JSON.parse(gunzipSync(readFileSync("public/mefarshim/" + key + ".bin")));
  const [series, editions] = load("catalog");
  assert.equal(series.length, 46);
  assert.equal(editions.length, 155);
  const seen = new Set(),
    page = new Set();
  let total = 0;
  for (const [id, edition] of editions.entries()) {
    let next = 0;
    for (const [start, heading] of edition[7]) {
      assert.equal(start, next);
      const slice = load("t" + id + "-" + start);
      assert.equal(slice[0][0], heading);
      assert.ok(slice.every(([, text]) => text.trim()));
      next += slice.length;
    }
    assert.equal(next, edition[6]);
    total += next;
  }
  assert.equal(total, 114150);
  for (const [b, book] of books.entries()) {
    for (const w of Object.values(book.works))
      if (w?.collection) page.add(w.collection);
    const index = load("book" + b);
    assert.equal(index.length, book.counts.length);
    for (const [c, links] of index.entries()) {
      for (const [id, pos, start, end] of links) {
        assert.ok(pos >= 0 && pos < editions[id][6]);
        assert.ok(start >= 1 && start <= end && end <= book.counts[c]);
        seen.add(series[editions[id][0]][0]);
      }
    }
  }
  assert.equal(seen.size, 46);
  assert.equal(page.size, 12);
});
