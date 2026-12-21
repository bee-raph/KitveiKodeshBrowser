// Offline browser integration test. Run from the repository root with Chrome and pdftotext.
import { chromium } from "../MikraotGedolot/node_modules/playwright-core/index.mjs";
import { readFileSync } from "node:fs";
import { resolve, sep } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
for (const file of ["study.js", "study.css", "english.js", "sheet-logo.svg"]) {
  assert.deepEqual(
    readFileSync("ShassBrowser/public/" + file),
    readFileSync("MikraotGedolot/public/" + file),
  );
}
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.stack?.slice(0, 360));
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log("console", m.text().slice(0, 130));
  });
  p.on("dialog", (d) => {
    console.log("dialog", d.message());
    d.accept();
  });
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url());
    const [, app, ...path] = u.pathname.split("/");
    const folder = { shass: "ShassBrowser", tanakh: "MikraotGedolot" }[app];
    if (!folder || u.host !== "reader.test") return r.abort();
    const root = resolve(folder, "public");
    const file = resolve(root, path.join("/") || "index.html");
    if (!file.startsWith(root + sep)) return r.abort();
    return r.fulfill({ path: file });
  });
  const go = async (sh) => {
    await p.goto(
      "https://reader.test/" +
        (sh ? "shass/?daf=Pesachim.2a" : "tanakh/#Genesis.1.1"),
    );
    await p.waitForSelector(sh ? "#paper .line.g" : "#work0 .passage");
    await p.evaluate(() => document.fonts.ready);
  };
  const click = async (s) => p.locator(s).first().click();
  const action = async (text) =>
    p
      .locator("#sheets")
      .getByRole("button", { name: text, exact: true })
      .click();
  const change = async (lang, sh) => {
    await Promise.all([
      p.waitForEvent("load"),
      p.selectOption("#uiLanguage", lang),
    ]);
    await p.waitForSelector(sh ? "#paper .line.g" : "#work0 .passage");
    assert.equal(await p.getAttribute("html", "lang"), lang);
  };
  const pdf = async () =>
    execFileSync("pdftotext", ["-raw", "-", "-"], {
      input: await p.pdf({ preferCSSPageSize: true }),
      encoding: "utf8",
    });
  for (const sh of [true, false]) {
    await go(sh);
    assert.equal(await p.getAttribute("html", "lang"), "he");
    if (sh) assert.ok((await p.locator("#studyPanel").boundingBox()).x > 1000);
    const rightTitle = sh ? null : await p.innerText("#right .range");
    if (!sh) {
      assert.match(rightTitle, /^בראשית/);
      assert.equal(await p.innerText("#left .range"), rightTitle);
    }
    await change("en", sh);
    await p.reload();
    await p.waitForSelector(sh ? "#paper .line.g" : "#work0 .passage");
    assert.equal(await p.inputValue("#uiLanguage"), "en");
    if (!sh) {
      assert.equal(await p.innerText("#right .range"), rightTitle);
      assert.equal(await p.innerText("#left .range"), "Genesis 1:1–2");
    }
    const labels = await p.evaluate(() =>
      [
        ...document.querySelectorAll(
          "header option,header button,dialog button,dialog summary,#studyPanel label,#options label,#works label",
        ),
      ]
        .filter((e) => e.closest("#uiLanguage") === null)
        .map((e) => e.textContent.trim())
        .filter((s) => /[א-ת]/.test(s)),
    );
    assert.deepEqual(labels, []);
    await click("#sheetNew");
    await p.fill("#sheet-name", "Reader Test");
    await p.fill("#sheet-title", "StudyExample");
    await p.fill("#sheet-date", "2024-10-03");
    const heb = await p.innerText("#sheetHebrewDate");
    console.log(sh ? "Shass" : "Tanakh", heb);
    assert.match(heb, /5785/);
    await action("Save and collect sources");
    const selectors = sh
      ? ["#sheet .line.g", "#sheet .line.r", "#sheet .line.t"]
      : ["#work0 .passage", "#work2 .passage"];
    for (const s of selectors)
      await p
        .locator(s + " .sourceCheck:visible")
        .first()
        .check();
    await click("#mfOpen");
    await p.waitForSelector("#mfText article");
    await p.locator("#mfText article .sourceCheck").first().check();
    const list = await p.evaluate(
      () =>
        JSON.parse(localStorage.getItem("kitvei:v1:sheets")).items[0].sources,
    );
    console.log(list.map((x) => [x.ref, x.text.length]));
    assert.match(list.at(-1).ref, sh ? /Pesachim.*2a:1/ : /Genesis.*1:1/);
    assert.equal(
      list.at(-1).text,
      (await p.locator("#mfText .mfContent").first().innerText()).trim(),
    );
    if (!sh)
      assert.equal(
        list[0].text,
        JSON.parse(
          readFileSync("MikraotGedolot/public/texts/0-0.json"),
        )[0][0][0]
          .replaceAll("\u0001", "")
          .trim(),
      );
    assert.equal(list.length, selectors.length + 1);
    assert.ok(list.every((x) => x.ref && x.text.length > 0));
    await click("#mfClose");
    await click(".sheetStop");
    assert.equal(await p.locator(".sourceCheck:visible").count(), 0);
    assert.ok(!(await pdf()).includes("StudyExample"));
    await go(!sh);
    await click("#sheetList");
    await action("Edit");
    await p.fill("#sheet-title", "UpdatedTitle");
    await p.locator("#sheets textarea").first().fill("EditedExcerpt");
    await action("Save and finish");
    await p.reload();
    await click("#sheetList");
    await action("Preview");
    assert.equal(
      await p.locator("#sheets .sheetCredit").textContent(),
      "Created with KitveiKodesh",
    );
    await p.locator("#sheets .sheetBrand img").evaluate((img) => img.decode());
    const print = await pdf();
    assert.ok(print.includes("KitveiKodesh"));
    assert.ok(print.includes(list.at(-1).ref));
    assert.ok(
      print.includes("UpdatedTitle") && print.includes("EditedExcerpt"),
    );
    assert.equal(await p.locator("#sheets .sourceQuote").count(), list.length);
    await action("Source sheets");
    await action("Collect sources");
    await go(sh);
    const box = p.locator(selectors[0] + " .sourceCheck").first();
    assert.ok(await box.isChecked());
    await box.uncheck();
    await click("#sheetList");
    await action("Delete");
    assert.equal(await p.locator("#sheets .sheetRow").count(), 0);
    await p.keyboard.press("Escape");
    await change("he", sh);
  }
  // A passage printed in pieces must add the entire comment only once.
  await p.goto("https://reader.test/shass/?daf=Nazir.33a");
  await p.waitForSelector("#paper .line");
  await click("#sheetNew");
  await p.fill("#sheet-name", "לומד");
  await p.fill("#sheet-title", "דף בדיקה");
  await action("שמירה ובחירת מקורות");
  const split = '#sheet [data-ref="Tosafot on Nazir 31b:3:1"] .sourceCheck';
  await p.locator(split).first().check();
  const saved = async () =>
    p.evaluate(
      () =>
        JSON.parse(localStorage.getItem("kitvei:v1:sheets")).items[0].sources,
    );
  const full = JSON.parse(
    readFileSync("ShassBrowser/public/texts/Nazir_33b.json"),
  ).overflow[0].he;
  const text = await p.evaluate((he) => {
    const t = document.createElement("template");
    t.innerHTML = he;
    return t.content.textContent.replace(/\s+/g, " ").trim();
  }, full);
  assert.equal((await saved())[0].text, text);
  assert.match((await saved())[0].ref, /תוספות על נזיר/);
  await p.goto("https://reader.test/shass/?daf=Nazir.33b");
  await p.waitForSelector(split);
  assert.ok(await p.locator(split).first().isChecked());
  await p.locator("#vowels").check();
  assert.ok(await p.locator(split).first().isChecked());
  console.log(
    "Verified full split Tosafot and Hebrew references",
    (await saved())[0].ref,
  );
  await go(false);
  await click("#mfOpen");
  await p.waitForSelector("#mfText .sourceCheck");
  await p.locator("#mfText .sourceCheck").first().check();
  await click("#mfClose");
  assert.equal((await saved()).length, 2);
  await click("#sheetList");
  await action("עריכה");
  await p
    .locator("#sheets textarea")
    .first()
    .fill("LongExcerpt ".repeat(2000) + "EndOfExcerpt");
  await action("שמירה וסיום");
  await click("#sheetList");
  await action("תצוגה מקדימה");
  const longPdf = await pdf();
  assert.ok(longPdf.includes("EndOfExcerpt"));
  assert.ok(longPdf.split("\f").length > 2);
  console.log("Multi-page Hebrew PDF passed");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
