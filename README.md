# ShassBrowser

[![Download macOS · Intel + Apple Silicon](docs/download-mac.svg)](https://github.com/bee-raph/ShassBrowser/releases/download/mac-v0.1.0/ShassBrowser-0.1.0-universal.zip) [![Download Windows · 64-bit · Portable ZIP](docs/download-windows.svg)](https://github.com/bee-raph/ShassBrowser/releases/download/windows-v0.1.0/ShassBrowser-0.1.0-win32-x64.zip)

[Installation and signing details](DESKTOP.md#build-and-test) · [All releases](https://github.com/bee-raph/ShassBrowser/releases)

**ShassBrowser is a complete offline app for learning the Babylonian Talmud.** The macOS and Windows apps include all 5,350 amudim, Hebrew texts, commentaries, source links, fonts and Vilna page layouts. Everything is available from the first launch, even in airplane mode. No account, server or additional download is required.

Use ShassBrowser as a daily limud companion. Follow a sugya from the Gemara to Rashi and Tosafot, check references in the margins, and keep questions and chiddushim alongside each amud. Highlighting, copying, saving notes and exporting PDFs all work offline. Only opening an external page on [Sefaria](https://www.sefaria.org/) requires an internet connection.

![Pesachim 2a with the selected passage in yellow, Rashi in green and Tosafot in blue](docs/screenshots/pesachim-2a.png)

*Pesachim 2a. Select a passage to see its Rashi and Tosafot in place on the daf.*

## Try a short seder

1. Open **ברכות ב ע״א** and select a passage. Its linked commentaries light up. Press **←** to advance through the Gemara or **→** to go back.
2. Select the raised **א** beside **משעה** to explore the halachic references for קריאת שמע. You can also open a margin heading to see all its entries.
3. Copy a line, open **הערות** below the amud, and paste it as a quotation. Add a question for your chavruta. When you return to this amud for chazara, open the panel to pick up where you left off.
4. Export the amud as a PDF to share the page with its highlights. Your notes stay private unless you choose to share the separate Markdown file.

The desktop and browser versions share the same JavaScript reader and reconstructed Vilna layouts. The `public/` directory contains the complete reader and a local snapshot of texts and links from [Sefaria](https://www.sefaria.org/). For offline browser use, download the entire folder and follow [Run locally](#run-locally). A hosted browser session fetches page files as you navigate.

## Desktop builds

| Platform | Command |
| --- | --- |
| macOS Universal for Intel and Apple Silicon | `npm run package:mac:universal` |
| macOS for Apple Silicon | `npm run package:mac` |
| Windows x64 | `npm run package:windows` |

See [desktop setup and packaging](DESKTOP.md) for prerequisites, signing details and test results. Build archives are written to `dist/` and excluded from Git.

### Publish a release

The [desktop workflow](.github/workflows/desktop.yml) runs tests on pull requests to `main` and pushes to `main`. Publishing is manual. See [release instructions and access settings](DESKTOP.md#publish-on-github).

## Run locally

From the repository root, use Node.js 22.13 or newer to start a static preview.

```sh
npm ci
npm start
```

Open [Berakhot 2a](http://127.0.0.1:8790/?daf=Berakhot.2a) or [Sukkah 2a](http://127.0.0.1:8790/?daf=Sukkah.2a). Press Ctrl+C to stop the preview.

For direct use from disk, open `public/index.html` in a browser that supports folder selection. When prompted, select the entire `public` folder. The reader reads the JSON files locally. Hosted readers load them automatically.

## Study a page

Select a tractate, daf and amud. Copy the page URL to share your place.

| Action | Result |
| --- | --- |
| Click a Gemara passage | Highlight it in yellow and show the linked commentaries. |
| Click a commentary | Highlight the Gemara passage it explains. |
| Press **←** or **→** | Move to the next or previous Gemara passage on the current amud, respectively. |
| Select words and copy | Copy the selection in reading order. With no selection, Cmd+C or Ctrl+C copies the active passage. |
| Right-click a passage | Copy the text or open the source in Sefaria. |
| Open **הערות** | Edit a Markdown note for the current amud. |
| Open **מפרשים בשולי הדף** | Enable individual margins or read all sources for this amud. |
| Double-click Gemara, Rashi or Tosafot | Zoom to the passage. Double-click it again to restore the previous view. |
| Press **Esc** | Close the menu, restore the previous zoom or clear the selection. |
| Choose **PDF** | Save a single A4 amud in Electron. In the browser, choose a printer or Save as PDF in the print dialog. |

Use **גופנים וצבעים** to customize fonts and colors for Gemara, Rashi and Tosafot. **הצגת ניקוד** toggles vowel marks, which are hidden by default. Collapse the study panel to give the page more room.

**מראה הדף** selects the original paper, sepia, old book, newsprint or black and white. The PDF keeps the paper style and current highlights. It includes the amud without navigation or the study panel.

**הנפשה במעבר עמוד** controls the page turn. Uncheck **רשרוש דפדוף** to silence the paper sound while keeping motion enabled. The sound is generated locally. The reader respects the system preference for reduced motion.

## A notebook for each amud

Open **הערות** in the horizontal panel below the page. It starts collapsed and works even when the study sidebar is hidden. The panel title shows which amud you are writing about. Berakhot 2a and 2b each have their own note.

![Berakhot 2a with a sample review question in the notes panel below the amud](docs/screenshots/berakhot-notes.png)

- **Collect sources.** Select words to copy them in reading order, or press Cmd+C or Ctrl+C with no selection to copy the active passage. Raised reference signs are omitted from the copied text.
- **Write in Hebrew.** The right-to-left visual editor supports headings, bold, italics, bullet lists, quotations and undo. Use the toolbar without having to type Markdown syntax.
- **Return for review.** Changes save automatically after a brief pause, when you collapse the panel and when you change pages. Look for **נשמר**. Leave the panel open as you turn pages to see each amud’s saved note.
- **Back up your work.** Use **↓** to download the current note as a Markdown file, for example `Berakhot_2a.md`. If the editor reports a save failure, download a copy before closing the reader.

The desktop app stores UTF-8 Markdown files in the `notes/` folder inside Electron’s user data directory. The web version uses local storage for the current browser profile and site address. Notes do not sync between devices or between the browser and desktop app. Export browser notes before clearing site data. Sharing a page URL or printing a PDF leaves your notes out.

The editor is bundled locally. Run `npm run notes` after changing `scripts/notes.js`.

## Learn with the margins

| Margin | Study use |
| --- | --- |
| רבנו חננאל | Read the commentary alongside the sugya where available. |
| מסורת הש״ס | Follow parallel passages elsewhere in Shass. |
| עין משפט נר מצוה | Trace a passage to halachic sources. |
| פסוקים מלאים | Read a cited verse in full. |

All four layers are enabled by default. Change them separately in **מפרשים בשולי הדף**. Press a margin heading to read the full list, including any material that does not fit on paper. Select a citation to read its verse or follow a related Gemara passage. The printed copy includes the visible margins.

![The full Hebrew verses linked to Pesachim 2a, with controls to return to the relevant Gemara passage](docs/screenshots/pesachim-verses.png)

Raised letters link to עין משפט נר מצוה, letters with a parenthesis to מסורת הש״ס, and numbers to full biblical verses. Select a sign to see the matching references. Identical signs can represent several sources in a group. Source lists also link back to the corresponding words in the Gemara. Signs are separate from the text and stay out of copied passages.

The reader distinguishes marks checked by hand from those recovered by matching scan text around a small glyph. Where only a Sefaria link is available, the sign is reconstructed at the beginning of the segment. Verse numbers use matching quotation text. Hover or open a sign for its origin. The reconstructed numbering may differ from Vilna. Continuous רבנו חננאל text retains passage links.

Highlighting is on by default. Uncheck **הדגשת קטעים ומקורות** to remove colored highlighting while keeping the navigation, copy and reference actions available.

The [Pesachim 2a data](public/margins/Pesachim_2a.json) shows the scan measurements, links and source text. רבנו חננאל uses the Vilna Edition. The reader highlights directly linked segments and marks inferred matches from distinctive opening phrases. מסורת הש״ס and עין משפט נר מצוה use structured references. פסוקים מלאים opens the full text of linked verses, which can include related biblical passages. This is a reconstruction from Sefaria links, not a transcription of the Vilna marginal apparatus.

To regenerate the margin files, first import the Sefaria snapshot below. Use the original PDF collection configured in `vilna_pdf.py`, install `requirements-layout.txt` in your Python environment and run `npm run margins`. This build step caches Sefaria’s book index for Hebrew labels. The reader itself needs only the generated JSON and JavaScript.

## How the browser builds a page

Each layout is a readable file such as [Sukkah 2a](public/geometry/Sukkah_2a.json). Line coordinates are measured in PDF points. The `role` field identifies the predicted column. The hexadecimal `firstKey`, `lastKey` and `extraKeys` values are word fingerprints used for matching. The reader parses the files as JSON and never executes their contents.

The reader loads the selected amud’s plain JSON layout from `public/geometry` alongside the [matching text and links](public/texts/Sukkah_2a.json) from `public/texts`. A Web Worker matches words to measured lines using word fingerprints, line widths and commentary blocks. The browser then fits the text to the available space and links each passage to its commentaries.

When needed, the reader also loads neighboring text to resolve continuations. Where the layout identifies a catchword, the reader previews the next amud’s opening word for that column. A Hebrew notice flags weak matches or approximate layouts. Some passages may appear only in the study panel.

## Offline texts and links

Two missing Tosafot on Chullin 131b were transcribed from the printed Vilna page. The reader labels them separately and links to the corresponding Gemara on Sefaria. The offline export keeps the [transcription](scripts/vilna-transcriptions.json) with the page.

Every amud includes the original segment order, commentary references and links. Cross-page links appear on both pages. Follow them through the study panel. Range links open at their starting location if it is available. The reader falls back to segment numbering for commentaries without an explicit link and includes Rashbam, Ran and Mefaresh where applicable. Sefaria indexes the Tosafot printed on Nazir 33b under earlier passages. The export preserves those references and estimates the continuation from measured line endpoints.

### Rebuild the text files

The browser needs neither Docker nor MongoDB. For an optional rebuild, use Docker with a local engine, Node.js and a POSIX shell. Run from the repository root.

```sh
./scripts/import-sefaria.sh
npm run texts
docker stop shass-sefaria-mongo
npm test
npm run check:reader
```

The import checks the pinned archive checksum and restores only `texts` and `links` inside a network-isolated container. Staging files live under `.sefaria/` and database files in the Docker volume `shass-sefaria-data`. Retain the verified archive in case the upstream snapshot rotates. For a new generation, update the checksum, expected counts and edition manifest, verify the selected editions and recheck the Nazir 33b split. To regenerate page files from an existing local extraction, use `node scripts/sefaria.mjs`.

## JavaScript development

Run `npm test` to check all 5,350 layouts and exercise the matcher offline. Set `GIT_LFS_SKIP_SMUDGE=1` when cloning to skip the optional layout database.

Only rebuild the static assets when the layout measurements, fonts or exporter change. The Node.js exporter reads the source measurements locally. With Git LFS installed, run the following from the repository root.

```sh
git lfs pull --include="layouts/vilna.sqlite3"
npm ci
npm run build
npm test
```

Set `SHASS_DB` to use a different measurements file. Commit regenerated assets with the changes that produced them.
