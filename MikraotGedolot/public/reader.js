import { weekly } from "./weekly.js";
import { readingAt, readingLimits, adjacent, contains } from "./readings.js";
import { turnPage, cancelTurn } from "./turn.js";
import { layout } from "./flow.js";
import { editionName, chapterEditions } from "./translations.js";
import { ranges } from "./ranges.js";
const $ = (id) => document.getElementById(id);
const el = (tag, text = "") => {
  let x = document.createElement(tag);
  x.textContent = text;
  return x;
};
const json = async (path) => {
  const r = await fetch(path);
  if (!r.ok) throw Error(path);
  return r.json();
};
const { books, names } = await json("catalog.json");
const hebrewBookNames = books.map((book) => book.name);
const readings = await json("readings.json");
const translations = await json("translations.json");
if (ReaderUI.en) {
  books.forEach((b) => (b.name = b.title));
  names.forEach((name, i) => (names[i] = ReaderUI.t(name)));
  for (const entry of readings) {
    entry.name = ReaderUI.t(entry.name);
    if (entry.category) entry.category = ReaderUI.t(entry.category);
    for (const key of Object.keys(entry.labels || {}))
      entry.labels[key] = ReaderUI.t(entry.labels[key]);
    for (const variant of entry.variants || [])
      variant.label = ReaderUI.t(variant.label);
  }
}
let reading = null;
const groups = [ReaderUI.t("תורה"), ReaderUI.t("נביאים"), ReaderUI.t("כתובים")];
const group = (i) => (i < 5 ? 0 : i < 26 ? 1 : 2);
function num(n) {
  return ReaderUI.en ? String(n) : hebrewNumber(n);
}
function hebrewNumber(n) {
  const letters = "אבגדהוזחטיכלמנסעפצ";
  const rem = n % 100;
  return (
    (n >= 100 ? "ק" : "") +
    ([15, 16].includes(rem)
      ? rem === 15
        ? "טו"
        : "טז"
      : (letters[8 + Math.floor(rem / 10)] && rem >= 10
          ? letters[8 + Math.floor(rem / 10)]
          : "") + (letters[(rem % 10) - 1] || ""))
  );
}
const prefs = {
  custom: "ashkenaz",
  compact: true,
  highlighting: true,
  zoom: 100,
  paper: 0,
  points: true,
  motion: true,
  sound: true,
  hidden: [],
  paused: {},
  extraWorks: [],
  translations: [],
  fonts: ["Romm", "Vilna", "Vilna"],
  colors: ["#ffe294", "#a8e3c4", "#bad8ff"],
  ...JSON.parse(
    window.desktopNotes?.read("Settings") ||
      localStorage.getItem("settings") ||
      "{}",
  ),
};
// Preserve the previous display when upgrading from a single vowel setting.
prefs.rashiPoints ??= prefs.points;
delete prefs.accents; // Old settings must never suppress biblical cantillation.
if (["Shlomo", "ShlomoSemiStam"].includes(prefs.fonts[0]))
  prefs.fonts[0] = "ShlomoStam";
const save = () => {
  const data = JSON.stringify(prefs);
  if (window.desktopNotes) window.desktopNotes.write("Settings", data);
  else localStorage.setItem("settings", data);
};
let book,
  chapter,
  rows,
  first,
  last,
  active,
  token = 0,
  target,
  previousZoom,
  audio;
const ref = (v) =>
  books[book].title.replaceAll(" ", "_") + "." + (chapter + 1) + "." + (v + 1);
