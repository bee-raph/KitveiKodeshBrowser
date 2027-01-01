# Checking the desktop layout

Run from the project root. The comparison tools read the same prepared Sefaria texts and geometry as the desktop reader. They do not change text files.

## Scan coverage

Use Python with NumPy and PyMuPDF, Node and the local PDF collection mapped in `volumes.json`. The default collection directory is `../גמרא 2`. The reader itself requires none of these comparison tools.

```sh
PYTHON=python3 bash comparison/coverage.sh
```

The command evaluates the live JavaScript matcher on every amud. The output under `comparison/results/raw/coverage/` includes these files.

| File | What to inspect |
| --- | --- |
| `pages.csv` | Worst density scores and counts of source range issues per amud |
| `flags.csv` | Four or eight consecutive rows with at least 1.6× deviation from typical ink per Hebrew letter. The scan page and vertical coordinates identify the region. Review scores of 5× or more first. |
| `ranges.csv` | Repeated, skipped and wholly unplaced source ranges. Offsets are zero-based and the end is exclusive. |
| `equivalents.csv` | Tosafot gaps or unplaced passages of at least five words that match another printed reference within three amudim. The check preserves Hebrew letters and word boundaries and ignores punctuation and vowel marks. These candidates remain in the totals. |
| `blocks.csv` | Runs of at least four raw scan lines absent from the rendered geometry with at least four distinct word fingerprints from nearby commentary. These can include other notes quoting the same text. |
| `summary.json` | Counts for the density and source range checks |

Density is measured before browser spacing and excludes opening frames, catchwords and outer notes. A line missing from the geometry cannot trigger a density warning. Check the block report separately. It can only detect regions present in the extracted scan lines. Compare suspected omissions with the PDF and both neighboring amudim.

## Printed boundaries

`scripts/print-flow.json` contains per-amud corrections exported into the `flow` field in `public/geometry`. Each numeric column uses the same role index as `VilnaLayout.sections`. A page can use any combination of the following fields.

- `range` specifies the half-open interval of words relative to the start of the prepared column. A negative start borrows from the preceding amud. An end beyond the local length continues into the following amud. Check the matching cut on the other amud whenever this changes.
- `order` handles noncontiguous printed passages. A number selects a local part. An array of five numbers selects the neighbor offset, segment, commentary index, start and end.
- `rows` gives the left edge, right edge, baseline center and height in scan coordinates, in reading order. A joined Hebrew line takes its opening word from the rightmost fragment.
- `weights` gives relative ink widths per line, excluding the opening frame. `balance` increases the cost of deviating from that measured distribution where the edge words alone leave sparse or compressed lines.

Run the checks again after changing text normalization, source ordering or geometry. The layout offsets refer to the prepared text stream. Before counting gaps and repeats, `source-refs.mjs` maps the reordered Tosafot and Rashbam passages back to the original reference and word offset. The range report uses zero-based source segment and comment indices. Add one to each for the Sefaria reference.

For example, on Nazir 33b the final Tosafot begins the comment indexed at 32b:10:1. The first seven words appear on 33b and 34a continues with word eight. The regression test reconciles every Tosafot indexed on 31a through 32b across the seven printed amudim through 34a.

## Desktop rendering

On an Apple Silicon Mac with the desktop build dependencies installed, rebuild the app so its packaged assets match the source tree.

```sh
npm test
npm --prefix desktop/electron run build
AUDIT_MARGINS=1 npm run audit:mac
```

The Electron audit uses isolated profiles and muted windows. It measures the rendered boxes with the margins enabled. See `comparison/results/overlaps.json` and `comparison/results/review.csv`. A complete rendered word sequence only establishes coverage of the selected ranges. The scan check separately identifies ranges that were never selected.

## Reviewed scan regions

[The review table](scan-review.csv) records the 61 original regions, their PDF coordinates and the decision for each one. The detector still checks every region on every run. Its four-point vertical tolerance can flag a whole column when the baselines shift. The two right-hand regions on Pesachim 99a belong to the same supplement as the left-hand region.

For Chullin 131b the Vilna scan shows two Tosafot passages in the upper right. The Sefaria Vilna Edition contains empty groups between [131a and 132a](https://www.sefaria.org/api/v3/texts/Tosafot_on_Chullin.131a-132a?version=hebrew). Recheck this record when refreshing the offline editions. The two missing Tosafot are transcribed from the Vilna scan in `scripts/vilna-transcriptions.json`. The export labels their origin and links them to Gemara 131b:8 and 131b:12. The layout test checks all 16 printed lines.

Column 4 holds a second inner commentary. The manuscript Rashi pages are listed in `scripts/manuscript-pages.json`. Makkot 24a continues with Rabbeinu Gershom indexed on 24a and 24b. Menachot 13a prints the Rashbam supplement indexed on 12a and 12b. The offline export stores this last group in `printedRashbam` with the original references. The printed arrangement can differ from the page used for links.

Sanhedrin 73b ends with the opening 220 words indexed on 74a. The comments מחוי and לא יגלחו indexed on Makkot 21a appear on 21b. The layout tests verify these boundaries and the secondary commentaries.

## Font spacing across the Vilna pages

From ShassBrowser, run `npm start` and then `node comparison/font-check.mjs comparison/results/raw/fonts.jsonl` in a second terminal. Use a new output file for a changed build. The script resumes completed pages when given an existing file. Run `node comparison/check-tosafot.mjs` for the desktop and narrow-screen regression on Berakhot 2a.

The full run uses Chrome at 1230 × 820 with the default commentary faces. It measures rendered centers against the PDF positions for each Gemara font. For adjacent ordinary lines in one column, it subtracts the printed spacing from the displayed spacing. It checks printed intervals from 5 through 17 points, excluding frames, titles and added continuations. A widening is a gain of more than 30 points in line width. The log records differences of at least two points in either direction. The table counts added spaces of at least five points, about half a typical commentary line.

| Gemara font | 1.2.1 gaps | Of these, at widenings | 1.2.2 gaps | Intervals checked in 1.2.2 |
| --- | ---: | ---: | ---: | ---: |
| Vilna | 31 | 13 | 0 | 783,063 |
| Romm | 6,013 | 5,765 | 0 | 783,051 |
| Frank Rühl | 3,586 | 3,424 | 0 | 782,975 |
| Rashi | 275 | 243 | 0 | 782,940 |
| Legacy Rashi | 275 | 243 | 0 | 782,938 |
| Arial | 155 | 129 | 0 | 782,938 |

The 1.2.2 run covered 32,100 renders. The largest measured increase was 4.93 points. No overlap exceeded one horizontal pixel and 15% of the shorter box's height. The source range checks found no missing or reordered indexed words. The PDF ink check used the dark masks from `line-scans.py` within two points of each row center. Three final corrections on Pesachim 111b, Horayot 12a and Chullin 142a were rechecked separately in all six fonts and included in the table.
