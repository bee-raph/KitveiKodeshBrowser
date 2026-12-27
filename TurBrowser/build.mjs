import fs from "node:fs";
const read = (file) => JSON.parse(fs.readFileSync(file));
for (const file of [
  "fonts",
  "notes.js",
  "study.js",
  "study.css",
  "english.js",
  "sheet-logo.svg",
])
  fs.cpSync("../MikraotGedolot/public/" + file, "public/" + file, {
    recursive: true,
  });
const dir = "public/texts/";
fs.mkdirSync(dir, { recursive: true });
const books = read(".cache/books.json").map(read);
const parts = ["Orach Chaim", "Yoreh Deah", "Even HaEzer", "Choshen Mishpat"];
const suffix = ["Orach Chayim", "Yoreh De'ah", ...parts.slice(2)];
const tur = ["Tur", "Beit Yosef", "Bach", "Prisha", "Drisha", "Darkhei Moshe"];
const sa = [
  "Shulchan Arukh",
  "Turei Zahav",
  "Magen Avraham",
  "Siftei Kohen",
  "Beit Shmuel",
  "Chelkat Mechokek",
  "Me'irat Einayim",
  "Be'er HaGolah",
  "Beur HaGra",
  "Pitchei Teshuva",
  "Biur Halacha",
  "Mishnah Berurah",
  "Ketzot HaChoshen",
  "Sha'arei Teshuvah",
  "Rabbi Akiva Eiger",
  "Netivot HaMishpat, Hidushim",
  "Netivot HaMishpat, Beurim",
];
const he = [
  "טור",
  "בית יוסף",
  "בית חדש",
  "פרישה",
  "דרישה",
  "דרכי משה",
  "שולחן ערוך",
  "טורי זהב",
  "מגן אברהם",
  "שפתי כהן",
  "בית שמואל",
  "חלקת מחוקק",
  "מאירת עיניים",
  "באר הגולה",
  "ביאור הגר״א",
  "פתחי תשובה",
  "ביאור הלכה",
  "משנה ברורה",
  "קצות החושן",
  "שערי תשובה",
  "רבי עקיבא איגר",
  "נתיבות המשפט • חידושים",
  "נתיבות המשפט • ביאורים",
];
const names = Object.fromEntries([...tur, ...sa].map((n, i) => [n, he[i]]));
const manifest = { names, editions: [], counts: [] };
const weights = [];
for (let p = 0; p < 4; p++) {
  const section = parts[p],
    key = section.replaceAll(" ", "");
  const selected = {};
  for (const name of [...tur, ...sa]) {
    const book = books.find(({ title, versionTitle: v, chapter: c }) => {
      if (tur.includes(name))
        return (
          title === name &&
          v.includes("Vilna") &&
          (c[key] || c[section]?.default)?.length
        );
      if (name === sa[0])
        return title === name + ", " + suffix[p] && v.includes("Lemberg");
      return (
        title === name + " on Shulchan Arukh, " + suffix[p] ||
        (title === name &&
          p === (["Beit Shmuel", "Chelkat Mechokek"].includes(name) ? 2 : 0))
      );
    });
    if (!book) continue;
    const { chapter: c, ...meta } = book;
    manifest.editions.push({ p, name, ...meta });
    selected[name] = c[key] || c[section]?.default || c.default || c;
  }
  const fallback = books.find(
    (b) => b.title === "Tur" && b.versionTitle === "Warsaw 1861",
  );
  if (p === 3) {
    selected.Tur[55] = fallback.chapter[section].default[55];
    manifest.editions.push({
      p,
      name: "Tur 56",
      title: "Tur",
      versionTitle: fallback.versionTitle,
      versionSource: fallback.versionSource,
    });
  }
  weights[p] = [];
  manifest.counts.push([selected.Tur.length, selected[sa[0]].length]);
  for (let j = 0; j < selected[sa[0]].length; j++) {
    const page = {};
    for (const [name, arr] of Object.entries(selected)) {
      const passages = (arr[j] || []).map((x) =>
        (Array.isArray(x) ? x.flat(Infinity) : [x]).join(" ").trim(),
      );
      if (passages.some(Boolean)) page[name] = passages;
    }
    if (
      (j < selected.Tur.length && !page.Tur) ||
      (!page[sa[0]] && !(p === 1 && j === 168))
    )
      throw Error("Missing base " + p + " " + (j + 1));
    weights[p].push(
      tur.reduce(
        (sum, k) =>
          sum +
          (page[k] || []).join("").replace(/<[^>]*>/g, "").length *
            (k === "Tur" ? 1.8 : 1),
        0,
      ),
    );
    fs.writeFileSync(dir + p + "-" + (j + 1) + ".json", JSON.stringify(page));
  }
}
fs.writeFileSync(".cache/weights.json", JSON.stringify(weights));
fs.writeFileSync(dir + "catalog.json", JSON.stringify(manifest));
console.log(manifest.counts, manifest.editions.length);
