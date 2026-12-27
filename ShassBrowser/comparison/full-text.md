# Vilna scan registration and line review

[Inspect the 132 flagged amudim](results/raw/full/regressions.html) · [All changed lines](results/raw/full/review/index.html) · [Case log](results/regressions.csv) · [All pages](results/full-text.csv) · [Same-row comparison](results/common-rows.csv)

The original reader is local commit `15444f41`. The first experiment is `a1b8b7a8`. The revised reader stays on the experiment branch. Scan images and OCR intermediates are local only. The CSV files contain measurements.

## Entire Shas

We checked 5,350 amudim, including all 31 image-only pages. The latter had no embedded Hebrew layer for projecting breaks. We evaluated 812,715 row slots excluding opening frames. There are 9,989 changed internal boundaries and a corrected commentary order on Avodah Zarah 44a. Together they affect 15,867 rows on 3,218 amudim.

| Revised compared with | Closer to OCR | Equal | Farther |
|---|---:|---:|---:|
| Original reader | 3,191 | 2,157 | 2 |
| First experiment | 1,578 | 3,494 | 278 |

Character edits on the **same 19,025 rows** affected by either experiment totaled 366,708 for the original reader, 322,993 for the first experiment and 283,287 for the revision. That is a 22.7% reduction from the original and 12.3% from the first experiment. These percentages measure distance to OCR on affected rows. They do not establish the share of the entire Shas that matches Vilna exactly. The 278 losses against the first experiment warrant sampling before release. Some changes favored by its OCR score no longer have adequate evidence under the corrected coordinates.

| Revised rows vs original | Closer | Farther | Equal |
|---|---:|---:|---:|
| Gemara | 1,872 | 10 | 14 |
| Inner commentary, usually Rashi | 7,724 | 267 | 237 |
| Tosafot | 5,020 | 158 | 148 |
| Other commentaries | 390 | 10 | 17 |
| Total | 15,006 | 445 | 416 |

On this smaller set, total edit distance fell from 287,748 to 204,327. The first and last word match count against the registered PDF text rose from 1,117,603 to 1,130,958. Extreme ink-density flags fell from 8,468 to 8,389. Both inputs guide the algorithm. Compare those diagnostics only within this run because the reference word assignments have changed.

## What happened to the 132 flags

- Local registration changed which printed words were assigned to the disputed rows on 127 of the 132 pages. The five remaining cases were inspected in wider PDF crops.
- The original 288 dpi OCR check now favors the revision on 63 pages. Another 64 keep the original layout and three tie with changed text placement. Two scores favor the original by one character each. The print confirms the revised starts **לא עירב** on Eruvin 38a and **לא נאה** on Megillah 14b. The OCR missed לא in both places. We kept the printed starts.
- On Eruvin 23a the first experiment pulled סוכת onto the previous row. We restored the start סוכת שומרין. On Keritot 17a we remeasured 66 baselines and corrected 47 centers, including lines cut in half by accumulated drift. On Avodah Zarah 44a we put the two Rashi comments in scan order while retaining source references.
- A separate run used Tesseract's Hebrew fast model at 216 dpi on all 657 affected slots across these pages. It favored the revision on 64 and tied on 68. The original reader, first experiment and revision required 15,665, 15,970 and 13,917 edits respectively. This check uses another configuration of the same OCR engine and the same scans. It is corroboration, not an independent transcription.

## Method and limitations

The hidden text layer can drift by more than half a line. We compare the visible horizontal ink projection with candidate word masks. We use a shift only with at least three nearby matching rows, a clear correlation peak and consistent displacement on the same side of the page. Across the corpus, 73,466 scan rows changed OCR word assignments. Most visible line boxes were already correct. The Keritot box repair is separate.

The offline matcher uses a longest common subsequence algorithm covered by the [MIT notice](../public/third-party-LICENSE.txt). It can recover a contiguous sequence of at least two breaks skipped by the registered fit if the earlier proposal improves registered endpoint matches by at least two and saves at least three character edits per row. It does not use the second OCR as an automatic acceptance test. The printed exceptions and thresholds reflect review of the results, so this is a development comparison.

The browser loads only local word offsets and a digest tied to the source words, baseline cuts and geometry. Stale plans fall back to the live matcher. The 288 dpi check uses Hebrew tessdata_best on grayscale strips. Previously recognized strips with identical coordinates were reused and rescored. A narrow strip can omit a glyph. Character edits ignore whitespace, vowels and punctuation. Scores refer to assigned rows before the browser's optional width rebalancing.

