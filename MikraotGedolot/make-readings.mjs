// Input: directory extracted from npm pack @hebcal/leyning@10.1.1
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { join } from "node:path";
const root = process.argv[2];
const file = readFileSync(join(root, "dist/esm/aliyot.json.js"), "utf8");
const data = JSON.parse(
  file.slice(file.indexOf("{"), file.lastIndexOf("}") + 1),
);
const names =
  "בראשית|נח|לך לך|וירא|חיי שרה|תולדות|ויצא|וישלח|וישב|מקץ|ויגש|ויחי|שמות|וארא|בא|בשלח|יתרו|משפטים|תרומה|תצוה|כי תשא|ויקהל|פקודי|ויקרא|צו|שמיני|תזריע|מצורע|אחרי מות|קדושים|אמור|בהר|בחוקותי|במדבר|נשא|בהעלותך|שלח לך|קרח|חקת|בלק|פינחס|מטות|מסעי|דברים|ואתחנן|עקב|ראה|שופטים|כי תצא|כי תבוא|נצבים|וילך|האזינו|וזאת הברכה".split(
    "|",
  );
const { books } = JSON.parse(readFileSync("public/catalog.json"));
function range(i, b, e) {
  const [c, v] = b.split(":").map(Number),
    [last, end] = e.split(":").map(Number);
  if (!(
    books[i]?.counts[c - 1] >= v &&
    books[i].counts[last - 1] >= end &&
    v > 0 &&
    end > 0 &&
    (last > c || (last === c && end >= v))
  ))
    throw Error(JSON.stringify({ i, b, e }));
  return [i, c - 1, v - 1, last - 1, end - 1];
}
const parts = (src) =>
  [src].flat().map(({ k, b, e }) =>
    range(
      books.findIndex((x) => x.title === k),
      b,
      e,
    ),
  );