function place(v) {
  prefs.ref =
    ref(v) +
    (reading
      ? "/" +
        [reading.key, reading.index, reading.part, reading.variant]
          .filter((x) => x != null)
          .join("/")
      : "");
  save();
  history.replaceState(null, "", "#" + prefs.ref);
  $("verse").value = v;
}
function toggle(parent, label, value, update) {
  const line = el("label"),
    box = el("input");
  box.type = "checkbox";
  box.checked = value;
  box.onchange = () => {
    update(box.checked);
    save();
  };
  line.append(box, label);
  $(parent).append(line);
}
groups.forEach((label, i) => {
  const opt = el("optgroup");
  opt.label = label;
  books.forEach((b, k) => {
    if (group(k) === i) opt.append(new Option(b.name, k));
  });
  $("book").append(opt);
});
function list(id, n, prefix) {
  $(id).replaceChildren(
    ...Array.from(
      { length: n },
      (_, k) => new Option(prefix + " " + num(k + 1), k),
    ),
  );
}
const maximumWorks = 10;
const editionChapter = chapterEditions(() => render());
let visibleWorks;
function workSelection() {
  const works = books[book].works;
  const enabled = Object.keys(works)
    .map(Number)
    .filter(
      (j) =>
        j > 0 &&
        j !== 2 &&
        (!works[j].collection || prefs.extraWorks.includes(j)) &&
        !prefs.hidden.includes(j),
    );
  const catalog = translations[book];
  const selected = prefs.translations
    .map((title) =>
      Object.keys(catalog).find((id) => catalog[id].versionTitle === title),
    )
    .filter(Boolean)
    .map(Number);
  // When a book has more works available, reserve Rashi and the requested
  // translations before filling the remaining slots in the regular work order.
  const paused = (prefs.paused[book] ??= []);
  const requested = [2, ...selected, ...enabled].filter(
    (j) => j === 2 || !paused.includes(j),
  );
  prefs.paused[book] = [...paused, ...requested.slice(maximumWorks)];
  visibleWorks = new Set(requested.slice(0, maximumWorks));
  editionChapter.sync(
    book,
    chapter,
    selected
      .filter((id) => visibleWorks.has(id))
      .map((id) => [id, catalog[id]]),
  );
}
function refreshChecks() {
  const full = visibleWorks.size === maximumWorks;
  $("workCount").textContent = visibleWorks.size + " / " + maximumWorks;
  $("workLimit").textContent = full
    ? ReaderUI.t(
        "נבחרו 10 פירושים כולל רש״י. להוספת פירוש או תרגום יש להסיר סימון אחד.",
      )
    : ReaderUI.t("ניתן לבחור עד 10 פירושים ותרגומים כולל רש״י.");
  for (const input of document.querySelectorAll("[data-work]")) {
    const j = +input.dataset.work;
    input.checked = visibleWorks.has(j);
    input.disabled = j === 2 || (!input.checked && full);
  }
}
function workCheckbox(parent, j, label, edition) {
  const line = el("label"),
    box = el("input");
  box.type = "checkbox";
  box.dataset.work = j;
  box.onchange = () => {
    if (j === 2 || (box.checked && visibleWorks.size >= maximumWorks))
      return refreshChecks();
    for (const [i, list] of Object.entries(prefs.paused))
      prefs.paused[i] = list.filter((id) => id !== j);
    if (edition) {
      prefs.translations = prefs.translations.filter(
        (t) => t !== edition.versionTitle,
      );
      if (box.checked) prefs.translations.unshift(edition.versionTitle);
    } else {
      if (books[book].works[j].collection) {
        prefs.extraWorks = prefs.extraWorks.filter((id) => id !== j);
        if (box.checked) prefs.extraWorks.push(j);
      }
      prefs.hidden = prefs.hidden.filter((id) => id !== j);
      if (!box.checked) prefs.hidden.push(j);
    }
    workSelection();
    refreshChecks();
    save();
    render();
  };
  line.append(box, label);
  parent.append(line);
}
function options() {
  workSelection();
  $("works").replaceChildren();
  $("sources").replaceChildren();
  $("editions").replaceChildren();
  const b = books[book];
  for (const key of Object.keys(b.works)) {
    const j = +key;
    if (j) workCheckbox($("works"), j, names[j]);
  }
  for (const [id, w] of Object.entries(translations[book])) {
    const j = +id;
    names[j] = editionName(w);
    const caption = el("span", names[j] + (w.local ? "" : " ↗"));
    caption.title = w.versionTitle;
    workCheckbox($("editions"), j, caption, w);
  }
  refreshChecks();
  for (const w of [
    ...Object.values(b.works),
    ...Object.values(translations[book]),
  ]) {
    const p = el("p", w.title + " · " + w.versionTitle + " · " + w.license);
    p.dir = "ltr";
    if (w.versionSource) p.append(" · " + w.versionSource);
    if (w.supplement) p.append(" · Joshua 21:36–37 · " + w.supplement);
    $("sources").append(p);
  }
}
function applyHighlighting() {
  document.body.classList.toggle("no-highlight", !prefs.highlighting);
  $("clear").hidden = !prefs.highlighting;
}
applyHighlighting();
function style() {
  const s = document.documentElement.style;
  s.setProperty("--zoom", prefs.zoom / 100);
  $("viewport").classList.toggle("reduced", prefs.zoom < 100);
  s.setProperty("--height", (prefs.height || 120) + "px");
  s.setProperty(
    "--paper",
    ["#fffdf6", "#f3e3c6", "#e6d3a7", "#e3e3df", "#fff"][prefs.paper],
  );
  $("fit").textContent = prefs.zoom + "%";
  save();
}
// Scale the finished spread. Keep the point under the pointer fixed in the
// RTL viewport, without resizing columns or running the layout engine.
let zoomAnimation;
function zoom(n, point) {
  const viewport = $("viewport");
  const box = main.getBoundingClientRect();
  zoomAnimation?.cancel();
  viewport.style.removeProperty("--pan-width");
  viewport.style.removeProperty("--pan-height");
  const x =
    point?.clientX ??
    viewport.getBoundingClientRect().left + viewport.clientWidth / 2;
  const y =
    point?.clientY ??
    viewport.getBoundingClientRect().top + viewport.clientHeight / 2;
  const u = (x - box.right) / box.width;
  const v = (y - box.top) / box.height;
  prefs.zoom = Math.min(220, Math.max(65, n));
  style();
  const scaled = main.getBoundingClientRect();
  viewport.scrollLeft += scaled.right + u * scaled.width - x;
  viewport.scrollTop += scaled.top + v * scaled.height - y;
  // Animate from the visible rectangle, including an interrupted zoom, to
  // the final scroll position. Only the compositor transform changes.
  if (!prefs.motion || matchMedia("(prefers-reduced-motion: reduce)").matches)
    return;
  const end = main.getBoundingClientRect();
  if (!end.width || end.width === box.width) return;
  const scale = prefs.zoom / 100;
  const dx =
    scale < 1
      ? box.left - end.left + (box.width - end.width) / 2
      : box.right - end.right;
  const dy =
    box.top - end.top + (scale < 1 ? (box.height - end.height) / 2 : 0);
  // A smaller first frame would otherwise clamp the final scroll offsets.
  viewport.style.setProperty("--pan-width", viewport.scrollWidth + "px");
  viewport.style.setProperty("--pan-height", viewport.scrollHeight + "px");
  zoomAnimation = main.animate(
    [
      {
        transform: `translate(${dx}px,${dy}px) scale(${(scale * box.width) / end.width})`,
      },
      { transform: `translate(0px,0px) scale(${scale})` },
    ],
    { duration: point ? 300 : 220, easing: "cubic-bezier(.22,.8,.25,1)" },
  );
  zoomAnimation.onfinish = () => {
    viewport.style.removeProperty("--pan-width");
    viewport.style.removeProperty("--pan-height");
  };
}
$("smaller").onclick = () => zoom(prefs.zoom - 10);
$("larger").onclick = () => zoom(prefs.zoom + 10);
$("fit").onclick = () => {
  previousZoom = null;
  zoom(100);
};
$("paper").selectedIndex = prefs.paper;
$("paper").onchange = (e) => {
  prefs.paper = e.target.selectedIndex;
  style();
};
for (const [key, label] of Object.entries({
  points: ReaderUI.t("ניקוד למפרשים (למעט רש״י)"),
  rashiPoints: ReaderUI.t("ניקוד לרש״י"),
  highlighting: ReaderUI.t("הדגשת פסוקים ופירושים"),
  motion: ReaderUI.t("הנפשה במעבר עמוד ובהגדלה"),
  sound: ReaderUI.t("רשרוש דפדוף"),
  compact: ReaderUI.t("כל המפרשים בכפולה אחת"),
}))
  toggle("options", label, prefs[key], (on) => {
    prefs[key] = on;
    if (key === "highlighting") applyHighlighting();
    else render();
  });
