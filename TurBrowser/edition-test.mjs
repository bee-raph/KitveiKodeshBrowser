import { chromium } from "../MikraotGedolot/node_modules/playwright-core/index.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
const edition = JSON.parse(fs.readFileSync("public/edition.json"));
const browser = await chromium.launch({ channel: "chrome" });
let done = 0;
const failures = [];
const queue = Object.keys(edition).reverse();
async function worker() {
  const tab = await browser.newPage();
  tab.setDefaultTimeout(12000);
  while (queue.length) {
    const volume = queue.pop(),
      { part, pages, starts } = edition[volume];
    const n = Object.keys(starts)[0];
    await tab.goto("http://127.0.0.1:8793/?layout=printed#0/" + part + "/" + n);
    await tab.waitForSelector('#printedPage[data-volume="' + volume + '"]');
    const issues = await tab.evaluate(
      async ({ volume, part, pages }) => {
        const { makeDaf, fitDaf } = await import("/classic.js");
        const { heb } = await import("/reader.js");
        const { names } = await (await fetch("texts/catalog.json")).json();
        const config = {
          volume,
          names,
          heb,
          display: (k) => names[k],
          prefs: { font: "Vilna", links: true },
          section: ["אורח חיים", "יורה דעה", "אבן העזר", "חושן משפט"][part],
        };
        const errors = [];
        for (const p of pages) {
          const sheet = await makeDaf(p, config);
          document.querySelector("#classicView").replaceChildren(sheet);
          fitDaf(sheet);
          const issues = new Set();
          const rects = [];
          if (sheet.offsetHeight > 2600)
            issues.add("height " + sheet.offsetHeight);
          for (const el of sheet.children) {
            const ink = el.querySelector(".ink");
            const box = (ink || el).getBoundingClientRect();
            if (
              box.left < sheet.getBoundingClientRect().left - 1 ||
              box.right > sheet.getBoundingClientRect().right + 1
            )
              issues.add("edge");
            if (ink) {
              const style = getComputedStyle(ink);
              if (
                style.transform !== "none" ||
                style.textAlign !== "justify" ||
                style.textAlignLast === "center" ||
                ink.scrollWidth > el.offsetWidth + 1
              )
                issues.add("typography");
              if (
                el.dataset.work === "Tur" &&
                !el.classList.contains("topicTitle") &&
                style.fontSize !== "36px"
              )
                issues.add("Tur size");
              for (const passage of ink.children)
                if (
                  !passage.dataset.source.startsWith(
                    [part, el.dataset.siman, el.dataset.work, ""].join("-"),
                  )
                )
                  issues.add("source");
            }
            if (
              rects.some(
                (b) =>
                  Math.min(b.bottom, box.bottom) - Math.max(b.top, box.top) >
                    1 &&
                  Math.min(b.right, box.right) - Math.max(b.left, box.left) > 1,
              )
            )
              issues.add("collision");
            rects.push(box);
          }
          if (issues.size) errors.push([volume, p, ...issues]);
        }
        return errors;
      },
      { volume, part, pages },
    );
    failures.push(...issues);
    done += pages.length;
    console.log(
      volume,
      pages.at(-1),
      done,
      issues.length,
      JSON.stringify(issues.slice(0, 2)),
    );
  }
  await tab.close();
}
try {
  await Promise.all(Array.from({ length: 3 }, worker));
  fs.writeFileSync("reports/tur-layout-errors.json", JSON.stringify(failures));
  assert.equal(failures.length, 0);
} finally {
  await browser.close();
}
