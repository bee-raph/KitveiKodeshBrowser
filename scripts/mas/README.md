# Mac App Store builds

Use a Mac with Xcode and Node 24 or later. Run commands from the repository root.
These targets never upload or publish. They write only to the ignored
`release/mas/<mode>` tree and leave the direct release workflow intact.

## Local checks

```sh
npm --prefix MikraotGedolot ci --ignore-scripts
node --test scripts/test-study-storage.cjs
node scripts/mas/build.mjs stage
```

If the headers are installed separately, set `NODE_INCLUDE_DIR` to the
directory containing `node_api.h`. The stage target assembles both universal
MAS bundles, compiles the native bridge, checks both architectures and emits
entitlement files for inspection. Its placeholder team ID is never used for
signed builds. Do not install or submit stage bundles.

Use the direct builds for local testing without Apple certificates.

```sh
npm --prefix MikraotGedolot run package:mac
npm --prefix ShassBrowser/desktop/electron ci --ignore-scripts
npm --prefix ShassBrowser/desktop/electron run build -- darwin-universal
node scripts/test-desktop-ui.mjs
node scripts/test-shared-desktop.mjs
```

The PDF check uses pdftotext. The tests launch the two Mac apps with temporary
profiles. Use the View menu for System, Light or Dark. The Study menu opens
notes (⌘⇧N), commentaries (⌘⇧M) and focuses the reader (⌘⇧R). File opens
source sheets (⌘⇧S), creates one (⌘N) and exports PDF (⌘P). Use Ctrl in
place of Command on Windows.

## Signed builds

Use two explicit macOS App IDs on the same Apple Developer team.

| Reader | Bundle ID | Profile variable |
| --- | --- | --- |
| Mikraot Gedolot | org.mikraotgedolot.reader.mas | MAS_TANAKH_PROFILE |
| ShassBrowser | org.shassbrowser.electron.mas | MAS_SHASS_PROFILE |

The entitlement shared by both apps is `<TEAM_ID>.org.kitveikodesh.study`.
Each also has its Electron-specific `<TEAM_ID>.<bundle-id>` group.
Use the macOS Team ID prefix convention. The native bridge asks Foundation
for the group URL. If access fails, startup stops with an error instead of
silently creating a private library. Only sheets and language use that group.
Notes and window state stay in each app's own container. Direct downloads
still share the previous per-user Application Support folder. Browser data,
direct downloads and the Store pair are independent. No existing library
is automatically moved or overwritten.

Set these variables in a local shell. Keep signing credentials outside Git.

- `MAS_TEAM_ID` is the ten-character team identifier.
- `MAS_TANAKH_PROFILE` and `MAS_SHASS_PROFILE` are absolute paths to the
  appropriate installed or downloaded Mac provisioning profiles.
- `MAS_APPLICATION_IDENTITY` is the exact Keychain signing identity for the
  chosen mode (Apple Development or Apple Distribution).
- `MAS_BUILD_NUMBER` is a positive build number, default 1. Increment it for
  each upload of the same version.
- Distribution also needs `MAS_INSTALLER_IDENTITY` for the Mac installer
  distribution certificate.

Run `node scripts/mas/build.mjs development` for signed testing on a registered
Mac. Run `node scripts/mas/build.mjs distribution` with distribution profiles
and identities to sign and check the two installer packages. Test development
builds or use TestFlight. The distribution packages are for App Store Connect.

## Acceptance checks before submission

1. Launch the development pair on a clean Mac account. Confirm the correct
   app group and sandbox in the signatures of both apps.
2. Start collecting Genesis 1:5 in Mikraot Gedolot. Switch to ShassBrowser
   and add Berakhot 2a:1. Quit both apps, reopen each and check that the same
   sheet has both entries. Test edits in the other direction and verify a
   stale editor cannot overwrite a newer save.
3. Disconnect the network and check both readers, notes, linked commentaries,
   Markdown download, and PDF export to a user-selected folder. Check the PDF
   for white paper in dark mode. Reconnect to check optional translations.
4. Test keyboard navigation, VoiceOver, reduced motion, appearance switching,
   window placement after removing a display and both languages.
5. Review the privacy disclosures and third-party rights. The offline policy
   is under Help. The local website build includes privacy.html for both
   languages. Publish and verify its public URL before entering it in App Store
   Connect. Confirm the final privacy report and validate each signed build
   with Apple before submitting. No automatic upload is configured.
