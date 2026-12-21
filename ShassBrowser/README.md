# ShassBrowser

[English](#english) · [עברית](#hebrew)

[![Download macOS · Intel + Apple Silicon](docs/download-mac.svg)](https://github.com/bee-raph/KitveiKodeshBrowser/releases/latest/download/ShassBrowser-macOS-universal.zip) [![Download Windows · 64-bit · Portable ZIP](docs/download-windows.svg)](https://github.com/bee-raph/KitveiKodeshBrowser/releases/latest/download/ShassBrowser-Windows-x64.zip)

[Opening the app on macOS](#mac-first-launch) · [פתיחה ראשונה ב־Mac](#mac-first-launch-he)

<a name="english"></a>

## English

[Installation and signing details](DESKTOP.md#build-and-test) · [All releases](https://github.com/bee-raph/KitveiKodeshBrowser/releases) · [עברית](#hebrew)

**ShassBrowser is a complete offline app for learning the Babylonian Talmud.** The macOS and Windows apps include all 5,350 amudim, Hebrew texts, commentaries, source links, fonts and Vilna page layouts. Everything is available from the first launch, even in airplane mode. No account, server or additional download is required.

Use ShassBrowser as a daily limud companion. Follow a sugya from the Gemara to Rashi and Tosafot, check references in the margins, and keep questions and chiddushim alongside each amud. Highlighting, copying, saving notes and exporting PDFs all work offline. Only opening an external page on [Sefaria](https://www.sefaria.org/) requires an internet connection.

![Pesachim 2a with the selected passage in yellow, Rashi in green and Tosafot in blue](docs/screenshots/pesachim-2a.png)

*Pesachim 2a. Select a passage to see its Rashi and Tosafot in place on the daf.*

<a name="mac-first-launch"></a>

### Opening ShassBrowser on macOS for the first time

ShassBrowser has not been notarized by Apple. If macOS says it cannot verify the developer or check the app for malicious software, follow these steps only if you trust the copy you downloaded from [our GitHub releases](https://github.com/bee-raph/KitveiKodeshBrowser/releases).

1. Extract the ZIP, move `ShassBrowser.app` to **Applications** and double-click it.
2. If macOS blocks the launch, dismiss the alert and open **System Settings → Privacy & Security**.
3. Scroll down to **Security** and click **Open Anyway** next to ShassBrowser if the button appears.
4. Confirm with **Open**. You can then launch this copy normally.

If macOS says the app is damaged or will harm your Mac, stop and [check Apple’s guidance](https://support.apple.com/en-us/102445).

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

The [desktop workflow](../.github/workflows/desktop.yml) runs tests on pull requests to `main` and pushes to `main`. Publishing is manual. See [release instructions and access settings](DESKTOP.md#publish-on-github).

## Run locally

From the `ShassBrowser/` directory, use Node.js 22.13 or newer to start a static preview.

```sh
npm ci
npm start
```

Open [Berakhot 2a](http://127.0.0.1:8790/?daf=Berakhot.2a) or [Sukkah 2a](http://127.0.0.1:8790/?daf=Sukkah.2a). Press Ctrl+C to stop the preview.

For direct use from disk, open `public/index.html` in a browser that supports folder selection. When prompted, select the entire `public` folder. The reader reads the JSON files locally. Hosted readers load them automatically.

## Language and source sheets

Use the toolbar to switch between עברית and English. Hebrew is the default and the choice is saved. The study panel appears on the right on wide screens.

Click **+** to start a sheet or open **Source sheets** to continue one from Mikraot Gedolot. Check a passage in the daf, the panel or the commentary popup. Each selection includes the complete text and reference. **Finish** hides the checkboxes. Use the sheet list to edit, reorder, delete, preview, print or export to PDF. [See the full walkthrough](../README.md#from-genesis-to-berakhot-on-one-sheet).

![Selecting a Gemara passage](docs/screenshots/sheet-select.png)
![Preview of a mixed Tanakh and Talmud sheet](docs/screenshots/sheet-preview.png)

## Study a page

Choose **דף יומי** to open today’s first side, or use the calendar icon to choose a date from September 11, 1923 onward. The calculation uses the local civil date and works offline. Shekalim, Kinnim and Middot are outside this edition. The calendar identifies those dates and offers the next available daf.

![Daf Yomi date selector](docs/screenshots/daf-yomi.png)

Select a tractate, daf and amud. Copy the page URL to share your place.

| Action | Result |
| --- | --- |
| Click a Gemara passage | Highlight it in yellow and show the linked commentaries. |
| Click a commentary | Highlight the Gemara passage it explains. |
| Press **←** or **→** | Move to the next or previous Gemara passage on the current amud, respectively. |
| Select words and copy | Copy the selection in reading order. With no selection, Cmd+C or Ctrl+C copies the active passage. |
| Right-click a passage | Open **מפרשים על הקטע** offline, copy the passage, or follow the external Sefaria link. |
| Open **הערות** | Edit a Markdown note for the current amud. |
| Open **מפרשים בשולי הדף** | Enable individual margins or read all sources for this amud. |
| Double-click Gemara, Rashi or Tosafot | Zoom to the passage. Double-click it again to restore the previous view. |
| Press **Esc** | Close the menu, restore the previous zoom or clear the selection. |
| Choose **PDF** | Save a single A4 amud in Electron. In the browser, choose a printer or Save as PDF in the print dialog. |

Use **גופנים וצבעים** to customize fonts and colors for Gemara, Rashi and Tosafot. **הצגת ניקוד** toggles vowel marks, which are hidden by default. Collapse the study panel to give the page more room.

**מראה הדף** selects the original paper, sepia, old book, newsprint or black and white. The PDF keeps the paper style and current highlights. It includes the amud without navigation or the study panel.

**הנפשה במעבר עמוד** controls the page turn. Uncheck **רשרוש דפדוף** to silence the paper sound while keeping motion enabled. The sound is generated locally. The reader respects the system preference for reduced motion.

## Offline commentary library

Click **מפרשים** in the study panel heading or right-click a line and choose **מפרשים על הקטע**. Switch between the selected passage, the whole amud, and **כל הספרייה**. The full library includes 73 classical collections, including works with no direct Gemara links. Filter by author in Hebrew or English, star favorites, and use **א−** and **א+** to adjust the popup independently. Choose **לחיבור המלא** to continue reading a work. In library view, use the tractate and section menus to navigate.

A passage may have no links in the available edition. The amud view also offers material identified by folio. Indirect references via the Rif, Rosh or HaMaor have their own label. The app loads the local index and text slices on demand. The separate Sefaria link requires a connection.

![Rashba on Nedarim 55a in the page view](docs/screenshots/mefarshim.png)

![The full library with a favorite and section picker](docs/screenshots/mefarshim-library.png)

## A notebook for each amud

Open **הערות** in the horizontal panel below the page. It starts collapsed and works even when the study sidebar is hidden. The panel title shows which amud you are writing about. Berakhot 2a and 2b each have their own note. Drag the grip at the top of the panel up or down to resize it. The reader remembers the height.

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

Full verses retain their nikkud even when Gemara vowels are off.

![The full Hebrew verses linked to Pesachim 2a, with controls to return to the relevant Gemara passage](docs/screenshots/pesachim-verses.png)

Raised letters link to עין משפט נר מצוה, letters with a parenthesis to מסורת הש״ס, and numbers to full biblical verses. Select a sign to see the matching references. Identical signs can represent several sources in a group. Source lists also link back to the corresponding words in the Gemara. Signs are separate from the text and stay out of copied passages.

The reader distinguishes marks checked by hand from those recovered by matching scan text around a small glyph. Where only a Sefaria link is available, the sign is reconstructed at the beginning of the segment. Verse numbers use matching quotation text. Hover or open a sign for its origin. The reconstructed numbering may differ from Vilna. Continuous רבנו חננאל text retains passage links.

Highlighting is on by default. Uncheck **הדגשת קטעים ומקורות** to remove colored highlighting while keeping the navigation, copy and reference actions available.

The [Pesachim 2a data](public/margins/Pesachim_2a.json) shows the scan measurements, links and source text. רבנו חננאל uses the Vilna Edition. The reader highlights directly linked segments and marks inferred matches from distinctive opening phrases. מסורת הש״ס and עין משפט נר מצוה use structured references. פסוקים מלאים displays Hebrew verses directly in the margin, with the reference after each passage. Numbered quotations come first. Scroll within the column for more verses or click the heading to read and copy them in a larger window. The margin references are reconstructed from Sefaria links and may differ from those in the Vilna edition.

To regenerate the margin files, first import the Sefaria snapshot below. Use the original PDF collection configured in `utils/vilna_pdf.py`, install `requirements-layout.txt` in your Python environment and run `npm run margins`. This build step caches Sefaria’s book index for Hebrew labels. The reader itself needs only the generated JSON and JavaScript.

## How the browser builds a page

Each layout is a readable file such as [Sukkah 2a](public/geometry/Sukkah_2a.json). Line coordinates are measured in PDF points. The `role` field identifies the predicted column. The hexadecimal `firstKey`, `lastKey` and `extraKeys` values are word fingerprints used for matching. The reader parses the files as JSON and never executes their contents.

The reader loads the selected amud’s plain JSON layout from `public/geometry` alongside the [matching text and links](public/texts/Sukkah_2a.json) from `public/texts`. A Web Worker matches words to measured lines using word fingerprints, line widths and commentary blocks. The browser then fits the text to the available space and links each passage to its commentaries.

When needed, the reader also loads neighboring text to resolve continuations. Where the layout identifies a catchword, the reader previews the next amud’s opening word for that column. A Hebrew notice flags weak matches or approximate layouts. Some passages may appear only in the study panel.

## Offline texts and links

Two missing Tosafot on Chullin 131b and one on Makkot 9b were transcribed from the printed Vilna page. The reader labels them separately and links to the corresponding Gemara on Sefaria. The offline export keeps the [transcription](scripts/vilna-transcriptions.json) with the page.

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

### Rebuild the offline commentary library

The release includes prebuilt data in `public/mefarshim/`. To rebuild, install the locked dependencies in the sibling MikraotGedolot project and use the same Sefaria dump as `scripts/import-sefaria.sh`. Run from ShassBrowser with Python 3.10+ and Node.js.

```sh
scratch=$(mktemp -d)
node scripts/mefarshim-extract.cjs .sefaria/dump/sefaria "$scratch"
python3 scripts/mefarshim.py "$scratch"
node --test test/mefarshim.test.mjs
```

The title and edition selections live in `scripts/mefarshim.json`. The builder fills only entirely empty folios from alternate Hebrew editions, records their provenance, and skips links without a matching text address. Check the unresolved counts before publishing. The compressed files include a catalog, an index per tractate, and independently readable text slices.

## JavaScript development

Run `npm test` to check all 5,350 layouts and exercise the matcher offline. Set `GIT_LFS_SKIP_SMUDGE=1` when cloning to skip the optional layout database.

Only rebuild the static assets when the layout measurements, fonts or exporter change. The Node.js exporter reads the source measurements locally. With Git LFS installed, run the following from the repository root.

```sh
git lfs pull --include="ShassBrowser/layouts/vilna.sqlite3"
npm ci
npm run build
npm test
```

Set `SHASS_DB` to use a different measurements file. Commit regenerated assets with the changes that produced them.

---

<a name="hebrew"></a>

<div dir="rtl" lang="he">

## עברית

[התקנה וחתימה דיגיטלית](DESKTOP.md#build-and-test) · [כל הגרסאות להורדה](https://github.com/bee-raph/KitveiKodeshBrowser/releases) · [English](#english)

**כל התלמוד הבבלי במחשב, גם בלי חיבור לאינטרנט.** גרסאות ShassBrowser למחשבי Mac ו־Windows כוללות את כל 5,350 עמודי הש״ס, עם הטקסטים בעברית ובארמית, המפרשים, הקישורים למקורות, הגופנים ושחזור צורת דף וילנא. הכול זמין כבר בהפעלה הראשונה, אפילו במצב טיסה. אין צורך בחשבון, בשרת או בהורדה נוספת.

אפשר לעקוב אחר מהלך הסוגיה מהגמרא לרש״י ולתוספות, לעיין במקורות שבשולי הדף ולשמור שאלות וחידושים לצד כל עמוד. ההדגשה, ההעתקה, שמירת ההערות והייצוא לקובץ PDF פועלים גם ללא אינטרנט. רק פתיחת דף חיצוני באתר [ספריא](https://www.sefaria.org/) דורשת חיבור לרשת.

![פסחים ב ע״א עם קטע נבחר בצהוב, רש״י בירוק ותוספות בכחול](docs/screenshots/pesachim-2a.png)

*פסחים ב ע״א. בחירת קטע בגמרא מדגישה את רש״י ותוספות במקומם על הדף.*

<a name="mac-first-launch-he"></a>

### פתיחה ראשונה של ShassBrowser ב־Mac

גרסת ShassBrowser טרם עברה את תהליך האימות של Apple. אם מופיעה הודעה שלפיה אין אפשרות לאמת את זהות המפתח או לבדוק אם היישום מכיל תוכנה זדונית, בצעו את השלבים הבאים רק אם אתם סומכים על העותק שהורדתם מ[עמוד הגרסאות שלנו ב־GitHub](https://github.com/bee-raph/KitveiKodeshBrowser/releases).

1. חלצו את קובץ ה־ZIP, העבירו את `ShassBrowser.app` לתיקייה **יישומים** ולחצו עליו פעמיים.
2. אם המערכת חוסמת את הפתיחה, סגרו את ההתראה, פתחו את **הגדרות המערכת** ובחרו **פרטיות ואבטחה**.
3. גללו מטה אל **אבטחה** ולחצו על **פתח בכל זאת** (Open Anyway) ליד ShassBrowser, אם הכפתור מופיע.
4. לחצו על **פתח** לאישור. מעתה תוכלו לפתוח את העותק הזה כרגיל.

אם המערכת מודיעה שהיישום פגום או עלול להזיק למחשב, עצרו ועיינו ב[הנחיות של Apple](https://support.apple.com/he-il/102445).

## סדר לימוד קצר לדוגמה

1. פתחו את **ברכות ב ע״א** ובחרו קטע בגמרא. הפירושים הקשורים אליו יודגשו. לחצו על החץ שמאלה **←** כדי להתקדם לקטע הבא, או על החץ ימינה **→** כדי לחזור לקטע הקודם.
2. לחצו על האות העילית **א** ליד המילה **משעה** כדי לעיין במקורות ההלכתיים של קריאת שמע. אפשר גם ללחוץ על כותרת בשולי הדף כדי לראות את כל המקורות באותו מדור.
3. העתיקו שורה, פתחו את **הערות** מתחת לעמוד והדביקו אותה כציטוט. הוסיפו שאלה לחברותא. כשתחזרו על הסוגיה, פתחו את החלונית כדי להמשיך מהמקום שבו עצרתם.
4. שמרו את העמוד כקובץ PDF כדי לשתף אותו עם ההדגשות. ההערות נשארות פרטיות אלא אם תבחרו לשתף בנפרד את קובץ ה־Markdown שלהן.

גרסת שולחן העבודה וגרסת הדפדפן משתמשות באותו יישום קריאה הכתוב ב־JavaScript ובאותו שחזור של צורת דף וילנא. התיקייה `public/` מכילה את היישום המלא ועותק מקומי של הטקסטים והקישורים מ[ספריא](https://www.sefaria.org/). לשימוש בדפדפן ללא חיבור לרשת, הורידו את התיקייה כולה ופעלו לפי ההוראות בסעיף [הפעלה מקומית](#local-he). כשמשתמשים באתר המופעל על שרת, הדפדפן טוען את הקבצים של כל עמוד בעת המעבר אליו.

## בניית היישום למחשב

| מערכת הפעלה | פקודה |
| --- | --- |
| גרסה אוניברסלית של macOS למחשבי Intel ו־Apple Silicon | `npm run package:mac:universal` |
| גרסת macOS למחשבי Apple Silicon | `npm run package:mac` |
| Windows ב־64 סיביות (x64) | `npm run package:windows` |

ב[מדריך ההתקנה והאריזה](DESKTOP.md) מפורטים הכלים הדרושים, פרטי החתימה הדיגיטלית ותוצאות הבדיקות. קובצי ההפצה נשמרים בתיקייה `dist/`, שאינה נכללת במעקב של Git.

### פרסום גרסה

[תהליך הבנייה ב־GitHub Actions](../.github/workflows/desktop.yml) מריץ בדיקות בכל בקשת מיזוג לענף `main` ובכל דחיפה ישירה לענף זה. פרסום גרסה מופעל ידנית. ראו [הוראות פרסום והגדרת הרשאות](DESKTOP.md#publish-on-github).

<a name="local-he"></a>

## הפעלה מקומית

להפעלת תצוגה מקדימה מקומית של האתר הסטטי, השתמשו ב־Node.js בגרסה 22.13 ומעלה והריצו את הפקודות הבאות מתיקיית `ShassBrowser/`.

<div dir="ltr">

```sh
npm ci
npm start
```

</div>

פתחו את [ברכות ב ע״א](http://127.0.0.1:8790/?daf=Berakhot.2a) או את [סוכה ב ע״א](http://127.0.0.1:8790/?daf=Sukkah.2a). לעצירת התצוגה המקדימה לחצו על `Ctrl+C` במסוף.

לפתיחה ישירות מהדיסק, פתחו את `public/index.html` בדפדפן התומך בבחירת תיקיות. כשתתבקשו לבחור תיקייה, בחרו את תיקיית `public` כולה. היישום יקרא ממנה את קובצי ה־JSON באופן מקומי. בגרסה המתארחת בשרת הקבצים נטענים אוטומטית.

## לימוד בעמוד

לחצו על **דף יומי** כדי לפתוח את עמוד א׳ של היום או על סמל הלוח לבחירת תאריך אחר. החישוב מבוסס על התאריך המקומי ופועל גם ללא חיבור לרשת. במסכתות שקלים, קינים ומידות שאינן כלולות במהדורה זו, הלוח מציע את הדף הזמין הבא.

בחרו מסכת, דף ועמוד. כדי לשתף את מקום הלימוד, העתיקו את כתובת העמוד מהדפדפן.

| פעולה | תוצאה |
| --- | --- |
| לחיצה על קטע בגמרא | הקטע מודגש בצהוב והפירושים הקשורים אליו מוצגים. |
| לחיצה על פירוש | הקטע בגמרא שהפירוש עוסק בו מודגש. |
| לחיצה על **←** או **→** | החץ שמאלה מעביר לקטע הבא בגמרא באותו עמוד, והחץ ימינה מחזיר לקטע הקודם. |
| בחירת מילים והעתקה | המילים מועתקות לפי סדר הקריאה. אם לא נבחרו מילים, לחיצה על `Cmd+C` או `Ctrl+C` מעתיקה את הקטע הפעיל. |
| לחיצה ימנית על קטע | אפשר להעתיק את הטקסט או לפתוח את המקור בספריא. |
| פתיחת **הערות** | אפשר לערוך הערה בתבנית Markdown המשויכת לעמוד הנוכחי. |
| פתיחת **מפרשים בשולי הדף** | אפשר לבחור אילו מדורים להציג או לעיין בכל המקורות לעמוד. |
| לחיצה כפולה על הגמרא, רש״י או תוספות | התצוגה מתמקדת בקטע ומגדילה אותו. לחיצה כפולה נוספת מחזירה לתצוגה הקודמת. |
| לחיצה על **Esc** | התפריט נסגר, ההגדלה חוזרת למצבה הקודם או שהבחירה מתבטלת, לפי הפעולה האחרונה. |
| בחירה ב־**PDF** | יישום המחשב מבוסס Electron שומר את העמוד בדף A4 יחיד. בדפדפן אפשר לבחור מדפסת או שמירה כקובץ PDF בחלון ההדפסה. |

בחלונית **גופנים וצבעים** אפשר לבחור גופן וצבע לכל אחד משלושת הטקסטים בנפרד – גמרא, רש״י ותוספות. האפשרות **הצגת ניקוד** מציגה או מסתירה את הניקוד, המוסתר כברירת מחדל. קפלו את חלונית הלימוד כדי לפנות מקום נוסף לדף.

בתפריט **מראה הדף** אפשר לבחור בנייר המקורי, בגוון ספיה, במראה של ספר ישן, בנייר עיתון או בשחור־לבן. קובץ ה־PDF שומר על מראה הנייר ועל ההדגשות הנוכחיות. הוא כולל את העמוד ללא סרגל הניווט וחלונית הלימוד.

האפשרות **הנפשה במעבר עמוד** שולטת בתנועת הדפדוף. כדי להשתיק את הצליל ולהשאיר את ההנפשה פעילה, בטלו את הסימון של **רשרוש דפדוף**. היישום מפיק את הצליל במחשב ומתחשב בהעדפת מערכת ההפעלה לצמצום תנועה.

## ספריית מפרשים ללא חיבור לרשת

לחצו על **מפרשים** בכותרת חלונית הלימוד או לחצו בלחצן הימני על שורה ובחרו **מפרשים על הקטע**. אפשר לעבור בין הקטע הנבחר, העמוד כולו ו**כל הספרייה**. בספרייה 73 אוספים, כולל חיבורים שאין להם קישור ישיר לגמרא. חפשו מפרש לפי שמו, סמנו מועדפים בכוכב ושנו את גודל האותיות בחלונית באמצעות **א−** ו**א+**. לחצו על **לחיבור המלא** כדי להמשיך לקרוא ולבחור מסכת וקטע.

כשאין קישור לקטע במהדורה הזמינה, אפשר לעבור לתצוגת העמוד או לעיין בחיבור המלא. קישורים דרך הרי״ף, הרא״ש או המאור מסומנים בנפרד. רק הקישור החיצוני לספריא דורש חיבור לרשת.

![רשב״א על נדרים נה ע״א בתצוגת העמוד](docs/screenshots/mefarshim.png)

![הספרייה המלאה עם בחירת קטע וסימון מועדפים](docs/screenshots/mefarshim-library.png)

## מחברת לכל עמוד

פתחו את **הערות** בחלונית האופקית שמתחת לדף. החלונית מקופלת כברירת מחדל וזמינה גם כשחלונית הלימוד הצדדית מוסתרת. הכותרת מציינת לאיזה עמוד שייכת ההערה. לדוגמה, לברכות ב ע״א ולברכות ב ע״ב יש הערות נפרדות. גררו את הידית שבקצה העליון של החלונית למעלה או למטה כדי לשנות את גובהה. היישום זוכר את הגובה שבחרתם.

![ברכות ב ע״א עם שאלה לחזרה בחלונית ההערות שמתחת לעמוד](docs/screenshots/berakhot-notes.png)

- **איסוף מקורות.** בחרו מילים כדי להעתיק אותן לפי סדר הקריאה, או לחצו על `Cmd+C` או `Ctrl+C` ללא בחירה כדי להעתיק את הקטע הפעיל. סימני ההפניה העיליים אינם נכללים בטקסט המועתק.
- **כתיבה בעברית.** העורך החזותי פועל מימין לשמאל ותומך בכותרות, בכתב מודגש ובכתב נטוי, ברשימות תבליטים, בציטוטים ובביטול הפעולה האחרונה. אפשר לעצב את ההערה בסרגל הכלים בלי להקליד סימני Markdown.
- **חזרה ללימוד.** השינויים נשמרים אוטומטית לאחר הפסקה קצרה בהקלדה, בקיפול החלונית ובמעבר לעמוד אחר. חפשו את ההודעה **נשמר**. השאירו את החלונית פתוחה בזמן הדפדוף כדי לראות את ההערה השמורה לכל עמוד.
- **גיבוי ההערות.** לחצו על **↓** כדי להוריד את ההערה הנוכחית כקובץ Markdown, למשל `Berakhot_2a.md`. אם העורך מדווח על כשל בשמירה, הורידו עותק לפני סגירת היישום.

יישום המחשב שומר קובצי Markdown בקידוד UTF-8 בתיקיית `notes/` שבתוך תיקיית נתוני המשתמש של Electron. גרסת הדפדפן משתמשת באחסון מקומי המשויך לפרופיל הדפדפן הנוכחי ולכתובת האתר. ההערות אינן מסתנכרנות בין מכשירים או בין הדפדפן ליישום המחשב. ייצאו את ההערות מהדפדפן לפני ניקוי נתוני האתר. שיתוף כתובת העמוד או הדפסתו לקובץ PDF אינם כוללים את ההערות.

העורך כלול ביישום ופועל מקומית. לאחר שינוי הקובץ `scripts/notes.js` הריצו `npm run notes`.

## לימוד עם המפרשים והמקורות שבשולי הדף

| מדור | שימוש בלימוד |
| --- | --- |
| רבנו חננאל | קריאת הפירוש לצד הסוגיה בעמודים שבהם הוא זמין. |
| מסורת הש״ס | איתור סוגיות מקבילות ברחבי הש״ס. |
| עין משפט נר מצוה | עיון במקורות ההלכתיים הקשורים לסוגיה. |
| פסוקים מלאים | קריאת הפסוק המצוטט במלואו. |

כל ארבעת המדורים פעילים כברירת מחדל. אפשר להפעיל או להסתיר כל אחד בנפרד דרך **מפרשים בשולי הדף**. לחצו על כותרת מדור כדי לקרוא את הרשימה המלאה, לרבות מקורות שאין להם מקום בשולי הדף המודפס. בחרו הפניה כדי לקרוא את הפסוק או לעבור לקטע הקשור אליו בגמרא. בהדפסה נכלל החלק הגלוי של שולי הדף.

הפסוקים המלאים מוצגים בניקוד גם כשהניקוד בגמרא כבוי.

![הפסוקים המלאים הקשורים לפסחים ב ע״א וכפתורי החזרה לקטע המתאים בגמרא](docs/screenshots/pesachim-verses.png)

אותיות עיליות מפנות לעין משפט נר מצוה, אותיות שלצידן סוגר מפנות למסורת הש״ס, ומספרים מפנים לפסוקי המקרא המלאים. לחצו על סימן כדי לראות את ההפניות המתאימות. אותו סימן יכול להפנות לקבוצה של כמה מקורות. מרשימת המקורות אפשר לחזור למילים המתאימות בגמרא. הסימנים מוצגים בנפרד מהטקסט ואינם מועתקים איתו.

היישום מבחין בין סימנים שנבדקו ידנית לבין סימנים שזוהו לפי התאמת המילים המקיפות אותם בסריקה. כשקיים רק קישור מספריא, היישום משחזר סימן בתחילת הקטע. מיקום מספרי הפסוקים נקבע לפי התאמת לשון הציטוט. רחפו מעל סימן או פתחו אותו כדי לברר כיצד נקבע מיקומו. המספור המשוחזר עשוי להיות שונה מזה שבדפוס וילנא. גם בטקסט הרציף של רבנו חננאל נשמרים הקישורים לקטעי הגמרא.

ההדגשה פעילה כברירת מחדל. בטלו את הסימון של **הדגשת קטעים ומקורות** כדי להסיר את ההדגשות הצבעוניות. הניווט, ההעתקה והגישה למקורות יישארו זמינים.

ב[קובץ הנתונים של פסחים ב ע״א](public/margins/Pesachim_2a.json) אפשר לראות את מדידות הסריקה, הקישורים וטקסט המקורות. פירוש רבנו חננאל מובא לפי מהדורת וילנא. היישום מדגיש קטעים המקושרים ישירות ומציין התאמות משוערות שזוהו לפי לשון פתיחה ייחודית. מסורת הש״ס ועין משפט נר מצוה מבוססים על הפניות מובנות. במדור פסוקים מלאים מופיע נוסח הפסוק בשוליים ומראה המקום אחריו. הציטוטים הממוספרים מופיעים ראשונים. גללו בתוך הטור לקריאת פסוקים נוספים או לחצו על הכותרת כדי לקרוא ולהעתיק אותם בחלון גדול יותר. ההפניות בשוליים משוחזרות על סמך הקישורים בספריא ועשויות להיות שונות מאלה שבדפוס וילנא.

כדי ליצור מחדש את קובצי השוליים, ייבאו תחילה את העותק של מאגר ספריא לפי ההוראות שלהלן. השתמשו באוסף קובצי ה־PDF המקורי המוגדר ב־`utils/vilna_pdf.py`, התקינו בסביבת Python את התלויות המפורטות ב־`requirements-layout.txt` והריצו `npm run margins`. בשלב הבנייה נשמר עותק מקומי של מפתח הספרים של ספריא לצורך הצגת שמות בעברית. להפעלת היישום עצמו דרושים רק קובצי ה־JSON וה־JavaScript שנוצרו.

## כיצד הדפדפן בונה עמוד

הפריסה של כל עמוד נשמרת בקובץ קריא, כדוגמת [סוכה ב ע״א](public/geometry/Sukkah_2a.json). מיקומי השורות נמדדים בנקודות PDF. השדה `role` מציין את הטור שאליו השורה משויכת לפי הזיהוי. הערכים ההקסדצימליים בשדות `firstKey`, `lastKey` ו־`extraKeys` הם טביעות אצבע של מילים המשמשות להתאמה. היישום קורא את הקבצים כנתוני JSON ולעולם אינו מריץ את תוכנם כקוד.

היישום טוען את קובץ הפריסה של העמוד שנבחר מתוך `public/geometry` ואת [הטקסט והקישורים המתאימים](public/texts/Sukkah_2a.json) מתוך `public/texts`. תהליך רקע מסוג Web Worker מתאים את המילים לשורות שנמדדו לפי טביעות האצבע של המילים, רוחבי השורות וגושי הפירוש. לאחר מכן הדפדפן מתאים את הטקסט למקום הפנוי ומקשר כל קטע לפירושיו.

לפי הצורך נטענים גם טקסטים מעמודים סמוכים כדי למקם קטעים הנמשכים מעמוד לעמוד. במקום שבו זוהתה בשולי הטור מילת מעבר, היישום מציג את המילה הראשונה של אותו טור בעמוד הבא. הודעה בעברית מציינת התאמה ברמת ודאות נמוכה או פריסה משוערת. חלק מהקטעים עשויים להופיע רק בחלונית הלימוד.

## טקסטים וקישורים לשימוש ללא חיבור לרשת

שני דיבורים של תוספות בחולין קלא ע״ב ודיבור אחד במכות ט ע״ב שחסרו במאגר הועתקו מדף וילנא המודפס. היישום מסמן אותם בנפרד ומקשר לקטעי הגמרא המתאימים בספריא. בעת הייצוא לשימוש מקומי נשמר [התעתיק](scripts/vilna-transcriptions.json) עם נתוני העמוד.

בכל עמוד נשמרים סדר הקטעים המקורי, מראי המקומות של הפירושים והקישורים. קישורים בין עמודים מופיעים בשני העמודים ואפשר לעבור ביניהם דרך חלונית הלימוד. קישור לטווח נפתח בתחילת הטווח כשהיא זמינה. כאשר אין קישור מפורש לפירוש, היישום נעזר במספור הקטעים. במקומות המתאימים נכללים גם רשב״ם, ר״ן והמפרש. בספריא, התוספות הנדפסים בנזיר לג ע״ב משויכים לקטעים מוקדמים יותר. תהליך הייצוא שומר את ההפניות המקוריות ומעריך היכן נמשך הטקסט לפי קצות השורות שנמדדו.

### יצירה מחדש של קובצי הטקסט

להפעלה בדפדפן אין צורך ב־Docker או ב־MongoDB. אם ברצונכם לבנות מחדש את הקבצים, השתמשו ב־Docker עם מנוע מקומי, ב־Node.js ובמעטפת פקודות תואמת POSIX. הריצו את הפקודות מתיקיית `ShassBrowser/`.

<div dir="ltr">

```sh
./scripts/import-sefaria.sh
npm run texts
docker stop shass-sefaria-mongo
npm test
npm run check:reader
```

</div>

תהליך הייבוא מאמת את סכום הביקורת של הארכיון מול הערך שנקבע מראש ומשחזר רק את האוספים `texts` ו־`links` בתוך מכל Docker המבודד מהרשת. קובצי הביניים נשמרים בתיקייה `.sefaria/` וקובצי מסד הנתונים בכרך Docker בשם `shass-sefaria-data`. שמרו את הארכיון המאומת למקרה שהעותק הזמין להורדה יוחלף. במעבר לעותק חדש עדכנו את סכום הביקורת, את הכמויות הצפויות ואת רשימת המהדורות, ודאו שהמהדורות שנבחרו נכונות ובדקו שוב את חלוקת התוספות בנזיר לג ע״ב. ליצירת קובצי העמודים מחדש מנתונים שכבר חולצו למחשב, הריצו `node scripts/sefaria.mjs`.

## פיתוח ב־JavaScript

הריצו `npm test` כדי לבדוק את הפריסות של כל 5,350 העמודים ואת פעולת מנגנון ההתאמה ללא חיבור לרשת. כדי לדלג על הורדת מסד הנתונים האופציונלי של הפריסות, הגדירו `GIT_LFS_SKIP_SMUDGE=1` בעת שכפול המאגר.

יש לבנות מחדש את הקבצים הסטטיים רק כשמשתנים מדידות הפריסה, הגופנים או כלי הייצוא. כלי הייצוא של Node.js קורא את מדידות המקור מהמחשב. לאחר התקנת Git LFS הריצו את הפקודות הבאות מתיקיית `ShassBrowser/`.

<div dir="ltr">

```sh
git lfs pull --include="ShassBrowser/layouts/vilna.sqlite3"
npm ci
npm run build
npm test
```

</div>

הגדירו את משתנה הסביבה `SHASS_DB` כדי להשתמש בקובץ מדידות אחר. הוסיפו את הקבצים שנוצרו מחדש לאותו קומיט שבו נשמרו השינויים שהובילו ליצירתם.

</div>
