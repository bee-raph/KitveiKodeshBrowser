import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 890 } });
  const errors = [];
  p.setDefaultTimeout(7500);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 150));
  });
  const url = "http://127.0.0.1:8791/";
  await p.route("**/*", (route) => {
    if (route.request().url().startsWith(url)) return route.continue();
    errors.push(route.request().url().slice(0, 120));
    return route.abort();
  });
  await p.goto(url + "#Genesis.1.1");
  await p.waitForSelector(".base");
  await p.evaluate(() => document.fonts.ready);
  const pdfDir = mkdtempSync(join(tmpdir(), "mikraot-"));
  async function pdf(name) {
    const path = join(pdfDir, name + ".pdf");
    await p.pdf({ path, preferCSSPageSize: true, printBackground: true });
    return execFileSync("pdftotext", ["-raw", path, "-"], {
      encoding: "utf8",
    }).replace(/[^א-ת]/g, "");
  }
  const initial = await pdf("initial");
  assert.ok(initial.length > 300);
  await p.click("#settings");
  assert.equal(await p.locator("#works input:checked").count(), 10);
  assert.equal(
    await p.locator('#works input[data-work="21"]').isChecked(),
    false,
  );
  await p.uncheck('#works input[data-work="10"]');
  await p.check('#works input[data-work="21"]');
  await p.click("#panel button");
  await p.waitForSelector("#work21 .passage");
  assert.equal(await p.locator("#work10").count(), 0);
  const visible = await pdf("selected");
  assert.notEqual(visible, initial);
  assert.ok(visible.includes("חזקוני") || visible.includes("ינוקזח"));
  await p.locator("#work0 .passage").first().click({ button: "right" });
  await p.click("#mfContext");
  await p.waitForSelector("#mfText article");
  console.log("Verse", await p.locator("#mfTitle").textContent());
  assert.equal(
    await p.locator("#mfScope [aria-pressed=true]").textContent(),
    "הפסוק",
  );
  await p
    .locator("#mfList button")
    .filter({ hasText: "אברבנאל" })
    .first()
    .click();
  await p.waitForSelector("#mfText article");
  assert.ok((await p.locator("#mfText").innerText()).length > 100);
  assert.equal(await pdf("dialog"), visible);
  console.log("PDF checked", pdfDir);
  await p.click("#mfMore");
  await p.locator("#mfTools button").first().click();
  await p.locator("#mfTabs button").last().click();
  assert.equal(await p.locator("#mfList button").count(), 1);
  await p.locator("#mfScope button").nth(1).click();
  await p.waitForSelector("#mfText article");
  await p.locator("#mfScope button").last().click();
  assert.equal(await p.locator("#mfList button").count(), 46);
  const total = await p.evaluate(async () => {
    let n = 0;
    for (const b of document.querySelectorAll("#mfList button")) {
      await b.onclick();
      const menu = document.querySelector("#mfTools select");
      for (const option of menu.options) {
        menu.value = option.value;
        await menu.onchange();
        if (!document.querySelector("#mfText article"))
          throw Error(option.text);
        n++;
      }
    }
    return n;
  });
  assert.equal(total, 155);
  console.log("Opened", total, "records");
  await p.keyboard.press("Escape");
  await p.reload();
  await p.waitForSelector("#work21 .passage");
  await p.click("#mfOpen");
  await p.waitForSelector("#mfText article");
  await p.locator("#mfScope button").last().click();
  await p.locator("#mfTabs button").last().click();
  assert.equal(await p.locator("#mfList button").count(), 1);
  const { books } = JSON.parse(readFileSync("public/catalog.json"));
  const tested = new Set();
  for (const [b, info] of books.entries()) {
    for (const id of Object.keys(info.works)) {
      if (!info.works[id].collection || tested.has(id)) continue;
      for (const c of info.counts.keys()) {
        const rows = JSON.parse(
          readFileSync("public/texts/" + b + "-" + c + ".json"),
        );
        const v = rows.findIndex((row) => row[id]?.length);
        if (v < 0) continue;
        await p.evaluate(() => localStorage.clear());
        await p.goto("about:blank");
        await p.goto(
          url +
            "#" +
            info.title.replaceAll(" ", "_") +
            "." +
            (c + 1) +
            "." +
            (v + 1),
        );
        await p.waitForSelector(".base");
        await p.click("#settings");
        const box = p.locator('#works input[data-work="' + id + '"]');
        if (await box.isDisabled())
          await p.locator("#works input:checked:enabled").last().uncheck();
        await box.check();
        await p.click("#panel button");
        await p.waitForSelector("#work" + id + " .passage");
        tested.add(id);
        break;
      }
    }
  }
  assert.equal(tested.size, 13); // Jerusalem and Chronicles share one collection.
  console.log("All on-page titles rendered");
  assert.deepEqual(errors, []);
  console.log("Offline popup, favorites and selected works passed");
} finally {
  await browser.close();
}
