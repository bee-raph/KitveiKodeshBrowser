const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desktopPDF", {
  save: () => ipcRenderer.invoke("save-amud"),
});
contextBridge.exposeInMainWorld("desktopNotes", {
  read: (ref) => ipcRenderer.sendSync("amud-note", ref),
  write: (ref, text) => ipcRenderer.sendSync("amud-note", ref, text),
});
