import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.log(e.message);
  });
  p.setDefaultTimeout(4000);
  await p.goto("http://127.0.0.1:8791/#Genesis.1.1");
  await p.waitForSelector(".base");
  await p.click("#clear");
  await p.evaluate(() => document.fonts.ready);
  const spread = () =>
    p.evaluate(() =>
      Array.from(document.querySelectorAll("main section"), (s) => [
        s.id,
        s.offsetLeft,
        s.offsetTop,
        s.offsetWidth,
        s.offsetHeight,
        s.querySelector("small")?.textContent,
        s.querySelector("div").scrollLeft,
      ]),
    );
  const point = await p.locator("#work6 > div").evaluate((t) => {
    const r = t.getBoundingClientRect();
    for (let y = r.top + 6; y < r.bottom; y += 6)
      for (let x = r.right - 15; x > r.left; x -= 10)
        if (document.elementFromPoint(x, y)?.closest("#work6 .passage"))
          return { x, y };
  });
  assert.ok(point, "Ibn Ezra visible");
  await p.click("#work10 .pager button:last-child");
  assert.equal(
    await p.locator('[aria-label="גופן מקרא"] option[value^="Shlomo"]').count(),
    1,
  );
  const original = await spread();
  const width = async () => (await p.locator("main").boundingBox()).width;
  const base = await width();
  await p.mouse.dblclick(point.x, point.y);
  await p.waitForFunction(
    () => document.querySelector("#fit").textContent === "150%",
  );
  assert.ok(Math.abs((await width()) - base * 1.5) < 1);
  assert.ok(
    await p.evaluate(
      ({ x, y }) =>
        !!document.elementFromPoint(x, y)?.closest("#work6 .passage"),
      point,
    ),
  );
  await p.waitForTimeout(400);
  assert.deepEqual(await spread(), original);
  await p.mouse.dblclick(point.x, point.y);
  assert.equal(await width(), base);
  await p.click("#larger");
  assert.deepEqual(await spread(), original);
  await p.click("#fit");
  await p.emulateMedia({ reducedMotion: "no-preference" });
  for (const scale of [1.5, 1]) {
    const halfway = await p.evaluate(({ x, y }) => {
      document
        .elementFromPoint(x, y)
        .dispatchEvent(
          new MouseEvent("dblclick", { bubbles: true, clientX: x, clientY: y }),
        );
      const main = document.querySelector("main");
      const animation = main.getAnimations()[0];
      animation.pause();
      animation.currentTime = 110;
      const width = main.getBoundingClientRect().width;
      animation.finish();
      return width;
    }, point);
    assert.ok(halfway > base && halfway < base * 1.5);
    assert.ok(Math.abs((await width()) - base * scale) < 1);
    assert.deepEqual(await spread(), original);
  }
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.click("#clear");
  await p.click("#settings");
  await p.getByLabel("גופן מקרא").selectOption("StamSefarad");
  await p.keyboard.press("Escape");
  assert.ok(
    await p.evaluate(async () => {
      const faces = await document.fonts.load("32px StamSefarad", "בראשית");
      return (
        faces.length === 1 &&
        faces[0].status === "loaded" &&
        getComputedStyle(document.querySelector(".base")).fontFamily.startsWith(
          "StamSefarad",
        )
      );
    }),
  );
  assert.doesNotMatch(
    await p.locator(".base").textContent(),
    /[\u0591-\u05bd]/,
  );
  assert.match(await p.locator("#work2").textContent(), /[\u05b0-\u05bd]/);
  await p.locator(".base").screenshot({ path: "/tmp/mg-sefarad.png" });
  for (const face of ["Romm", "ShlomoStam"]) {
    await p.click("#settings");
    await p.getByLabel("גופן מקרא").selectOption(face);
    await p.evaluate(() => document.fonts.ready);
    await p.keyboard.press("Escape");
    assert.ok(
      await p.evaluate(
        (f) =>
          document.fonts.check("32px " + f, "בְּרֵאשִׁ֖ית") &&
          getComputedStyle(
            document.querySelector(".base"),
          ).fontFamily.startsWith(f),
        face,
      ),
    );
    const marked = await p.locator(".base").textContent();
    assert.match(marked, /[\u0591-\u05af]/);
    assert.match(marked, /[\u05b0-\u05bd]/);
    await p.click("#settings");
    await p.getByLabel("ניקוד למפרשים (למעט רש״י)").uncheck();
    await p.getByLabel("ניקוד לרש״י").uncheck();
    await p.keyboard.press("Escape");
    assert.equal(await p.locator(".base").textContent(), marked);
    await p.click("#settings");
    await p.getByLabel("ניקוד למפרשים (למעט רש״י)").check();
    await p.getByLabel("ניקוד לרש״י").check();
    await p.keyboard.press("Escape");
  }
  await p.screenshot({ path: "/tmp/mg-new.png" });
  await p.selectOption("#parasha", "12");
  await p.waitForURL("**/#Exodus.1.1/torah/12/0");
  await p.click("#counterpart");
  await p.waitForURL("**/#Isaiah.27.6/ashkenaz/12/0");
  await p.selectOption("#custom", "sepharad");
  await p.waitForURL("**/#Jeremiah.1.1/sepharad/12/0");
  await p.reload();
  await p.waitForSelector(".base");
  assert.equal(await p.inputValue("#custom"), "sepharad");
  assert.equal(
    await p.locator("#custom option:checked").textContent(),
    "עדות המזרח",
  );
  assert.match(await p.innerText("#readingName"), /עדות המזרח/);
  await p.setViewportSize({ width: 390, height: 780 });
  assert.equal(await p.evaluate(() => document.body.scrollWidth), 390);
  await p.locator("#weekly").screenshot({ path: "/tmp/mg-custom.png" });
  await p.setViewportSize({ width: 1440, height: 900 });
  assert.equal(await p.getByLabel("גופן מקרא").inputValue(), "ShlomoStam");
  await p.selectOption("#custom", "chabad");
  await p.waitForURL("**/#Isaiah.27.6/chabad/12/0");
  await p.selectOption("#custom", "ashkenaz");
  await p.waitForURL("**/#Isaiah.27.6/ashkenaz/12/0");
  await p.selectOption("#verse", "5");
  await p.goto("http://127.0.0.1:8791/#Isaiah.28.13/ashkenaz/12/0");
  await p.waitForSelector('#work0 [data-v="12"].active');
  await p.click("#next");
  await p.waitForURL("**/#Isaiah.29.22/ashkenaz/12/1");
  await p.screenshot({ path: "/tmp/mg-haft.png" });
  await p.click("#prev");
  await p.waitForURL("**/#Isaiah.28.13/ashkenaz/12/0");
  await p.click("#parts button:last-child");
  await p.waitForURL("**/#Isaiah.29.22/ashkenaz/12/1");
  await p.click("#leave");
  await p.waitForURL("**/#Isaiah.29.22");
  assert.equal(
    await p.locator('#haftara optgroup[label="שבתות מיוחדות"] option').count(),
    18,
  );
  assert.equal(
    await p
      .locator('#haftara optgroup[label="ימים טובים ומועדים"] option')
      .count(),
    16,
  );
  assert.equal(await p.locator("#parasha option").count(), 108);
  await p.selectOption("#haftara", "70");
  await p.waitForURL("**/#II_Kings.12.1/ashkenaz/70/0");
  await p.click("#counterpart");
  await p.waitForURL("**/#Exodus.30.11/torah/70/0");
  await p.click("#counterpart");
  await p.waitForURL("**/#II_Kings.12.1/ashkenaz/70/0");
  await p.selectOption("#custom", "sepharad");
  await p.waitForURL("**/#II_Kings.11.17/sepharad/70/0");
  await p.selectOption("#custom", "ashkenaz");
  await p.selectOption("#haftara", "82");
  await p.waitForURL("**/#Jonah.1.1/ashkenaz/82/0");
  await p.goto("http://127.0.0.1:8791/#Jonah.4.11/ashkenaz/82/0");
  await p.waitForSelector('#work0 [data-v="10"].active');
  await p.click("#next");
  await p.waitForURL("**/#Micah.7.18/ashkenaz/82/1");
  await p.reload();
  await p.waitForSelector(".base");
  assert.match(await p.innerText("#readingName"), /מנחה/);
  await p.selectOption("#parasha", "87");
  await p.waitForURL("**/#Deuteronomy.33.1/torah/87/0");
  await p.click("#parts button:nth-child(2)");
  await p.waitForURL("**/#Genesis.1.1/torah/87/1");
  await p.click("#parts button:last-child");
  await p.waitForURL("**/#Numbers.29.35/torah/87/2");
  await p.selectOption("#parasha", "92");
  await p.selectOption("#variants", "1");
  await p.waitForURL("**/#Deuteronomy.14.22/torah/92/0/1");
  await p.click("#counterpart");
  await p.waitForURL("**/#Isaiah.10.32/ashkenaz/92/0/1");
  await p.reload();
  await p.click("#counterpart");
  await p.waitForURL("**/#Deuteronomy.14.22/torah/92/0/1");
  await p.selectOption("#custom", "italy");
  await p.selectOption("#haftara", "82");
  await p.waitForURL("**/#Obadiah.1.21/italy/82/0");
  await p.click("#next");
  await p.waitForURL("**/#Jonah.1.1/italy/82/1");
  await p.selectOption("#custom", "yemen");
  await p.selectOption("#haftara", "77");
  await p.selectOption("#variants", "1");
  await p.waitForURL("**/#II_Kings.7.1/yemen/77/0/1");
  await p.click("#counterpart");
  await p.waitForURL("**/#Leviticus.14.1/torah/77/0/1");
  await p.selectOption("#custom", "iraq");
  await p.selectOption("#haftara", "68");
  await p.waitForURL("**/#Zechariah.2.14/iraq/68/0");
  assert.equal(await p.locator("#parts button").count(), 3);
  await p.selectOption("#custom", "romaniote");
  await p.waitForSelector("#readingNotice");
  assert.ok(await p.locator('#haftara option[value="68"]').isDisabled());
  await p.selectOption("#haftara", "79");
  await p.waitForURL("**/#I_Samuel.2.1/romaniote/79/0");
  await p.selectOption("#custom", "tunis");
  await p.selectOption("#haftara", "14");
  await p.waitForURL("**/#Isaiah.19.1/tunis/14/0");
  assert.doesNotMatch(await p.innerText("#readingName"), /פתיחה בלבד/);
  await p.selectOption("#haftara", "0");
  await p.waitForURL("**/#Isaiah.42.5/tunis/0/0");
  assert.match(await p.innerText("#readingName"), /פתיחה בלבד/);
  await p.click("#next");
  await p.waitForFunction(() => !location.hash.includes("/tunis/"));
  await p.selectOption("#custom", "ashkenaz");
  await p.selectOption("#haftara", "0");
  await p.waitForURL("**/#Isaiah.42.5/ashkenaz/0/0");
  await p.click("#counterpart");
  await p.waitForURL("**/#Genesis.1.1/torah/0/0");
  await p.setViewportSize({ width: 390, height: 780 });
  await p.screenshot({ path: "/tmp/mg-nav-mobile.png" });
  assert.equal(await p.evaluate(() => document.body.scrollWidth), 390);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
