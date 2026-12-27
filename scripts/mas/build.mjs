// Separate from the direct-distribution pipelines. This script never uploads.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { join, resolve, dirname } from "node:path";
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import assert from "node:assert/strict";
import { prepareReader } from "../reader-resources.mjs";

const dir = import.meta.dirname;
const root = resolve(dir, "../..");
const require = createRequire(join(root, "MikraotGedolot/package.json"));
const { packager } = await import(require.resolve("@electron/packager"));
const { sign } = await import(require.resolve("@electron/osx-sign"));
const plist = require("plist");
const run = (name, ...args) =>
  execFileSync(name, args, { encoding: "utf8" }).trim();
const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const env = process.env;
const mode = process.argv[2];
assert.equal(
  process.platform,
  "darwin",
  "Build the Mac App Store targets on a Mac",
);
assert(
  ["stage", "development", "distribution"].includes(mode),
  "Specify stage, development or distribution",
);
const stage = mode === "stage";
const dist = mode === "distribution";
const out = join(root, "release", "mas", mode);
const team = stage ? "LOCALSTAGE" : env.MAS_TEAM_ID;
assert(
  /^[A-Z0-9]{10}$/.test(team ?? ""),
  "Set MAS_TEAM_ID to your Apple team ID",
);
const group = team + ".org.kitveikodesh.study";
const build = env.MAS_BUILD_NUMBER ?? "1";
assert(/^[1-9]\d{0,3}$/.test(build), "Invalid MAS_BUILD_NUMBER");
const identity = env.MAS_APPLICATION_IDENTITY;
if (!stage) {
  assert(identity && identity !== "-", "Set MAS_APPLICATION_IDENTITY");
  if (dist)
    assert(
      env.MAS_INSTALLER_IDENTITY && env.MAS_INSTALLER_IDENTITY !== "-",
      "Set MAS_INSTALLER_IDENTITY",
    );
}
const headers =
  env.NODE_INCLUDE_DIR ?? resolve(dirname(process.execPath), "../include/node");
assert(
  existsSync(join(headers, "node_api.h")),
  "Set NODE_INCLUDE_DIR to the Node.js include/node directory",
);
const electron = json(join(root, "ShassBrowser/desktop/electron/package.json"))
  .devDependencies.electron;
