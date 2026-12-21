# מקראות גדולות

One offline reader for Torah, Neviim and Ketuvim. The 24 books are presented in 39 navigable parts following the source chapter divisions. The snapshot contains 929 chapters, 23,206 verses and 5,216 reading spreads.

## Reading

Open the packaged MikraotGedolot app, or from `MikraotGedolot/` run `npm start` with Node 22.13 or newer and visit [the reader](http://127.0.0.1:8791/). The browser and desktop app have separate notebooks. External links and the optional Spanish translation require an internet connection.

- Select a book, chapter and verse. The top arrows move between spreads. The keyboard arrows move between verses, left to advance. Browser links such as [Numbers 1:2](http://127.0.0.1:8791/#Numbers.1.2) return to a specific verse.
- Click a verse or comment to highlight the corresponding passages. The compact view shows the opening of each available commentary. On desktop, the reader measures the rendered Hebrew at the current window size and distributes the available height between the biblical text, Rashi and the other commentaries. It can place additional works below Rashi. Each column on the facing page balances separately. Very short passages may still leave some whitespace. Use the arrows next to its heading to read successive pages or focus its text and use Page Up and Page Down. Settings → כל המפרשים בכפולה אחת switches between compact and continuous reading. In continuous mode each side scrolls independently. Narrow screens stack the two panes.
- Double-click a passage to magnify the existing spread around the pointer. Scroll to pan. Double-click again to return. The zoom controls preserve the text layout and each commentary’s current page. Escape restores zoom or clears a selection. Drag across text to select exact words, or click a verse and Shift-click another to select whole verses on the same spread. Shift+Left and Shift+Right also extend the range. Cmd/Ctrl+C and the right-click copy command copy the selection in reading order. With no selection they copy the active passage. Right-click to copy or open the verse in its source work.
- In הגדרות, ניקוד למפרשים (למעט רש״י) controls vowel marks for commentaries and Targum. ניקוד לרש״י controls Rashi separately. Scripture keeps its source vowels and cantillation in supported fonts regardless of these choices.
- הערות opens the rich-text notebook for this spread. Drag its upper grip to resize. Changes autosave. Use ↓ for a Markdown backup. Desktop notes are Markdown files in the app's user data directory under notes. Browser notes live in local storage for this origin.
- PDF prints the full reading range followed by its visible commentaries on as many A4 sheets as needed. Highlights are included. Notes and controls stay private.

## Language and source sheets

Choose English or עברית in the toolbar. Hebrew is the default. With English controls, the right-hand page reference stays in Hebrew and the left-hand reference is in English.

![Vowel settings in the English interface](docs/commentary-vowels.png)

Click **+** to create a sheet. Check a verse or comment, including in the popup, to save its full text and reference. Click **Finish** to hide the checkboxes. Open **Source sheets** to edit, preview or export. [See the illustrated workflow](../README.md#from-genesis-to-berakhot-on-one-sheet).

![New source sheet](docs/sheet-create.png)

## Commentaries and translations

In הגדרות, select up to ten works including Rashi, the Aramaic Targum and any translations. The biblical text is separate. When all ten slots are in use, uncheck a work to make room. Rashi stays enabled. The default Torah selection keeps Onkelos through Ramban and leaves Kli Yakar available in settings. The number of visible sections can be smaller when a commentator has no text on the spread.

### Tanakh mefarshim · מפרשי התנ״ך

In **הגדרות**, choose from 12 additional collections by book. To try חזקוני in Genesis, clear one choice if all ten slots are full. Right-click a verse and choose **מפרשים על הפסוק** or click **מפרשים** above the commentary page to explore 46 more collections offline. Browse by verse, chapter or complete work, search by name and star favorites. Sections without verse links remain available in the library.

בהגדרות אפשר לבחור מתוך 12 אוספים נוספים לעמוד. לחצו על מפרשים כדי לעיין ב־46 אוספים נוספים לפי פסוק, פרק או חיבור. בייצוא ל־PDF נכללים רק המקרא והחיבורים המוצגים בכפולה.

PDF export includes the reading and the works displayed on the spread. Opening the library leaves the PDF unchanged.

| Chizkuni on the facing page | Abarbanel in the offline library |
| --- | --- |
| ![Chizkuni](docs/tanakh-commentaries.png) | ![Abarbanel](docs/tanakh-library.png) |

All four translations under תרגומי המקרא start disabled and follow the current verses. English (JPS 1917), French (Bible du Rabbinat 1899) and German (Zunz 1838) are bundled public-domain editions. Two blank French entries at Joshua 21:36–37 are supplied from the [same Rabbinat edition on Wikisource](https://fr.wikisource.org/wiki/Bible_du_Rabbinat/Josu%C3%A9). Spanish ([Rav Yehuda Ribco, 2026](https://serjudio.com), [CC BY-NC-ND](https://creativecommons.org/licenses/by-nc-nd/4.0/)) loads by chapter via [Sefaria](https://developers.sefaria.org/reference/get-v3-texts) only when selected. The reader sends the book, chapter and edition to Sefaria and keeps that response in memory. Edition metadata is in [the translation catalog](public/translations.json). The importer checks coverage of every verse before exporting.

## Weekly and special readings and fonts

Select **השבוע** for the upcoming Shabbat, including today if it is Saturday. Choose **ארץ ישראל** or **חוץ לארץ**. Both choices are shown even when the readings coincide. The date picker covers 1900–2200. The offline table includes combined portions and festival readings. To regenerate it, install `@hebcal/core@6.17.1` for development and run `node make-calendar.mjs`.

![Different readings in Israel and the diaspora](docs/weekly.png)

The פרשה and הפטרה menus include all 54 individual portions and seven combinations. Choose אשכנז, עדות המזרח, חב״ד, תימן, איטליה, בבל, תוניס or רומניא for the haftarah. See [reading sources and coverage](READINGS.md) for partial lists and local variants. עדות המזרח uses Hebcal’s general Sephardi readings. Individual communities may differ. The reader remembers the custom, initially Ashkenazi. The reading bar lists each segment in order. Choose a reference to jump to it, or use the arrows to move within the reading. The לפרשה and להפטרה buttons switch between the two. To leave this mode, use × or the original book and chapter selectors. A spread clipped to a reading boundary shares the note for the original spread.

Both menus include שבתות מיוחדות, ימים טובים ומועדים and תלת דפורענותא ושבע דנחמתא. Select the occasion manually. When the Torah reading varies, choose the portion, date or location in the dialog. For a special maftir alongside a variable weekly portion, the מפטיר entry opens the additional reading directly. Use the regular פרשה list for the main portion. Choose the individual references to switch scrolls or move to the maftir. The choice is preserved when switching to the haftarah and back.

The [Sukkot Shabbat maftir in Israel](https://www.yeshiva.org.il/midrash/2759?desc=true) uses the offering for that day. The [first day of Pesach for Chabad](https://www.chabad.org/parshah/article_cdo/aid/3617742/jewish/First-Day-of-Passover-Haftarah-in-a-Nutshell.htm) includes Joshua 3:5–7. The offline index comes from [Hebcal leyning](https://github.com/hebcal/hebcal-leyning) 10.1.1, distributed with its [BSD notice](public/Hebcal-LICENSE.txt). To reproduce it, extract the tarball from `npm pack @hebcal/leyning@10.1.1` and run `node make-readings.mjs /path/to/extracted/package`. Where there is no separate Sephardi reading, use the general reading. Chabad uses the Sephardi reading unless the data specifies its own passage or explicitly points back to the general reading. Additional Chabad references follow [Vayetze](https://www.chabad.org/parshah/article_cdo/aid/593837/jewish/Haftorah-in-a-Nutshell.htm) and [Shemot](https://www.chabad.org/parshah/torahreading.asp?aid=1853753&jewish=&p=haftarah).

Under הגדרות → גופנים וצבעי סימון → מקרא, choose סת״ם ספרדי for the unpointed [Culmus Stam Sefarad](https://culmus.sourceforge.io/summary.html) by Yoram Gnat ([license](public/fonts/StamSefaradCLM.txt)). Switching back to Romm restores both the vowels and cantillation automatically. Choose שלמה סת״ם for scroll lettering with vowel marks and accents. The selections leave commentary fonts unchanged. The unmodified [Shlomo Stam font by Shlomo Orbach](https://github.com/aharonium/fonts/tree/master/Fonts/Hebrew%20Letters%20with%20Vowels%20and%20Cantillation/Shlomo%20Orbach%20%28OFL%29) is bundled under the [SIL Open Font License](public/fonts/OFL-Shlomo.txt).

## Texts and coverage

The supplied Oz Vehadar Bamidbar volume informed the arrangement. The app uses flowing Hebrew text, with no scanned pages or generated coordinates. Rashi follows the biblical text when available. Onkelos accompanies Torah. The left page contains other commentators for the same range. The ranges depend on text length and stay stable across font and filter changes.

[The Sefaria database](https://www.sefaria.org/) supplies the texts. See the settings panel or [catalog](public/catalog.json) for titles, editions, sources and licenses. The short Kitzur Ba'al HaTurim is used throughout Torah. In Nach the available editions include Targum Jonathan, Metzudat David, Metzudat Zion, Radak and Malbim. An author may have no entry for a verse. Links use source chapter and verse indices, without inferring individual phrase matches.

The importer strips HTML, preserves bold spans, normalizes whitespace and removes repeated identical combining marks. Edition licenses remain applicable to the respective texts, including [CC BY](https://creativecommons.org/licenses/by/4.0/), [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/) and [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Font notices are in public/fonts. The bundled Tiptap notes editor is shared with ShassBrowser.

Eight supplemental entries have no corresponding verse in the selected edition and are omitted. Malbim has Judges 4:45, 7:49, 8:69, 9:78, 9:89, Psalms 127:6 and Nehemiah 7:73. Radak has Isaiah 36:30.

## Development

Run `npm ci`. The bundled data is ready to read. To reimport, run `npm run build` with Python 3.10+ and TEXTS and LINKS pointing to Sefaria texts.bson and links.bson from the same dump. To rebuild just the added collections, run `npm run collections`. The source titles and editions are pinned in [collections.json](collections.json). By default it uses the adjacent ShassBrowser snapshot. Changes to the grouping algorithm or source editions can change spread boundaries and note keys.

Run `npm test` for full-corpus checks. With the server running and Chrome installed, run `npm run test:collections` (requires pdftotext), `npm run test:browser` and `node fluid-test.mjs`. The latter measures occupied text height on ten full-screen spreads and checks the active passage after resizing. Run `npm run package:mac` on macOS or `npm run package:windows` for Windows x64. Output is in dist. The Mac build is ad-hoc signed. Run `node desktop-test.mjs` on macOS for a temporary-profile restart test.
