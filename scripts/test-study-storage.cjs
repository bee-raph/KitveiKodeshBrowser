const test = require("node:test");
const assert = require("node:assert/strict");
const storage = require("./study-storage.cjs");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
test("two desktop readers can reopen a sheet on different loopback ports without stale writes", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "reader-test-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  function launch(port) {
    const mainFrame = { url: "http://127.0.0.1:" + port + "/" };
    const win = { isDestroyed: () => false, webContents: { mainFrame } };
    let invoke;
    storage({
      app: {
        getPath: (p) => {
          assert.equal(p, "appData");
          return root;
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
  assert.equal(
    first("sheets", JSON.stringify({ items: [], active: "" }), data),
    true,
  );
});