[ReaderUI.t("מקרא"), ReaderUI.t("רש״י"), ReaderUI.t("מפרשים")].forEach(
  (title, k) => {
    const label = el("label", title),
      select = el("select"),
      color = el("input");
    for (const [value, text] of Object.entries({
      Frank: ReaderUI.t("פרנק"),
      Vilna: ReaderUI.t("וילנא"),
      Romm: ReaderUI.t("ראם"),
      Rashi: ReaderUI.t("כתב רש״י"),
      ...(k === 0
        ? {
            StamSefarad: ReaderUI.t("סת״ם ספרדי (ללא ניקוד וטעמים)"),
            ShlomoStam: ReaderUI.t("שלמה סת״ם"),
          }
        : {}),
    }))
      select.append(new Option(text, value));
    select.setAttribute("aria-label", ReaderUI.t("גופן ") + title);
    select.value = prefs.fonts[k];
    color.type = "color";
    color.setAttribute("aria-label", ReaderUI.t("צבע הסימון") + " · " + title);
    color.value = prefs.colors[k];
    select.onchange = () => {
      prefs.fonts[k] = select.value;
      save();
      render();
    };
    color.onchange = () => {
      prefs.colors[k] = color.value;
      save();
      render();
    };
    label.append(select, color);
    $("fonts").append(label);
  },
);
$("settings").onclick = () => $("panel").showModal();
$("print").onclick = () =>
  window.desktopPDF ? window.desktopPDF.save() : window.print();
