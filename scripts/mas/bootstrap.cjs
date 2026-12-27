// Only the Mac App Store bundles use this entry point.
const { app, dialog } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
if (!process.mas) throw Error("This bundle requires the MAS runtime");
try {
  const group = require("./group.node").directory();
  const dir = path.join(group, "KitveiKodeshBrowser", "study");
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  fs.accessSync(dir, fs.constants.R_OK | fs.constants.W_OK);
} catch (error) {
  dialog.showErrorBox(
    "Kitvei Kodesh",
    "Shared storage is unavailable. Check the App Group and signing profile.\n" +
      error.message,
  );
  app.exit(1);
  return;
}

require("./main.cjs");
