// Each topic links to a full-size capture from website/screenshots.mjs.
export const topics = [
  ['interface','english-reader',[
    'Switch between Hebrew and English',
    'Both readers start in Hebrew. Choose English in the toolbar to switch menus and controls, or עברית to switch back. The reader remembers your choice on this device.',
    'Source texts keep their language. In the English Tanakh interface, the right page shows the reference in Hebrew and the left page shows it in English. To read a translation, choose one separately in Settings.'
  ],[
    'בחירת שפת הממשק',
    'שני היישומים נפתחים בעברית כברירת מחדל. בחרו English בסרגל כדי לעבור לתפריטים ולכפתורים באנגלית, או עברית כדי לחזור. הבחירה נשמרת במכשיר.',
    'שפת המקורות נשארת כפי שהיא. בממשק האנגלי של מקראות גדולות מראה המקום בעמוד הימני נשאר בעברית ובעמוד השמאלי הוא מופיע באנגלית. תרגומים בוחרים בנפרד בהגדרות.'
  ]],
  ['vowels','commentary-vowels',[
    'Keep biblical vowels and cantillation visible',
    'The biblical text always shows the source edition’s nikkud and taamim when the font supports them. Choose Romm or Shlomo STaM for a pointed text. Sephardi STaM shows unpointed scroll lettering.',
    'In Settings, Commentary vowels controls the other commentaries and Targum. Vowels for Rashi works independently. The example shows unpointed commentaries alongside pointed Scripture and Rashi.'
  ],[
    'ניקוד וטעמי המקרא',
    'המקרא מוצג תמיד בניקוד ובטעמים שבמקור כשהגופן תומך בהם. בחרו בגופן ראם או שלמה סת״ם להצגה מנוקדת. הגופן סת״ם ספרדי מציג כתב ללא ניקוד וטעמים.',
    'בהגדרות, ניקוד למפרשים חל על הפירושים והתרגום הארמי. ניקוד לרש״י נקבע בנפרד. בדוגמה המקרא ורש״י מנוקדים ושאר הפירושים מוצגים ללא ניקוד.'
  ]],
  ['source-sheets','sheet-create',[
    'Create a source sheet',
    'Click + beside Source sheets in either reader. Enter a title, your name and a date. The Hebrew date updates automatically when you change the civil date.',
    'Choose Save and collect sources. The toolbar shows the active sheet title and source count. The two desktop apps share sheets under the same computer account. The web readers share sheets in the same browser profile. Web and desktop libraries stay separate.'
  ],[
    'יצירת דף מקורות',
    'לחצו על + ליד דפי מקורות באחד היישומים. הזינו כותרת, שם ותאריך. התאריך העברי מתעדכן אוטומטית לפי התאריך הלועזי.',
    'לחצו על שמירה ובחירת מקורות. בסרגל יופיעו הכותרת ומספר המקורות. שני היישומים במחשב חולקים דפים באותו חשבון משתמש. באתר הדפים משותפים לשני הקוראים באותו פרופיל דפדפן. הדפים באתר ובמחשב נשמרים בנפרד.'
  ]],
  ['collect','sheet-select',[
    'Collect passages from both readers',
    'Check a verse, Gemara passage or comment. The full text and reference are saved immediately, even if a comment continues on another page. Clear a checkbox to remove that source.',
    'For example, select Genesis 1:5, then open Berakhot 2a and select the first Mishnah in the right-hand study panel. The count rises to two. Finish hides the checkboxes and keeps the sheet.'
  ],[
    'איסוף מקורות משני היישומים',
    'סמנו את התיבה ליד פסוק, קטע גמרא או פירוש. הטקסט המלא ומראה המקום נשמרים מיד, גם כשפירוש ממשיך בעמוד אחר. בטלו את הסימון כדי להסיר מקור.',
    'לדוגמה, סמנו את בראשית א׳ ה׳, עברו לברכות ב ע״א וסמנו את המשנה הראשונה בחלונית הלימוד מימין. כעת יש בדף שני מקורות. לחיצה על סיום מסתירה את תיבות הסימון ושומרת את הדף.'
  ]],
  ['collect-commentary','sheet-popup',[
    'Add a commentary from the popup',
    'While collecting, open Commentaries in either reader. Choose a work and check the box beside its reference. The entire comment joins your sheet, including the work’s title and location.',
    'Here Rashash is the third source. Close the popup and click Finish. The normal reader PDF still excludes popup content. Use the sheet preview to print your chosen sources together.'
  ],[
    'הוספת פירוש מחלון המפרשים',
    'בזמן בחירת מקורות פתחו את חלון המפרשים באחד היישומים. בחרו חיבור וסמנו את התיבה ליד מראה המקום. הפירוש המלא יתווסף לדף עם שם החיבור ומראה המקום.',
    'בדוגמה רש״ש הוא המקור השלישי. סגרו את החלון ולחצו על סיום. הדפסת עמוד הלימוד הרגיל אינה כוללת את חלון המפרשים. להדפסה משותפת של המקורות שבחרתם פתחו את התצוגה המקדימה של הדף.'
  ]],
  ['edit-sheet','sheet-edit',[
    'Edit, reorder or delete a sheet',
    'Open Source sheets or click the active title. Choose Collect sources to add more, or Edit to change the details and text of the saved copy. Move sources with the arrows or use Remove.',
    'Choose Save and finish or Save and continue collecting. To delete a whole sheet, return to the list, choose Delete and confirm.'
  ],[
    'עריכה וסידור של דפי מקורות',
    'פתחו את דפי מקורות או לחצו על כותרת הדף הפעיל. לחצו על בחירת מקורות להוספת קטעים, או על עריכה לשינוי פרטי הדף ותוכן העותק השמור. שנו את הסדר בחצים או לחצו על הסרה.',
    'בחרו בשמירה וסיום או בשמירה והמשך בחירה. למחיקת דף שלם חזרו לרשימה, לחצו על מחיקה ואשרו.'
  ]],
  ['print-sheet','sheet-preview',[
    'Preview, print or export a source sheet',
    'Choose Preview in the sheet list. Check the header, both dates, numbered references and text before printing. Longer sheets continue onto numbered A4 pages.',
    'Choose Print for a paper copy or Export PDF to save a file. In the browser, select Save as PDF in the print dialog. Export important sheets before clearing browser data.'
  ],[
    'תצוגה מקדימה, הדפסה וייצוא של דף מקורות',
    'בחרו בתצוגה מקדימה ברשימת הדפים. בדקו את הכותרת, שני התאריכים, מראי המקום הממוספרים והטקסט. דפים ארוכים נפרסים על כמה עמודי A4 ממוספרים.',
    'בחרו בהדפסה לעותק נייר או בייצוא ל־PDF לשמירת קובץ. בדפדפן בחרו בשמירה כ־PDF בחלון ההדפסה. לפני מחיקת נתוני הדפדפן ייצאו דפים חשובים.'
  ]],
  ['tanakh-commentaries','tanakh-commentaries',[
    'Add a commentary to the Tanakh page',
    'Open הגדרות to choose from 12 additional collections. The choices depend on the book. If all ten places are taken, clear one selection and choose חזקוני in Genesis. Click a verse to highlight its comments on the facing page.',
    'PDF includes the reading and the commentaries and translations selected for the spread. The popup library, notes and controls stay out of the PDF.'
  ],[
    'הוספת פירוש לעמוד במקראות גדולות',
    'פתחו את ההגדרות ובחרו מתוך 12 אוספים נוספים לפי הספר הנוכחי. אם כבר נבחרו עשרה חיבורים, בטלו בחירה אחת ובחרו למשל בחזקוני בספר בראשית. לחצו על פסוק כדי להדגיש את הפירושים בעמוד שממול.',
    'קובץ ה־PDF כולל את פסוקי המקרא ואת הפירושים והתרגומים שנבחרו לכפולה. חלון המפרשים, ההערות וכפתורי הניווט נשארים מחוץ לקובץ.'
  ]],
  ['tanakh-library','tanakh-library',[
    'Study a verse with the Tanakh mefarshim',
    'Right-click a verse and choose מפרשים על הפסוק, or click מפרשים above the facing page. Choose הפסוק for verse links, הפרק for the chapter or כל הספרייה to browse all 46 collections. Sections without a verse link are available in the library.',
    'Search by name, filter by category or mark favorites with the star. Choose לחיבור המלא to continue reading. The desktop app includes the full library offline.'
  ],[
    'עיון במפרשי התנ״ך בחלון נפרד',
    'לחצו בלחצן הימני על פסוק ובחרו במפרשים על הפסוק, או לחצו על מפרשים בראש העמוד שממול. בחרו בפסוק, בפרק או בכל הספרייה כדי לעיין בכל 46 האוספים, כולל קטעים שאין להם קישור לפסוק.',
    'חפשו לפי שם, סננו לפי קבוצה או סמנו מועדפים בכוכב. לחצו על לחיבור המלא כדי להמשיך לקרוא. כל הספרייה זמינה במחשב ללא חיבור לאינטרנט.'
  ]],
  ['weekly','weekly',[
    'Find this week’s Torah reading',
    'Open השבוע in Mikraot Gedolot. The calendar uses your device’s local date and shows the coming Saturday, including today on Shabbat. Choose ארץ ישראל for Israel or חוץ לארץ for the diaspora. Both options remain visible when the readings agree.',
    'Pick a date from 1900 through 2200 to plan ahead or review a previous week. The two buttons open the appropriate single portion, combined portion or festival reading. In the example, Israel reads Kedoshim while the diaspora reads Acharei Mot. Select השבוע inside the calendar to return to the current week.'
  ],[
    'איך מגיעים לפרשת השבוע?',
    'במקראות גדולות לחצו על השבוע. הלוח מציג את השבת הקרובה לפי התאריך המקומי במכשיר. בשבת עצמה מוצגת הקריאה של היום. בחרו בארץ ישראל או בחוץ לארץ. שתי האפשרויות מוצגות גם כשהקריאה זהה.',
    'בחרו תאריך בין השנים 1900 ו־2200 כדי לעיין בפרשה קודמת או להתכונן לשבת הבאה. הלוח כולל פרשות מחוברות וקריאות למועדים. בדוגמה קוראים בארץ את קדושים ובחוץ לארץ את אחרי מות. לחצו על השבוע בתוך הלוח כדי לחזור לשבוע הנוכחי.'
  ]],
  ['daily','daf-yomi',[
    'Open the daily daf',
    'In Shass, click דף יומי to go directly to today’s amud aleph. Use the side selector to continue to amud bet. The calendar icon beside the button lets you choose another date. Click the displayed tractate and daf to open it. היום resets the date.',
    'The offline calculation follows the local civil date from September 11, 1923. On days assigned to Shekalim, Kinnim or Middot, the calendar shows the assignment and offers the next available daf with its date. These three tractates are outside this edition.'
  ],[
    'פתיחת הדף היומי',
    'בש״ס לחצו על דף יומי לפתיחת עמוד א׳ של היום. עברו לעמוד ב׳ בבורר העמודים. לבחירת יום אחר לחצו על סמל הלוח, בחרו תאריך ולחצו על שם המסכת והדף. הכפתור היום מחזיר לתאריך הנוכחי.',
    'החישוב פועל ללא חיבור לרשת לפי התאריך האזרחי המקומי החל מ־11 בספטמבר 1923. מסכתות שקלים, קינים ומידות אינן כלולות במהדורה. בימים אלו הלוח מציג את הדף שנקבע ללימוד ומציע לפתוח את הדף הזמין הבא בציון התאריך.'
  ]],
  ['verses','genesis',[
    'Follow a verse across the spread',
    'Choose a book, chapter and verse. Scripture and Rashi appear on the right. Click a verse to highlight related comments on both pages, or click a comment to find its verse. Use the commentator selector to jump to a work. Narrow screens stack the pages.',
    'Toolbar arrows turn spreads. The left arrow key advances one verse and the right arrow goes back. Shift-click a second verse or hold Shift with the arrow keys to extend a selection on this spread. Drag to select individual words. Copy the browser address to return to the verse.'
  ],[
    'מעקב אחר פסוק בכפולה',
    'בחרו ספר, פרק ופסוק. המקרא ורש״י מופיעים מימין. לחצו על פסוק להדגשת פירושיו בשני העמודים או על פירוש לאיתור הפסוק. בבורר המפרשים אפשר לדלג ישירות לחיבור הרצוי. במסך צר העמודים מוצגים זה מתחת לזה.',
    'החצים בסרגל מעבירים כפולה. במקלדת החץ השמאלי מתקדם פסוק והימני חוזר. לבחירת רצף באותה כפולה החזיקו Shift ולחצו על פסוק נוסף או השתמשו בחצים. לבחירת מילים בודדות גררו את הסמן. שמרו את כתובת הדפדפן כדי לחזור לפסוק.'
  ]],
  ['readings','reading',[
    'Switch between Torah and haftarah',
    'Use פרשה or הפטרה to browse 54 individual portions, seven combinations, special Shabbatot, festivals and seasonal readings. Choose the community in the custom menu. It remembers Ashkenaz, Sephardi, Chabad, Yemen, Italy, Iraq, Tunisia or Romaniote. A grey option lacks a documented reading. פתיחה בלבד marks a known opening with no fixed end.',
    'Choose the date, portion or location if asked. Use the reference buttons to move between sections and scrolls. For a separate מפטיר, open the main portion and the additional reading from their respective menu entries. להפטרה and לפרשה switch readings. Use × or the book selectors to resume normal navigation. Check special occasions against local practice.'
  ],[
    'מעבר בין הפרשה להפטרה',
    'בתפריטי פרשה והפטרה תמצאו 54 פרשות, שבעה צירופים, שבתות מיוחדות, חגים וקריאות לפי העונה. המערכת זוכרת את המנהג שבחרתם מתוך אשכנז, עדות המזרח, חב״ד, תימן, איטליה, בבל, תוניס ורומניא. אפשרות אפורה מציינת קריאה ללא מקור מתועד. פתיחה בלבד מציינת שסוף ההפטרה אינו מסומן.',
    'אם נפתח חלון בחירה, בחרו תאריך, פרשה או מקום. לחצו על מראי המקום כדי לעבור בין קטעים וספרים. כשיש מפטיר נפרד פתחו את הפרשה ואת המפטיר מהאפשרויות המתאימות בתפריט. עברו באמצעות להפטרה ולפרשה. לחצו על × או בחרו ספר כדי לצאת. בשבתות מיוחדות בדקו את מנהג הקהילה.'
  ]],
  ['works','translations',[
    'Choose commentaries and translations',
    'Open הגדרות and scroll to מפרשים ותרגומים. Choose up to ten works, including Rashi, which stays on. Clear a selection to make room for another work. Availability depends on the book and verse. Open מקורות ומהדורות for edition details.',
    'Under תרגומי המקרא, enable English (JPS), French (Bible du Rabbinat) or German (Zunz) for offline study. Spanish loads the selected chapter from Sefaria over the internet. Click a verse to compare the translations with the Hebrew.'
  ],[
    'בחירת מפרשים ותרגומים',
    'פתחו הגדרות וגללו למפרשים ותרגומים. בחרו עד עשרה חיבורים כולל רש״י, שנשאר פעיל. אם אין מקום בטלו בחירה כדי להוסיף חיבור אחר. הזמינות תלויה בספר ובפסוק. פתחו מקורות ומהדורות לפרטים.',
    'בתרגומי המקרא הפעילו אנגלית, צרפתית או גרמנית ללימוד גם ללא חיבור לרשת. התרגום לספרדית נטען מספריא דרך האינטרנט עבור הפרק שנבחר. לחצו על פסוק להשוואת התרגומים למקור העברי.'
  ]],
  ['spread','settings',[
    'Adjust the page and Hebrew text',
    'In הגדרות, כל המפרשים בכפולה אחת fits the openings of multiple works together. Read more with the arrows next to each heading, or focus its text and press Page Up or Page Down. Turn this option off for independent scrolling on each side.',
    'Choose paper, fonts and highlighting colors. Set commentary vowels and Rashi vowels independently. Scripture keeps its vowels and cantillation in supported fonts. Try Romm for accents, סת״ם ספרדי for unpointed script or שלמה סת״ם for pointed scroll lettering. The font preview shows the result. You can also turn off page motion or paper sound.'
  ],[
    'התאמת הכפולה והכתב',
    'בהגדרות הפעילו כל המפרשים בכפולה אחת כדי לראות את פתיחות החיבורים יחד. להמשך הקריאה לחצו על החצים לצד הכותרת או מקדו את הטקסט והשתמשו במקשי Page Up ו־Page Down. בטלו אפשרות זו לגלילה עצמאית בכל צד.',
    'בחרו מראה דף, גופנים וצבעי סימון. בחרו ניקוד למפרשים וניקוד לרש״י בנפרד. המקרא נשאר מנוקד ומוטעם בגופנים התומכים בכך. נסו גופן ראם לטעמים, סת״ם ספרדי לכתב ללא ניקוד או שלמה סת״ם לכתב מנוקד. בדקו את התוצאה בדוגמת הגופן. אפשר גם לכבות את ההנפשה ואת צליל הדפדוף.'
  ]],
  ['vilna','pesachim-2a',[
    'Read a Vilna page',
    'Select a tractate, daf and side or turn pages with the toolbar arrows. Click Gemara to see its linked Rashi and Tosafot in the study panel. Click a commentary to trace its source. With keyboard navigation enabled, the left and right arrows move to the next and previous Gemara passages on this side. Save the URL to share your place.',
    'The panel can show the full comment when only part fits on the amud. Check for continuations on adjacent pages. On some pages additional source passages appear below the sheet when their printed location is uncertain. An approximate layout notice flags estimated positioning.'
  ],[
    'לימוד בצורת הדף',
    'בחרו מסכת, דף ועמוד או דפדפו בחצי הסרגל. לחצו על הגמרא להצגת רש״י ותוספות המקושרים בחלונית הלימוד. לחצו על פירוש לאיתור המקור. כשניווט במקלדת פעיל, החץ השמאלי מתקדם לקטע הגמרא הבא בעמוד והימני חוזר לקודם. העתיקו את הקישור לשיתוף העמוד.',
    'בחלונית אפשר לקרוא פירוש מלא גם כשרק חלקו מופיע בעמוד. חפשו המשכים בעמודים הסמוכים. בחלק מהעמודים מופיעים מתחת לדף קטעים נוספים מנוסח המקור שמיקומם בדפוס אינו ודאי. הודעת עימוד משוער מציינת שמיקום הטקסט מקורב.'
  ]],
  ['mefarshim','mefarshim',[
    'Read commentaries on a passage or page',
    'Click מפרשים in the study panel heading to open the commentary window. To start with a specific passage, right-click a line and choose מפרשים על הקטע. Switch between הקטע for the selected passage and העמוד for the whole amud.',
    'Try Nedarim 55a and choose Rashba. The labels distinguish direct links from comments located by folio or through another work. If no passage links appear, try the page or the full library. Use א+ and א− to change the text size in this window. Click העתקה to copy a comment with its reference.'
  ],[
    'קריאת מפרשים על קטע או על עמוד',
    'לחצו על מפרשים בכותרת חלונית הלימוד. כדי לפתוח פירושים על קטע מסוים, לחצו בלחצן הימני על שורה ובחרו מפרשים על הקטע. עברו בין הקטע הנבחר לבין העמוד כולו.',
    'פתחו נדרים נה ע״א ובחרו ברשב״א. ליד כל פירוש מצוין אם הקישור ישיר, לפי העמוד או דרך חיבור אחר. אם אין קישורים לקטע, עברו לעמוד או לספרייה המלאה. שנו את גודל האותיות בחלונית בעזרת א+ וא−. לחצו על העתקה להעתקת הפירוש עם מראה המקום.'
  ]],
  ['library','mefarshim-library',[
    'Browse all 73 collections and save favorites',
    'Choose כל הספרייה to browse works even when there is no direct link to the current daf. Search by commentator in Hebrew or English, or choose a category. Select a work, then use the menus above the text to choose a tractate and a starting section.',
    'Click the star beside a work to save it. The star in the category bar shows your favorites. From a linked comment, choose לחיבור המלא to continue reading in context. Both desktop apps for Shass include the library offline.'
  ],[
    'עיון ב־73 אוספים ושמירת מועדפים',
    'בחרו כל הספרייה כדי לעיין גם בחיבורים שאין להם קישור ישיר לדף. חפשו מפרש בעברית או באנגלית, או בחרו קבוצה. בחרו חיבור והשתמשו בתפריטים שמעל הטקסט לבחירת מסכת וקטע התחלה.',
    'לחצו על הכוכב שליד שם החיבור כדי לשמור אותו במועדפים. הכוכב בשורת הקבוצות מציג את המועדפים שלכם. מתוך פירוש מקושר לחצו על לחיבור המלא כדי להמשיך לקרוא ברצף. הספרייה זמינה ללא חיבור לרשת בגרסאות ש״ס למק ולחלונות.'
  ]],
  ['references','pesachim-verses',[
    'Explore the margins',
    'Expand מפרשים בשולי הדף to toggle Rabbeinu Chananel, parallel passages in מסורת הש״ס, halachic references in עין משפט נר מצוה and full verses in פסוקים מלאים. Raised letters point to Ein Mishpat, letters with a parenthesis to Masoret HaShas and numbers to verses. An asterisk marks an estimated position.',
    'Full verses retain their nikkud even when Gemara vowels are off. Select a reference to read a verse or follow a parallel passage. Click the margin heading for the full list, including entries that did not fit. כל המקורות בעמוד opens the sources for the entire amud.'
  ],[
    'עיון במראי מקום',
    'פתחו מפרשים בשולי הדף ובחרו אילו שכבות להציג. אפשר לעיין ברבנו חננאל, בסוגיות מקבילות במסורת הש״ס, במקורות הלכתיים בעין משפט נר מצוה ובפסוקים מלאים. אותיות עיליות מפנות לעין משפט, אותיות עם סוגר למסורת הש״ס ומספרים לפסוקים. כוכבית מציינת מיקום משוער.',
    'הפסוקים המלאים מוצגים בניקוד גם כשהניקוד בגמרא כבוי. לחצו על מראה מקום לקריאת פסוק או למעבר לסוגיה מקבילה. לחצו על כותרת השוליים לרשימה המלאה, כולל מקורות שלא נכנסו בדף. כל המקורות בעמוד פותח את הרשימה לכל העמוד.'
  ]],
  ['display','styles',[
    'Customize Shass and zoom in either reader',
    'Hide the study panel with the split-panel button for more space. In the panel toggle highlighting, vowels, keyboard navigation, page turns and sound. Choose original paper, sepia, antique, newsprint or monochrome. Open גופנים וצבעים for separate Gemara, Rashi and Tosafot fonts and colors. איפוס הגדרות restores the style defaults.',
    'In either reader use + and − for zoom or the percentage button to reset. Double-click a passage to magnify it, then scroll to pan. Double-click again to return. Escape closes the current menu, restores zoom or clears the selection.'
  ],[
    'התאמת הש״ס והגדלה בשני היישומים',
    'לחצו על סמל החלונית כדי לפנות מקום לדף. בחלונית אפשר לשנות הדגשות, ניקוד, ניווט במקלדת, הנפשה וצליל. בחרו דף רגיל, ספיה, ספר עתיק, נייר עיתון או שחור לבן. בגופנים וצבעים התאימו בנפרד את הגמרא, רש״י ותוספות. איפוס הגדרות מחזיר את סגנונות ברירת המחדל.',
    'בשני היישומים הגדילו והקטינו בעזרת + ו־− או לחצו על האחוזים לאיפוס. לחצו פעמיים על קטע להגדלה וגללו כדי לנוע בדף. לחצו שוב פעמיים לחזרה. מקש Escape סוגר תפריט, מחזיר את ההגדלה או מנקה את הבחירה.'
  ]],
  ['notes','berakhot-notes',[
    'Copy, annotate and print',
    'Drag over words and press Ctrl+C or ⌘C to copy in reading order. Without a selection you copy the active passage. Right-click to copy or visit Sefaria online. Open הערות below the reader and drag its upper edge to resize. Use headings, bold, italics, lists, quotations and undo. Notes autosave per amud or Tanakh spread, including when a reading shows part of that spread.',
    'Use ↓ to download the current note as Markdown, especially after a save error or before clearing browser data. Browser profiles and desktop apps store notes separately and do not sync. Desktop files are under notes in the app’s user data folder.',
    'PDF opens printing or saving. Shass fits one amud on A4 with visible margins and paper styling. Tanakh prints the reading range and enabled comments over as many sheets as needed. Highlights are included. Personal notes and controls are omitted.'
  ],[
    'העתקה, הערות והדפסה',
    'סמנו מילים ולחצו על Ctrl+C או ⌘C להעתקה לפי סדר הקריאה. ללא סימון יועתק הקטע הפעיל. לחיצה ימנית מאפשרת העתקה או מעבר לספריא דרך הרשת. פתחו הערות מתחת לדף וגררו את הקצה העליון לשינוי הגובה. אפשר להוסיף כותרות, הדגשות, כתב נטוי, רשימות וציטוטים ולבטל פעולה. ההערות נשמרות אוטומטית לפי עמוד או כפולה, גם כשמוצג רק חלק מהכפולה.',
    'לחצו על ↓ להורדת ההערה כקובץ Markdown, במיוחד לאחר שגיאת שמירה או לפני ניקוי נתוני הדפדפן. לכל פרופיל דפדפן ולכל יישום מחברת משלו ללא סנכרון. במחשב הקבצים נמצאים בתיקיית notes בנתוני היישום.',
    'לחצו על PDF להדפסה או שמירה. בש״ס כל עמוד מודפס על גיליון A4 עם השוליים הגלויים וסגנון הנייר. במקראות גדולות טווח הקריאה והפירושים הפעילים נפרסים על כמה גיליונות לפי הצורך. ההדגשות נכללות בהדפסה וההערות האישיות והפקדים נשארים מחוץ לה.'
  ]]
]
