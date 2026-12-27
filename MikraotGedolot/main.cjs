// Serve the bundled offline reader only on a private loopback port.
const { app, BrowserWindow, shell, ipcMain, dialog } = require("electron");
const { createServer } = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const root = path.join(process.resourcesPath, "public");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "application/javascript",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".bin": "application/octet-stream",
  ".ttf": "font/ttf",
};
const server = createServer(async (req, res) => {
  try {
    if (
      req.method !== "GET" ||
      req.headers.host !==
        server.address().address + ":" + server.address().port
    )
      return res.writeHead(403).end();
    let file =
      new URL(req.url, "http://127.0.0.1").pathname.slice(1) || "index.html";
    const type = mime[path.extname(file)];
    if (
      !type ||
      !/^(?:(?:fonts|mefarshim|geometry|texts|margins)\/)?[\w.-]+$/.test(file)
    )
      return res.writeHead(404).end();
    const body = await fs.readFile(path.join(root, file));
    res
      .writeHead(200, { "Content-Type": type, "Content-Length": body.length })
      .end(body);
  } catch {
    res.writeHead(404).end();
  }
});
let win;
app.whenReady().then(() =>
  server.listen(0, "127.0.0.1", () => {
    const desktop = require("./desktop.cjs").setup();
    win = new BrowserWindow({
      title: "Mikraot Gedolot",
      ...desktop.bounds,
      minWidth: 680,
      minHeight: 480,
      webPreferences: {
        preload: path.join(__dirname, "preload.cjs"),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        devTools: false,
      },
    });
    desktop.attach(win);
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (new URL(url).origin === "https://www.sefaria.org")
        shell.openExternal(url);
      return { action: "deny" };
    });
    win.webContents.on("will-navigate", (event, url) => {
      if (url !== win.webContents.getURL()) event.preventDefault();
    });
    win.loadURL("http://127.0.0.1:" + server.address().port + "/");
  }),
);
app.on("window-all-closed", () => {
  server.close();
  app.quit();
});

require("./study-storage.cjs")({ app, ipcMain, server, getWindow: () => win });
ipcMain.handle("save-amud", async (event, title, english) => {
  if (
    !win ||
    event.sender !== win.webContents ||
    event.senderFrame !== win.webContents.mainFrame
  )
    return;
  const url = new URL(event.senderFrame.url);
  if (url.origin !== "http://127.0.0.1:" + server.address().port) return;
  const name = (typeof title === "string" ? title : win.webContents.getTitle())
    .replace(/[^א-תA-Za-z0-9 ׳״_-]/g, "")
    .trim();
  const bytes = await win.webContents.printToPDF({
    pageSize: "A4",
    preferCSSPageSize: true,
    printBackground: true,
    displayHeaderFooter: false,
  });
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: english ? "Save PDF" : "שמירת PDF",
    defaultPath: (name || "עמוד") + ".pdf",
    filters: [{ name: "PDF", extensions: ["pdf"] }],
  });
  if (!canceled && filePath) await fs.writeFile(filePath, bytes);
});

// The loopback port changes between launches. Keep notes outside origin storage.
// Synchronous flush on page changes and close prevents a delayed save being lost.
ipcMain.on("amud-note", (event, ref, markdown) => {
  if (
    !win ||
    event.sender !== win.webContents ||
    event.senderFrame !== win.webContents.mainFrame ||
    new URL(event.senderFrame.url).origin !==
      "http://127.0.0.1:" + server.address().port ||
    typeof ref !== "string" ||
    !/^(?:Settings|[A-Za-z]+(?: [A-Za-z]+)* [0-9]{1,3}-[0-9]{1,3})$/.test(ref)
  ) {
    event.returnValue = null;
    return;
  }
  const disk = require("node:fs");
  const dir = path.join(app.getPath("userData"), "notes");
  const file = path.join(dir, ref.replaceAll(" ", "_") + ".md");
  try {
    if (markdown === undefined) {
      event.returnValue = disk.existsSync(file)
        ? disk.readFileSync(file, "utf8")
        : "";
    } else if (typeof markdown === "string") {
      disk.mkdirSync(dir, { recursive: true, mode: 0o700 });
      disk.writeFileSync(file + ".tmp", markdown, { mode: 0o600 });
      disk.renameSync(file + ".tmp", file);
      event.returnValue = true;
    } else event.returnValue = null;
  } catch {
    event.returnValue = null;
  }
});