const readings = Object.values(data).map((r) => {
  const name = [r.num]
    .flat()
    .map((n) => names[n - 1])
    .join("־");
  const haft = r.haft ? r : data[r.p1 === "Nitzavim" ? r.p1 : r.p2];
  const sef = haft.seph ?? haft.haft;
  // Published Chabad readings differ from the Sephardi fallback in these cases.
  const overrides = {
    7: { k: "Hosea", b: "11:7", e: "12:14" },
    13: haft.haft,
  };
  const chabad =
    overrides[haft.num] ??
    (haft.chabad?.sameas === "haft" ? haft.haft : (haft.chabad ?? sef));
  return {
    name,
    torah: [range(r.book - 1, r.fullkriyah[1][0], r.fullkriyah[7][1])],
    ashkenaz: parts(haft.haft),
    sepharad: parts(sef),
    chabad: parts(chabad),
  };
});
// Keep weekly indices stable for bookmarks. Append special readings after the weekly index.
const source = readFileSync(
  join(root, "dist/esm/holiday-readings.json.js"),
  "utf8",
);
const holidays = JSON.parse(
  source.slice(source.indexOf("{"), source.lastIndexOf("}") + 1),
);
// Combine consecutive aliyot into one passage, keeping the maftir separate.
function festivalParts(key, maftir = holidays[key].fullkriyah.M) {
  const source = holidays[key].fullkriyah;
  const spans = [];
  for (const [n, { k, b, e }] of Object.entries(source)) {
    if (!/^\d+$/.test(n)) continue;
    const prev = spans.at(-1);
    if (prev?.k === k) prev.e = e;
    else spans.push({ k, b, e });
  }
  if (maftir) spans.push(maftir);
  return spans.map(({ k, b, e }) => range(k - 1, b, e));
}
const week = (n) => readings[n - 1].torah;
const portion = (n) => ({ label: readings[n - 1].name, torah: week(n) });
const weeklyChoices = () => readings.slice(0, 61).map((r, i) => portion(i + 1));
function torahFor(key) {
  const choice = (variants) => ({ variants, torah: variants[0].torah });
  if (typeof key === "number") {
    if (key === 54) return { torah: festivalParts("Simchat Torah") };
    if (key === 42) return choice([41, 42].map(portion));
    if (key === 43) return choice([43, 60].map(portion));
    if (key === 51) return choice([51, 61].map(portion));
    return { torah: week(key) };
  }
  const fixed = {
    "Shabbat Shuva (with Vayeilech)": 52,
    "Shabbat Shuva (with Ha'azinu)": 53,
    "Kedoshim following Special Shabbat": 30,
    "Ki Teitzei with 3rd Haftarah of Consolation": 49,
  };
  if (fixed[key]) return { torah: week(fixed[key]) };
  if (key === "Shabbat Machar Chodesh") return choice(weeklyChoices());
  if (key === "Shabbat Shuva") return choice([52, 53].map(portion));
  if (key === "Shabbat HaGadol") return choice([25, 28, 29].map(portion));
  if (key === "Masei on Shabbat Rosh Chodesh")
    return choice(
      [43, 60].map((n) => ({
        ...portion(n),
        torah: [...week(n), ...festivalParts(key)],
      })),
    );
  if (key === "Chanukah Day 1 (on Shabbat)")
    return {
      ...choice(
        [1, 2, 3, 4, 5, 7].map((n) => ({
          label: "יום " + "אבגדהוז"[n - 1] + "׳ של חנוכה",
          torah: festivalParts("Chanukah Day " + n + " (on Shabbat)"),
        })),
      ),
      supplement: true,
    };
  if (key === "Shabbat Rosh Chodesh Chanukah")
    return {
      ...choice(
        [6, 7].map((n) => ({
          label: "יום " + (n === 6 ? "ו" : "ז") + "׳ של חנוכה",
          torah: [
            ...festivalParts("Shabbat Rosh Chodesh"),
            range(3, n === 6 ? "7:42" : "7:48", n === 6 ? "7:47" : "7:53"),
          ],
        })),
      ),
      supplement: true,
    };
  if (key === "Sukkot Shabbat Chol ha-Moed") {
    const variants = [];
    // The first day of Sukkot falls on Monday, Tuesday, Thursday or Shabbat.
    // In Israel the maftir covers only the offering for the current day.
    for (const [i, day] of [
      [1, "י״ז"],
      [3, "י״ט"],
      [4, "כ׳"],
    ]) {
      const m = holidays[key].fullkriyah["M-day" + (i + 1)];
      variants.push({
        label: day + " בתשרי בארץ ישראל",
        torah: festivalParts(key, { ...m, e: "29:" + (19 + 3 * i) }),
      });
      variants.push({
        label: day + " בתשרי בחו״ל",
        torah: festivalParts(key, holidays[key].fullkriyah["M-day" + i]),
      });
    }
    return choice(variants);
  }
  if (key === "Pesach VIII" || key === "Shavuot II")
    return choice([
      { label: "ביום חול", torah: festivalParts(key) },
      { label: "בשבת", torah: festivalParts(key + " (on Shabbat)") },
    ]);
  const torah = festivalParts(key);
  return holidays[key].fullkriyah[1] ? { torah } : { torah, supplement: true };
}
function add(category, name, key, repeat, torahKey = key) {
  const reading = torahFor(torahKey);
  if (typeof key === "number") {
    const { ashkenaz, sepharad, chabad } = readings[key - 1];
    readings.push({ category, name, ...reading, ashkenaz, sepharad, chabad });
    return;
  }
  const r = holidays[key];
  const sef = r.seph ?? r.haft;
  const ch =
    key === "Pesach I" || r.chabad?.sameas === "haft"
      ? r.haft
      : (r.chabad ?? sef);
  function segments(src) {
    const ranges = parts(src);
    if (repeat) ranges.push(range(ranges.at(-1)[0], repeat, repeat));
    return ranges;
  }
  readings.push({
    category,
    name,
    ...reading,
    ashkenaz: segments(r.haft),
    sepharad: segments(sef),
    chabad: segments(ch),
  });
}
const shabbat = "שבתות מיוחדות";
add(shabbat, "שבת ראש חודש", "Shabbat Rosh Chodesh", "66:23");
add(shabbat, "שבת מחר חודש", "Shabbat Machar Chodesh");
add(shabbat, "שבת שובה – וילך", "Shabbat Shuva (with Vayeilech)");
add(shabbat, "שבת שובה – האזינו", "Shabbat Shuva (with Ha'azinu)");
add(shabbat, "שבת שובה – נוסח מורחב", "Shabbat Shuva");
add(shabbat, "שבת חנוכה א׳", "Chanukah Day 1 (on Shabbat)");
add(shabbat, "שבת חנוכה ב׳", "Chanukah Day 8 (on Shabbat)");
add(shabbat, "שבת ראש חודש חנוכה", "Shabbat Rosh Chodesh Chanukah");
add(shabbat, "שבת שירה", 16);
add(shabbat, "שבת שקלים", "Shabbat Shekalim");
add(shabbat, "שבת שקלים בראש חודש", "Shabbat Shekalim (on Rosh Chodesh)");
add(shabbat, "שבת זכור", "Shabbat Zachor");
add(shabbat, "פורים משולש – ערים מוקפות חומה", "Shabbat Zachor");
readings.at(-1).torah = [range(1, "17:8", "17:16")];
add(shabbat, "שבת פרה", "Shabbat Parah");
add(shabbat, "שבת החודש", "Shabbat HaChodesh");
add(
  shabbat,
  "שבת החודש בראש חודש",
  "Shabbat HaChodesh",
  null,
  "Shabbat HaChodesh (on Rosh Chodesh)",
);
add(shabbat, "שבת הגדול", "Shabbat HaGadol", "3:23");
add(shabbat, "קדושים אחרי שבת מיוחדת", "Kedoshim following Special Shabbat");

