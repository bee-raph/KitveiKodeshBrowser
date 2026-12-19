# Vilna layout database

The static reader uses `public/alignment.js` for live matching. Run `npm run build` to export the current database into plain JSON files, one per amud. Each asset stores geometry, classification scores, fragment identifiers and endpoint fingerprints. See [the reader documentation](README.md#how-the-browser-builds-a-page) for runtime alignment.

The offline build reads the local PDFs and writes one SQLite file at `layouts/vilna.sqlite3`. It makes no network requests. The database contains measured line geometry and lookup keys for printed endpoints. Sefaria passage text, word ranges, commentary assignments and page rendering stay out of the build.

## Build locally

Run these commands in a virtual environment from the ShassBrowser folder.

```sh
python -m pip install -r requirements-layout.txt
python utils/vilna_pdf.py
python utils/scan_layout.py "Nedarim 2a"
python utils/scan_all.py --jobs 4
```

The inventory command lists the volumes. Use Hebrew Tesseract for pages without usable embedded Hebrew text. On macOS install it with `brew install tesseract tesseract-lang` and verify that `tesseract --list-langs` includes `heb`. If you have a separate folder containing `heb.traineddata`, set `TESSDATA_PREFIX` to that folder. Both extraction commands accept `--ocr` to ignore the PDF text layer and `--db PATH` to select another database.

The default folder is `../גמרא 2`. The supplied `volumes.json` maps 5,350 amudim in 20 volumes and uses the subfolder `corrected/` for Berakhot, Yevamot and Niddah. The corrected copies include Berakhot 8a, 8b, 24a, 24b and Niddah 49a. Yevamot 89b through 122b were replaced in place in the corrected copy, preserving the original physical numbering. Berakhot and Niddah have changed page numbers. To use another location, pass `--root "/path/to/folder" --map volumes.json`.

For a single physical page, use `python utils/scan_layout.py Nedarim.2a --pdf "/path/to/volume.pdf" --pdf-page 14`. Physical PDF page numbers start at 1. Each map entry gives a consecutive range of amudim and the physical page of the first amud.

## Resuming a build

```sh
python utils/scan_all.py --start Nedarim.2a --end Nedarim.91b --limit 10
python utils/scan_all.py --jobs 4
```

The range is inclusive in catalog order. The limit counts new attempts. Workers process PDFs independently and one process commits each amud in a transaction. Interrupting a run leaves completed pages usable. Repeat the command to resume. The batch skips unchanged pages when the source metadata, extraction version, OCR option and line count agree. Use `--force` to replace the selected pages. Failures go to stderr and produce a nonzero exit code. A failed replacement leaves the previous version intact.

## Data model

* `pages` has a unique reference, source filename, physical page, width, height, source metadata, extraction method and counts. Methods are `native`, `embedded-ocr` and `raster`.
* `lines` is keyed by `(page_id, seq)`. Rectangles use `x0, y0, x1, y1` in PDF points from the displayed page's upper-left corner. The first Hebrew word is at the right. Extraction order is geometric and can interleave columns. This table includes headers, marginalia and fragments.
* Baseline, font and font size describe the dominant run. Hidden OCR typography is an estimate. Raster lines have null typography fields. Clip to the page bounds when rendering because an OCR box can slightly exceed the page.
* `first_key` and `last_key` are 12-byte BLAKE2b hashes of the first and last recognizable Hebrew words after normalization by `api.clean`. Absent endpoints are null. These hashes support equality checks. They do not provide secrecy or fuzzy spelling matching.
* `keyed_count` counts lines with keys. It does not measure recognition accuracy or indicate that an endpoint pair matches a Sefaria passage.

## Reading one amud

```python
from layout_db import read_page

page = read_page("Berakhot 8a")
if page:
    print(page["width"], page["height"], len(page["lines"]))
```

The read-only helper uses a consistent SQLite snapshot. At request time, the caller can compute `fingerprint(clean(word))` for each word of the current Sefaria edition, locate candidate endpoints, resolve repeated pairs with adjacent lines and fit the intervening text to the rectangles. A printed abbreviation can correspond to several words inside the line. Re-export the JSON after updating the database.

## Inspect coverage

```sh
sqlite3 layouts/vilna.sqlite3 'PRAGMA integrity_check; PRAGMA foreign_key_check;'
sqlite3 layouts/vilna.sqlite3 'SELECT method,count(*),sum(line_count),sum(keyed_count) FROM pages GROUP BY method;'
```

## Refining coordinates against visible ink

Extractor version 6 renders the visible PDF at 216 dpi. Within each existing rectangle's neighborhood it estimates horizontal bands of ink, adjusts the top and bottom to follow a single band and looks for nearby endpoints. Horizontal movement is limited to two PDF points per edge. A second pass recovers unclaimed strokes. Uncertain rectangles keep their original placement, clipped to the displayed page. A page falls back to its original boxes if coverage drops by over 0.5 percentage points or double coverage increases by over 1.5 points on the 216 dpi image.

The refinement preserves the original line sequence, font metadata and endpoint hashes. It does not infer missing lines, merge fragments, or rerun OCR. The baseline moves with the center of the box when the band is identified. Both extraction commands apply this step automatically.

To migrate a version 5 file, write a separate candidate. The migration resumes from completed batches in an existing candidate file. Use a new output path for a different source or a fresh run.

```sh
python utils/refine_layout.py --source layouts/vilna-before-ink.sqlite3 --out layouts/vilna-candidate.sqlite3 --jobs 6
```

The audit requires Poppler's `pdftoppm`. It renders at 288 dpi and checks the same printed pages before and after the change. Set the same seed and count for both reports. Open the newer report's `index.html` to switch between old and new overlays, or inspect `comparison.csv`.

```sh
python utils/audit_layout.py --db layouts/vilna-before-ink.sqlite3 --out layouts/audit40
python utils/audit_layout.py --db layouts/vilna.sqlite3 --out layouts/audit40-refined --before layouts/audit40
```

Vertical alignment measures the proportion of observed ink bands in 24-point strips whose centers fall within two points of a stored rectangle center in the same strip. This includes marginal notes and headings. The median vertical error only includes pairs matched within four points. Ink coverage is the fraction of dark pixels inside the union of all rectangles. Neither measure establishes word recognition or commentary attribution.

## Reconstructing lines and columns

`utils/reconstruct.py` writes a **separate candidate** at `layouts/reconstruction/candidate.sqlite3`. It copies the reference database so that the measured fragments and endpoint keys remain available. The default processes 100 reproducibly sampled pages. Use the following commands for the 100-page sample, the additional 40 pages, and an interactive comparison for either set.

```sh
r=layouts/reconstruction
python utils/reconstruct.py --refs "$r/sample.json" "$r/validation.json"
for s in sample validation; do
  python utils/audit_layout.py --refs "$r/$s.json" --out "$r/$s-before"
  python utils/audit_layout.py --db "$r/candidate.sqlite3" --printed --refs "$r/$s.json" --before "$r/$s-before" --out "$r/$s-after"
done
```

Open `index.html` in either output folder ending in `-after`. The גבולות טורים checkbox colors the column spans on the new view. Use the version selector to inspect the old rectangles. The table always shows the newer scores. The source sample uses Python random seed 61709 on references in sorted order. The validation draw uses seed 86013 after excluding that sample and the two earlier 40-page audits. Each JSON list contains page names only.

To process the entire collection into a separate candidate, use `python utils/reconstruct.py --all --jobs 4`. Select a fresh output file with `--out` after a reference database change. The active database and reader are unaffected.

### Candidate schema

* `printed_lines` contains measured rectangles in PDF points. A column ID denotes a local span of rows with stable horizontal extents. It can change as text wraps. Each row records its span's left and right boundaries. Singletons can include headings, symbols or isolated rows.
* `fragment_links` associates reconstructed lines with the original `lines` through overlap. One line may have multiple fragments. A fragment may split across several lines. Links are geometric estimates. A newly detected row can have no corresponding fragment and therefore no known endpoint keys.
* `read_page(ref, candidate_path, printed=True)` reads reconstructed rows and their source sequence numbers. The default returns original rows including keys. References without candidate rows raise a KeyError in printed mode. Text classification and Sefaria matching are separate from both tables.

The algorithm traces bands of ink within changing vertical gutters, then uses the source measurements to recover short fragments and reject false word gaps. It uses no network requests. Test synthetic cases with `python -m unittest discover -s utils`. The audit measures ink and vertical alignment. Real-page split and merge accuracy still requires labeled line boundaries.

## Full collection

The full build adds `printed_lines` and `fragment_links` to the active `layouts/vilna.sqlite3`. The original fragment rows in `lines` are retained. Use `read_page("Nedarim 2a", printed=True)` to request reconstructed geometry. The default call still reads the original measurements. The API uses the reconstructed lines and print roles by default.

The pre-reconstruction backup is `layouts/vilna-before-reconstruction.sqlite3`. That backup predates the Yevamot correction. For a **separate** rebuild use the current measurements and a fresh output path.

```sh
python utils/reconstruct.py --all --jobs 6 --db layouts/vilna.sqlite3 --out layouts/reconstruction/rebuild.sqlite3
python utils/audit_collection.py --db layouts/reconstruction/rebuild.sqlite3 --out layouts/reconstruction/rebuild.csv
```

Replacing an individual page through `utils/scan_layout.py` removes that page's old derived geometry through the foreign keys. Reconstruct it again before requesting its printed lines. Use a fresh output path for each different source revision.

The full audit renders the visible PDF crop at 144 dpi using PyMuPDF. It uses the same image for the before and after measurements. It reports ink coverage, double coverage and local vertical alignment, with percentages pooled by ink pixels or detected strip observations. The 288 dpi Poppler sample reports use a different renderer and resolution. Compare before and after values within the same audit. No audit infers the correct commentary, checks Hebrew recognition, or establishes the exact number of printed lines.

## Yevamot correction and print roles

The corrected Yevamot volume preserves the physical page numbers for 89b through 122b.

Run these commands in the layout environment on a fully reconstructed collection.

```sh
python utils/line_roles.py --check
python utils/line_roles.py
python utils/review_roles.py
python utils/review_roles.py --out layouts/check "Yevamot 121a" "Keritot 18b"
```

The first command checks a geometry classifier against eight held-out page masks. These are manually marked rectangles on a 300 by 400 grid. Each line is scored by its center. Wide reference commentary spans of at least 125 grid units are excluded because the side is ambiguous. The second command retrains on the 25 example pages and writes all estimates to `line_roles` in one transaction. Replacing printed lines cascades to their role records. Rerun classification after reconstruction. Open `layouts/roles/index.html` locally to toggle the scan overlays.

`read_page("Yevamot 121a", printed=True)` includes `role` and `confidence` on classified lines. Values are `gemara` for the main text including Mishnah, `rashi` for the inner slot including Rashbam, `tosafot` for the outer slot, and `other` for remaining material such as headings and marginal notes. These estimates describe print positions. They cannot identify the author or reliably distinguish extra commentaries. The score is a model vote estimate for the broad region, capped at 0.5 on wide commentary. It is uncalibrated. The orange outline marks scores below 0.7. Side assignment depends on amud and proximity, with greater uncertainty at wraps and unusual endings. Use `layouts/reconstruction/roles.csv` to locate pages with few main rows or many review flags. The database stores no Sefaria text. Matching and coloring remain separate reader operations.


## Live alignment

Run `python utils/raster_keys.py` after classification to refresh the additional endpoint fingerprints for raster-only pages. This uses local Hebrew OCR on individual reconstructed lines. It preserves the original fragments.

Run `python utils/opening_frames.py` after rebuilding measurements to locate opening frames. Run `npm run build` to export the layouts and catchword slots. The reader resolves the next words from the neighboring amud at display time.