$("grip").onpointerdown = (e) => {
  $("grip").setPointerCapture(e.pointerId);
  const start = e.clientY,
    h = prefs.height || 120;
  $("grip").onpointermove = (e) => {
    prefs.height = Math.max(
      50,
      Math.min(innerHeight * 0.4, h + start - e.clientY),
    );
    style();
  };
};
$("grip").onlostpointercapture = () => {
  $("grip").onpointermove = null;
};
function paperSound() {
  if (!prefs.sound || !navigator.userActivation.hasBeenActive) return;
  audio ??= new AudioContext();
  const src = audio.createBufferSource(),
    buf = audio.createBuffer(1, audio.sampleRate * 0.18, audio.sampleRate),
    data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++)
    data[i] =
      (Math.random() - 0.5) * 0.045 * Math.sin((Math.PI * i) / data.length);
  src.buffer = buf;
  src.connect(audio.destination);
  src.start();
}
function citation([i, c, v, end, last]) {
  return (
    books[i].name +
    " " +
    num(c + 1) +
    ":" +
    num(v + 1) +
    (c === end && v === last
      ? ""
      : "–" + (c === end ? "" : num(end + 1) + ":") + num(last + 1))
  );
}
function fillReadingMenu(id, key, title) {
  const menu = $(id);
  menu.replaceChildren(new Option(title, ""));
  let group;
  const entries = [...readings.entries()];
  entries.sort(([, a], [, b]) => Number(!!b.category) - Number(!!a.category));
  for (const [index, r] of entries) {
    const label =
      r.category ??
      (index >= 54 ? ReaderUI.t("פרשות מחוברות") : books[r.torah[0][0]].name);
    if (group?.label !== label) {
      group = el("optgroup");
      group.label = label;
      menu.append(group);
    }
    const refs = !r[key]
      ? ReaderUI.t("אין מקור זמין")
      : r.variants?.[0][key]
        ? ReaderUI.t("בחירת קריאה…")
        : (key === "torah" && r.supplement ? ReaderUI.t("מפטיר · ") : "") +
          (r.openings?.includes(key) ? ReaderUI.t("פתיחה בלבד · ") : "") +
          r[key].map(citation).join(" · ");
    const option = new Option(
      (r.labels?.[key] ?? r.name) + " — " + refs,
      index,
    );
    option.disabled = !r[key];
    group.append(option);
  }
  menu.onchange = () => {
    const selected = menu.value;
    menu.value = "";
    if (selected !== "") chooseReading(key, +selected);
  };
}
$("cancelReading").onclick = () => $("chooseReading").close();
function chooseReading(key, index, variant = null) {
  const entry = readings[index];
  if (!entry.variants?.[0][key] || variant != null)
    return openReading(readingAt(readings, key, index, 0, variant));
  const select = $("variants");
  $("occasion").textContent = entry.name;
  select.replaceChildren(new Option(ReaderUI.t("בחירת קריאה…"), ""));
  entry.variants.forEach(({ label, [key]: parts }, i) =>
    select.append(
      new Option(label + " — " + parts.map(citation).join(" · "), i),
    ),
  );
  select.onchange = () => {
    if (select.value === "") return;
    $("chooseReading").close();
    openReading(readingAt(readings, key, index, 0, +select.value));
  };
  $("chooseReading").showModal();
}
function openReading(route, fromEnd = false) {
  if (!route) return;
  const [i, c, v, end, lastVerse] = route.range;
  load(i, fromEnd ? end : c, fromEnd ? lastVerse : v, true, true, route);
}
function updateReading() {
  $("readingNotice").hidden = true;
  $("reading").hidden = !reading;
  if (!reading) return;
  const torah = reading.key === "torah";
  const entry = readings[reading.index];
  const choice = entry.variants?.[reading.variant];
  $("readingName").textContent =
    (torah
      ? entry.supplement
        ? ReaderUI.t("מפטיר · ")
        : entry.category
          ? ReaderUI.t("קריאת ")
          : ReaderUI.t("פרשת ")
      : ReaderUI.t("הפטרת ")) +
    (entry.labels?.[reading.key] ?? entry.name) +
    (reading.opening ? ReaderUI.t(" · פתיחה בלבד") : "") +
    (choice?.[reading.key] ? " · " + choice.label : "") +
    (torah ? "" : " · " + $("custom").selectedOptions[0].text);
  $("parts").replaceChildren();
  reading.parts.forEach((range, n) => {
    const maftir =
      torah && entry.category && n > 0 && n === reading.parts.length - 1;
    const button = el(
      "button",
      (maftir ? ReaderUI.t("מפטיר · ") : "") + citation(range),
    );
    button.setAttribute("aria-current", String(n === reading.part));
    button.onclick = () =>
      openReading(
        readingAt(readings, reading.key, reading.index, n, reading.variant),
      );
    $("parts").append(button);
  });
  const missing = torah && !entry[prefs.custom];
  $("counterpart").disabled = missing;
  $("counterpart").textContent = missing
    ? ReaderUI.t("אין הפטרה מתועדת למנהג זה")
    : torah
      ? ReaderUI.t("להפטרה")
      : entry.category
        ? ReaderUI.t("לקריאה בתורה")
        : ReaderUI.t("לפרשה");
  $("counterpart").onclick = () =>
    chooseReading(
      torah ? prefs.custom : "torah",
      reading.index,
      reading.variant,
    );
}
function customMenu() {
  $("custom").value = prefs.custom;
  fillReadingMenu("haftara", prefs.custom, ReaderUI.t("הפטרה"));
}
fillReadingMenu("parasha", "torah", ReaderUI.t("פרשה"));
customMenu();
$("custom").onchange = async () => {
  prefs.custom = $("custom").value;
  save();
  customMenu();
  if (!reading) return;
  if (reading.key === "torah") return updateReading();
  if (!readings[reading.index][prefs.custom]) {
    const name = reading.name;
    await load(book, chapter, active ?? first, true, false);
    $("readingNotice").textContent =
      ReaderUI.t("אין מקור זמין להפטרת ") +
      name +
      ReaderUI.t(" במנהג ") +
      $("custom").selectedOptions[0].text +
      ReaderUI.t(" · מוצג רצף המקרא");
    $("readingNotice").hidden = false;
    return;
  }
  const previous = reading.key;
  chooseReading(prefs.custom, reading.index, reading.variant);
  if ($("chooseReading").open) {
    $("chooseReading").addEventListener(
      "close",
      () => {
        if ($("variants").value === "") {
          prefs.custom = previous;
          customMenu();
          save();
        }
      },
      { once: true },
    );
  }
};
$("leave").onclick = () => load(book, chapter, active ?? first, true, false);
async function load(i, c, v, select = false, animate = true, route = null) {
  const id = ++token,
    b = books[i];
  if (!b || !b.counts[c] || v < 0 || v >= b.counts[c]) return;
  const data =
    i === book && c === chapter
      ? rows
      : await json("texts/" + i + "-" + c + ".json");
  if (id !== token) return;
  const back =
    i < book || (i === book && (c < chapter || (c === chapter && v < first)));
  const show = () => {
    if (id !== token) return;
    book = i;
    chapter = c;
    rows = data;
    const bounds = ranges(rows),
      index = bounds.findIndex((x) => x > v);
    reading = route;
    if (reading && reading.key !== "torah" && reading.key !== prefs.custom) {
      prefs.custom = reading.key;
      customMenu();
    }
    const [lower, upper] = readingLimits(reading, c);
    first = Math.max(bounds[index - 1], lower);
    last = Math.min(bounds[index] - 1, upper);
    updateReading();
    $("book").value = i;
    list("chapter", b.counts.length, ReaderUI.t("פרק"));
    $("chapter").value = c;
    list("verse", rows.length, ReaderUI.t("פסוק"));
    $("prev").disabled = !i && !c && !first;
    $("next").disabled =
      i === books.length - 1 &&
      c === b.counts.length - 1 &&
      last === rows.length - 1;
    if (reading) {
      $("prev").disabled =
        first === lower && chapter === reading.range[1] && reading.part === 0;
      $("next").disabled =
        last === upper && reading.part === reading.parts.length - 1;
    }
    $("division").textContent = groups[group(i)];
    const hebrewTitle =
      hebrewBookNames[i] +
      " " +
      hebrewNumber(c + 1) +
      " ׀ " +
      hebrewNumber(first + 1) +
      (first === last ? "" : "–" + hebrewNumber(last + 1));
    const title = ReaderUI.en ? citation([i, c, first, c, last]) : hebrewTitle;
    document.title = title + ReaderUI.t(" · מקראות גדולות");
    $("right").querySelector(".range").textContent = hebrewTitle;
    $("left").querySelector(".range").textContent = title;
    window.notePage(
      b.title + " " + (c + 1) + "-" + (bounds[index - 1] + 1),
      title,
    );
    active = select ? v : null;
    place(v);
    options();
    render();
  };
  if (animate && prefs.motion && rows) turnPage(back, show, paperSound);
  else {
    cancelTurn();
    show();
  }
}
function step(v, select = false) {
  if (reading?.opening && (v < first || v > last)) {
    if (v < first) return;
    reading = null;
  }
  if (reading) {
    const [, start, from, end, to] = reading.range;
    if (chapter === start && v < from)
      return openReading(adjacent(readings, reading, false), true);
    if (!reading.opening && chapter === end && v > to)
      return openReading(adjacent(readings, reading, true));
  }
  let i = book,
    c = chapter;
  if (v < 0) {
    if (--c < 0) {
      if (!i) return;
      c = books[--i].counts.length - 1;
    }
    v = books[i].counts[c] - 1;
  } else if (v >= rows.length) {
    if (++c === books[i].counts.length) {
      if (++i === books.length) return;
      c = 0;
    }
    v = 0;
  }
  if (i === book && c === chapter && v >= first && v <= last) highlight(v);
  else load(i, c, v, select, true, reading);
}
$("prev").onclick = () => step(first - 1);
$("next").onclick = () => step(last + 1);
$("book").onchange = (e) => load(+e.target.value, 0, 0);
$("chapter").onchange = (e) => load(book, +e.target.value, 0);
$("verse").onchange = (e) => {
  const v = +e.target.value;
  if (reading && !contains(reading.range, book, chapter, v))
    load(book, chapter, v, true);
  else step(v, true);
};
function format(str, work) {
  // Scripture keeps the edition's marks except in the unpointed scroll font.
  if (work === 0) {
    if (prefs.fonts[0] !== "StamSefarad") return str;
  } else if (work === 2 ? prefs.rashiPoints : prefs.points) {
    return str;
  }
  return str.replace(/[\u0591-\u05bd\u05bf\u05c1\u05c2\u05c7]/g, "");
}
function section(j) {
  const s = el("section"),
    body = el("div"),
    k = j === 0 ? 0 : j === 2 ? 1 : 2;
  const edition = translations[book][j],
    state = editionChapter.data.get(j);
  if (edition) {
    s.classList.add("edition");
    s.title = edition.versionTitle;
    body.dir = "ltr";
    body.lang = edition.lang;
  }
  s.id = "work" + j;
  s.style.setProperty("--face", prefs.fonts[k] + ",Vilna");
  s.style.setProperty("--color", prefs.colors[k]);
  if (j) s.append(el("h3", names[j]));
  for (let v = first; v <= last; v++) {
    const parts = edition ? [state?.lines?.[v]] : rows[v][j];
    parts?.forEach((str, index) => {
      if (!str) return;
      const span = el("span");
      span.className = "passage";
      span.dataset.v = v;
      span.dataset.j = j;
      span.dataset.part = index;
      if (index === 0)
        span.append(el("sup", edition ? String(v + 1) : num(v + 1)), "\u00a0");
      (edition ? str : format(str, j))
        .split("\u0001")
        .forEach((part, n) => span.append(n % 2 ? el("b", part) : part));
      const key = [books[book].title, chapter + 1, v + 1, j, index].join(":");
      const work = edition ? edition.versionTitle : names[j];
      const reference =
        books[book].name +
        " " +
        (chapter + 1) +
        ":" +
        (v + 1) +
        (j && !edition ? ":" + (index + 1) : "");
      const ref = j ? work + " · " + reference : reference;
      span.prepend(
        SourceSheets.checkbox("tanakh:" + key, ref, () =>
          str.replaceAll("\u0001", ""),
        ),
      );
      body.append(span, " ");
    });
  }
  if (!body.childElementCount && edition) {
    const note = el("div", state.message);
    note.className = "message";
    body.append(note);
  }
  if (!body.childElementCount) return null;
  if (j === 0 && prefs.fonts[0] === "StamSefarad")
    body.style.lineHeight = "1.44";
  s.append(body);
  return s;
}
let preferredWork;
function jumpTo(j) {
  const work = $("work" + j);
  if (!work) return;
  if (prefs.compact) {
    document.querySelector(".chosen")?.classList.remove("chosen");
    work.classList.add("chosen");
    work.querySelector("div").focus({ preventScroll: true });
    return;
  }
  preferredWork = j;
  work.scrollIntoView({ block: "start" });
  $("jump").value = j;
  for (const button of $("authors").children)
    button.setAttribute("aria-pressed", String(button.value === String(j)));
}
// CSS flows the original selectable text into successive right-to-left columns.
const pagers = new Map();
const measure = new ResizeObserver((entries) => {
  for (const { target } of entries) pagers.get(target)?.update();
});
document.fonts.addEventListener("loadingdone", () =>
  pagers.forEach((p) => p.update()),
);
function paginate(section) {
  const text = section.querySelector("div"),
    title = section.querySelector("h3");
  const controls = el("span"),
    back = el("button", "→"),
    count = el("small"),
    next = el("button", "←");
  controls.className = "pager";
  const label = title?.textContent || ReaderUI.t("מקרא");
  const direction = text.dir === "ltr" ? 1 : -1;
  back.title = label + ReaderUI.t(" · הקודם");
  next.title = label + ReaderUI.t(" · הבא");
  controls.append(back, count, next);
  if (title) title.append(controls);
  else section.append(controls);
  text.tabIndex = 0;
  text.setAttribute("aria-label", label);
  let index = 0;
  function update(n = index) {
    // Measure the full verse box without a stale navigation row taking a line.
    if (!title) controls.hidden = true;
    const width = text.getBoundingClientRect().width / (prefs.zoom / 100);
    if (!width) return;
    const total = Math.max(1, Math.round(text.scrollWidth / width));
    index = Math.min(total - 1, Math.max(0, n));
    text.scrollLeft = direction * index * width;
    back.disabled = !index;
    next.disabled = index === total - 1;
    count.textContent = index + 1 + "/" + total;
    controls.hidden = total === 1;
  }
  back.onclick = () => update(index - 1);
  next.onclick = () => update(index + 1);
  text.onkeydown = (e) => {
    if (e.key === "PageDown" || e.key === "PageUp") {
      e.preventDefault();
      update(index + (e.key === "PageDown" ? 1 : -1));
    }
  };
  function reveal(span) {
    const box = text.getBoundingClientRect(),
      rect = span.getClientRects()[0];
    if (rect && box.width) {
      const distance =
        direction === 1 ? rect.left - box.left : box.right - rect.right;
      update(
        Math.floor(
          (distance + (1 + direction * text.scrollLeft) * (prefs.zoom / 100)) /
            box.width,
        ),
      );
    }
  }
  pagers.set(text, { update, reveal });
  measure.observe(text);
  update();
}
let reflow;
const flowObserver = new ResizeObserver(() => reflow?.());
document.fonts.addEventListener("loadingdone", () => reflow?.());
window.addEventListener("collectionmode", () => {
  if (rows) render();
});
function render() {
  $("sample").style.fontFamily = prefs.fonts[0] + ", Vilna";
  $("sample").textContent = format("בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים", 0);
  flowObserver.disconnect();
  reflow = null;
  document.body.classList.remove("flow");
  measure.disconnect();
  pagers.clear();
  document.body.classList.toggle("compact", prefs.compact);
  const right = $("scripture"),
    left = $("comments"),
    top = el("div");
  top.className = "top";
  right.replaceChildren(top);
  left.replaceChildren();
  $("authors").replaceChildren();
  $("jump").replaceChildren(new Option(ReaderUI.t("מעבר למפרש"), ""));
  for (const j of [0, ...[...visibleWorks].sort((a, b) => a - b)]) {
    const s = section(j);
    if (!s) continue;
    if (!j || j === 1 || j === 12) {
      s.className = j ? "translation" : "base";
      j ? top.prepend(s) : top.append(s);
    } else if (j === 2) right.append(s);
    else {
      left.append(s);
      const button = el("button", names[j]);
      button.value = j;
      button.onclick = () => jumpTo(j);
      $("authors").append(button);
      $("jump").append(new Option(names[j], j));
    }
  }
  if (!left.children.length)
    left.append(
      el(
        "p",
        ReaderUI.t(
          "אין פירושים להצגה בפסוקים אלה. ניתן לבדוק את בחירת המפרשים בהגדרות.",
        ),
      ),
    );
  if (prefs.compact) {
    const extra = el("div"),
      works = Array.from(left.querySelectorAll("section"));
    extra.className = "extra";
    reflow = () => {
      layout(right, left, top, extra, works);
      for (const [text, pager] of pagers) {
        pager.update();
        const selected = text.querySelector(".active");
        if (selected) pager.reveal(selected);
      }
    };
    reflow();
    flowObserver.observe(right);
    document.querySelectorAll("main section").forEach(paginate);
  }
  right.scrollTop = left.scrollTop = 0;
  if ($("work" + preferredWork)) jumpTo(preferredWork);
  else preferredWork = undefined;
  highlight(active, null, false);
  if (preferredWork && active === first) jumpTo(preferredWork);
  for (const update of scrollUpdates) update();
}
$("jump").onchange = (e) => {
  if (e.target.value) jumpTo(+e.target.value);
  else {
    preferredWork = undefined;
    $("comments").scrollTop = 0;
    for (const button of $("authors").children)
      button.removeAttribute("aria-pressed");
  }
};

