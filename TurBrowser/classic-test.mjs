import { chromium } from "../MikraotGedolot/node_modules/playwright-core/index.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { layoutPage } from "./public/spacing.js";
const read = (path) => JSON.parse(readFileSync("public/" + path + ".json"));
const mapping = read("classic"),
  { headers } = read("folios");
const docs = Array.from({ length: 128 }, (_, i) => i && read("texts/0-" + i));
const works = ["Tur", "Beit Yosef", "Bach", "Prisha", "Drisha"];
const words = (raw) =>
  raw
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .trim()
    .split(/\s+/);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 1080 } });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.log(e);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  await p.goto("http://127.0.0.1:8793/#0/0/1");
  await p.waitForSelector("#printedPage");
  await p.screenshot({ path: "/tmp/reader-daf.png" });
  assert.equal(await p.locator(".simanTitle").innerText(), "סימן א");
  assert.deepEqual(await p.locator(".workTitle").allTextContents(), [
    "בית חדש",
    "בית יוסף",
    "פרישה",
    "דרישה",
  ]);
  assert.match(
    await p.locator(".turLine").first().textContent(),
    /יהודה בן תימא/,
  );
  assert.equal(
    await p.locator("#scan, #original, main canvas, main img").count(),
    0,
  );
  await p.pdf({ path: "/tmp/reader-daf.pdf", preferCSSPageSize: true });
  await p.locator(".turLine .marker").first().click();
  await p.waitForSelector("#mfText .marked");
  await p.click("#close");
  await p.evaluate(() => {
    const lines = document.querySelectorAll(".turLine .passage");
    const selection = getSelection(),
      range = document.createRange();
    range.setStart(lines[0], 0);
    const last = lines[lines.length - 1];
    range.setEnd(last, last.childNodes.length);
    selection.removeAllRanges();
    selection.addRange(range);
    const clipboardData = new DataTransfer();
    document.body.dispatchEvent(
      new ClipboardEvent("copy", {
        clipboardData,
        bubbles: true,
        cancelable: true,
      }),
    );
    window.result = clipboardData.getData("text/plain");
    selection.removeAllRanges();
  });
  assert.equal(
    await p.evaluate(() => window.result),
    "יהודה בן תימא אומר הוי עז כנמר וקל כנשר רץ כצבי וגבור כארי לעשות רצון אביך שבשמים פרט ארבעה דברים בעבודת הבורא יתברך והתחיל בעז כנמר לפי שהוא",
  );
  await p.selectOption("#uiLanguage", "en");
  await p.waitForSelector("html[lang=en] #printedPage");
  await p.click("#sheetNew");
  await p.fill("#sheet-name", "Test");
  await p.fill("#sheet-title", "Classic");
  await p
    .locator("#sheets")
    .getByRole("button", { name: "Save and collect sources", exact: true })
    .click();
  await p.locator(".turLine .sourceCheck").first().check();
  await p
    .locator('.printLine[data-work="Beit Yosef"] .sourceCheck')
    .first()
    .check();
  const entries = await p.evaluate(
    () => JSON.parse(localStorage.getItem("kitvei:v1:sheets")).items[0].sources,
  );
  assert.equal(entries.length, 2);
  assert.equal(entries[0].text.split(/\s+/).length, 500);
  await p.click(".sheetStop");
  await p.keyboard.press("ArrowLeft");
  await p.waitForSelector('#printedPage[data-page="76"]');
  assert.deepEqual(
    (await p.locator(".workTitle").allTextContents()).slice(0, 2),
    ["בית יוסף", "בית חדש"],
  );
  const collisions = [];
  const typographyErrors = [];
  for (let i = 75; i <= 548; i++) {
    await p.selectOption("#folio", String(i));
    await p.waitForSelector('#printedPage[data-page="' + i + '"]');
    const problems = await p.evaluate(() => {
      const sheet = document.querySelector("#printedPage");
      const issues = [];
      if (sheet.offsetHeight > 2600) issues.push(sheet.offsetHeight);
      const rects = [];
      for (const ink of sheet.querySelectorAll(".ink")) {
        const line = ink.parentElement;
        const font = line.classList.contains("topicTitle")
          ? 43
          : line.dataset.work === "Tur"
            ? 36
            : line.dataset.work === "Prisha"
              ? 24
              : 27;
        if (
          getComputedStyle(ink).fontSize !== font + "px" ||
          getComputedStyle(ink).transform !== "none" ||
          !ink.innerText.length ||
          ink.offsetWidth !== line.offsetWidth ||
          ink.scrollWidth > line.offsetWidth + 1
        )
          issues.push(line.dataset.work);
        const r = ink.getBoundingClientRect();
        if (
          rects.some(
            (b) =>
              Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 &&
              Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1,
          )
        )
          issues.push("overlap");
        rects.push(r);
      }
      return issues;
    });
    if (problems.length) typographyErrors.push([i, problems]);
    const touch = await p.evaluate(() => {
      const lines = [...document.querySelectorAll(".printLine .ink")].map(
        (el) => el.getBoundingClientRect(),
      );
      return [...document.querySelectorAll(".dafTitle")]
        .filter((el) => {
          const b = el.getBoundingClientRect();
          return lines.some(
            (r) =>
              Math.min(r.right, b.right) - Math.max(r.left, b.left) > 3 &&
              Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 3,
          );
        })
        .map((el) => el.textContent);
    });
    if (touch.length) collisions.push([i, touch]);
    const rendered = await p.evaluate(() =>
      Array.from(document.querySelectorAll(".printLine"), (line) => {
        const ink = line.querySelector(".ink");
        const text = ink.cloneNode(true);
        text.querySelectorAll("button").forEach((el) => el.remove());
        return {
          work: line.dataset.work,
          siman: Number(line.dataset.siman),
          left: line.offsetLeft,
          right: line.offsetLeft + line.offsetWidth,
          alignment: getComputedStyle(ink).textAlignLast,
          justified: getComputedStyle(ink).textAlignLast === "justify",
          parts: Array.from(text.children, (el) => [
            el.dataset.source,
            el.textContent.trim(),
          ]),
        };
      }),
    );
    const { rows } = layoutPage(mapping[i], headers[i], docs, words);
    assert.equal(rendered.length, rows.length);
    assert.ok(
      rendered.some((r) => r.justified),
      "No justification on " + i,
    );
    for (const [index, [left, , right, , n, k, parts]] of rows.entries()) {
      const actual = rendered[index],
        work = works[k];
      const where = "Page " + i + " line " + index;
      assert.equal(actual.work, work, where);
      assert.equal(actual.siman, n, where);
      assert.ok(actual.left >= left && actual.right <= right, where);
      if (work === "Tur") {
        assert.equal(actual.left, left, where);
        assert.equal(actual.right, right, where);
        assert.notEqual(actual.alignment, "center", where);
        if (i === 75) assert.ok(actual.justified, where);
      }
      assert.deepEqual(
        actual.parts,
        parts.map(([j, a, b]) => [
          "0-" + n + "-" + work + "-" + (j + 1),
          words(docs[n][work][j]).slice(a, b).join(" "),
        ]),
        where,
      );
    }
    if ([82, 95, 100, 104, 107, 122, 125, 128, 135].includes(i))
      await p.screenshot({ path: "/tmp/daf-" + i + ".png" });
  }
  assert.deepEqual(collisions, []);
  assert.deepEqual(typographyErrors, []);
  assert.equal(await p.inputValue("#chapter"), "127");
  assert.equal(await p.locator("main canvas, main img").count(), 0);
  await p.selectOption("#chapter", "12");
  await p.waitForSelector('#printedPage[data-page="150"]');
  await p.selectOption("#chapter", "128");
  await p.waitForSelector('#printedPage[data-volume="12"][data-page="33"]');
  await p.selectOption("#part", "2");
  await p.waitForSelector('#printedPage[data-volume="8"]');
  await p.selectOption("#chapter", "119");
  await p.waitForSelector('#printedPage[data-volume="23"][data-page="31"]');
  await p.pdf({
    path: "dist/previews/Tur-Even-HaEzer-119.pdf",
    preferCSSPageSize: true,
  });
  await p.click("#older");
  await p.waitForSelector('#printedPage[data-volume="9"][data-page="408"]');
  await p.click("#newer");
  await p.waitForSelector('#printedPage[data-volume="23"][data-page="31"]');
  await p.selectOption("#chapter", "178");
  await p.waitForSelector('#printedPage[data-volume="23"][data-page="607"]');
  await p.selectOption("#part", "3");
  await p.waitForSelector('#printedPage[data-volume="0"]');
  await p.selectOption("#chapter", "426");
  await p.waitForSelector('#printedPage[data-volume="5"]');
  await p.selectOption("#part", "1");
  await p.waitForSelector('#printedPage[data-volume="17"]');
  await p.selectOption("#chapter", "304");
  await p.waitForSelector('#printedPage[data-volume="21"][data-page="378"]');
  await p.selectOption("#chapter", "169");
  await p.waitForSelector('#printedPage[data-volume="18"][data-page="413"]');
  await p.selectOption("#book", "1");
  await p.waitForSelector("#center");
  assert.ok(await p.isHidden("#classicNav"));
  await p.goto("http://127.0.0.1:8793/review.html");
  await p.waitForSelector("#pages a");
  await p.selectOption("#priority", "all");
  assert.equal(await p.locator("#pages a").count(), 474);
  await p.selectOption("#priority", "2");
  await p.selectOption("#order", "tur");
  await p.fill("#query", "Tur gap");
  const href = await p.locator("#pages a").first().getAttribute("href");
  await p.goto(new URL(href, p.url()).href);
  await p.waitForSelector(
    '#printedPage[data-page="' + href.split("/").pop() + '"]',
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