Headless Chrome checked every original and revised page at 1230 × 820, default fonts, after loading catchwords. The last refinement rerendered the 170 affected pages plus neighboring pages with dependent cues. Both builds had zero significant or minor overlaps and zero multiword fragments compressed below half width. The original had one word-range warning on Bava Kamma 119b. The revised reader had zero. A synthetic collision tested row separation. Other viewports, printers and custom fonts remain unverified.

## Reproduce

Run from ShassBrowser with Node dependencies, Chrome, the sibling MikraotGedolot Playwright dependency, PyMuPDF, NumPy, libtesseract and Hebrew tessdata_best in comparison/results/raw/full/best/. The 216 dpi control uses tessdata_fast in the sibling tess/ folder. Use a fresh output directory or archive earlier browser JSONL outputs before rerunning. Resume only with unchanged inputs.

```sh
FROZEN_VILNA=1 bash comparison/run-full-text.sh '../../shass/גמרא 2'
python3 utils/registration_review.py '../../shass/גמרא 2'
node comparison/render-check.mjs baseline
node comparison/render-check.mjs candidate
python3 comparison/full-report.py
python3 utils/test_registration.py
npm test
npm run check:reader
```

FROZEN_VILNA selects the original Bava Kamma 119b footer for comparison. Omit it for future builds. Historical comparisons use the original run's local recheck archive, including the scan readings, geometry, previous.csv, old.js and pre-review plans. With that archive, run the following.

```sh
python3 utils/registration_review.py '../../shass/גמרא 2' --control
python3 comparison/registration-report.py
python3 comparison/common-rows.py
python3 comparison/regression-view.py '../../shass/גמרא 2'
```

The 132-page review is self-contained. The complete line review needs its numbered JS files alongside index.html. Neither is distributed with the app.

## Chapter opening review

[All 313 chapter starts](results/chapter-openings.csv) cover 37 framed tractate openings and 276 inline openings. Each frame was read visually from its PDF and checked against the browser. The review samples up to six body lines on the same amud, stopping earlier at the end of the Gemara column. The 1,788 rows exclude the decorative frames. OCR edit counts include spelling, abbreviations and recognition errors. They cannot establish exact correspondence on their own.

The browser found no overlapping boxes, missing indexed ranges or lines compressed below half width on the 313 pages at 1230 × 820. Scan review led to 69 page repairs. The reader also renders the five abbreviated dates in Megillah 2a with their full source words available on hover.

To repeat from ShassBrowser, archive any previous raw chapters-candidate.jsonl first. Use the local Hebrew OCR model described above.

```sh
node comparison/render-check.mjs candidate --chapters
python3 comparison/chapter-review.py "$PDF_ROOT"
```

The geometry exporter includes scripts/chapter-rows.json. Each repair replaces a span of Gemara lines after the existing print plan. Each line gives left edge, vertical center, right edge, height in PDF points and exclusive end word index. The digest covers the words, breaks and boxes before repair. If they change, the reader skips that repair and the layout test checks for stale measurements.

## All-line horizontal edge audit

The [page results](results/line-edges.csv) compare the reader at local commit `b6e9db39` with the repaired edition. Chrome rendered all 5,350 amudim at 1230 × 820 with default settings. The audit grouped clickable fragments by column, baseline and row number. It covered 812,388 physical lines in the main text and commentaries, including frame and title rows. Catchwords, diagrams and margin rails are separate elements. The collision check includes catchwords and diagrams.

We rendered the mapped PDFs at 3× and measured visible ink with two thresholds. Wider gap searches required additional nearby lines supporting the proposed column edge. A separate Hebrew OCR pass compared the original and proposed crops. Strong column evidence could outweigh noisy OCR, especially in Rashi type. A second PDF rendering at 4× checked each proposed correction at several word gap tolerances. The browser comparison rejected reflow, unexpected geometry and new collisions.

Of 3,090 proposed rows, 14 lacked confirmation and four on Nedarim 25b changed the text distribution. The reader retained 3,072 repaired rows on 2,181 amudim. It extended 3,046 edges and trimmed 91. On those 3,137 accepted edges only, mean absolute distance to the selected 4× ink boundary fell from 17.69 to 0.59 PDF points. This is a check on selected geometry. It does not estimate overall transcription accuracy. The CSV totals these distances by page in `before_pt` and `after_pt`.

The final pass found no overlapping boxes, missing indexed ranges or lines squeezed below half width. Four Rashi lines on unedited Megillah 20a wrapped differently in the initial batch. Fresh isolated runs with and without the corrections reproduced the same original breaks. The CSV marks that page in `rechecked`.

