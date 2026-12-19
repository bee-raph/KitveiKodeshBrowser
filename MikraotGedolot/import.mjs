import { documents } from "./dump.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
const titles =
  "Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|I Samuel|II Samuel|I Kings|II Kings|Isaiah|Jeremiah|Ezekiel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Psalms|Proverbs|Job|Song of Songs|Ruth|Lamentations|Ecclesiastes|Esther|Daniel|Ezra|Nehemiah|I Chronicles|II Chronicles".split(
    "|",
  );
const hebrew =
  "בראשית|שמות|ויקרא|במדבר|דברים|יהושע|שופטים|שמואל א|שמואל ב|מלכים א|מלכים ב|ישעיהו|ירמיהו|יחזקאל|הושע|יואל|עמוס|עובדיה|יונה|מיכה|נחום|חבקוק|צפניה|חגי|זכריה|מלאכי|תהילים|משלי|איוב|שיר השירים|רות|איכה|קהלת|אסתר|דניאל|עזרא|נחמיה|דברי הימים א|דברי הימים ב".split(
    "|",
  );
const names = [
  "מקרא",
  "אונקלוס",
  "רש״י",
  "שפתי חכמים",
  "רשב״ם",
  "דעת זקנים",
  "אבן עזרא",
  "בעל הטורים",
  "ספורנו",
  "אור החיים",
  "רמב״ן",
  "כלי יקר",
  "תרגום יונתן",
  "מצודת דוד",
  "מצודת ציון",
  "רד״ק",
  "מלבי״ם",
  "חומת אנך",
];
const authors = [
  "",
  "Onkelos",
  "Rashi",
  "Siftei Chakhamim",
  "Rashbam",
  "Da'at Zekenim",
  "Ibn Ezra",
  "Kitzur Ba'al HaTurim",
  "Sforno",
  "Or HaChaim",
  "Ramban",
  "Kli Yakar",
  "Targum Jonathan",
  "Metzudat David",
  "Metzudat Zion",
  "Radak",
  "Malbim",
  "Chomat Anakh",
];
const books = titles.map((title, i) => ({ title, name: hebrew[i], works: {} }));
const lookup = new Map();
for (const [i, book] of books.entries())
  authors.forEach((a, j) => {
    if ((i < 5 && j >= 12) || (i >= 5 && j === 1)) return;
    lookup.set(
      j === 0 ? book.title : a + (j === 1 ? " " : " on ") + book.title,
      [i, j],
    );
  });
function add(i, j, doc, data) {
  const { title, versionTitle, license, versionSource } = doc;
  if (
    !Array.isArray(data) ||
    !["Public Domain", "CC0", "CC-BY-SA", "CC-BY"].includes(license)
  )
    return;
  if (
    (!j && versionTitle !== "Tanach with Ta'amei Hamikra") ||
    (j === 1 && !versionTitle.includes("Yemenite"))
  )
    return;
  const rank =
    data.length +
    (versionTitle === "Sefaria Vocalized Edition"
      ? 1000
      : versionTitle.startsWith("Pentateuch with Rashi")
        ? 700
        : (doc.priority || 0) * 10);
  const works = books[i].works;
  if (works[j]?.rank >= rank) return;
  works[j] = { title, versionTitle, license, versionSource, rank, data };
}
for (const doc of documents()) {
  if (doc.language !== "he") continue;
  if (doc.title === "Siftei Chakhamim")
    titles.slice(0, 5).forEach((t, i) => add(i, 3, doc, doc.chapter[t]));
  const pair = lookup.get(doc.title);
  if (pair) add(...pair, doc, doc.chapter.default ?? doc.chapter);
}
mkdirSync("public/texts", { recursive: true });
function clean(text) {
  return text
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/?(?:b|strong)>/gi, "\u0001")
    .replace(/<[^>]+>/g, "")
    .replaceAll("&nbsp;", " ")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&")
    .replace(/([\u0591-\u05bd])\1+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}
for (const [i, b] of books.entries()) {
  const base = b.works[0].data;
  b.counts = base.map((c) => c.length);
  for (const [j, w] of Object.entries(b.works)) {
    for (const [c, ch] of w.data.entries()) {
      if (!Array.isArray(ch)) throw Error(b.title + j + c);
      for (const [v, a] of ch.entries())
        if (!base[c]?.[v] && [a].flat(Infinity).some(Boolean))
          console.warn(b.title, j, c + 1, v + 1);
    }
  }
  base.forEach((ch, c) => {
    const rows = ch.map((_, v) => {
      const row = {};
      for (const [j, w] of Object.entries(b.works)) {
        const parts = [w.data[c]?.[v]]
          .flat(Infinity)
          .filter(Boolean)
          .map(clean);
        if (parts.some(Boolean)) row[j] = parts;
      }
      if (!row[0]) throw Error(b.title + c + ":" + v);
      return row;
    });
    writeFileSync(
      "public/texts/" + i + "-" + c + ".json",
      JSON.stringify(rows),
    );
  });
  for (const w of Object.values(b.works)) {
    delete w.data;
    delete w.rank;
  }
}
writeFileSync("public/catalog.json", JSON.stringify({ names, books }));
