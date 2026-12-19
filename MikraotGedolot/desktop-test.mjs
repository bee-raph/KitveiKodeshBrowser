import { _electron as electron } from "playwright-core";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const profile = mkdtempSync(tmpdir() + "/mikra-");
for (const first of [true, false]) {
  const app = await electron.launch({
    executablePath: resolve(
      "dist/MikraotGedolot-darwin-universal/MikraotGedolot.app/Contents/MacOS/MikraotGedolot",
    ),
    args: ["--user-data-dir=" + profile],
    timeout: 12000,
  });
  try {
    const p = await app.firstWindow({ timeout: 8000 });
    p.setDefaultTimeout(5000);
    await p.waitForSelector(".base");
    if (first) {
      await p.selectOption("#book", "3");
      await p.waitForSelector('section#work0:has-text("מִדְבַּר")').catch(() => {});
    }
    assert.equal(await p.inputValue("#book"), "3");
    await p.click("#notes summary");
    if (first) {
      await p.locator(".tiptap").fill("בדיקה");
      await p.waitForSelector('output:has-text("נשמר")');
    } else await p.waitForSelector('.tiptap:has-text("בדיקה")');
    console.log(await p.title());
  } finally {
    await app.close();
  }
}
