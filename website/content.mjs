// Each page has a search title, heading, summary and optional study directions.
export const en = {
  tour:'Explore both readers in 30 seconds',
  brand:'Kitvei Kodesh', nav:['Tanakh','Talmud','Downloads','Help'], study:['Read Tanakh','Read Talmud'],
  online:'Read online', offline:'Download for desktop', guides:'Study guides', questions:'Common questions',
  caption:['Genesis 1 · Rashi and Onkelos','Pesachim 2a · Rashi and Tosafot','Berakhot · Notes on the daf'],
  alt:['Genesis in the Hebrew Mikraot Gedolot reader with Rashi below the verses','Highlighted Gemara, Rashi and Tosafot on a Vilna page of Pesachim','Berakhot with the notebook open alongside the page'],
  github:'Source code on GitHub',
  license:'Only the original code owned by bee-raph is licensed under',
  exclusions:'Third-party code, texts, commentaries, fonts and other assets retain their own terms.',
  note:'Both readers start in Hebrew. Select English in the toolbar to switch languages. Before clearing browser data, export your source sheets as PDFs and your notes as Markdown.',
  faq:[
    ['Can I study without an account?','Yes. Open either reader for free. It loads the pages you visit. For study without internet, install the desktop edition.'],
    ['Can I read Tanakh in translation?','Open הגדרות and look for תרגומי המקרא. English, French and German are included. Spanish and external Sefaria links require internet access.'],
    ['Do my notes sync?','Each browser profile and desktop app keeps its own notes. Use the download arrow in the notebook to keep a separate copy.']
  ],
  install:['Extract the ZIP and drag the app to Applications. The Mac apps are ad hoc signed and have not been notarized by Apple.','Extract the whole ZIP and open the EXE inside. Keep the files together. The portable Windows apps are unsigned.'],
  help:'First launch on Mac', source:'Sources and editions', sums:'SHA-256 checksums', releases:'Release notes',
  pages:{
    home:['Tanakh & Talmud online and offline for Mac and Windows','Study Tanakh & Talmud','Create a printable source sheet from Tanakh and Talmud. Explore 73 collections of Talmud mefarshim and 46 in the Tanakh popup. Choose from 12 additional collections for the Tanakh page. Open today’s Daf Yomi or this week’s Torah reading for Israel or the diaspora. Study free in your browser. For a complete offline study experience at home or in the Beit HaMidrash, download both readers for Mac and Windows.'],
    tanakh:['Read Tanakh online with Rashi and translations','Tanakh with Rashi','Explore all 24 books of Torah, Prophets and Writings. Follow the verses in Hebrew and compare translations on the same spread.',
      ['Tanakh mefarshim','Choose from 12 additional collections in הגדרות or open מפרשים to browse 46 more by verse, chapter or work. The desktop library works offline. PDF exports include only the reading and the works displayed on the spread.'],
      ['Find a reading','Choose השבוע for this Shabbat in Israel or the diaspora. You can also browse by book, chapter and verse or use פרשה. Switch to הפטרה to see the prophetic reading. Select your custom and check the references, especially for festivals and special Shabbatot.'],
      ['Compare translations','In הגדרות, choose JPS 1917, the Bible du Rabbinat or Zunz alongside the Hebrew. Click a verse to follow it across the spread. Spanish loads from Sefaria on request.']],
    'mikraot-gedolot':['Mikraot Gedolot with Onkelos, Rashi and Ramban','Mikraot Gedolot','Start with Genesis 1. The biblical text sits on the right with Rashi directly below. The facing page brings together commentaries on the same verses.',
      ['Build your own edition','In הגדרות, choose up to ten works including Rashi and translations. To add Kli Yakar when all slots are full, clear another selection first. Coverage varies by book and verse.'],
      ['Follow a verse','Click a verse to highlight the corresponding comments. Double-click a phrase to enlarge it without moving the commentaries. Double-click again to return.']],
    talmud:['Babylonian Talmud online in the Vilna layout','Babylonian Talmud','Open today’s daf with דף יומי. Study all 5,350 amudim of the Bavli in ShassBrowser. Follow the Gemara into Rashi and Tosafot without leaving the Vilna page.',
      ['Talmud mefarshim','Open מפרשים for 73 collections. Follow a linked passage, search by name or save a favorite. All 73 are available offline on desktop.'],
      ['Try Pesachim 2a','Select a passage in the opening discussion of the search for chametz. The reader marks the passage and its linked explanations in distinct colors.'],
      ['Check a reference','Open a marginal reference to read a cited verse in full. Use PDF to keep a copy of the highlighted amud without your personal notes.']],
    'daf-yomi':['Daf Yomi study guide for ShassBrowser','Daf Yomi','Choose דף יומי to open today’s daf or click the calendar icon to choose another date. The desktop calendar works offline.',
      ['Read both sides','For example, open Berakhot 2a. Follow a line through Rashi, then use the amud selector to continue to 2b. Bookmark the address to return to that side.'],
      ['Keep a question for review','Write your question in the notebook beside the amud. Notes save separately for each side. Download a Markdown copy to keep with your study files.']],
    help:['Illustrated guide to Tanakh and Shass','Reader help','Choose a topic or open any screenshot at full size. Both desktop readers include their calendars and texts for offline use. The web readers load pages as you go.'],
    download:['Free Tanakh and Talmud downloads for macOS and Windows','Download the readers','Choose either app or install both. Each free desktop download includes the Hebrew texts, commentaries and fonts for offline study. Daf Yomi and the weekly Torah calendar work offline too.']
  }
}