const readers = [
  ["MikraotGedolot", "org.mikraotgedolot.reader.mas", "MAS_TANAKH_PROFILE"],
  ["ShassBrowser", "org.shassbrowser.electron.mas", "MAS_SHASS_PROFILE"],
];
function profileFor(key, id) {
  if (stage) return;
  assert(env[key], "Missing " + key);
  const file = resolve(env[key]);
  const profile = plist.parse(run("security", "cms", "-D", "-i", file));
  const ent = profile.Entitlements;
  assert.equal(
    ent["com.apple.developer.team-identifier"],
    team,
    "Wrong signing team",
  );
  assert.equal(
    ent["com.apple.application-identifier"],
    team + "." + id,
    "Wrong bundle ID",
  );
  assert(new Date(profile.ExpirationDate) > new Date(), "Expired profile");
  assert(
    !profile.ProvisionsAllDevices &&
      Boolean(profile.ProvisionedDevices) === !dist,
    "Wrong profile type",
  );
  return file;
}
for (const [product, id, key] of readers) {
  const profile = profileFor(key, id);
  const tanakh = product === "MikraotGedolot";
  const source = join(root, product);
  const desktop = tanakh ? source : join(source, "desktop/electron");
  const { name, version } = json(join(desktop, "package.json"));
  const input = join(out, "input", product);
  mkdirSync(input, { recursive: true });
  writeFileSync(
    join(input, "package.json"),
    JSON.stringify({ name, version, main: "bootstrap.cjs" }),
  );
  for (const file of ["main.cjs", "preload.cjs"])
    copyFileSync(join(desktop, file), join(input, file));
  copyFileSync(
    join(root, "scripts/study-storage.cjs"),
    join(input, "study-storage.cjs"),
  );
  copyFileSync(join(dir, "bootstrap.cjs"), join(input, "bootstrap.cjs"));

  const [dest] = await packager({
    dir: input,
    out,
    name: product,
    appBundleId: id,
    platform: "mas",
    arch: "universal",
    tmpdir: join(out, "temp"),
    appVersion: version,
    buildVersion: build,
    electronVersion: electron,
    icon: join(source, "desktop/icon.icns"),
    asar: false,
    prune: false,
    overwrite: true,
    appCategoryType: "public.app-category.education",
    osxSign: false,
    extendInfo: {
      ElectronTeamID: team,
      KitveiStudyGroup: group,
      CFBundleLocalizations: ["en", "he"],
    },
  });
  const app = join(dest, product + ".app");
  const contents = join(app, "Contents");
  const resources = join(contents, "Resources");
  run(
    "ditto",
    "--norsrc",
    "--noextattr",
    join(source, "public"),
    join(resources, "public"),
  );
  prepareReader(resources, tanakh);
  const bridge = join(resources, "app/group.node");
  run(
    "xcrun",
    "clang",
    "-arch",
    "arm64",
    "-arch",
    "x86_64",
    "-mmacosx-version-min=12.0",
    "-bundle",
    "-undefined",
    "dynamic_lookup",
    "-fobjc-arc",
    "-framework",
    "Foundation",
    "-I",
    headers,
    join(dir, "group.m"),
    "-o",
    bridge,
  );
  for (const file of [join(contents, "MacOS", product), bridge])
    assert.deepEqual(run("lipo", "-archs", file).split(/\s+/).sort(), [
      "arm64",
      "x86_64",
    ]);
  const info = plist.parse(readFileSync(join(contents, "Info.plist"), "utf8"));
  // Generic Electron usage prompts are irrelevant to these offline readers.
  for (const key of [
    "NSCameraUsageDescription",
    "NSMicrophoneUsageDescription",
    "NSBluetoothAlwaysUsageDescription",
    "NSBluetoothPeripheralUsageDescription",
    "NSAudioCaptureUsageDescription",
  ])
    delete info[key];
  writeFileSync(join(contents, "Info.plist"), plist.build(info));
  assert.equal(info.KitveiStudyGroup, group);
  assert.equal(info.CFBundleIdentifier, id);
  assert.equal(info.CFBundleVersion, build);
  assert.equal(info.LSApplicationCategoryType, "public.app-category.education");
  const entitlements = join(dest, "entitlements.plist");
  writeFileSync(
    entitlements,
    plist.build({
      "com.apple.security.app-sandbox": true,
      "com.apple.security.application-groups": [group, team + "." + id],
      "com.apple.security.network.client": true,
      "com.apple.security.network.server": true,
      "com.apple.security.files.user-selected.read-write": true,
      "com.apple.security.print": true,
    }),
  );
  run("plutil", "-lint", entitlements);
  run("xattr", "-cr", app);
  run("plutil", "-lint", join(contents, "Info.plist"));
  assert(existsSync(join(resources, "app/bootstrap.cjs")));
  if (stage) {
    console.log(
      product,
      "universal MAS bundle assembled for inspection only. No Apple signature.",
    );
    continue;
  }
  await sign({
    app,
    platform: "mas",
    type: mode,
    identity,
    provisioningProfile: profile,
    strictVerify: true,
    optionsForFile: (file) => ({
      hardenedRuntime: false,
      ...(file === app ? { entitlements } : {}),
    }),
  });
  run("codesign", "--verify", "--deep", "--strict", app);
  const signed = plist.parse(
    run("codesign", "-d", "--entitlements", ":-", app),
  );
  assert(signed["com.apple.security.app-sandbox"]);
  assert(signed["com.apple.security.application-groups"].includes(group));
  assert.equal(signed["com.apple.application-identifier"], team + "." + id);
  if (dist) {
    const pkg = join(dest, product + "-" + version + "-" + build + ".pkg");
    run(
      "xcrun",
      "productbuild",
      "--component",
      app,
      "/Applications",
      "--sign",
      env.MAS_INSTALLER_IDENTITY,
      pkg,
    );
    run("pkgutil", "--check-signature", pkg);
    console.log(pkg);
  } else console.log(app);
}
