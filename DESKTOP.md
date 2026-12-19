# Offline Electron reader for macOS and Windows

## Build and test

Use Node.js 22.13 or newer. From the repository root run these commands once after checkout or when dependencies change.

```sh
npm ci
npm --prefix desktop/electron ci --ignore-scripts
```

Each command runs the tests and packages the current reader and offline data in `public/`. The first build downloads the Electron runtime for each required architecture.

| Command | Target | Archive under `dist/` |
| --- | --- | --- |
| `npm run package:mac:universal` | Intel and Apple Silicon in one app | `ShassBrowser-Electron-universal.zip` |
| `npm run package:mac` | Apple Silicon | `ShassBrowser-Electron-arm64.zip` |
| `npm run package:windows` | Windows x64 | `ShassBrowser-Electron-win32-x64.zip` |

Build macOS packages on a Mac with Xcode command-line tools and `rsvg-convert` from librsvg. The universal build checks both architectures with `lipo`. Both Mac builds generate the icon, apply an ad-hoc signature and verify it. Extract the ZIP and open `ShassBrowser.app`. Distribution through the standard Gatekeeper flow requires Developer ID signing and notarization.

Build the Windows ZIP on Windows with `tar.exe` or on macOS or Linux with `zip`. Extract the entire folder and launch `ShassBrowser-win32-x64/ShassBrowser.exe`. Keep the adjacent DLLs and resources in place. The portable app is unsigned and Windows may show a SmartScreen warning.

The reader loads files as needed from a loopback server inside the app. Its renderer is sandboxed, with context isolation enabled and Node integration disabled. A right-click on the selected passage offers an optional Sefaria link in the system browser.

## Publish on GitHub

Once the workflow is on `main`, sign in as `bee-raph` and open **Actions → Desktop CI and releases → Run workflow**. Select `main`, enter a version such as `1.2.3` without a leading v, and choose a target.

| Target | Release tag | Download |
| --- | --- | --- |
| `windows` | `windows-v1.2.3` | `ShassBrowser-1.2.3-win32-x64.zip` |
| `mac` | `mac-v1.2.3` | `ShassBrowser-1.2.3-universal.zip` |
| `both` | Both tags | Two separate releases |

Each platform runs its tests and builds the offline app from the selected commit. The workflow sets the packaged version for that run. All selected builds must succeed before publishing begins. Each release includes a SHA-256 checksum. If one release succeeds and the other fails, retry only the missing platform. Existing tags are rejected. The signing limitations described above still apply.

The publish job checks the repository and owner IDs, branch, dispatching account and rerun account. The publish job and the README link update request write access. Both use GitHub’s automatic token and neither executes the packaged app. No personal token is required.

**Repository access matters.** Keep `bee-raph` as the only user with write or admin access under **Settings → Collaborators**. Review installed apps, writable deploy keys, tokens and other workflows for write access. GitHub [allows collaborators with write access to manage releases directly](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository). Workflow checks apply only to this workflow. Accept outside contributions through fork pull requests.

The download buttons track the most recently published stable ZIP for each platform independently. After publishing, the workflow refreshes only the download URLs on `main`. The same update runs for releases published, edited or removed manually by the owner.

## Reading

Open **הערות** and drag the horizontal grip at the top of the panel up or down. With the grip focused, use Up and Down for small adjustments, Shift for larger steps, or Home and End for the smallest and largest sizes. The reader remembers this size across pages and launches.

Keyboard navigation, page turns and sound start enabled.

* **ניווט באמצעות מקשי החצים** moves the yellow selection forward with Left and backward with Right. Escape restores a double-click zoom before clearing the selection. Select menus keep their native keyboard behavior.
* **הנפשה במעבר עמוד** turns the previous leaf around the binding in the reading direction. With macOS Reduce Motion enabled both turn and sound are skipped.
* **רשרוש דפדוף** mutes or enables the filtered noise that accompanies a turn. It can be muted independently of the animation.
* **מראה הדף** selects the paper style. The PDF button captures the fitted amud with the current paper and highlights. The sandboxed preload provides PDF export and per-amud note storage. The main process prints to PDF, opens the native save dialog and writes to the user-selected location.

Electron stores the three switches and the paper style in its local loopback cookie jar for up to a year so they survive port changes. The browser version uses local storage. Font and color preferences are local to the current origin and can reset when the port changes.

## Verification

```sh
npm run check:reader
npm run audit:mac
npm run benchmark:mac
```

The audit opens four hidden windows in an isolated copy of the Electron app. It tests the switches and arrow keys, then reads the rendered bounding boxes of text fragments and catchwords on each page. It records horizontal spill and intersections wider than 2 CSS pixels that exceed 40% of the shorter box height. Smaller intersections over 1 pixel and 15% are counted separately. A multiword fragment scaled below half its natural width is flagged for typography review. The checks use the default fonts and zoom at a 1230 × 820 window size. They do not compare the glyphs with printed scans. See [audit output](comparison/results/overlaps.json).

## Diagnosing difficult pages

The renderer keeps line measurements and the local Hebrew text separate. The matcher compares candidate boundaries across the column, including text crossing onto a neighboring page. It uses the scanned word widths as additional evidence on poor OCR pages. The renderer then measures actual glyph widths with the active font. If any row has less than 63% of the space needed, it reserves space from the end of that column and redistributes whole words. When the printed area runs out it adds continuation rows below the page. The sidebar retains the complete local entries, including portions outside the printed range.

Use Node 22.13 or later. The normal build reads the checked-in measurements. No PDF tools or OCR are required to run the reader.

```sh
npm run build
npm test
npm run check:reader
npm run package:mac
npm run audit:mac
node comparison/check-notes.mjs
```

Use `python3 scripts/remeasure.py` to refresh `scripts/columns.json` from the source PDFs. Its regions follow the reading order, including narrow side columns and wide continuations. An empty list records that the relevant commentary is absent on the printed leaf. The reader keeps the indexed entry in the sidebar and links to its printed location when available.

The optional scan repair tools require the original local PDF collection, Python with the project dependencies, PyMuPDF, NumPy, OpenCV, Poppler and Tesseract with Hebrew data. Run from the project root. The measurements are incremental. Review changes in the three measurement JSON files before re-exporting.

```sh
mkdir -p .desktop-cache
node scripts/measure-columns.mjs --all > .desktop-cache/columns.jsonl
python3 scripts/recover-edges.py < .desktop-cache/columns.jsonl
python3 scripts/measure-words.py < .desktop-cache/columns.jsonl
python3 scripts/ocr-edges.py < .desktop-cache/columns.jsonl
npm run build
node scripts/measure-columns.mjs --control > .desktop-cache/reversed.jsonl
```

The control reverses each scanned width sequence in memory. Compare its confirmed edge counts with the normal output to detect spurious matches. Each line contains the page reference, the column statistics and the rectangles. Statistics give the column index, row count, matched endpoints, word count, strongly matching width profiles and confirmed endpoint count. The warning remains active if any aligned column has fewer confirmed endpoints than half its row count. This measures evidence for line breaks. It cannot certify edition equivalence or detect all omissions.
