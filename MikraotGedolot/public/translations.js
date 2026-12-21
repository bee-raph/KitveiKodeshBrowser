const translateEdition = globalThis.ReaderUI?.t ?? ((s) => s);
const languages = {
  en: translateEdition("אנגלית"),
  fr: translateEdition("צרפתית"),
  es: translateEdition("ספרדית"),
  de: translateEdition("גרמנית"),
};
export const editionName = (w) => languages[w.lang] + " · " + w.label;
export async function fetchEdition(w, chapter, signal) {
  const url = new URL(
    "https://www.sefaria.org/api/v3/texts/" +
      w.title.replaceAll(" ", "_") +
      "." +
      (chapter + 1),
  );
  url.searchParams.set("version", w.family + "|" + w.versionTitle);
  url.searchParams.set("fill_in_missing_segments", "0");
  url.searchParams.set("return_format", "text_only");
  const response = await fetch(url, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
    cache: "no-store",
  });
  if (!response.ok) throw Error("Sefaria " + response.status);
  const result = await response.json();
  const found = result.versions?.find((v) => v.versionTitle === w.versionTitle);
  if (!Array.isArray(found?.text)) throw Error("Edition unavailable");
  return found.text.map((t) => (typeof t === "string" ? t.trim() : ""));
}

// Keep the active chapter only. Version choices are saved by title, independent of import order.
export function chapterEditions(redraw) {
  let current, local, controller;
  const data = new Map();
  return {
    data,
    sync(book, chapter, selected) {
      const key = book + "-" + chapter;
      if (key !== current) {
        controller?.abort();
        current = key;
        local = null;
        data.clear();
        controller = new AbortController();
      }
      const signal = controller.signal;
      const ids = new Set(selected.map(([id]) => id));
      for (const id of data.keys()) if (!ids.has(id)) data.delete(id);
      for (const [id, w] of selected) {
        if (data.has(id)) continue;
        const state = { message: translateEdition("התרגום בטעינה…") };
        data.set(id, state);
        const request = w.local
          ? (local ??= fetch("texts/tr-" + key + ".json", { signal }).then(
              (r) => r.json(),
            )).then((all) => all[id] ?? [])
          : fetchEdition(
              w,
              chapter,
              AbortSignal.any([signal, AbortSignal.timeout(15000)]),
            );
        request
          .then((lines) => {
            state.lines = lines;
            state.message = translateEdition(
              "אין תרגום לפסוקים אלה במהדורה זו",
            );
          })
          .catch(() => {
            if (w.local) local = null;
            state.message = translateEdition(
              "טעינת התרגום נכשלה · נסו שוב בהגדרות",
            );
          })
          .finally(() => {
            if (!signal.aborted && data.get(id) === state) redraw();
          });
      }
    },
  };
}