const festival = "ימים טובים ומועדים";
add(festival, "ראש השנה – יום א׳", "Rosh Hashana I");
add(festival, "ראש השנה – יום ב׳", "Rosh Hashana II");
add(festival, "יום הכיפורים – שחרית", "Yom Kippur");
add(festival, "יום הכיפורים – מנחה", "Yom Kippur (Mincha, Traditional)");
add(festival, "סוכות – יום א׳", "Sukkot I");
add(festival, "סוכות – יום ב׳ בחו״ל", "Sukkot II");
add(festival, "שבת חול המועד סוכות", "Sukkot Shabbat Chol ha-Moed");
add(festival, "שמיני עצרת בחו״ל", "Shmini Atzeret");
add(festival, "שמחת תורה – שמיני עצרת בארץ ישראל או יום ט׳ בחו״ל", 54);
add(festival, "פסח – יום א׳", "Pesach I");
add(festival, "פסח – יום ב׳ בחו״ל", "Pesach II");
add(festival, "שבת חול המועד פסח", "Pesach Shabbat Chol ha-Moed");
add(festival, "שביעי של פסח", "Pesach VII");
add(festival, "אחרון של פסח בחו״ל", "Pesach VIII");
add(festival, "שבועות – יום א׳", "Shavuot I");
add(festival, "שבועות – יום ב׳ בחו״ל", "Shavuot II");

const seasonal = "תלת דפורענותא ושבע דנחמתא";
add(seasonal, "דברי ירמיהו – פינחס או מטות", 42);
add(seasonal, "שמעו – מסעי", 43);
add(seasonal, "מסעי או מטות־מסעי בראש חודש", "Masei on Shabbat Rosh Chodesh");
add(seasonal, "שבת חזון", 44);
add(seasonal, "שבת נחמו", 45);
add(seasonal, "ותאמר ציון", 46);
add(seasonal, "עניה סוערה", 47);
add(seasonal, "אנכי אנכי", 48);
add(seasonal, "רני עקרה", 49);
add(
  seasonal,
  "רני עקרה ועניה סוערה – כי תצא",
  "Ki Teitzei with 3rd Haftarah of Consolation",
);
add(seasonal, "קומי אורי", 50);
add(seasonal, "שוש אשיש", 51);
import { addTraditions } from "./traditions.mjs";
addTraditions(readings, (title, b, e) =>
  range(
    books.findIndex((x) => x.title === title),
    b,
    e,
  ),
);
writeFileSync("public/readings.json", JSON.stringify(readings));
copyFileSync(join(root, "LICENSE"), "public/Hebcal-LICENSE.txt");
