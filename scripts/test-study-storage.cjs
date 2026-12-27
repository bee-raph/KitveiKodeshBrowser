const test = require("node:test");
const assert = require("node:assert/strict");
const storage = require("./study-storage.cjs");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
for (const store of [false, true]) {
  test(
    (store ? "App Group" : "Direct desktop") +
      " readers share a sheet without stale writes",
    (t) => {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), "reader-test-"));
      t.after(() => fs.rmSync(root, { recursive: true, force: true }));
      function launch(port) {
        const mainFrame = { url: "http://127.0.0.1:" + port + "/" };
        const win = { isDestroyed: () => false, webContents: { mainFrame } };
        let invoke;
        storage({
          groupRoot: store ? path.join(root, "group") : undefined,
          app: {
            getPath: (p) => {
              assert.equal(p, "appData");
              return store ? path.join(root, "private-" + port) : root;
            },
          },
          ipcMain: {
            on(channel, fn) {
              assert.equal(channel, "reader-study");
              invoke = fn;
            },
          },
          server: { address: () => ({ port }) },
          getWindow: () => win,
        });
        return (key, value, previous, frame = mainFrame) => {
          const event = { sender: win.webContents, senderFrame: frame };
          invoke(event, key, value, previous);
          return event.returnValue;
        };
      }
      const first = launch(5001);
      assert.equal(first("language"), "");
      assert.equal(first("language", "en"), true);
      const data = JSON.stringify({
        active: "a",
        items: [{ id: "a", title: "שלום", sources: [] }],
      });
      assert.equal(first("sheets", data, ""), true);
      const second = launch(5002);
      assert.equal(second("language"), "en");
      assert.equal(second("sheets"), data);
      assert.equal(second("sheets", data, ""), null);
      assert.equal(second("sheets", "broken", data), null);
      assert.equal(second("../notes"), null);
      assert.equal(second("language", "fr"), null);
      assert.equal(second("language", "he", null, {}), null);
      assert.equal(first("sheets"), data);
      const original = JSON.parse(data);
      original.items[0].sources.push({ ref: "Genesis 1:5", text: "ערב" });
      const changed = JSON.stringify(original);
      assert.equal(second("sheets", changed, data), true);
      assert.equal(first("sheets"), changed);
      assert.equal(first("sheets", data, data), null);
      assert.deepEqual(fs.readdirSync(root), [
        store ? "group" : "KitveiKodeshBrowser",
      ]);
      assert.equal(
        first("sheets", JSON.stringify({ items: [], active: "" }), changed),
        true,
      );
    },
  );
}
