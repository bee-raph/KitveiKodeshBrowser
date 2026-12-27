import { makeDaf, fitDaf, chapterFor, edition } from "./classic.js";
const $ = (id) => document.getElementById(id),
  main = document.querySelector("main"),
  aside = document.querySelector("aside");
const { en } = ReaderUI,
  tr = (a, b) => (en ? b : a);
const books = ["Tur", "Shulchan Arukh"],
  parts = ["אורח חיים", "יורה דעה", "אבן העזר", "חושן משפט"],
  english = ["Orach Chayim", "Yoreh Deah", "Even HaEzer", "Choshen Mishpat"];
const tur = ["Tur", "Beit Yosef", "Bach", "Prisha", "Drisha", "Darkhei Moshe"];
export function heb(n) {
  let s = "";
  for (const [i, v] of [
    400, 300, 200, 100, 90, 80, 70, 60, 50, 40, 30, 20, 10, 9, 8, 7, 6, 5, 4, 3,
    2, 1,
  ].entries())
    while (n >= v) {
      s += "תשרקצפעסנמלכיטחזוהדגבא"[i];
      n -= v;
    }
  return s.replace("יה", "טו").replace("יו", "טז");
}
function el(tag, cls, label) {
  const e = document.createElement(tag);
  e.className = cls;
  if (label) e.textContent = label;
  return e;
}
function set(id, he, eng) {
  $(id).textContent = tr(he, eng);
}
function label(id, he, eng) {
  $(id).title = tr(he, eng);
  $(id).setAttribute("aria-label", tr(he, eng));
}
const read = (k) =>
  window.desktopNotes ? desktopNotes.read(k) : localStorage.getItem("tur:" + k);
function write(k, v) {
  try {
    if (window.desktopNotes) {
      if (!desktopNotes.write(k, v)) throw Error();
    } else localStorage.setItem("tur:" + k, v);
    return true;
  } catch {
    $("status").textContent = tr("השמירה נכשלה", "Save failed");
    return false;
  }
}
const prefs = {
  zoom: 100,
  font: "Vilna",
  vowels: true,
  rashi: false,
  links: true,
  hidden: [],
  ...JSON.parse(read("Settings") || "{}"),
};
if (new URLSearchParams(location.search).get("layout") === "printed") {
  prefs.flow = false;
  history.replaceState(null, "", location.pathname + location.hash);
}
function save() {
  write("Settings", JSON.stringify(prefs));
}
const load = async (path) => {
  const res = await fetch(path + ".json");
  if (!res.ok) throw Error(path);
  return res.json();
};
const { names, counts, editions } = await load("texts/catalog");
const display = (k) => tr(names[k], k);
let data,
  base,
  p,
  n,
  b,
  key,
  noteKey,
  authors,
  visible,
  seq = 0,
  panel = "";
function options(id, items, value) {
  $(id).replaceChildren(...items.map(([key, text]) => new Option(text, key)));
  $(id).value = value;
}
options(
  "book",
  books.map((k, i) => [i, display(k)]),
  0,
);
options(
  "part",
  parts.map((name, i) => [i, tr(name, english[i])]),
  0,
);
for (const args of [
  ["settings", "☰ הגדרות", "☰ Settings"],
  ["comments", "מפרשים", "Commentaries"],
  ["notebook", "הערות", "Notes"],
  ["prefTitle", "הגדרות", "Settings"],
  ["fontLabel", "גופן", "Font"],
  ["rashiLabel", "כתב רש״י למפרשים", "Rashi script for commentaries"],
  ["vowelLabel", "ניקוד כשקיים", "Vowels when available"],
  ["linkLabel", "קישורים למפרשים", "Commentary links"],
  ["workLabel", "מפרשים בדף", "On the daf"],
  ["sources", "מקורות ומהדורות", "Text editions"],
])
  set(...args);
for (const args of [
  ["book", "ספר", "Work"],
  ["part", "חלק", "Chelek"],
  ["chapter", "סימן", "Siman"],
  ["prev", "סימן קודם", "Previous siman"],
  ["next", "סימן הבא", "Next siman"],
  ["plus", "הגדלה", "Zoom in"],
  ["minus", "הקטנה", "Zoom out"],
  ["zoom", "גודל מקורי", "Reset zoom"],
  ["author", "מפרש", "Commentator"],
  ["close", "סגירה", "Close"],
  ["mfFilter", "חיפוש בפירוש", "Search commentary"],
])
  label(...args);
