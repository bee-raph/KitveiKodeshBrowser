import { chromium } from "../MikraotGedolot/node_modules/playwright-core/index.mjs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1320, height: 880 } });
  p.setDefaultTimeout(8000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e);
    errors.push(e);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  await p.goto("http://127.0.0.1:8793/");
  await p.waitForSelector("#printedPage");
  await p.click("#classic");
  await p.waitForSelector("#center");
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: "/tmp/tur-reader.png" });
  await p.click(".marker");
  await p.waitForSelector("#mfText .marked");
  await p.click("#notebook");
  await p.fill(".tiptap", "test");
  await p.click("#close");
  assert.equal(
    await p.locator("#scan, #original, main canvas, main img").count(),
    0,
  );
  await p.selectOption("#uiLanguage", "en");
  await p.waitForSelector("html[lang=en] #center");
  await p.click("#notebook");
  assert.equal(await p.innerText(".tiptap"), "test");
  await p.click("#close");
  await p.click("#sheetNew");
  await p.fill("#sheet-name", "Reader");
  await p.fill("#sheet-title", "TurTest");
  const action = (name) =>
    p.locator("#sheets").getByRole("button", { name, exact: true }).click();
  await action("Save and collect sources");
  await p.locator("#center .sourceCheck").first().check();
  await p.click("#comments");
  await p.locator("#mfText .sourceCheck").first().check();
  await p.click("#close");
  const sheet = await p.evaluate(
    () => JSON.parse(localStorage.getItem("kitvei:v1:sheets")).items[0],
  );
  assert.equal(sheet.sources.length, 2);
  assert.ok(sheet.sources[0].text.includes("יהודה בן תימא"));
  assert.ok(sheet.sources[1].ref.includes("Beit Yosef"));
  await p.click(".sheetStop");
  await p.click("#sheetList");
  await action("Preview");
  await p.pdf({ path: "/tmp/tur-sheet.pdf", preferCSSPageSize: true });
  await p.keyboard.press("Escape");
  await p.waitForSelector("body:not(.sheetPreview)");
  await p.pdf({ path: "/tmp/tur-study.pdf", preferCSSPageSize: true });
  for (let i = 0; i < 2; i++) {
    await p.selectOption("#book", String(i));
    for (let j = 0; j < 4; j++) {
      await p.selectOption("#part", String(j));
      await p.waitForFunction(
        ([i, j]) =>
          document.title.startsWith(
            (i ? "Shulchan Arukh" : "Tur") +
              " " +
              ["Orach", "Yoreh", "Even", "Choshen"][j],
          ),
        [i, j],
      );
      assert.ok(await p.locator(".wing .passage").count());
    }
  }
  await p.click("#next");
  await p.waitForFunction(() => document.title.endsWith(" 2"));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "/tmp/tur-mobile.png" });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
