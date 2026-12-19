import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  p.setDefaultTimeout(4000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  await p.goto("http://127.0.0.1:8791/");
  await p.waitForSelector(".base");
  await p.evaluate(() => document.fonts.ready);
  for (const [i, ref] of [
    "Genesis.1.1",
    "Genesis.1.5",
    "Numbers.3.18",
    "Numbers.1.1",
    "Psalms.1.1",
    "Joshua.2.1",
    "Genesis.5.10",
    "Isaiah.1.1",
    "Genesis.1.20",
    "Numbers.7.21",
  ].entries()) {
    await p.goto("http://127.0.0.1:8791/#" + ref);
    await p.waitForFunction(
      (ref) =>
        document.querySelector("#book").value === String(ref[0]) &&
        +document.querySelector("#chapter").value === ref[1] - 1 &&
        +document.querySelector("#verse").value === ref[2] - 1,
      [
        { Genesis: 0, Numbers: 3, Psalms: 26, Joshua: 5, Isaiah: 11 }[
          ref.split(".")[0]
        ],
        ...ref.split(".").slice(1),
      ],
    );
    await p.evaluate(() => document.fonts.ready);
    await p.click("#clear:enabled", { timeout: 230 }).catch(() => {});
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
    const stats = await p.evaluate(() =>
      Array.from(document.querySelectorAll("main section>div")).map((t) => {
        let b = t.getBoundingClientRect(),
          page = t.closest(".page").getBoundingClientRect(),
          r = document.createRange();
        r.selectNodeContents(t);
        const fill =
          t.scrollWidth > t.clientWidth + 1
            ? 1
            : Math.min(
                1,
                (r.getBoundingClientRect().bottom - b.top) / b.height,
              );
        return {
          id: t.parentElement.id,
          fill,
          area: b.width * b.height,
          ok:
            b.height >= 17 &&
            b.bottom <= page.bottom + 1 &&
            t.scrollHeight <= t.clientHeight + 1,
        };
      }),
    );
    assert.ok(
      stats.every((s) => s.ok),
      ref,
    );
    assert.ok(
      stats.reduce((sum, s) => sum + s.area * s.fill, 0) >
        stats.reduce((sum, s) => sum + s.area, 0) * 0.83,
      ref,
    );
    console.log(
      i,
      ref,
      Math.round(
        (stats.reduce((a, s) => a + s.fill * s.area, 0) /
          stats.reduce((a, s) => a + s.area, 0)) *
          100,
      ),
      stats
        .filter((s) => !s.ok || s.fill < 0.75)
        .map((s) => s.id + ":" + Math.round(s.fill * 100) + (s.ok ? "" : "!"))
        .join(" "),
    );
    assert.equal(
      await p
        .locator(".base>div")
        .evaluate((t) => Math.round(t.scrollWidth / t.clientWidth)),
      1,
      ref,
    );
    await p.screenshot({ path: "/tmp/flow" + i + ".png" });
  }
  await p.goto("http://127.0.0.1:8791/#Genesis.1.2");
  await p.waitForSelector('#work3 [data-v="1"].active');
  for (const width of [830, 1250, 1920]) {
    await p.setViewportSize({ width, height: 900 });
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
    assert.ok(
      await p
        .locator("#work3 .active")
        .first()
        .evaluate((s) => {
          const b = s.parentElement.getBoundingClientRect();
          return Array.from(s.getClientRects()).some(
            (r) => r.left < b.right && r.right > b.left,
          );
        }),
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
