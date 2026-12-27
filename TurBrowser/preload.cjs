const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desktopPDF", {
  save: (title, english) =>
    ipcRenderer.invoke(
      "save-amud",
      title,
      english ?? document.documentElement.lang === "en",
    ),
});
contextBridge.exposeInMainWorld("desktopNotes", {
  read: (ref) => ipcRenderer.sendSync("amud-note", ref),
  write: (ref, text) => ipcRenderer.sendSync("amud-note", ref, text),
});

contextBridge.exposeInMainWorld("desktopStudy", {
  read: (key) => ipcRenderer.sendSync("reader-study", key),
  write: (key, value, previous) =>
    ipcRenderer.sendSync("reader-study", key, value, previous),
});
