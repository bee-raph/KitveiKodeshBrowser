// Run from the repository root after building both universal macOS apps.
import { _electron as electron } from "../MikraotGedolot/node_modules/playwright-core/index.mjs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

const root = mkdtempSync(join(tmpdir(), "kitvei-shared-"));
const apps = [];
async function open(name, route) {
  const instance = await electron.launch({
    executablePath: resolve(
      name,
      "dist",
      name + "-darwin-universal",
      name + ".app/Contents/MacOS",
      name,
    ),
    args: ["--user-data-dir=" + join(root, name)],
    timeout: 15000,
  });
  apps.push(instance);
  // The normal desktop bridge uses appData, independent of Chromium's profile.
  await instance.evaluate(({ app }, dir) => app.setPath("appData", dir), root);
  const page = await instance.firstWindow({ timeout: 10000 });
  page.setDefaultTimeout(8000);
  await page.waitForURL("http://127.0.0.1:*/**");
  await page.goto(new URL(route, page.url()).href);
  await page.reload();
  await page.waitForSelector("#sheetNew");
  return page;
}
const sheets = (page) =>
  page.evaluate(
    () =>
      JSON.parse(window.desktopStudy.read("sheets") || '{"items":[]}').items,
  );
const action = (page, name) =>
  page.locator("#sheets").getByRole("button", { name, exact: true }).click();
try {
  const tanakh = await open("MikraotGedolot", "/#Genesis.1.5");
  const shass = await open("ShassBrowser", "/?daf=Berakhot.2a");
  assert.deepEqual(await sheets(tanakh), []);
  assert.ok(
    await tanakh.evaluate(() => window.desktopStudy.write("language", "en")),
  );
  await tanakh.reload();
  assert.equal(await tanakh.inputValue("#uiLanguage"), "en");
  await tanakh.click("#sheetNew");
  await tanakh.fill("#sheet-name", "Test");
  await tanakh.fill("#sheet-title", "When does the day begin?");
  await action(tanakh, "Save and collect sources");
  await tanakh
    .locator('#work0 .passage[data-v="4"] .sourceCheck')
    .first()
    .check();
  const [original] = await sheets(tanakh);
  assert.equal(original.sources[0].ref, "Genesis 1:5");
  await shass.reload();
  await shass.locator("#sheet .line.g .sourceCheck").first().check();
  await shass.click(".sheetStop");
  const items = await sheets(tanakh);
  assert.equal(items.length, 1);
  assert.equal(items[0].id, original.id);
  assert.deepEqual(
    items[0].sources.map((s) => s.ref),
    ["Genesis 1:5", "Berakhot 2a:1"],
  );
  assert.ok(items[0].sources.every((s) => s.text.length > 0));
  await tanakh.click("#sheetList");
  await action(tanakh, "Preview");
  assert.equal(await tanakh.locator("#sheets .sourceQuote").count(), 2);
  const bytes = await apps[0].evaluate(async ({ BrowserWindow }) =>
    (
      await BrowserWindow.getAllWindows()[0].webContents.printToPDF({
        pageSize: "A4",
      })
    ).toString("base64"),
  );
  const text = execFileSync("pdftotext", ["-raw", "-", "-"], {
    input: Buffer.from(bytes, "base64"),
    encoding: "utf8",
  });
  for (const s of items[0].sources) assert.ok(text.includes(s.ref), s.ref);
  console.log(
    "Verified one desktop sheet and one PDF containing Genesis 1:5 and Berakhot 2a:1.",
  );
} finally {
  await Promise.all(apps.map((a) => a.close()));
  rmSync(root, { recursive: true, force: true });
}