// Keep the independent scroll positions visible even with macOS overlay scrollbars.
const scrollUpdates = ["scripture", "comments"].map((id) => {
  const page = $(id),
    bar = el("div"),
    slider = el("input");
  bar.className = "scrollbar";
  page.tabIndex = 0;
  slider.type = "range";
  slider.dir = "ltr";
  slider.min = 0;
  slider.setAttribute(
    "aria-label",
    id === "scripture"
      ? ReaderUI.t("מיקום במקרא וברש״י")
      : ReaderUI.t("מיקום במפרשים"),
  );
  slider.oninput = () => (page.scrollTop = Number(slider.value));
  function control(text, label, move) {
    const btn = el("button", text);
    btn.title = label;
    btn.setAttribute("aria-label", label);
    btn.onclick = move;
    return btn;
  }
  const top = control(
    ReaderUI.t("ראש"),
    ReaderUI.t("ראש העמוד"),
    () => (page.scrollTop = 0),
  );
  const up = control(
    "↑",
    ReaderUI.t("מסך קודם"),
    () => (page.scrollTop -= page.clientHeight * 0.88),
  );
  const down = control(
    "↓",
    ReaderUI.t("מסך הבא"),
    () => (page.scrollTop += page.clientHeight * 0.88),
  );
  const end = control(
    ReaderUI.t("סוף"),
    ReaderUI.t("סוף העמוד"),
    () => (page.scrollTop = page.scrollHeight),
  );
  bar.append(top, up, slider, down, end);
  page.after(bar);
  function update() {
    const max = page.scrollHeight - page.clientHeight;
    slider.max = max;
    slider.value = page.scrollTop;
    top.disabled = up.disabled = page.scrollTop <= 1;
    end.disabled = down.disabled = page.scrollTop >= max - 1;
    slider.disabled = max <= 1;
  }
  page.addEventListener("scroll", update);
  new ResizeObserver(update).observe(page);
  document.fonts.addEventListener("loadingdone", update);
  return update;
});
let verseAnchor = null,
  linkedTimer;
