// Appended to both sandboxed preloads. No IPC primitives are exposed to the page.
window.addEventListener("DOMContentLoaded", () => {
  const byId = (id) => document.getElementById(id);
  const he = document.documentElement.lang === "he";
  const tr = (en, hebrew) => (he ? hebrew : en);
  ipcRenderer.send("reader-language", he ? "he" : "en");
  const viewport = byId("viewport");
  viewport.tabIndex = 0;
  viewport.setAttribute("role", "region");
  viewport.setAttribute("aria-label", tr("Reading area", "אזור הקריאה"));
  const notes = byId("notes");
  const summary = notes.querySelector("summary");
  const pdf = byId("print") ?? byId("exportPage");
  pdf.setAttribute("aria-label", tr("Export PDF", "ייצוא ל־PDF"));
  const targets = {
    notes: summary,
    pdf,
    focusReader: viewport,
    mfOpen: byId("mfOpen"),
    sheetList: byId("sheetList"),
    sheetNew: byId("sheetNew"),
  };
  const modifier = navigator.platform.startsWith("Mac") ? "Meta" : "Control";
  for (const [id, key] of Object.entries({
    notes: "Shift+N",
    pdf: "P",
    focusReader: "Shift+R",
    mfOpen: "Shift+M",
    sheetList: "Shift+S",
    sheetNew: "N",
  }))
    targets[id]?.setAttribute("aria-keyshortcuts", modifier + "+" + key);
  for (const button of document.querySelectorAll(
    "button[title]:not([aria-label])",
  ))
    if (/^[^\p{Letter}]*$/u.test(button.textContent))
      button.setAttribute("aria-label", button.title);
  function labelEditor() {
    const editor = notes.querySelector('[contenteditable="true"]');
    if (!editor) return;
    editor.setAttribute("role", "textbox");
    editor.setAttribute("aria-multiline", "true");
    editor.setAttribute("aria-label", tr("Personal notes", "הערות אישיות"));
    return editor;
  }
  labelEditor();
  new MutationObserver(labelEditor).observe(notes.querySelector(".editor"), {
    childList: true,
  });
  let focusNote = false;
  notes.addEventListener("toggle", () => {
    if (notes.open && focusNote) labelEditor()?.focus();
    focusNote = false;
  });
  ipcRenderer.on("reader-command", (_, id) => {
    if (document.querySelector("dialog[open]")) {
      if (id === "pdf")
        document
          .querySelector(".sheetPreview #sheets[open] .sheetActions .primary")
          ?.click();
      return;
    }
    if (id === "focusReader") return viewport.focus();
    if (id === "notes") {
      focusNote = !notes.open;
      notes.open = focusNote;
      if (!focusNote) summary.focus();
      return;
    }
    targets[id]?.click();
  });
});
