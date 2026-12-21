import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1300, height: 850 } });
  p.setDefaultTimeout(4000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.error(e);
  });
  await p.goto("http://127.0.0.1:8791/");
  await p.waitForSelector(".base");
  await p.evaluate(() => document.fonts.ready);
  const vowels = /[\u05b0-\u05bd\u05bf\u05c1\u05c2\u05c7]/;
  const rashi = p.getByLabel("ניקוד לרש״י");
  const others = p.getByLabel("ניקוד למפרשים (למעט רש״י)");
  const text = (id) => p.locator("#work" + id + ">div").textContent();
  const original = await text(2);
  assert.match(original, vowels);
  const unchanged = await Promise.all([0, 1, 10].map(text));
  await p.click("#settings");
  await rashi.uncheck();
  assert.doesNotMatch(await text(2), vowels);
  assert.deepEqual(await Promise.all([0, 1, 10].map(text)), unchanged);
  await p.reload();
  await p.waitForSelector(".base");
  assert.doesNotMatch(await text(2), vowels);
  await p.click("#settings");
  await others.uncheck();
  await rashi.check();
  assert.equal(await text(2), original);
  assert.equal(await text(0), unchanged[0]);
  assert.match(await text(0), vowels);
  assert.match(await text(0), /[\u0591-\u05af]/);
  for (const id of [1, 10]) assert.doesNotMatch(await text(id), vowels);
  await others.check();
  await p.keyboard.press("Escape");
  await p.screenshot({ path: "/tmp/mg-home.png" });
  assert.equal(await p.locator("main section").count(), 10);
  assert.equal(await p.locator("#right .extra section").count(), 2);
  for (const viewport of [
    { width: 1300, height: 850 },
    { width: 390, height: 780 },
  ]) {
    await p.setViewportSize(viewport);
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    const info = await p.locator("main section").evaluateAll((nodes) =>
      nodes.map((s) => {
        const t = s.querySelector("div"),
          b = t.getBoundingClientRect(),
          page = s.closest(".page").getBoundingClientRect();
        return [
          s.id,
          b.height,
          b.bottom <= page.bottom + 1,
          t.scrollWidth / t.clientWidth,
          t.scrollHeight - t.clientHeight,
        ];
      }),
    );

    assert.ok(info.every((x) => x[1] > 14 && x[2]));
    await p.click("#work10 button:last-child");
    assert.ok(await p.locator("#work10>div").evaluate((t) => t.scrollLeft < 0));
    await p.click("#work10 button:first-child");
    await p.screenshot({ path: "/tmp/dense" + viewport.width + ".png" });
  }
  await p.setViewportSize({ width: 1300, height: 850 });
  await p.locator(".base .passage").first().click();
  assert.ok(await p.locator("#comments .active").count());
  await p.keyboard.press("ArrowLeft");
  assert.equal(await p.locator("#verse").inputValue(), "1");
  await p.click("#notes summary");
  await p.locator(".tiptap").fill("שלום");
  await p.click("#next");
  await p.waitForSelector(".tiptap:has(p:empty),.tiptap:has(br)");
  await p.click("#prev");
  await p.waitForSelector('.tiptap:has-text("שלום")');
  await p.click("#notes summary");
  for (const i of [3, 5, 26, 38]) {
    await p.selectOption("#book", String(i));
    await p.waitForFunction(
      (i) =>
        document.querySelector("#book").options[i].text ===
        document.title.split(" ׀")[0].split(" ").slice(0, -1).join(" "),
      i,
    );
    await p.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => resolve())),
    );
    assert.ok(
      await p
        .locator("main section>div")
        .evaluateAll((nodes) =>
          nodes.every(
            (t) => t.clientHeight > 15 && t.scrollHeight <= t.clientHeight + 1,
          ),
        ),
    );
    await p.screenshot({ path: "/tmp/mg" + i + ".png" });
    if (i === 3) await p.pdf({ path: "/tmp/mg.pdf", preferCSSPageSize: true });
  }
  await p.goto("http://127.0.0.1:8791/#Psalms.150.6");
  await p.waitForSelector('#work0 .active[data-v="5"]');
  await p.keyboard.press("ArrowLeft");
  await p.waitForSelector('#book option:checked:text-is("משלי")', {
    state: "attached",
  });
  await p.click("#settings");
  await p.locator("#options input").first().uncheck();
  assert.match(await text(0), vowels);
  assert.match(await text(0), /[\u0591-\u05af]/);
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 390, height: 780 });
  await p.screenshot({ path: "/tmp/mg-mobile.png" });
  assert.equal(await p.evaluate(() => document.body.scrollWidth), 390);
  const highlighting = p.getByLabel("הדגשת פסוקים ופירושים");
  for (const width of [390, 1300]) {
    await p.setViewportSize({ width, height: 780 });
    assert.ok(
      await p.evaluate(
        () =>
          settings.getBoundingClientRect().right > innerWidth * 0.9 &&
          document.getElementById("print").getBoundingClientRect().left >
            innerWidth / 2,
      ),
    );
  }
  await p.click("#settings");
  await highlighting.uncheck();
  await p.keyboard.press("Escape");
  await p.reload();
  await p.waitForSelector(".base .active");
  await p.keyboard.press("ArrowLeft");
  await p.locator(".base .passage").first().click();
  assert.ok(await p.locator("#clear").isHidden());
  assert.ok(
    await p
      .locator(".passage.active")
      .evaluateAll(
        (nodes) =>
          nodes.length > 0 &&
          nodes.every(
            (n) => getComputedStyle(n).backgroundColor === "rgba(0, 0, 0, 0)",
          ),
      ),
  );
  await p.click("#settings");
  await highlighting.check();
  await p.keyboard.press("Escape");
  assert.ok(
    await p
      .locator(".base .active")
      .evaluate(
        (n) => getComputedStyle(n).backgroundColor !== "rgba(0, 0, 0, 0)",
      ),
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