[Weak ink review](results/weak-ink.csv) lists 261 lines where a 3× mask had too little ink. A 6× rescan detected ink on 219 of them. Twelve text rows and 30 headings had no detected ink in the center band. These positions were left unchanged. The fraction measures horizontal ink coverage in the strip. A zero cannot distinguish an inserted heading from a missing or vertically displaced line.

### Reproduction at 2cb14844

Run from ShassBrowser with the same PDF root, Python environment, Hebrew Tesseract model and Chrome setup used for the earlier comparison. Archive previous raw browser JSONL files first. The scan masks and raw page data remain private under `comparison/results/raw/full`. The first compile produces provisional repairs, so complete verification and the second compile before using the result.

```sh
raw=comparison/results/raw/full
node comparison/render-check.mjs candidate --edges --original
python3 comparison/line-scans.py "$PDF_ROOT"
for mode in normal wide spaced; do python3 comparison/edge-proposals.py "$mode"; done
python3 comparison/weak-ink.py "$PDF_ROOT"
python3 comparison/compile-edges.py
python3 comparison/verify-edges.py "$PDF_ROOT"
node comparison/render-check.mjs candidate --edges --edited
python3 comparison/guard-edges.py
python3 comparison/compile-edges.py "$raw/edge-rejected.json"
node comparison/render-check.mjs candidate --edges
RECHECK_AMUD='Megillah 20a' node comparison/render-check.mjs candidate --edges --original
RECHECK_AMUD='Megillah 20a' node comparison/render-check.mjs candidate --edges
python3 comparison/edge-report.py
```

Each entry in `public/line-edges.js` contains the row index, original left, center Y and right, then the two corrected edges. The matcher checks the original coordinates after chapter repairs. The reader uses the original width to preserve wrapping and the corrected width for justification.

## Visual review of the 60 exceptions

The [case log](results/visual-review.csv) records every original position, its PDF page and the decision. Boxes are left, center Y and right in PDF points. A blank replacement means the old row was part of a larger reflow or the title was absent in print. Columns 0, 1 and 2 are Gemara, Rashi and Tosafot.

- Visual inspection supported changing 17 of the 18 rejected lines. On Avodah Zarah 16a the additional ink was a margin label. On Nedarim 25b the four right edges now end at 579.8 points. The page keeps its previous outer extent so resizing the line boxes does not alter wrapping.
- Of the 42 empty positions, 28 were editorial Tosafot labels on Nedarim. The app retains the labels as metadata and leaves the print area blank. Horayot 2b and 5a have printed headings farther left. The other 12 were commentary rows, including false baselines near catchwords and gaps between blocks.
- The Pesachim 47b and Bekhorot 8a scans include the final 10 and 31 words previously shown on the following amud. Bava Kamma 31b prints five Rashi passages (49 words) from 31a after its first comment. The comparison checks the exact transferred text and the remaining text on both pages. Mixed fragments on 31b are read right to left, independently of their source index.

The [full comparison](results/visual-comparison.csv) uses the 5,350 archived browser renders from 2cb14844 as the baseline. The 59 changed pages have 34 fewer body rows and 27 fewer title rows in total, including the restored Hadran on Niddah 31b. The entire edition went from 812,388 to 812,327 rows. Neither run had missing indexed ranges, overlaps, minor collisions or lines compressed below half width at 1230 × 820. Megillah 20a and Yevamot 24b had different wraps during batch rendering. Fresh isolated renders of both versions were identical for each page. The CSV flags both in `rechecked`.

The audit reused PDF masks for identical strips and measured the revised geometry against the same scans. All 218 rows with weak evidence at 3× had visible ink on a 6× PDF render. No empty positions remained by this test. Ink presence alone cannot verify a word or a line break.

### Repeat the comparison

Keep the original raw edge run and its PDF masks from 2cb14844. Archive any prior visual run before capturing a fresh one. The hand-reviewed edges are in `comparison/visual-edges.json`. The geometry sources are `scripts/footer-rows.json` and `scripts/print-flow.json`. Reviewed breaks in `public/print-plans.js` use the same input fingerprints as the automatic plans.

```sh
python3 comparison/compile-edges.py comparison/results/raw/full/edge-rejected.json
node comparison/render-check.mjs candidate --edges --visual
for ref in 'Megillah 20a' 'Yevamot 24b'; do
  RECHECK_AMUD="$ref" node comparison/render-check.mjs candidate --edges --visual --prior
  RECHECK_AMUD="$ref" node comparison/render-check.mjs candidate --edges --visual
done
python3 comparison/visual-report.py "$PDF_ROOT"
npm test
npm run check:reader
```
