const fs = require("node:fs");
const path = require("node:path");
const themes = ["system", "light", "dark"];

// Restore only onto an attached display. Clamp after a dock, resolution or
// scale change so the user can always reach the title bar.
function restoredBounds(bounds, displays) {
  const fallback = { width: 1230, height: 820 };
  if (
    !bounds ||
    !["x", "y", "width", "height"].every((k) => Number.isSafeInteger(bounds[k]))
  )
    return fallback;
  const area = displays
    .map((d) => d.workArea)
    .find(
      (r) =>
        bounds.x + Math.min(bounds.width / 2, 200) >= r.x &&
        bounds.x < r.x + r.width &&
        bounds.y + 22 >= r.y &&
        bounds.y < r.y + r.height,
    );
  if (!area) return fallback;
  const width = Math.min(area.width, Math.max(680, bounds.width));
  const height = Math.min(area.height, Math.max(480, bounds.height));
  return {
    width,
    height,
    x: Math.max(area.x, Math.min(area.x + area.width - width, bounds.x)),
    y: Math.max(area.y, Math.min(area.y + area.height - height, bounds.y)),
  };
}

function setup() {
  const { app, Menu, BrowserWindow, screen, nativeTheme } = require("electron");
  const stateFile = path.join(app.getPath("userData"), "reader-window.json");
  let state = {};
  try {
    state = JSON.parse(fs.readFileSync(stateFile, "utf8")) ?? {};
  } catch {}
  nativeTheme.themeSource = themes.includes(state.theme)
    ? state.theme
    : "system";
  const bounds = restoredBounds(state.bounds, screen.getAllDisplays());
  function attach(win) {
    const save = () => {
      if (win.isDestroyed()) return;
      const next = {
        theme: nativeTheme.themeSource,
        bounds: win.getNormalBounds(),
        maximized: win.isMaximized(),
      };
      try {
        fs.mkdirSync(path.dirname(stateFile), { recursive: true });
        fs.writeFileSync(stateFile + ".tmp", JSON.stringify(next), {
          mode: 0o600,
        });
        fs.renameSync(stateFile + ".tmp", stateFile);
      } catch (error) {
        console.warn("Could not save window preferences", error.message);
      }
    };
    if (state.maximized === true) win.maximize();
    let timer;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(save, 300);
    };
    win.on("resize", schedule);
    win.on("move", schedule);
    win.on("close", () => {
      clearTimeout(timer);
      save();
    });
    let policy;
    function installMenu(he) {
      const tr = (en, hebrew) => (he ? hebrew : en);
      const command = (id, label, accelerator) => ({
        id,
        label,
        accelerator,
        click() {
          if (!win.isDestroyed() && win.isFocused())
            win.webContents.send("reader-command", id);
        },
      });
      const mac = process.platform === "darwin";
      Menu.setApplicationMenu(
        Menu.buildFromTemplate([
          ...(mac ? [{ role: "appMenu" }] : []),
          {
            label: tr("File", "קובץ"),
            submenu: [
              command(
                "sheetNew",
                tr("New Source Sheet", "דף מקורות חדש"),
                "CmdOrCtrl+N",
              ),
              command(
                "sheetList",
                tr("Source Sheets", "דפי מקורות"),
                "CmdOrCtrl+Shift+S",
              ),
              { type: "separator" },
              command("pdf", tr("Export PDF…", "ייצוא ל־PDF…"), "CmdOrCtrl+P"),
              { type: "separator" },
              { role: mac ? "close" : "quit" },
            ],
          },
          { role: "editMenu" },
          {
            label: tr("Study", "לימוד"),
            submenu: [
              command(
                "notes",
                tr("Toggle Notes", "הצגה או הסתרה של הערות"),
                "CmdOrCtrl+Shift+N",
              ),
              command(
                "mfOpen",
                tr("Commentaries", "מפרשים"),
                "CmdOrCtrl+Shift+M",
              ),
              command(
                "focusReader",
                tr("Focus Reading Area", "מעבר לאזור הקריאה"),
                "CmdOrCtrl+Shift+R",
              ),
            ],
          },
          {
            label: tr("View", "תצוגה"),
            submenu: [
              ...themes.map((theme, i) => ({
                type: "radio",
                id: theme,
                label: tr(
                  ["Use System Appearance", "Light", "Dark"][i],
                  ["לפי הגדרות המערכת", "בהיר", "כהה"][i],
                ),
                checked: nativeTheme.themeSource === theme,
                click() {
                  nativeTheme.themeSource = theme;
                  save();
                },
              })),
              { type: "separator" },
              { role: "resetZoom" },
              { role: "zoomIn" },
              { role: "zoomOut" },
              { type: "separator" },
              { role: "togglefullscreen" },
            ],
          },
          { role: "windowMenu" },
          {
            role: "help",
            submenu: [
              {
                id: "privacy",
                label: tr("Privacy Policy", "מדיניות פרטיות"),
                click() {
                  if (win.isDestroyed()) return;
                  if (policy && !policy.isDestroyed()) return policy.focus();
                  policy = new BrowserWindow({
                    parent: win,
                    width: 660,
                    height: 620,
                    webPreferences: {
                      sandbox: true,
                      contextIsolation: true,
                      nodeIntegration: false,
                    },
                  });
                  policy.webContents.setWindowOpenHandler(() => ({
                    action: "deny",
                  }));
                  policy.webContents.on("will-navigate", (event) =>
                    event.preventDefault(),
                  );
                  policy.loadFile(path.join(__dirname, "privacy.html"), {
                    hash: he ? "he" : "en",
                  });
                },
              },
            ],
          },
        ]),
      );
    }
    win.webContents.on("ipc-message", (event, channel, language) => {
      if (
        channel === "reader-language" &&
        event.senderFrame === win.webContents.mainFrame
      )
        installMenu(language === "he");
    });
    installMenu(app.getLocale().startsWith("he"));
  }
  return { bounds, attach };
}
module.exports = { setup, restoredBounds };
