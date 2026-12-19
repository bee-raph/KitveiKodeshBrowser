// Export only whole-Tanakh editions. Keep work IDs stable across rebuilds.
import { readFileSync, writeFileSync } from "node:fs";
import { documents } from "./dump.mjs";
const { books } = JSON.parse(readFileSync("public/catalog.json"));
const versions = [
  [100, "en", "JPS 1917", "The Holy Scriptures: A New Translation (JPS 1917)"],
  [101, "fr", "Rabbinat 1899", "Bible du Rabbinat 1899 [fr]"],
  [
    102,
    "es",
    "Ribco 2026",
    "Tanaj Español, trans. Rav Yehuda Ribco, 2026 [es]",
  ],
  [
    103,
    "de",
    "Zunz 1838",
    "Die vier und zwanzig Bücher der Heiligen Schrift. Unter der Redaction von Dr. Zunz übersetzt von H. Arnheim, Dr. Julius Fürst, Dr. M. Sachs. Berlin 1838 [de]",
  ],
];
const catalog = books.map(() => ({}));
const chapters = books.map((b) => b.counts.map(() => ({})));
const titles = new Map(books.map((b, i) => [b.title, i]));
const supplement =
  "https://fr.wikisource.org/wiki/Bible_du_Rabbinat/Josu%C3%A9";
const joshua = [
  "De la tribu de Ruben : Bécer avec sa banlieue, Yahça avec la sienne ;",
  "Kedémot avec sa banlieue, Méfaat avec la sienne : quatre villes.",
];
for (const d of documents()) {
  const i = titles.get(d.title);
  if (i === undefined) continue;
  const spec = versions.find((v) => v[3] === d.versionTitle);
  if (!spec) continue;
  const [id, lang, label] = spec;
  const {
    versionTitle,
    versionSource,
    license,
    languageFamilyName: family,
  } = d;
  const local = lang !== "es";
  if ((local && license !== "Public Domain") || lang !== d.actualLanguage)
    throw Error("Review edition: " + versionTitle);
  const w = (catalog[i][id] = {
    title: d.title,
    versionTitle,
    versionSource,
    license,
    family,
    lang,
    label,
    local,
  });
  for (const [c, n] of books[i].counts.entries()) {
    const lines = Array.from({ length: n }, (_, v) => {
      let line = d.chapter[c]?.[v];
      if (
        !line &&
        lang === "fr" &&
        d.title === "Joshua" &&
        c === 20 &&
        [35, 36].includes(v)
      ) {
        line = joshua[v - 35];
        w.supplement = supplement;
      }
      if (typeof line !== "string" || !line.trim())
        throw Error([versionTitle, d.title, c + 1, v + 1].join(" "));
      return line
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")
        .replace(/\s+/gu, " ")
        .trim();
    });
    if (local) chapters[i][c][id] = lines;
  }
}
for (const [i, b] of catalog.entries())
  if (Object.keys(b).length !== versions.length)
    throw Error("Missing edition: " + books[i].title);
for (const [i, book] of chapters.entries())
  for (const [c, data] of book.entries())
    writeFileSync(
      "public/texts/tr-" + i + "-" + c + ".json",
      JSON.stringify(data),
    );
writeFileSync("public/translations.json", JSON.stringify(catalog));
console.log(
  "Checked four translations against every verse in all 39 book parts.",
);