function highlight(v, origin = null, store = true, extend = false) {
  clearTimeout(linkedTimer);
  if (!extend || verseAnchor == null) verseAnchor = v;
  active = v;
  document
    .querySelectorAll(".active")
    .forEach((x) => x.classList.remove("active"));
  $("clear").disabled = v == null;
  if (store) place(v ?? first);
  target = origin;
  if (v == null) return;
  for (const page of [$("scripture"), $("comments")]) {
    const matches = page.querySelectorAll('[data-v="' + v + '"]');
    if (verseAnchor !== v) {
      for (const span of page.querySelectorAll(".passage")) {
        const verse = +span.dataset.v;
        if (
          verse >= Math.min(v, verseAnchor) &&
          verse <= Math.max(v, verseAnchor)
        )
          span.classList.add("active");
      }
    }
    matches.forEach((x) => x.classList.add("active"));
  }
  // Highlight immediately, but allow a double-click to cancel linked paging.
  if (origin && !extend)
    linkedTimer = setTimeout(() => revealLinked(v, origin), 350);
  else revealLinked(v, origin);
}
function revealLinked(v, origin) {
  for (const page of [$("scripture"), $("comments")]) {
    if (prefs.compact) {
      for (const [text, pager] of pagers) {
        if (!page.contains(text) || text.contains(origin)) continue;
        const span = text.querySelector('[data-v="' + v + '"]');
        if (span) pager.reveal(span);
      }
      target ??= page.querySelector('.base [data-v="' + v + '"]');
      continue;
    }
    const hit =
      page === $("scripture")
        ? page.querySelector('.base [data-v="' + v + '"]')
        : preferredWork
          ? $("work" + preferredWork)?.querySelector('[data-v="' + v + '"]')
          : page.querySelector('[data-v="' + v + '"]');
    target ??= hit;
    if (
      hit &&
      (!page.contains(origin) || (page === $("scripture") && origin !== hit))
    )
      hit.scrollIntoView({ block: "nearest" });
  }
}
$("clear").onclick = () => highlight(null);
const main = document.querySelector("main");
main.addEventListener("mousedown", (e) => {
  if (
    e.shiftKey &&
    e.button === 0 &&
    active != null &&
    e.target.closest(".base .passage")
  )
    e.preventDefault();
});
main.onclick = (e) => {
  const p = e.target.closest(".passage");
  if (p && e.shiftKey && active != null && p.closest(".base")) {
    getSelection().removeAllRanges();
    highlight(+p.dataset.v, p, true, true);
  } else if (p && getSelection().isCollapsed) highlight(+p.dataset.v, p);
};
function magnify(point) {
  if (previousZoom) {
    zoom(previousZoom, point);
    previousZoom = null;
  } else {
    previousZoom = prefs.zoom;
    zoom(prefs.zoom * 1.5, point);
  }
}
main.ondblclick = (e) => {
  if (e.target.closest(".passage")) {
    getSelection().removeAllRanges();
    clearTimeout(linkedTimer);
    magnify(e);
  }
};
const plain = (p) =>
  Array.from(p.childNodes)
    .filter((n) => n.nodeName !== "SUP")
    .map((n) => n.textContent)
    .join("")
    .trim();
