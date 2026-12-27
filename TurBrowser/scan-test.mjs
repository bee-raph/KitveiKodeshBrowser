import { chromium } from "../MikraotGedolot/node_modules/playwright-core/index.mjs";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
const read = (name) => JSON.parse(readFileSync("public/" + name + ".json"));
const { openings, issues } = read("scan-index"),
  progress = read("progress");
const { starts } = read("folios"),
  pages = read("pages");
const seen = new Set();
const previous = new Map();
const parts = ["Orach Chayim", "Yoreh Deah", "Even HaEzer", "Choshen Mishpat"];
for (const [part, vol, n, prior, p, x, y, support, reason] of openings) {
  const id = parts.indexOf(part) + "-" + n;
  assert.deepEqual(pages[id], [vol, prior]);
  assert.ok(!seen.has(id));
  seen.add(id);
  if (vol === 11) assert.equal(p, starts[n]);
  if (!p) {
    assert.equal(reason, "Missing heading");
    continue;
  }
  assert.ok(
    p >= (previous.get(vol) || 1) && x > 0 && x <= 1838 && y > 0 && y <= 2600,
  );
  previous.set(vol, p);
}
if (progress.phase === "recognition complete") {
  assert.equal(progress.pages, progress.recognized);
  assert.equal(progress.errors, 0);
  assert.equal(seen.size, Object.keys(pages).length);
}
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1150, height: 920 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  await p.goto("http://127.0.0.1:8793/progress.html");
  await p.waitForSelector("#results tr");
  await p.selectOption("#view", "gaps");
  await p.waitForSelector("#results tr a");
  assert.equal(
    await p.locator("#results tr").count(),
    read("tur-review").filter((r) => r[5].includes("space below Tur")).length,
  );
  await p.selectOption("#view", "missing");
  assert.equal(await p.locator("#results tr a").count(), 0);
  await p.selectOption("#view", "all");
  await p.selectOption("#chelek", "Orach Chayim");
  assert.equal(await p.locator("#results tr").count(), 697);
  await p.selectOption("#view", "pages");
  assert.equal(
    await p.locator("#results tr").count(),
    issues.filter((row) => row[0] === parts[0]).length,
  );
  await p.goto("http://127.0.0.1:8793/?layout=printed#0/0/4");
  await p.waitForSelector(
    '#printedPage[data-page="94"] .simanTitle[data-siman="4"]',
  );
  await p.selectOption("#chapter", "67");
  await p.waitForSelector(
    '#printedPage[data-page="363"] .simanTitle[data-siman="67"]',
  );
  await p.selectOption("#chapter", "19");
  await p.waitForSelector('#printedPage[data-page="172"]');
  assert.deepEqual(await p.locator(".simanTitle").allTextContents(), [
    "סימן יט",
    "סימן כ",
  ]);
  mkdirSync("dist/previews", { recursive: true });
  await p.pdf({
    path: "dist/previews/Tur-Orach-Chayim-19-20.pdf",
    preferCSSPageSize: true,
  });
  assert.deepEqual(errors, []);
  console.log(
    "Checked",
    seen.size,
    "openings, filters, chapter navigation and multi-siman page",
  );
} finally {
  await browser.close();
}
