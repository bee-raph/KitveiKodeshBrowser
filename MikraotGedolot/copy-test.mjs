import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  p.setDefaultTimeout(4000);
  // Capture writes without changing the user's system clipboard.
  await p.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (text) => (window.copied = text) },
    });
  });
  await p.goto("http://127.0.0.1:8791/#Genesis.1.1");
  const verses = p.locator(".base .passage");
  await verses.first().waitFor();
  await p.evaluate(() => document.fonts.ready);
  const [a, b] = await verses.evaluateAll((nodes) =>
    nodes.map((x) => x.textContent.slice(1).trim()),
  );
  const select = () =>
    verses.evaluateAll(([x, y]) => {
      const last = y.lastChild,
        first = x.querySelector("sup").nextSibling.nextSibling;
      getSelection().setBaseAndExtent(last, last.length, first, 0);
    });
  const menuCopy = async (node) => {
    await p.evaluate(() => (window.copied = null));
    await node.click({ button: "right" });
    await p.click("#copy");
    return p.evaluate(() => window.copied);
  };
  const keyCopy = () =>
    p.evaluate(() => {
      const data = new DataTransfer();
      document
        .querySelector(".base>div")
        .dispatchEvent(
          new ClipboardEvent("copy", {
            clipboardData: data,
            cancelable: true,
            bubbles: true,
          }),
        );
      return data.getData("text/plain");
    });
  const both = (text) => assert.equal(text.replace(/\s+/g, " "), a + " " + b);
  await select();
  both(await keyCopy());
  both(await menuCopy(verses.last()));
  console.log("Selected verses copied via both paths");
  await verses.first().click();
  await verses.last().click({ modifiers: ["Shift"] });
  both(await keyCopy());
  both(await menuCopy(verses.first()));
  await verses.last().click();
  assert.equal(await keyCopy(), b);
  await p.keyboard.press("Shift+ArrowRight");
  both(await keyCopy());
  await verses.evaluateAll(([x, y]) => {
    const first = x.lastChild,
      last = y.lastChild;
    getSelection().setBaseAndExtent(first, 5, last, last.length - 5);
  });
  assert.equal(
    (await keyCopy()).replace(/\s+/g, " "),
    a.slice(5) + " " + b.slice(0, -5),
  );
  console.log("Full and partial selections passed");
} finally {
  await browser.close();
}
