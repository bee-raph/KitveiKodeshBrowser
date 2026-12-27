# טור ושולחן ערוך · Tur Browser

Choose Tur or Shulchan Arukh, a chelek and a siman. The left arrow advances. Switch works with the other title below the toolbar. The English interface keeps the source text in Hebrew. The app remembers the last location and settings.

The selectable daf reflows with the font and window size. Click a superscript to open its comment, or use Commentaries to browse or search the current siman. Click a passage to highlight, Shift-click to extend within a section and copy with Cmd/Ctrl+C. Settings controls the visible commentaries, link markers, font, vowels where present and Rashi script. Notes autosave per work and siman and support Markdown download.

Use **+** to start a source sheet and check passages in the reader or commentary panel. Desktop sheets and interface language use the same storage as ShassBrowser and MikraotGedolot. Browser sharing requires a common origin. The standalone local server has its own origin. PDF prints the current view or a sheet in preview.

## Local build

Use Node 22.13+ and install dependencies with `npm ci` in the sibling MikraotGedolot project. Run these commands from TurBrowser.

1. Start the existing `shass-sefaria-mongo` container. Run `npm run build` for a read-only mongoexport from sefaria.texts. Alternatively set TEXTS to the extracted texts.bson file from the same snapshot. The build copies the shared study, notebook and font assets from MikraotGedolot.
2. Only to rebuild the page map, run `npm run scans` with the private ארבעה טורים folder at the workspace root, or use `python3 scans.py /path/to/folder`. PDFs stay in .cache/scans outside the reader and desktop builds.
3. Run `npm start` and visit [the reader](http://127.0.0.1:8793/). Run `npm test` with the server running and Google Chrome installed.
4. Run `npm run package:mac` on macOS and `npm run package:windows` for x64 Windows. Both bundle the contents of public, excluding scan inputs. Run `npm run test:desktop` on macOS after packaging.

The running app requires neither MongoDB nor internet access. The desktop wrapper reuses the Mikraot Gedolot icon and the shared study storage module.

## Editions and scans

Only Hebrew editions marked Public Domain in the Sefaria snapshot are used. The generated texts/catalog.json lists the editions and source URLs. Tur follows Vilna 1923 with Warsaw 1861 for Choshen Mishpat 56. Shulchan Arukh follows the Lemberg editions. Yoreh Deah 168 and 169 open the combined text. Choshen Mishpat ends at 426 for Tur and 427 for Shulchan Arukh. Availability of individual commentaries and inline links varies by siman. The importer groups nested commentary paragraphs by their numbered comment and preserves order.

The offline layout builder uses the supplied Tur PDFs. The page map in public/pages.json uses zero-based chelek numbers, one-based simanim and pairs of volume index and one-based PDF page. It was estimated from printed contents, running headers and relative text lengths. Page jumps may need correction. The overlapping Orach Chayim files cover the end of the same volume. The extra Choshen Mishpat excerpt duplicates material in the full volume. The printed volume boundaries take precedence over filenames. The Even HaEzer 119–178 volume has ID 23. The scan set covers Tur only.

## Printed layout across all four parts of Tur

The reader uses public/edition.json to find the physical volume and page for each siman. It loads the calibrated first volume from classic.json and folios.json and the other volumes from daf-<id>.json. The PDF numbers are local to each volume. The arrow buttons cross volumes in siman order within the selected chelek. Even HaEzer 119 opens on PDF page 31 of volume 23. Yoreh Deah 168 and 169 share the combined passage under 168 in Sefaria. The entry for 304 is on volume 21 page 378.

Run the following commands in TurBrowser with the Python environment and Poppler on PATH. Reuse the current public/texts, public/pages.json and calibrated first volume if the source edition has not changed.

```sh
npm run scan:all
npm run layout:all
npm test
npm run test:edition
node scan-test.mjs
```

The scan job is needed only after changing the scans or recognition code. The layout job checks source and code fingerprints before reusing the per-volume alignments. It uses separate Python processes so each volume has its own chapter numbering, OCR cache and matching index. Set TUR_WORKERS to limit concurrency. If the first volume changes, rebuild its calibrated map with classic/build.sh before the layout job. The browser tests require npm start in a second terminal.

The printed view adjusts word spacing and column widths at fixed type sizes. Below the Tur it widens a commentary only within its own side. Each reflow group must belong to a single work, siman and consecutive word range in one source segment. The edition verifier compares every source interval before and after layout and checks for duplicate words. Automated matching is approximate. For the complete Sefaria text, switch to continuous view.

The layout build runs `classic/recover.py` after automatic alignment. Its reviewed offsets use the current Vilna source editions and one-based PDF pages. Recheck them if the scans or text editions change. It uses the bundled typefaces to measure words, skips previously assigned words and excludes printed summaries and unsupported material. The [recovered pages](http://127.0.0.1:8793/progress.html?view=recovered#index) contain partial passages. On Orach Chayim volume 14, page 551 the scan credits Drisha and the source is indexed as Prisha. Both labels are shown.

`reports/tur-followup.csv` records the original 292-page review. Both gap columns measure the distance from the last Tur baseline to the next wide commentary line or work title. The current check also tests each interval separated by a centered siman heading against the same 115 px limit. Three additional introductory pages in Choshen Mishpat volume 0 (400, 405 and 407) are listed separately in tur-mapping.csv.

[Review gaps](http://127.0.0.1:8793/progress.html?view=gaps#index) or [review mapping flags](http://127.0.0.1:8793/progress.html?view=mapping#index). The reports folder contains tur-spacing.csv (reflows and spacing flags), tur-mapping.csv (weak, missing or disputed placements), tur-coverage.csv (matched and available word counts), and tur-layout-errors.json (browser rendering failures). The scan index lists candidate openings. The reader uses the verified navigation map, which can differ from the candidate positions.

## Calibrated first volume of Tur Orach Chayim 1–127

[Open the first daf](http://127.0.0.1:8793/?layout=printed#0/0/1/75) or the [page review](http://127.0.0.1:8793/review.html). The top arrows change siman. The second pair and keyboard arrows turn physical pages. Each page labels the commentary columns and carries a running reference. The heading detector places the siman label at its printed location, even when the first matched line starts on the next page. Scan-only headings are omitted. Select and copy mapped text, click a superscript for its commentary, or collect a passage from its checkbox. Continuous view gives the complete digital editions, including passages missing from the printed layout.

PDF pages 75–548 of the first Orach Chayim volume cover this run. Pages 1–74 are front matter. A separate section begins on 549. The renderer and PDF output use only the Sefaria snapshot. Unmapped areas remain blank. The edition in the scans differs in wording, abbreviations, and order.

### Rebuild locally

With Poppler on PATH and the text export in public/texts, run the following from TurBrowser. The environment setup is only needed once. The pipeline uses four local workers by default. Set TUR_WORKERS to change the concurrency. No AI service or running database is needed for alignment.

```sh
mkdir -p .cache
python3 -m venv .cache/layout-env
.cache/layout-env/bin/pip install -r classic/requirements.txt
PATH="$PWD/.cache/layout-env/bin:$PATH" sh classic/build.sh
```

The build stages the scan inputs if necessary. Run npm run scans again after replacing the source PDFs. The recognition cache is keyed to the first volume PDF, glyph templates and recognition code. Intermediate images and recognized strings stay in .cache/daf. Only coordinates, word indices and diagnostic counts are exported.

1. classic/ocr.py rasterizes pages with pdftoppm and recognizes local glyphs and line boxes using the labeled templates from classic/read.py. It also processes the trailing section to check the volume boundary.
2. classic/central.py finds likely Tur baselines, joins split central lines, and aligns them in order across simanim with a limited set of candidate word boundaries. It prints the automatic results even for simanim 1–10. For those ten the final build preserves the earlier calibrated positions in classic/pilot-tur.json.
3. classic/volume.py looks for commentary passages using detected chapter openings and rare letter sequences. classic/map.py scores neighboring lines, recovers gaps, removes duplicate words and rejects overlapping placements.
4. classic/headings.py recognizes chapter positions and commentary bands. The matched work determines which Sefaria title is shown. classic/report.py exports public/folios.json, public/classic.json, public/review.html and three CSV files. reports/pages.csv gives priorities and reasons, reports/coverage.csv compares mapped and available words by work and siman, and reports/gaps.csv gives one-based inclusive word and segment ranges within each work and siman. The nearby page is an estimate. An unmatched passage may be absent from the printed edition. The HTML report explains the thresholds.
5. verify.mjs checks bounds, overlaps, source ranges, duplicate words and every chapter opening. Run npm test with the local server running to exercise the reader and report in Chrome.

Each classic.json row stores the left edge, vertical center, right edge, letter height, siman, work index and zero-based segment/start/end triples with an exclusive end. The reference raster is 1,838 × 2,600. Work indices follow Tur, Beit Yosef, Bach, Prisha, Drisha and Darkhei Moshe. For shared pages, turning a page selects the latest siman beginning there. Selecting a chapter directly keeps the requested siman.

The volume boundaries, approximate chapter locations, glyphs and geometry are specific to the first volume. Check them before applying this pipeline to a different volume or a new Sefaria edition.

### All-volume recognition

Run `npm run scan:all` with the same Python environment as above. This runs local OCR on the 23 nonduplicate PDFs (including front matter), records per-page checkpoints in .cache/volumes and writes reports/scan-status.json. Completed pages are reused on a rerun unless the PDF or recognition code changed. This batch uses six processes by default. Set TUR_WORKERS to adjust. [Local progress](http://127.0.0.1:8793/progress.html) refreshes while the job runs.

The indexer looks for printed siman headings in order and checks the vicinity for distinctive Hebrew character sequences in the Sefaria export. The resulting scan-openings.csv lists candidate positions and review reasons. scan-review.csv lists sparse or weakly matched pages in the estimated body of each volume. Front matter, supplements and tables can have little text in common with the Sefaria edition. A candidate opening does not establish line-level alignment. Keep the full recognition cache private. The reader uses only Sefaria text, navigation references and layout coordinates.

Run `node scan-test.mjs` with the server running to verify the opening index, progress filters and chapter navigation. The complete local status includes private cache paths. Only counts, page positions and review flags are published in public/progress.json and public/scan-index.json.
