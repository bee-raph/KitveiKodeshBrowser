import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const errors = [],
    online = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (r.url().startsWith("https://www.sefaria.org")) online.push(r.url());
  });
  p.setDefaultTimeout(6000);
  await p.goto("http://127.0.0.1:8791/#Genesis.1.1");
  await p.waitForSelector(".base");
  const count = () => p.locator("[data-work]:checked").count();
  const work = (id) => p.locator('[data-work="' + id + '"]');
  assert.equal(await count(), 10);
  assert.equal(await p.locator("#editions :checked").count(), 0);
  assert.ok(await work(2).isDisabled());
  assert.equal(online.length, 0);
  await p.click("#settings");
  const edition = (name) =>
    p.locator("#editions label").filter({ hasText: name }).locator("input");
  const english = edition("JPS 1917"),
    french = edition("Rabbinat 1899");
  assert.ok(await english.isDisabled());
  await work(9).uncheck();

  await english.check();
  assert.ok(await french.isDisabled());
  await work(8).uncheck();

  await french.check();
  assert.equal(await count(), 10);
  await p.locator("#panel").screenshot({ path: "/tmp/mg-choices.png" });
  await p.keyboard.press("Escape");
  await p.waitForSelector('.edition [lang="fr"] .passage');
  const text = (lang) => p.locator('.edition [lang="' + lang + '"]');
  assert.match(await text("fr").innerText(), /Au commencement/);
  assert.match(await text("en").innerText(), /In the beginning/);
  assert.equal(await text("en").getAttribute("dir"), "ltr");
  await p.locator(".base .passage").first().click();
  assert.equal(await p.locator(".edition .active").count(), 2);
  await p.screenshot({ path: "/tmp/mg-french.png" });
  await p.reload();
  await p.waitForSelector('.edition [lang="fr"] .passage');
  assert.equal(await count(), 10);
  await p.selectOption("#book", "5");
  await p.waitForSelector('.edition [lang="fr"] .passage');
  await p.waitForFunction(() => document.title.includes("יהושע"));
  await p.waitForSelector('.edition [lang="en"] .passage');
  assert.ok((await count()) <= 10);
  assert.equal(online.length, 0);
  await p.selectOption("#book", "0");
  await p.waitForFunction(() => document.title.includes("בראשית"));
  await p.click("#settings");
  await english.uncheck();
  const spanish = edition("Ribco 2026");
  if (!process.env.LIVE) {
    await p.route("https://www.sefaria.org/api/v3/texts/**", (route) => {
      assert.equal(
        new URL(route.request().url()).searchParams.get("version"),
        "spanish|Tanaj Español, trans. Rav Yehuda Ribco, 2026 [es]",
      );
      return route.fulfill({
        json: {
          versions: [
            {
              versionTitle: "Tanaj Español, trans. Rav Yehuda Ribco, 2026 [es]",
              text: ["En el principio", "second"],
            },
          ],
        },
      });
    });
  }
  await spanish.check();
  await p.keyboard.press("Escape");
  await p.waitForSelector('.edition [lang="es"] .passage', { timeout: 17000 });
  assert.match(await text("es").innerText(), /en el principio/i);
  assert.ok(online.length === 1);
  await p.click("#settings");
  await spanish.uncheck();
  await edition("Zunz").check();
  await p.keyboard.press("Escape");
  await p.waitForSelector('.edition [lang="de"] .passage');
  assert.equal(await p.locator("#editions input").count(), 4);
  assert.equal(await count(), 10);
  assert.deepEqual(errors, []);
  console.log(
    "Translation defaults, cap, language direction, highlights, chapter changes, persistence and API passed",
  );
} finally {
  await browser.close();
}
