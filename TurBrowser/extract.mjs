import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import fs from "node:fs";
import { documents } from "../MikraotGedolot/dump.mjs";
const query = {
  language: "he",
  license: "Public Domain",
  $or: [
    {
      title: {
        $in: [
          "Tur",
          "Beit Yosef",
          "Bach",
          "Drisha",
          "Prisha",
          "Darchei Moshe",
          "Darkei Moshe",
          "Darkhei Moshe",
          "Magen Avraham",
          "Mishnah Berurah",
          "Biur Halacha",
          "Chelkat Mechokek",
          "Beit Shmuel",
        ],
      },
    },
    {
      title: {
        $regex:
          "Shulchan Arukh, (Orach Chayim|Yoreh De'ah|Even HaEzer|Choshen Mishpat)$",
      },
    },
  ],
};
async function* mongo() {
  const child = spawn(
    "docker",
    [
      "exec",
      "shass-sefaria-mongo",
      "mongoexport",
      "--quiet",
      "--db",
      "sefaria",
      "--collection",
      "texts",
      "--query",
      JSON.stringify(query),
      "--fields",
      "title,versionTitle,versionSource,chapter,language,license",
    ],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  const done = once(child, "close");
  for await (const line of createInterface({ input: child.stdout }))
    if (line) yield JSON.parse(line);
  if ((await done)[0] !== 0) throw Error("MongoDB export failed");
}
fs.mkdirSync(".cache/books", { recursive: true });
let files = [];
for await (const d of process.env.TEXTS ? documents() : mongo()) {
  const { title, versionTitle, versionSource, chapter } = d;
  if (
    d.language !== "he" ||
    d.license !== query.license ||
    !(
      query.$or[0].title.$in.includes(title) ||
      new RegExp(query.$or[1].title.$regex).test(title)
    )
  )
    continue;
  const name = ".cache/books/" + files.length + ".json";
  fs.writeFileSync(
    name,
    JSON.stringify({ title, versionTitle, versionSource, chapter }),
  );
  files.push(name);
}
if (!files.length) throw Error("Empty Sefaria export");
fs.writeFileSync(".cache/books.json", JSON.stringify(files));
console.log(files.length, "editions");