// Read the selection before the menu button takes focus. A dragged range
// can start or end inside a verse and always takes priority over linked marks.
function copyText(p) {
  const selection = getSelection();
  if (
    !selection.isCollapsed &&
    main.contains(selection.anchorNode) &&
    main.contains(selection.focusNode)
  ) {
    const range = selection.getRangeAt(0);
    if (!p || range.intersectsNode(p)) {
      const frag = range.cloneContents();
      frag.querySelectorAll("sup,.pager").forEach((x) => x.remove());
      frag.querySelectorAll("h3").forEach((x) => x.append("\n"));
      return frag.textContent.replace(/\u00a0/g, " ").trim();
    }
  }
  if (verseAnchor !== active && (!p || p.matches(".base .active"))) {
    return Array.from(
      main.querySelectorAll(".base .passage.active"),
      plain,
    ).join("\n");
  }
  return p || target ? plain(p || target) : "";
}
document.addEventListener("copy", (e) => {
  if (
    SourceSheets.open ||
    e.target.closest(".editor") ||
    $("panel").open ||
    $("mf").open
  )
    return;
  const sel = getSelection();
  if (
    !sel.isCollapsed &&
    (!main.contains(sel.anchorNode) || !main.contains(sel.focusNode))
  )
    return;
  const text = copyText();
  if (!text) return;
  e.clipboardData.setData("text/plain", text);
  e.preventDefault();
});
main.oncontextmenu = (e) => {
  const p = e.target.closest(".passage");
  if (!p) return;
  e.preventDefault();
  const text = copyText(p);
  if (
    getSelection().isCollapsed &&
    !(verseAnchor !== active && p.matches(".base .active"))
  )
    highlight(+p.dataset.v, p);
  const { v, j } = p.dataset,
    w = books[book].works[j] ?? translations[book][j];
  const title =
    w.ref ??
    (w.title === "Siftei Chakhamim"
      ? w.title + ", " + books[book].title
      : w.title);
  $("source").href =
    "https://www.sefaria.org/" +
    encodeURIComponent(title.replaceAll(" ", "_")) +
    "." +
    (chapter + 1) +
    "." +
    (+v + 1);
  if (w.lang) {
    const url = new URL($("source").href);
    url.searchParams.set("ven", w.lang + "|" + w.versionTitle);
    $("source").href = url.href;
  }
  $("mfContext").onclick = () => openLibrary(+v);
  $("copy").onclick = () => navigator.clipboard.writeText(text);
  const menu = $("menu");
  menu.hidden = false;
  menu.style.left = Math.min(e.clientX, innerWidth - menu.offsetWidth) + "px";
  menu.style.top = Math.min(e.clientY, innerHeight - menu.offsetHeight) + "px";
};
document.addEventListener("click", () => {
  $("menu").hidden = true;
});
document.addEventListener("keydown", (e) => {
  if (
    SourceSheets.open ||
    $("mf").open ||
    $("weekDialog").open ||
    $("chooseReading").open ||
    $("panel").open ||
    e.target.closest("select,input,.editor") ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey
  )
    return;
  if (e.key === "Escape") {
    if (!$("menu").hidden) $("menu").hidden = true;
    else if (previousZoom) magnify();
    else highlight(null);
  }
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    const d = e.key === "ArrowLeft" ? 1 : -1;
    const next = active == null ? (d === 1 ? first : last) : active + d;
    if (e.shiftKey && next >= first && next <= last) {
      getSelection().removeAllRanges();
      highlight(next, null, true, true);
    } else step(next, true);
  }
});
function start() {
  const [path, key, index, part, variant] = (
    location.hash.slice(1) ||
    prefs.ref ||
    ""
  ).split("/");
  const [b, c, v, author] = path.split(".");
  const route = readingAt(
    readings,
    key,
    +index,
    +part,
    variant == null ? null : +variant,
  );
  if (author === "Ramban") preferredWork = 10;
  const i = books.findIndex((x) => x.title.replaceAll(" ", "_") === b);
  if (books[i]?.counts[c - 1] >= +v && +v > 0 && Number.isInteger(+v))
    return load(
      i,
      c - 1,
      v - 1,
      true,
      false,
      route &&
        (contains(route.range, i, c - 1, v - 1) ||
          (route.opening &&
            route.range[0] === i &&
            route.range[1] === c - 1 &&
            v - 1 >= route.range[2]))
        ? route
        : null,
    );
  return load(0, 0, 0, false, false);
}
style();
window.onhashchange = start;
await start();

