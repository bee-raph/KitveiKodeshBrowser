import { prepareReader } from "../scripts/reader-resources.mjs";
import { packager } from "@electron/packager";
import { join } from "node:path";
import {
  cpSync,
  mkdirSync,
  copyFileSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const { name, version, main, devDependencies } = JSON.parse(
  readFileSync("package.json"),
);
mkdirSync("stage", { recursive: true });
writeFileSync("stage/package.json", JSON.stringify({ name, version, main }));
copyFileSync(main, "stage/" + main);
copyFileSync("preload.cjs", "stage/preload.cjs");
copyFileSync("../scripts/study-storage.cjs", "stage/study-storage.cjs");
const target = process.argv[2] ?? "darwin-arm64";
if (!["darwin-arm64", "darwin-universal", "win32-x64"].includes(target))
  throw new Error("Unsupported target " + target);
const [platform, arch] = target.split("-");
const product = "MikraotGedolot";
const [dest] = await packager({
  dir: "stage",
  out: "dist",
  name: product,
  arch,
  platform,
  appBundleId: "org.mikraotgedolot.reader",
  overwrite: true,
  icon: platform === "darwin" ? "desktop/icon.icns" : "desktop/icon.ico",
  electronVersion: "45.8.2",
  asar: false,
  prune: false,
});
if (platform === "win32") {
  cpSync("public", join(dest, "resources", "public"), { recursive: true });
  prepareReader(join(dest, "resources"), true);
  console.log(dest);
} else {
  const app = dest + "/" + product + ".app";
  execFileSync("cp", ["-cR", "public", app + "/Contents/Resources/"]);
  prepareReader(join(app, "Contents/Resources"), true);
  if (arch === "universal") {
    const slices = execFileSync(
      "lipo",
      ["-archs", app + "/Contents/MacOS/" + product],
      { encoding: "utf8" },
    )
      .trim()
      .split(/\s+/);
    if (!slices.includes("arm64") || !slices.includes("x86_64"))
      throw new Error("Missing universal architecture: " + slices);
  }
  execFileSync("codesign", [
    "--force",
    "--deep",
    "--sign",
    "-",
    "--timestamp=none",
    app,
  ]);
  execFileSync("codesign", ["--verify", "--deep", "--strict", app]);
  console.log(app);
}
