// Transform only the packaged copy. The input catalogs are also used by
// importers, reference checks and the browser edition.
import {
  copyFileSync,
  appendFileSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";

export function prepareReader(resources, tanakh) {
  const root = join(resources, "public");
  const app = join(resources, "app");
  const scripts = import.meta.dirname;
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