export const he = {
  tour:'הכירו את שתי האפליקציות ב־30 שניות',
  brand:'כתבי קודש', nav:['תנ״ך','תלמוד בבלי','הורדות','עזרה'], study:['לימוד תנ״ך','לימוד גמרא'],
  online:'לפתיחה בדפדפן', offline:'להורדה למחשב', guides:'מדריכי לימוד', questions:'שאלות נפוצות',
  caption:['בראשית א׳ · רש״י ואונקלוס','פסחים ב ע״א · רש״י ותוספות','ברכות · הערות לצד הדף'],
  alt:['בראשית במקראות גדולות עם פירוש רש״י מתחת לפסוקים','סימון מקביל בגמרא, ברש״י ובתוספות בעמוד ממסכת פסחים בדפוס וילנא','דף ממסכת ברכות ולצדו מחברת ההערות'],
  github:'קוד המקור ב־GitHub',
  license:'רק הקוד המקורי שבבעלות bee-raph מופץ ברישיון',
  exclusions:'על קוד של צדדים שלישיים, טקסטים, פירושים, גופנים ושאר התכנים חלים תנאי השימוש שלהם.',
  note:'שני היישומים נפתחים בעברית. בחרו English בסרגל כדי לעבור לאנגלית. לפני מחיקת נתוני האתר ייצאו את דפי המקורות ל־PDF ואת ההערות ל־Markdown.',
  faq:[
    ['צריך להירשם כדי ללמוד?','הלימוד בחינם וללא הרשמה. הדפדפן טוען את העמודים שתפתחו. ללימוד ללא חיבור לאינטרנט הורידו את היישום למחשב.'],
    ['אילו תרגומים זמינים לתנ״ך?','בתפריט הגדרות פתחו את תרגומי המקרא. התרגומים לאנגלית, לצרפתית ולגרמנית כלולים ביישום. התרגום לספרדית וקישורים לאתר ספריא מצריכים חיבור לאינטרנט.'],
    ['האם ההערות מסתנכרנות?','לכל דפדפן ולכל יישום במחשב מחברת משלו. לחצו על חץ ההורדה במחברת כדי לשמור עותק נפרד.']
  ],
  install:['חלצו את קובץ ה־ZIP וגררו את היישום לתיקיית היישומים. היישומים חתומים בחתימה מקומית בלבד ולא עברו אישור של Apple.','חלצו את כל קובץ ה־ZIP ופתחו את קובץ ה־EXE מתוך התיקייה. השאירו את כל הקבצים יחד. היישומים ניידים וללא חתימה דיגיטלית.'],
  help:'פתיחה ראשונה ב־Mac', source:'מקורות ומהדורות', sums:'ערכי SHA-256 לאימות הקבצים', releases:'פרטי הגרסה',
  pages:{
    home:['תנ״ך ותלמוד בבלי עם מפרשים אונליין ולהורדה בחינם','לימוד תנ״ך וגמרא','צרו דף מקורות להדפסה מהתנ״ך ומהתלמוד. עיינו ב־73 אוספי מפרשים על התלמוד וב־46 אוספים בחלון מפרשי התנ״ך. במקראות גדולות אפשר גם לבחור מתוך 12 אוספים נוספים לעמוד עצמו. פתחו את הדף היומי או את פרשת השבוע בארץ ובחוץ לארץ. אפשר ללמוד בחינם בדפדפן או להוריד את שני היישומים למחשב Mac או Windows וללמוד ללא חיבור לאינטרנט, בבית או בבית המדרש.'],
    tanakh:['תנ״ך עם רש״י ותרגומים לקריאה אונליין','תנ״ך עם רש״י','כל כ״ד ספרי התורה, הנביאים והכתובים. קראו את הפסוקים בעברית והשוו בין תרגומים באותה כפולה.',
      ['מפרשי התנ״ך','בהגדרות ניתן לבחור מתוך 12 אוספים נוספים לעמוד. לחצו על מפרשים כדי לעיין בעוד 46 אוספים לפי פסוק, פרק או חיבור. הספרייה זמינה במחשב גם ללא אינטרנט. בקובץ ה־PDF יופיעו רק המקרא והחיבורים המוצגים בכפולה.'],
      ['מהפרשה להפטרה','לחצו על השבוע ובחרו בארץ ישראל או בחוץ לארץ. אפשר גם לבחור ספר, פרק ופסוק או לפתוח את תפריט פרשה. עברו להפטרה ובחרו את המנהג שלכם. בשבתות מיוחדות ובמועדים כדאי לבדוק את מראי המקום לפי מנהג הקהילה.'],
      ['השוואת תרגומים','בהגדרות בחרו בתרגום לאנגלית, לצרפתית או לגרמנית לצד המקרא. לחצו על פסוק כדי לסמן את התרגומים המתאימים. התרגום לספרדית נטען מספריא לפי בחירה.']],
    'mikraot-gedolot':['מקראות גדולות עם אונקלוס, רש״י ורמב״ן','מקראות גדולות','פתחו את פרק א׳ בבראשית. מימין מופיעים פסוקי המקרא ומתחתיהם רש״י. בעמוד שמנגד מרוכזים פירושים לאותם פסוקים.',
      ['בחירת מפרשים','בהגדרות אפשר לבחור עד עשרה חיבורים כולל רש״י ותרגומים. אם כבר בחרתם עשרה, בטלו בחירה אחת כדי להוסיף למשל את כלי יקר. הזמינות משתנה מספר לספר ומפסוק לפסוק.'],
      ['עיון בפסוק','לחצו על פסוק כדי לסמן את הפירושים המתאימים. לחיצה כפולה על קטע מגדילה אותו בלי לשנות את סידור העמוד. לחצו שוב פעמיים כדי לחזור.']],
    talmud:['תלמוד בבלי בדפוס וילנא עם רש״י ותוספות','תלמוד בבלי','לחצו על דף יומי ללימוד של היום. כל 5,350 עמודי הש״ס בצורת הדף של דפוס וילנא. עברו מהגמרא לרש״י ולתוספות בלי לעזוב את הדף.',
      ['מפרשי התלמוד','לחצו על מפרשים כדי לעיין ב־73 אוספים, לעבור לפירוש על קטע מסומן, לחפש לפי שם ולשמור מועדפים. כל האוספים זמינים במחשב ללא אינטרנט.'],
      ['פסחים דף ב ע״א','בחרו קטע מתוך הסוגיה הפותחת את מסכת פסחים בעניין בדיקת חמץ. הקטע בגמרא והפירושים המקושרים אליו יסומנו בצבעים שונים.'],
      ['עיון במראי מקום','פתחו מראה מקום בשולי הדף כדי לקרוא פסוק במלואו. שמרו את העמוד כקובץ PDF עם הסימונים וללא ההערות האישיות.']],
    'daf-yomi':['לימוד הדף היומי במחשב עם ש״ס בדפוס וילנא','הדף היומי','לחצו על דף יומי לפתיחת הדף של היום או על סמל הלוח לבחירת תאריך אחר. הלוח פועל במחשב גם ללא חיבור לאינטרנט.',
      ['מעבר בין עמודים','פתחו לדוגמה את ברכות ב ע״א. עיינו בגמרא וברש״י ועברו לעמוד ב׳ בעזרת בורר העמודים. שמרו את הכתובת בסימניות כדי לחזור לעמוד.'],
      ['שאלה לחזרה','כתבו שאלה במחברת שלצד הדף. ההערות נשמרות לכל עמוד בנפרד. אפשר להוריד עותק בפורמט Markdown ולשמור אותו עם חומרי הלימוד.']],
    help:['מדריך מצולם למקראות גדולות ולש״ס','עזרה ומדריך לימוד','בחרו נושא או פתחו צילום מסך בגודל מלא. הלוחות והטקסטים כלולים ביישומים למחשב ופועלים ללא חיבור לרשת. בדפדפן העמודים נטענים במהלך הקריאה.'],
    download:['מקראות גדולות וש״ס להורדה חינם למחשב Mac ו־Windows','הורדה למחשב','הורידו יישום אחד או את שניהם בחינם. הטקסטים בעברית, הפירושים והגופנים כלולים בכל הורדה יחד עם לוח הדף היומי או לוח פרשת השבוע ללימוד ללא חיבור לאינטרנט.']
  }
}
