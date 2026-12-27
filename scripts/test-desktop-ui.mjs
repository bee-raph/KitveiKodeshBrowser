// Run from the repository root on macOS after building both direct readers.
import { _electron as electron } from "../MikraotGedolot/node_modules/playwright-core/index.mjs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";
const profile = mkdtempSync(join(tmpdir(), "kitvei-ui-"));
try {
  for (const name of ["MikraotGedolot", "ShassBrowser"]) {
    let bounds;
    for (const restart of [false, true]) {
      const app = await electron.launch({
        executablePath: resolve(
          name,
          "dist",
          name + "-darwin-universal",
          name + ".app/Contents/MacOS",
          name,
        ),
        args: ["--user-data-dir=" + join(profile, name)],
        timeout: 15000,
      });
      try {
        const p = await app.firstWindow({ timeout: 10000 });
        p.setDefaultTimeout(5000);
        p.on("pageerror", (e) => console.error(e.message));
        await p.waitForSelector(
          name === "ShassBrowser" ? "#sheet .line.g" : "#work0 .passage",
        );
        const menu = (id) =>
          app.evaluate(({ Menu, BrowserWindow }, id) => {
            BrowserWindow.getAllWindows()[0].focus();
            const item = Menu.getApplicationMenu().getMenuItemById(id);
            item.click();
            return item.accelerator;
          }, id);
        const getBounds = () =>
          app.evaluate(({ BrowserWindow }) =>
            BrowserWindow.getAllWindows()[0].getBounds(),
          );
        if (restart) {
          assert.deepEqual(await getBounds(), bounds);
          assert.equal(
            await app.evaluate(({ nativeTheme }) => nativeTheme.themeSource),
            "dark",
          );
          console.log(name, "restored", bounds);
          continue;
        }
        await p.emulateMedia({ colorScheme: null });
        await menu("light");
        await p.waitForFunction(
          () => !matchMedia("(prefers-color-scheme:dark)").matches,
        );
        await menu("dark");
        assert.equal(
          await app.evaluate(
            ({ nativeTheme }) => nativeTheme.shouldUseDarkColors,
          ),
          true,
        );

        await p.waitForFunction(
          () =>
            getComputedStyle(document.body).backgroundColor ===
            "rgb(16, 27, 28)",
        );
        await p.emulateMedia({ media: "print" });
        assert.notEqual(
          await p.evaluate(
            () => getComputedStyle(document.body).backgroundColor,
          ),
          "rgb(16, 27, 28)",
        );
        await p.emulateMedia({ media: "screen" });
        await p.bringToFront();
        assert.equal(await menu("notes"), "CmdOrCtrl+Shift+N");
        await p.waitForSelector(
          "#notes[open] [role=textbox][aria-label]:focus",
        );
        if (process.env.UI_SHOTS)
          await p.screenshot({
            path: join(process.env.UI_SHOTS, name + ".png"),
          });
        await menu("notes");
        await menu("focusReader");
        await p.waitForSelector("#viewport[aria-label]:focus");
        await menu("mfOpen");
        await p.waitForSelector("#mfText article");
        assert.equal(
          await p
            .locator("#mfText .mfContent")
            .first()
            .evaluate((node) => getComputedStyle(node).color),
          "rgb(225, 239, 232)",
        );
        if (process.env.UI_SHOTS)
          await p.screenshot({
            path: join(process.env.UI_SHOTS, name + "-mf.png"),
          });
        await p.locator("#mfClose").evaluate((b) => b.click());
        await p.waitForSelector("#mf", { state: "hidden" });
        await menu("sheetNew");
        await p.waitForSelector("#sheet-title");
        if (process.env.UI_SHOTS)
          await p.screenshot({
            path: join(process.env.UI_SHOTS, name + "-sheet.png"),
          });
        await p.keyboard.press("Escape");
        const nextWindow = app.waitForEvent("window", { timeout: 5000 });
        await menu("privacy");
        const policy = await nextWindow;
        await policy.waitForSelector("#he");
        await policy.close();
        await app.evaluate(({ BrowserWindow, screen }) => {
          const { x, y } = screen.getPrimaryDisplay().workArea;
          BrowserWindow.getAllWindows()[0].setBounds({
            x: x + 26,
            y: y + 28,
            width: 973,
            height: 656,
          });
        });
        await p.waitForTimeout(500);
        bounds = await getBounds();
        console.log(
          name,
          "desktop menu, dark and print styles, focus, privacy, commentary and sheet dialog passed",
        );
      } finally {
        await app.close();
      }
    }
  }
} finally {
  rmSync(profile, { recursive: true, force: true });
}
