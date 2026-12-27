import { layoutPage } from "./spacing.js";
// The map supplies geometry only. All text comes from Sefaria.
const works = [
  "Tur",
  "Beit Yosef",
  "Bach",
  "Prisha",
  "Drisha",
  "Darkhei Moshe",
];
const cache = new Map();
export const edition = await get("edition.json");
export function chapterFor(volume, page) {
  return Object.keys(edition[volume].starts)
    .map(Number)
    .filter((n) => edition[volume].starts[n] <= page)
    .at(-1);
}
export async function volumeData(volume) {
  if (+volume !== 11) return get("daf-" + volume + ".json");
  const [rows, { headers }] = await Promise.all([
    get("classic.json"),
    get("folios.json"),
  ]);
  return { rows, headers };
}
function get(url) {
  if (!cache.has(url))
    cache.set(
      url,
      fetch(url)
        .then((r) => {
          if (!r.ok) throw Error(url);
          return r.json();
        })
        .catch((e) => {
          cache.delete(url);
          throw e;
        }),
    );
  return cache.get(url);
}
function words(raw) {
  return raw
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .trim()
    .split(/\s+/);
}
function addTitles(
  sheet,
  page,
  header,
  rows,
  heb,
  names,
  display,
  volume,
  section,
) {
  const { center, top, works: labels, chapters } = header;
  const add = (type, text, x, y, size) => {
    const el = document.createElement("div");
    el.className = "dafTitle " + type;
    el.lang = "he";
    el.textContent = text;
    el.style.cssText =
      "left:" + x + "px;top:" + y + "px;font-size:" + size + "px";
    sheet.append(el);
    return el;
  };
  const simanim = rows
    .filter((r) => !r[5])
    .map((r) => r[4])
    .concat(chapters.map((c) => c[0]));
  if (!simanim.length) simanim.push(chapterFor(volume, page));
  const lo = Math.min(...simanim),
    hi = Math.max(...simanim);
  const range =
    lo === hi ? "סימן " + heb(lo) : "סימנים " + heb(lo) + "–" + heb(hi);
  add("runningHead", names.Tur + " " + section + " " + range, center, top, 47);
  add(
    "leafNumber",
    heb(page - edition[volume].pages[0] + 1),
    center + (page % 2 ? -745 : 745),
    top,
    41,
  );
  for (const [k, x, y] of labels) {
    const el = add(
      "workTitle",
      header.printAttribution
        ? names[works[k]] + " (ספריא) · " + header.printAttribution + " (דפוס)"
        : names[works[k]],
      x,
      y,
      k <= 2 ? 37 : 31,
    );
    el.dataset.work = works[k];
    el.title = display(works[k]);
  }
  for (const [n, x, y] of chapters) {
    const el = add("simanTitle", "סימן " + heb(n), x, y, 40);
    el.dataset.siman = n;
  }
}
export async function makeDaf(
  page,
  {
    display,
    names,
    heb,
    select,
    link,
    prefs,
    en,
    volume,
    section,
    englishSection,
  },
) {
  const part = edition[volume].part;
  const [{ rows: mapping, headers }] = await Promise.all([
    volumeData(volume),
    document.fonts.load("bold 37px " + prefs.font),
    document.fonts.load("36px Vilna"),
    document.fonts.load("32px Rashi"),
    document.fonts.load("bold 36px Vilna"),
  ]);
  const original = mapping[page];
  const texts = {};
  await Promise.all(
    [...new Set(original.map((r) => r[4]))].map(
      async (n) => (texts[n] = await get("texts/" + part + "-" + n + ".json")),
    ),
  );
  const { rows, header } = layoutPage(original, headers[page], texts, words);
  const sheet = document.createElement("div");
  sheet.id = "printedPage";
  sheet.dataset.page = page;
  sheet.dir = "rtl";
  addTitles(sheet, page, header, rows, heb, names, display, volume, section);
  sheet.dataset.volume = volume;
  const seen = new Set();
  const links = new Map();
  for (const [x, y, right, h, n, k, parts] of rows) {
    const work = works[k],
      isTur = k === 0;
    const line = document.createElement("div");
    line.className = "printLine" + (isTur ? " turLine" : "");
    line.dataset.work = work;
    line.dataset.siman = n;
    const heading =
      isTur &&
      parts[0][0] === 0 &&
      parts[0][1] === 0 &&
      /^<b>הלכות /.test(texts[n].Tur[0]);
    if (heading) line.classList.add("topicTitle");
    line.style.cssText = `left:${x}px;top:${y}px;width:${right - x}px`;
    const run = document.createElement("span");
    run.className = "ink";
    for (const [j, a, b] of parts) {
      const raw = texts[n][work][j],
        all = words(raw),
        id = part + "-" + n + "-" + work + "-" + (j + 1);
      const span = document.createElement("span");
      span.className = "passage";
      span.dataset.source = id;
      const multi = texts[n][work].length > 1 || !isTur;
      const ref =
        display(work) +
        (en
          ? " " + englishSection + " " + n + (multi ? ":" + (j + 1) : "")
          : " " +
            section +
            " סימן " +
            heb(n) +
            (multi ? " " + heb(j + 1) : ""));
      span.title = ref;
      if (!seen.has(id)) {
        const box = SourceSheets.checkbox("halacha:" + id, ref, () =>
          all.join(" "),
        );
        box.style.right =
          -33 - 32 * line.querySelectorAll("input").length + "px";
        line.append(box);
        seen.add(id);
      }
      if (isTur && prefs.links) {
        let offset = 0;
        const markers = links.get(id) || new Map();
        if (!links.has(id))
          for (const part of raw.split(/(<i [^>]+>)/g)) {
            if (!part.startsWith("<i ")) {
              offset += words(part).filter(Boolean).length;
              continue;
            }
            const author = part.match(/data-commentator="([^"]+)"/)?.[1];
            const idx = Number(part.match(/data-order="(\d+)/)?.[1]) - 1;
            if (!works.includes(author) || !texts[n][author]?.[idx]) continue;
            const mark = document.createElement("button");
            mark.className = "marker";
            mark.textContent = "(" + heb(idx + 1) + ")";
            mark.dataset.target =
              part + "-" + n + "-" + author + "-" + (idx + 1);
            mark.title = display(author) + " " + (idx + 1);
            mark.onclick = () => link(n, author, idx, mark.closest(".passage"));
            if (!markers.has(offset)) markers.set(offset, []);
            markers.get(offset).push(mark);
          }
        links.set(id, markers);
        for (let i = a; i < b; i++)
          span.append(...(markers.get(i) || []), all[i] + " ");
      } else span.append(all.slice(a, b).join(" ") + " ");
      span.onclick = (e) => {
        if (e.target.closest("button,input") || !getSelection().isCollapsed)
          return;
        select(span, e.shiftKey);
      };
      run.append(span);
    }
    line.append(run);
    sheet.append(line);
  }
  return sheet;
}
export function fitDaf(sheet) {
  // Measure before wrapping. Each scanned line keeps its own source spans.
  const groups = [];
  for (const ink of sheet.querySelectorAll(".ink")) {
    const line = ink.parentElement;
    const left = parseFloat(line.style.left);
    const right = left + line.offsetWidth;
    const y = parseFloat(line.style.top);
    const prev = groups.at(-1)?.at(-1);
    if (
      !prev ||
      prev.line.dataset.work !== line.dataset.work ||
      prev.line.dataset.siman !== line.dataset.siman ||
      prev.line.className !== line.className ||
      y <= prev.y ||
      y - prev.y > 60 ||
      Math.abs(prev.left - left) > 12 ||
      Math.abs(prev.right - right) > 12
    )
      groups.push([]);
    groups.at(-1).push({
      ink,
      line,
      left,
      right,
      y,
      natural: ink.getBoundingClientRect().width,
      gaps: ink.textContent.trim().split(/\s+/).length - 1,
    });
  }
  for (const group of groups) {
    // Use only the shared interior of consecutive boxes in the same column.
    const left = Math.max(...group.map((r) => r.left));
    const right = Math.min(...group.map((r) => r.right));
    const width = right - left;
    const first = group[0].line;
    const heading = first.classList.contains("topicTitle");
    const tur = first.dataset.work === "Tur";
    for (const row of group) {
      const { ink, line, natural, gaps } = row;
      // Prefer the original scan edges when narrowing would force a wrap.
      const keepEdges = tur || natural + 1 > width + 2 * gaps;
      const available = keepEdges ? row.right - row.left : width;
      line.style.left = (keepEdges ? row.left : left) + "px";
      line.style.width = available + "px";
      const spare = available - natural;
      // Avoid huge spaces at short endings and on wrapped continuations.
      ink.classList.add("typeset");
      if (heading || !gaps || (!tur && spare > gaps * 32) || spare < -2 * gaps)
        ink.classList.add("shortLine");
      if (spare < 0 && gaps)
        ink.style.wordSpacing = Math.max(-2, (spare - 1) / gaps) + "px";
    }
  }
  // Keep the scanned baselines whenever possible. Only boxes sharing
  // horizontal space constrain one another, including commentary titles.
  const boxes = [...sheet.children]
    .map((el) => {
      const title = el.classList.contains("dafTitle");
      const ink = title ? el : el.querySelector(".ink");
      const width = el.offsetWidth;
      const left = parseFloat(el.style.left) - (title ? width / 2 : 0);
      const y = parseFloat(el.style.top);
      const height = ink.offsetHeight;
      const pitch = title
        ? height
        : parseFloat(getComputedStyle(el).lineHeight);
      return {
        el,
        title,
        left,
        right: left + width,
        y,
        height,
        top: y - pitch / 2,
        limit: 2560 - height,
      };
    })
    .sort((a, b) => a.y - b.y);
  const intersects = (a, b) =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0;
  // Reserve room for subsequent lines before positioning a long passage.
  for (let i = boxes.length - 1; i >= 0; i--) {
    const a = boxes[i];
    for (let j = i + 1; j < boxes.length; j++) {
      const b = boxes[j];
      if (intersects(a, b)) a.limit = Math.min(a.limit, b.limit - a.height);
    }
  }
  let bottom = 2600;
  boxes.forEach((a, i) => {
    a.top = Math.max(0, Math.min(a.top, a.limit));
    for (let j = 0; j < i; j++) {
      const b = boxes[j];
      if (intersects(a, b)) a.top = Math.max(a.top, b.top + b.height);
    }
    a.el.style.top = a.top + (a.title ? a.height / 2 : 0) + "px";
    if (!a.title) a.el.style.height = a.height + "px";
    bottom = Math.max(bottom, a.top + a.height + 20);
  });
  sheet.style.height = Math.ceil(bottom) + "px";
}
