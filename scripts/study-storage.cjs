// Both readers use the same per-user directory. The private loopback servers
// change ports on every launch and never serve this directory.
const fs = require("node:fs");
const path = require("node:path");
module.exports = function registerStudyStorage({
  app,
  ipcMain,
  server,
  getWindow,
  // App Group access is resolved in the main process only. Never fall back to
  // separate sandbox containers when the shared entitlement is unavailable.
  groupRoot = process.mas ? require("./group.node").directory() : undefined,
}) {
  if (process.mas && !groupRoot) throw Error("Missing study App Group");
  const directory = () =>
    path.join(
      groupRoot ?? app.getPath("appData"),
      "KitveiKodeshBrowser",
      "study",
    );
  function access(event, key, value, previous) {
    const win = getWindow();
    if (
      !win ||
      win.isDestroyed() ||
      event.sender !== win.webContents ||
      event.senderFrame !== win.webContents.mainFrame ||
      new URL(event.senderFrame.url).origin !==
        "http://127.0.0.1:" + server.address().port ||
      !["language", "sheets"].includes(key)
    )
      return null;
    const dir = directory();
    const file = path.join(dir, key + ".json");
    const tmp = file + ".tmp";
    const read = () =>
      fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
    if (value === undefined) return read();
    if (typeof value !== "string") return null;
    if (
      key === "language"
        ? !["he", "en"].includes(value)
        : !Array.isArray(JSON.parse(value).items)
    )
      return null;
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    // Exclusive creation serializes writes from both processes. Recover
    // abandoned temp files only after a generous timeout.
    if (fs.existsSync(tmp) && Date.now() - fs.statSync(tmp).mtimeMs > 60000)
      fs.unlinkSync(tmp);
    const fd = fs.openSync(tmp, "wx", 0o600);
    let pending = true;
    try {
      try {
        if (key === "sheets" && previous !== read()) return null;
        fs.writeFileSync(fd, value);
        fs.fsyncSync(fd);
      } finally {
        fs.closeSync(fd);
      }
      fs.renameSync(tmp, file);
      pending = false;
      return true;
    } finally {
      // Only remove an unfinished file, never a later writer's lock.
      if (pending) fs.rmSync(tmp, { force: true });
    }
  }
  ipcMain.on("reader-study", (event, ...args) => {
    let result = null;
    try {
      result = access(event, ...args);
    } catch {}
    event.returnValue = result;
  });
};
