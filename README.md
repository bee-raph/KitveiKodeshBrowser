# Kitvei Kodesh Browser · כתבי הקודש

Offline Tanakh and Babylonian Talmud readers for macOS and Windows, with Mikraot Gedolot, Vilna pages, linked commentaries and personal notes.

<div dir="rtl">

תנ״ך במקראות גדולות ותלמוד בבלי בדפוס וילנא, עם מפרשים מקושרים והערות אישיות, גם ללא חיבור לאינטרנט.

</div>

## Downloads · הורדות

| Reader | macOS · Apple Silicon and Intel | Windows · x64 |
| --- | --- | --- |
| **Tanakh · מקראות גדולות** | [Download Tanakh for Mac](https://github.com/bee-raph/KitveiKodeshBrowser/releases/latest/download/MikraotGedolot-macOS-universal.zip) | [Download Tanakh for Windows](https://github.com/bee-raph/KitveiKodeshBrowser/releases/latest/download/MikraotGedolot-Windows-x64.zip) |
| **Shass · תלמוד בבלי** | [Download Shass for Mac](https://github.com/bee-raph/KitveiKodeshBrowser/releases/latest/download/ShassBrowser-macOS-universal.zip) | [Download Shass for Windows](https://github.com/bee-raph/KitveiKodeshBrowser/releases/latest/download/ShassBrowser-Windows-x64.zip) |

[Release notes](https://github.com/bee-raph/KitveiKodeshBrowser/releases/latest) · [SHA-256 checksums](https://github.com/bee-raph/KitveiKodeshBrowser/releases/latest/download/SHA256SUMS.txt) · [Previous versions](https://github.com/bee-raph/KitveiKodeshBrowser/releases)

Each download contains a standalone app, its texts and fonts. Install either reader or both. Each keeps its own notes and settings on your computer.

- **Mac** — Unzip and drag the app to Applications. The apps are ad-hoc signed and have not been notarized by Apple. If macOS blocks a trusted download, see the [first-launch instructions](ShassBrowser/README.md#mac-first-launch).
- **Windows** — Extract the entire ZIP. Open `MikraotGedolot.exe` or `ShassBrowser.exe` inside its folder. Keep the accompanying files together. The portable apps are unsigned.

<div dir="rtl">

בחרו יישום ומערכת הפעלה בטבלה וחלצו את קובץ ה־ZIP במלואו. ב־Mac גררו את היישום לתיקיית היישומים. ב־Windows הפעילו את קובץ ה־EXE מתוך התיקייה שחילצתם. ההערות וההגדרות נשמרות במחשב בנפרד לכל יישום.

</div>

## Tanakh · מקראות גדולות

Read all 24 books on a double-page spread. The biblical text anchors the right page, with Rashi below. Select a verse to highlight its commentaries across both pages. Jump to a book, chapter, verse, parasha or haftarah, including special Shabbatot and festivals.

Choose up to ten commentaries and translations, including Rashi. English, French and German are available offline. The optional Spanish translation and external Sefaria links require internet access. Haftarah coverage varies by custom. [Reading sources and coverage](MikraotGedolot/READINGS.md) · [Tanakh guide](MikraotGedolot/README.md)

<div dir="rtl">

כל כ״ד ספרי התנ״ך בתצוגת כפולה, עם המקרא מימין ורש״י מתחתיו. לחיצה על פסוק מסמנת את הפירושים המתאימים. אפשר לנווט לפי ספר, פרק ופסוק או לפי פרשה והפטרה, כולל שבתות מיוחדות ומועדים.

</div>

![Genesis with Rashi, Onkelos and the classical commentaries](MikraotGedolot/docs/genesis.png)

## Shass · תלמוד בבלי

Study 5,350 amudim of the Babylonian Talmud in the Vilna layout. Select a passage in the Gemara to follow the linked Rashi and Tosafot. Open the marginal references, read cited verses in full and save notes for each amud. [Shass guide in English and Hebrew](ShassBrowser/README.md) · [Layout documentation](ShassBrowser/LAYOUTS.md)

<div dir="rtl">

כל התלמוד הבבלי בדפוס וילנא. לחיצה על קטע בגמרא מסמנת את רש״י ותוספות המתאימים. אפשר לעיין במראי המקום שבשולי הדף, לקרוא פסוקים במלואם ולשמור הערות לכל עמוד.

</div>

![Pesachim 2a with linked Gemara, Rashi and Tosafot](ShassBrowser/docs/screenshots/pesachim-2a.png)

## Running from source

Use Node.js 22.13 or newer. Both readers include the prepared texts and can run without a database. Skip the optional Shass layout database when cloning unless you plan to rebuild the layout.

```sh
GIT_LFS_SKIP_SMUDGE=1 git clone https://github.com/bee-raph/KitveiKodeshBrowser.git
cd KitveiKodeshBrowser
npm --prefix MikraotGedolot ci --ignore-scripts
npm --prefix ShassBrowser ci --ignore-scripts
npm --prefix MikraotGedolot test
npm --prefix ShassBrowser test
```

| App | Start command | Local address |
| --- | --- | --- |
| Tanakh | `npm --prefix MikraotGedolot start` | [Open Tanakh](http://127.0.0.1:8791/) |
| Shass | `npm --prefix ShassBrowser start` | [Open Shass](http://127.0.0.1:8790/) |

The app directories contain independent package manifests, tests, desktop launchers and documentation. See the individual guides for data sources, licensing, font notices and optional regeneration steps. The raw Sefaria database and source PDFs are excluded.

## Publishing a release

The [desktop workflow](.github/workflows/desktop.yml) tests both apps on pushes and pull requests to `main`. To publish, the repository owner runs **Actions → Desktop CI and releases → Run workflow** on `main` with a new version such as `0.4.0`. It builds and checks all four ZIPs before publishing one release. The download links above follow the latest release.

To build locally on macOS, install Xcode command-line tools and librsvg, run the dependency commands above, then run the following from the repository root.

```sh
npm --prefix ShassBrowser/desktop/electron ci --ignore-scripts
bash scripts/package-desktop.sh
cd release
shasum -a 256 -c SHA256SUMS.txt
```
