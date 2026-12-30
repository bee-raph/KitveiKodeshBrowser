// Transform only the packaged copy. The input catalogs are also used by
// importers, reference checks and the browser edition.
import {
  copyFileSync,
  readdirSync,
  appendFileSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";

import readerData from "./reader-data.cjs";

// One independently decodable resource per page or chapter. Compact only
// the packaged copy, before signing. Never touch PNGs or commentary archives.
export function compressPages(root) {
  let files = 0, before = 0, after = 0;
  for (const folder of readerData.folders) {
    if (!readdirSync(root).includes(folder)) continue;
    const dir = join(root, folder);
    for (const name of readdirSync(dir)) {
      if (!name.endsWith(".json")) continue;
      const path = join(dir, name);
      const raw = readFileSync(path);
      const compact = JSON.stringify(JSON.parse(raw));
      const compressed = gzipSync(compact);
      writeFileSync(path + ".gz", compressed, { flag: "wx" });
      unlinkSync(path);
      files++;
      before += raw.length;
      after += compressed.length;
    }
  }
  return { files, before, after };
}

export function prepareReader(resources, tanakh) {
  const root = join(resources, "public");
  const app = join(resources, "app");
  const scripts = import.meta.dirname;
  copyFileSync(join(scripts, "reader-data.cjs"), join(app, "reader-data.cjs"));
  console.log("Offline JSON compression", compressPages(root));
  copyFileSync(join(scripts, "desktop.cjs"), join(app, "desktop.cjs"));
  copyFileSync(
    join(scripts, "../website/privacy.html"),
    join(app, "privacy.html"),
  );
  appendFileSync(
    join(app, "preload.cjs"),
    "\n" + readFileSync(join(scripts, "desktop-preload.cjs"), "utf8"),
  );
  appendFileSync(
    join(root, "study.css"),
    "\n" + readFileSync(join(scripts, "desktop.css"), "utf8"),
  );
  const notices = new Set();
  const credit = (entry) => {
    const { title, versionTitle, versionSource, versionNotes, license } = entry;
    if (!license?.startsWith("CC-BY")) return;
    notices.add(
      [title, versionTitle, versionNotes, versionSource, license]
        .filter(Boolean)
        .join(" · "),
    );
  };
  for (const file of tanakh
    ? ["catalog.json", "translations.json"]
    : ["editions.json", "margin-editions.json"]) {
    const path = join(root, file);
    const catalog = JSON.parse(readFileSync(path));
    if (!tanakh) {
      for (const [title, entry] of Object.entries(catalog.editions ?? catalog))
        credit({ title, ...entry });
      unlinkSync(path);
      continue;
    }
    for (const works of file === "catalog.json"
      ? catalog.books.map((b) => b.works)
      : catalog) {
      for (const entry of Object.values(works)) {
        credit(entry);
        delete entry.versionSource;
        delete entry.license;
        delete entry.supplement;
        // Translation preferences and Sefaria requests use the exact title.
        if (file === "catalog.json") delete entry.versionTitle;
      }
    }
    writeFileSync(path, JSON.stringify(catalog));
  }
  const path = join(root, "mefarshim", "catalog.bin");
  const catalog = JSON.parse(gunzipSync(readFileSync(path)));
  for (const row of catalog[1]) {
    credit({ title: row[1], versionTitle: row[4], license: row[5] });
    // Preserve numeric offsets used by both offline readers.
    row[4] = row[5] = null;
    row.length = 8;
  }
  writeFileSync(path, gzipSync(JSON.stringify(catalog)));
  if (notices.size)
    writeFileSync(
      join(resources, "Attributions.txt"),
      "Texts from Sefaria. Formatting and segmentation adapted for display.\n" +
        [...notices].join("\n") +
        "\n",
    );
}