$("mfFilter").placeholder = $("mfFilter").title;
if (en) {
  document.querySelector("strong").textContent = "Tur & Shulchan Arukh";
  $("tools").dir = "ltr";
}
const ref = (k, lang = en) =>
  [
    lang ? k : names[k],
    lang ? english[p] : parts[p],
    lang ? n : "סימן " + heb(n),
  ].join(" ");
function go(work, part, num) {
  const chapter = Math.min(counts[part][work], Math.max(1, num));
  location.hash = [work, part, chapter].join("/");
}
$("book").onchange = () => go(+$("book").value, p, n);
$("part").onchange = () => go(b, +$("part").value, 1);
$("chapter").onchange = () => go(b, p, +$("chapter").value);
$("prev").onclick = () => go(b, p, n - 1);
$("next").onclick = () => go(b, p, n + 1);
$("parallel").onclick = () => go(1 - b, p, n);
function clean(s) {
  return prefs.vowels
    ? s
    : s.replace(/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/g, "");
}
function passage(k, i) {
  const raw = data[k][i],
    span = el("span", "passage");
  const id = key + "-" + k + "-" + (i + 1);
  span.dataset.source = id;
  const text = raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
  const num = data[k].length > 1 || k !== books[0];
  const reference =
    (b && p === 1 && n === 169
      ? ref(k).replace(/169$|קסט$/, en ? "168–169" : "קסח–קסט")
      : ref(k)) +
    (num
      ? en
        ? ":" + (i + 1)
        : " " + (k === books[1] ? "סעיף " : "") + heb(i + 1)
      : "");
  span.append(SourceSheets.checkbox("halacha:" + id, reference, () => text));
  if (num) span.append(el("span", "number", "(" + heb(i + 1) + ") "));
  // Only rebuild the edition's typography and anchors. Never inject imported HTML.
  let parent = span;
  for (const token of clean(raw).split(/(<[^>]*>)/g)) {
    if (!token.startsWith("<")) {
      parent.append(token.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&"));
      continue;
    }
    if (/^<(b|small)>$/.test(token)) {
      const child = document.createElement(token.slice(1, -1));
      parent.append(child);
      parent = child;
    } else if (/^<\/(b|small)>$/.test(token) && parent !== span)
      parent = parent.parentElement;
    else if (/^<br/.test(token)) parent.append(document.createElement("br"));
    else if (k === base && prefs.links && token.includes("data-commentator")) {
      let work = token
        .match(/data-commentator="?([^"]+)"/)?.[1]
        .replaceAll("_", " ")
        .replace("Pithei Teshuva", "Pitchei Teshuva");
      const j = parseInt(token.match(/data-order="(\d+)/)?.[1]) - 1;
      if (!authors.includes(work) || !data[work][j]) continue;
      const mark = el("button", "marker", "⁽" + heb(j + 1) + "⁾");
      mark.title = display(work) + " " + (j + 1);
      mark.setAttribute("aria-label", mark.title);
      mark.dataset.target = key + "-" + work + "-" + (j + 1);
      mark.onclick = () => {
        openPanel("comments", work, j);
        highlight(span, mark.dataset.target);
      };
      parent.append(mark);
    }
  }
  span.append(" ");
  span.onclick = (e) => {
    if (!e.target.closest("button,input") && getSelection().isCollapsed)
      selectPassage(span, e.shiftKey);
  };
  return span;
}
let classic = false,
  folio = 75,
  volume,
  renderTicket = 0;
label("older", "עמוד קודם", "Previous page");
label("newer", "עמוד הבא", "Next page");
label("folio", "עמוד בדפוס", "Printed page");
const bySiman = new Map(),
  adjacent = new Map();
for (const [id, book] of Object.entries(edition)) {
  for (const chapter of Object.keys(book.starts))
    bySiman.set(book.part + "-" + chapter, id);
}
for (let part = 0; part < 4; part++) {
  const ids = Object.keys(edition)
    .filter((id) => edition[id].part === part)
    .sort(
      (a, b) =>
        Math.min(...Object.keys(edition[a].starts)) -
        Math.min(...Object.keys(edition[b].starts)),
    );
  ids.forEach((id, i) => adjacent.set(id, [ids[i - 1], ids[i + 1]]));
}
function turn(page, id = volume) {
  if (!edition[id]?.pages.includes(page)) return;
  location.hash = [0, p, chapterFor(id, page), page].join("/");
}
function step(delta) {
  const pages = edition[volume].pages;
  const next = pages[pages.indexOf(folio) + delta];
  if (next) return turn(next);
  const id = adjacent.get(volume)[delta > 0 ? 1 : 0];
  if (id != null) turn(edition[id].pages.at(delta > 0 ? 0 : -1), id);
}
$("older").onclick = () => step(-1);
$("newer").onclick = () => step(1);
$("folio").onchange = () => turn(+$("folio").value);
function resizeDaf() {
  const sheet = $("printedPage");
  if (!sheet || !classic) return;
  const width =
    (Math.min(Math.max(620, main.clientWidth - 10), 1220) * prefs.zoom) / 100;
  $("classicView").style.width = width + "px";
  $("classicView").style.height = (width * sheet.offsetHeight) / 1838 + "px";
  sheet.style.transform = "scale(" + width / 1838 + ")";
}
new ResizeObserver(resizeDaf).observe(main);
function classicMode(on) {
  classic = on;
  $("paper").hidden = on;
  if (!on) $("classicView").replaceChildren();
  else $("paper").replaceChildren();
  $("classicNav").hidden = $("classicView").hidden = !on;
  $("classic").setAttribute("aria-pressed", on);
  if (on) set("classic", "תצוגה רציפה", "Continuous view");
  else set("classic", "צורת הדף", "Printed layout");
}
$("classic").onclick = () => {
  prefs.flow = classic;
  save();
  ++renderTicket;
  if (classic) {
    classicMode(false);
    render();
  } else {
    navigate();
  }
  main.scrollTop = 0;
};
async function drawClassic() {
  const ticket = ++renderTicket;
  $("folio").value = folio;
  const pages = edition[volume].pages;
  const [before, after] = adjacent.get(volume);
  $("older").disabled = folio === pages[0] && before == null;
  $("newer").disabled = folio === pages.at(-1) && after == null;
  $("status").textContent = tr("טוען…", "Loading…");
  $("classicView").replaceChildren();
  try {
    const sheet = await makeDaf(folio, {
      volume,
      section: parts[p],
      englishSection: english[p],
      names,
      display,
      heb,
      select: selectPassage,
      link: (chapter, k, i, span) => {
        if (chapter === n || (p === 1 && n === 169 && chapter === 168)) {
          openPanel("comments", k, i);
          highlight(span, p + "-" + chapter + "-" + k + "-" + (i + 1));
        } else {
          pending = [k, i];
          location.hash = "0/" + p + "/" + chapter + "/" + folio;
        }
      },
      prefs,
      en,
    });
    if (ticket !== renderTicket || !classic) return;
    $("classicView").replaceChildren(sheet);
    fitDaf(sheet);
    resizeDaf();
    main.scrollLeft = -(main.scrollWidth - main.clientWidth) / 2;
    $("status").textContent = "";
    set("sourceInfo", "טקסט ספריא בלבד", "Sefaria text only");
    if (pending) {
      openPanel("comments", ...pending);
      pending = null;
    }
  } catch (e) {
    if (ticket !== renderTicket || !classic) return;
    console.error(e);
    classicMode(false);
    render();
    set("status", "צורת הדף אינה זמינה", "Printed layout unavailable");
  }
}
let pending;
function render() {
  if (classic) return drawClassic();

  const paper = $("paper");
  paper.replaceChildren();
  const head = el("div", "running");
  head.append(
    el("span", "", names[base]),
    el("span", "", parts[p] + " • סימן " + heb(n)),
    el("small", "", en ? ref(base, true) : String(n)),
  );
  const grid = el("div");
  grid.id = "top";
  const center = el("section");
  center.id = "center";
  const wings = [el("section", "wing"), el("section", "wing")];
  grid.append(wings[0], center, wings[1]);
  paper.append(head, grid);
  center.append(el("h2", "", names[base]), el("h1", "", "סימן " + heb(n)));
  if (b && p === 1 && (n === 168 || n === 169))
    center.append(el("h3", "", "סימנים קסח–קסט"));
  data[base].forEach((s, i) => {
    if (s) center.append(passage(base, i));
  });
  visible = authors.filter((k) => !prefs.hidden.includes(k));
  const height = center.offsetHeight;
  visible.forEach((k, index) => {
    const wing = wings[index],
      lower = el("section", "bottom"),
      cols = el("div", "columns");
    if (wing) wing.append(el("h3", "", names[k]));
    let fits = !!wing;
    data[k].forEach((s, i) => {
      if (!s) return;
      const part = passage(k, i);
      if (fits) {
        wing.append(part);
        if (wing.scrollHeight <= height * 1.16 || wing.children.length === 2)
          return;
        fits = false;
      }
      cols.append(part);
    });
    if (cols.childElementCount) {
      lower.append(el("h3", "", names[k] + (wing ? " • המשך" : "")), cols);
      paper.append(lower);
    }
  });
}
function openPanel(mode, work, index) {
  panel = mode;
  aside.hidden = !mode;
  for (const id of ["comments", "notebook"])
    $(id).setAttribute("aria-pressed", mode === id);
  if (!mode) return;
  $("panelTitle").textContent = $(mode).textContent + " · " + ref(base);
  $("notes").open = mode === "notebook";
  $("noteArea").hidden = mode !== "notebook";
  $("commentArea").hidden = mode !== "comments";
  aside.scrollTop = 0;
  if (mode === "notebook") return;
  $("mfFilter").value = "";
  options(
    "author",
    authors.map((k) => [k, display(k)]),
    work || authors[0],
  );
  showComments(index);
}
function showComments(index) {
  const k = $("author").value,
    body = $("mfText");
  body.replaceChildren();
  const q = $("mfFilter").value.trim();
  let target;
  data[k]?.forEach((s, i) => {
    if (!s) return;
    const item = passage(k, i);
    if (!item.textContent.includes(q)) return;
    body.append(item);
    if (index === i) {
      target = item;
      item.classList.add("marked");
    }
  });
  if (target) aside.scrollTop = Math.max(0, target.offsetTop - 145);
}
$("mfFilter").oninput = $("author").onchange = () => showComments();
for (const k of ["comments", "notebook"])
  $(k).onclick = () => openPanel(panel === k ? "" : k);
$("close").onclick = () => openPanel("");
function style() {
  const css = document.body.style;
  css.setProperty("--zoom", prefs.zoom / 100);
  css.setProperty("--font", prefs.font);
  css.setProperty("--comment", prefs.rashi ? "Rashi" : "var(--font)");
  $("zoom").textContent = prefs.zoom + "%";
}
function update(zoomOnly = false) {
  save();
  style();
  if (classic) {
    if (zoomOnly) resizeDaf();
    else drawClassic();
  } else render();
  if (panel === "comments") showComments();
}
for (const [k, d] of [
  ["minus", -10],
  ["plus", 10],
  ["zoom", 0],
])
  $(k).onclick = () => {
    prefs.zoom = d ? Math.max(60, Math.min(200, prefs.zoom + d)) : 100;
    update(true);
  };
for (const k of ["font", "rashi", "links", "vowels"]) {
  const prop = k === "font" ? "value" : "checked";
  $(k)[prop] = prefs[k];
  $(k).onchange = () => {
    prefs[k] = $(k)[prop];
    update();
  };
}
$("settings").onclick = () => {
  $("works").closest("fieldset").hidden = classic;
  $("rashi").parentElement.hidden = classic;
  $("vowels").parentElement.hidden = classic;
  $("works").replaceChildren(
    ...authors.map((k) => {
      const line = el("label"),
        box = el("input");
      box.type = "checkbox";
      box.checked = !prefs.hidden.includes(k);
      box.onchange = () => {
        prefs.hidden = prefs.hidden.filter((s) => s !== k);
        if (!box.checked) prefs.hidden.push(k);
        update();
      };
      line.append(box, display(k));
      return line;
    }),
  );
  $("credits").replaceChildren(
    el("p", "", "Sefaria · Public Domain"),
    ...editions
      .filter(
        (e) =>
          e.p === p &&
          (e.name === base ||
            authors.includes(e.name) ||
            (!b && e.name === "Tur 56" && n === 56)),
      )
      .map((e) => el("p", "", e.name + " — " + e.versionTitle)),
  );
  $("prefs").showModal();
};
$("print").onclick = () =>
  window.desktopPDF ? desktopPDF.save(document.title, en) : window.print();
async function navigate() {
  const current = ++seq;
  const match = location.hash.match(
    /^#([01])\/([0-3])\/(\d{1,3})(?:\/(\d{2,3}))?$/,
  );
  const [work, part, num, requested] = match
    ? match.slice(1).map(Number)
    : prefs.last || [0, 0, 1];
  if (!num || num > counts[part][work]) return go(work, part, num);
  const combined = part === 1 && num === 169;
  const path = part + "-" + (combined ? 168 : num);
  $("status").textContent = tr("טוען…", "Loading…");
  let source;
  try {
    source = await load("texts/" + path);
  } catch {
    if (seq === current)
      $("status").textContent = tr("שגיאה בטעינה", "Could not load text");
    return;
  }
  if (seq !== current) return;
  b = work;
  p = part;
  n = num;
  base = books[b];
  key = path;
  data = source;
  const id = !b ? bySiman.get(p + "-" + n) : undefined;
  const supported = id != null;
  if (supported) {
    const { pages, starts } = edition[id];
    const next = p === 1 && n === 168 ? 170 : n + 1;
    folio =
      pages.includes(requested) &&
      requested >= starts[n] &&
      requested <= (starts[next] ?? pages.at(-1))
        ? requested
        : starts[n];
    if (volume !== id)
      options(
        "folio",
        pages.map((page) => [
          page,
          tr(
            "עמוד " + heb(page - pages[0] + 1),
            "Page " + (page - pages[0] + 1),
          ) +
            " · PDF " +
            page,
        ]),
        folio,
      );
    volume = id;
  } else folio = undefined;
  $("classic").hidden = !supported;
  classicMode(supported && !prefs.flow);
  prefs.last = [b, p, n, folio];
  save();
  $("status").textContent = "";
  anchor = null;
  active = [];
  $("book").value = b;
  $("part").value = p;
  options(
    "chapter",
    Array.from({ length: counts[p][b] }, (_, i) => [
      i + 1,
      tr(heb(i + 1) + " · " + (i + 1), "Siman " + (i + 1)),
    ]),
    n,
  );
  $("prev").disabled = n === 1;
  $("next").disabled = n === counts[p][b];
  $("parallel").textContent = display(books[1 - b]);
  $("parallel").disabled = n > counts[p][1 - b];
  noteKey = (b ? "Arukh" : "Tur") + " " + p + "-" + n;
  notePage(noteKey, ref(base));
  document.title = ref(base);
  authors = Object.keys(data).filter(
    (k) => k !== base && tur.includes(k) === !b,
  );
  $("comments").disabled = !authors.length;
  openPanel(!authors.length && panel === "comments" ? "" : panel);
  main.scrollTop = 0;
  if (classic) await drawClassic();
  else render();
}
addEventListener("keydown", (e) => {
  if (
    e.target.closest("input,textarea,select,dialog,.editor") ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    SourceSheets.open ||
    $("prefs").open
  )
    return;
  if (e.key === "Escape") {
    openPanel("");
    active = [];
    anchor = null;
    document
      .querySelectorAll(".marked")
      .forEach((el) => el.classList.remove("marked"));
  }
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    $(
      classic
        ? e.key === "ArrowLeft"
          ? "newer"
          : "older"
        : e.key === "ArrowLeft"
          ? "next"
          : "prev",
    ).click();
  }
});
addEventListener("hashchange", navigate);
let anchor,
  active = [];
function highlight(span, linked) {
  document
    .querySelectorAll(".marked")
    .forEach((e) => e.classList.remove("marked"));
  active = [span];
  span.classList.add("marked");
  const ids = new Set(
    linked
      ? [linked]
      : [...span.querySelectorAll(".marker")].map((e) => e.dataset.target),
  );
  for (const item of document.querySelectorAll(".passage"))
    if (
      ids.has(item.dataset.source) ||
      item.dataset.source === span.dataset.source
    )
      item.classList.add("marked");
  for (const link of main.querySelectorAll(".marker"))
    if (link.dataset.target === span.dataset.source)
      link.classList.add("marked");
}
function selectPassage(span, extend) {
  highlight(span);
  const scope = span.closest("#printedPage") || span.parentElement;
  if (extend && anchor && scope.contains(anchor)) {
    const all = [...scope.querySelectorAll(".passage")];
    const a = all.indexOf(anchor),
      z = all.indexOf(span);
    active = all.slice(Math.min(a, z), Math.max(a, z) + 1);
    active.forEach((e) => e.classList.add("marked"));
  } else anchor = span;
}
document.addEventListener("copy", (e) => {
  if (SourceSheets.open || e.target.closest("input,textarea,.editor,dialog"))
    return;
  const sel = getSelection();
  if (
    !sel.isCollapsed &&
    (!(
      sel.anchorNode.closest?.(".passage") ||
      sel.anchorNode.parentElement?.closest(".passage, #printedPage")
    ) ||
      !(
        sel.focusNode.closest?.(".passage") ||
        sel.focusNode.parentElement?.closest(".passage, #printedPage")
      ))
  )
    return;
  const fragments = sel.isCollapsed
    ? active.filter((e) => e.isConnected).map((e) => e.cloneNode(true))
    : [sel.getRangeAt(0).cloneContents()];
  const text = fragments
    .map((f) => {
      f.querySelectorAll("button,input,.number").forEach((e) => e.remove());
      return f.textContent.replace(/\s+/g, " ").trim();
    })
    .join("\n");
  if (text) {
    e.preventDefault();
    e.clipboardData.setData("text/plain", text);
  }
});
style();
await document.fonts.ready;
await navigate();