const weekDate = $("weekDate"),
  weekDialog = $("weekDialog");
function showWeek() {
  const result = weekly(weekDate.valueAsNumber);
  const choices = $("weekChoices");
  choices.replaceChildren();
  if (!result) {
    choices.textContent = ReaderUI.t("יש לבחור תאריך בין השנים 1900–2200");
    return;
  }
  const date = new Date(result.saturday);
  choices.append(
    el(
      "p",
      date.toLocaleDateString(ReaderUI.en ? "en-US" : "he-IL", {
        dateStyle: "full",
        timeZone: "UTC",
      }),
    ),
  );
  for (const [region, { index, variant }] of [
    [ReaderUI.t("ארץ ישראל"), result.israel],
    [ReaderUI.t("חוץ לארץ"), result.diaspora],
  ]) {
    const button = el("button");
    const name = index === 87 ? ReaderUI.t("שמחת תורה") : readings[index].name;
    button.append(el("span", region), el("b", name + " ←"));
    button.onclick = () => {
      weekDialog.close();
      chooseReading("torah", index, variant);
    };
    choices.append(button);
  }
}
function resetWeek() {
  const now = new Date();
  weekDate.valueAsNumber = Date.UTC(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  showWeek();
}
$("thisWeek").onclick = () => {
  resetWeek();
  weekDialog.showModal();
};
$("weekReset").onclick = resetWeek;
weekDate.oninput = showWeek;

// Only load the library after the reader requests it.
let library;
async function openLibrary(v) {
  const dialog = $("mf");
  if (dialog.open || !rows) return;
  const location = {
    book,
    chapter,
    verse: v,
    label:
      books[book].name +
      " " +
      num(chapter + 1) +
      (v == null ? "" : " · " + num(v + 1)),
  };
  $("mfTitle").textContent = ReaderUI.t("מפרשים · ") + location.label;
  $("mfText").textContent = ReaderUI.t("טוען מפרשים…");
  dialog.showModal();
  try {
    const { createLibrary } = await import("./mefarshim.js");
    library ??= createLibrary(prefs, save);
    if (dialog.open) await library.open(location);
  } catch (error) {
    console.error(error);
    $("mfText").textContent = ReaderUI.t(
      "לא ניתן לפתוח את ספריית המפרשים המקומית.",
    );
  }
}
$("mfOpen").onclick = () => openLibrary(active);
$("mfClose").onclick = () => $("mf").close();
