import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e);
    console.log(e.message);
  });
  await p.goto("http://127.0.0.1:8791/#Genesis.1.7");
  await p.waitForSelector(".base");
  await p.evaluate(() => document.fonts.ready);
  for (const id of ["next", "prev"]) {
    await p.click("#" + id);
    await p.waitForFunction(() =>
      document
        .getAnimations()
        .some((a) => a.effect.pseudoElement?.includes("incoming")),
    );
    await p.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
    for (const ms of [150, 310, 480]) {
      await p.evaluate(
        (ms) => document.getAnimations().forEach((a) => (a.currentTime = ms)),
        ms,
      );
      await p.screenshot({ path: "/tmp/" + id + ms + ".png" });
    }
    await p.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
    await p.waitForFunction(() => !document.documentElement.dataset.turn);
  }
  await p.setViewportSize({ width: 390, height: 800 });
  await p.click("#next");
  await p.waitForFunction(() =>
    document
      .getAnimations()
      .some((a) => a.effect.pseudoElement?.includes("crease")),
  );
  await p.evaluate(() =>
    document.getAnimations().forEach((a) => {
      a.pause();
      a.currentTime = 260;
    }),
  );
  await p.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  await p.screenshot({ path: "/tmp/stack260.png" });
  await p.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
  await p.waitForFunction(() => !document.documentElement.dataset.turn);
  assert.equal(await p.evaluate(() => document.getAnimations().length), 0);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.click("#next");
  assert.equal(await p.locator("html").getAttribute("data-turn"), null);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
