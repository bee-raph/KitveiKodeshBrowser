import { _electron as electron } from "../MikraotGedolot/node_modules/playwright-core/index.mjs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const profile = mkdtempSync(tmpdir() + "/tur-");
for (const first of [true, false]) {
  const app = await electron.launch({
    executablePath: resolve(
      "dist/TurBrowser-darwin-universal/TurBrowser.app/Contents/MacOS/TurBrowser",
    ),
    args: ["--user-data-dir=" + profile],
    timeout: 15000,
  });
  try {
    const p = await app.firstWindow({ timeout: 9000 });
    p.setDefaultTimeout(8000);
    await p.waitForSelector("#printedPage");
    if (first) {
      assert.equal(
        await p.locator("#scan, #original, main canvas, main img").count(),
        0,
      );
      await p.selectOption("#chapter", "3");
      await p.waitForSelector('#printedPage[data-page="86"]');
    }
    assert.equal(await p.inputValue("#chapter"), "3");
    await p.click("#notebook");
    if (first) {
      await p.fill(".tiptap", "בדיקה");
      await p.waitForFunction(
        () => document.querySelector("#notes output").textContent.length > 0,
      );
    } else assert.equal(await p.innerText(".tiptap"), "בדיקה");
    console.log(await p.title());
    if (!first) {
      await p.click("#close");
      await p.selectOption("#part", "2");
      await p.waitForSelector('#printedPage[data-volume="8"]');
      await p.selectOption("#chapter", "119");
      await p.waitForSelector(
        '#printedPage[data-volume="23"][data-page="31"] .turLine .passage[data-source^="2-119-Tur-"]',
      );
      console.log(await p.title());
    }
  } finally {
    await app.close();
  }
}
