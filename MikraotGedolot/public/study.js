// Shared by the two offline readers. The desktop bridge survives loopback port changes.
(() => {
  const $ = (id) => document.getElementById(id);
  const desktop = window.desktopStudy;
  const prefix = "kitvei:v1:";
  function read(key) {
    const raw = desktop
      ? desktop.read(key)
      : localStorage.getItem(prefix + key);
    if (raw === null && desktop) throw Error("Study storage unavailable");
    return raw || "";
  }
  function write(key, value, previous) {
    if (desktop) {
      if (!desktop.write(key, value, previous))
        throw Error("Could not save study data");
    } else {
      if (previous !== undefined && read(key) !== previous)
        throw Error("Stale data");
      localStorage.setItem(prefix + key, value);
    }
  }
  let en = false;
  try {
    en = read("language") === "en";
  } catch {}
  const tr = (he, english) => (en ? english : he);
  const t = (value) => {
    if (!en || !value) return value;
    const key = value.trim().replace(/\s+/g, " ");
    return Object.hasOwn(readerEnglish, key)
      ? value.replace(/\S[\s\S]*\S|\S/, () => readerEnglish[key])
      : value;
  };
  const headings = {
    הקדמה: "Introduction",
    מבוא: "Preface",
    "פתח דבר": "Foreword",
    שער: "Title Page",
    הוספות: "Addenda",
    חנוכה: "Chanukah",
    תועלות: "Benefits",
    "הקדמה לספר": "Introduction to the book",
    "הקדמה לספר בראשית": "Introduction to Genesis",
    "קדמת העמק": "Kidmat Ha'Emek",
    השמטה: "Omission",
    "חלק א׳, ל״ב נתיבות חכמה": "Part I; Thirty Two Paths of Wisdom",
    "חלק ב׳": "Part II",
    "שיר לאונקלוס": "An Ode to Onkelos",
    "חילופי נוסח שלא נרשמו": "Unrecorded Variants",
    "חילופי נוסח בתרגום אונקלוס": "Variants in Targum Onkelos",
    "אחרית דבר": "Postscript",
    תוספות: "Additions",
    "דקדוק הלשון הסורית": "On Syriac Grammar",
    "חילופי נוסח לפי דפוס בולוניה": "Variants According to Bologna",
    "חילופי נוסח מכתבי יד נוספים": "Variants from Additional Manuscripts",
    "חילופי נוסח בתרגום תהלים": "Variants in Aramaic Targum to Psalms",
    "עבודת יום הכיפורים": "Avodat Yom HaKippurim",
    "הגהות מרדכי": "Hagahot Mordechai",
    "הלכות חלה": "Hilchot Chala",
    "הלכות כלאי בגדים": "Hilchot Kilay Begadim",
    "הלכות כלאים": "Hilchot Kilayim",
    "הלכות מזוזה": "Hilchot Mezuza",
    "הלכות מקוואות": "Hilchot Mikvaot",
    "הלכות ערלה": "Hilchot Orlah",
    "הלכות ספר תורה": "Hilchot Sefer Torah",
    "הלכות ספר תורה, ספר העתים": "Hilchot Sefer Torah, Sefer HaItim",
    "הלכות תפילין": "Hilchot Tefilin",
    "הלכות תפילין, קיצור תפילין": "Hilchot Tefilin, Kitzur Tefilin",
    "הלכות תפילין, שימושא רבא": "Hilchot Tefilin, Shimoosha Raba",
    "הלכות טומאה": "Hilchot Tuma'a",
    "הלכות ציצית": "Hilchot Tzitzit",
    "הלכות ציצית, עשיית ציצית": "Hilchot Tzitzit, Making Tzitzit",
    "מהדורה תנינא": "Mahadurah Tanina",
    "אחרי מות וקדושים": "Achrei Mot Kedoshim",
    "בהר ובחוקותי": "Behar Bechukotai",
    "ויקרא וצו": "Vayikra Tzav",
    "ויקהל ופקודי": "Vayakhel Pekudei",
    "אות א": "Letter Alef",
    "אות ב": "Letter Bet",
    "אות ג": "Letter Gimel",
    "אות ד": "Letter Daled",
    "אות ה": "Letter Heh",
    "אות ו": "Letter Vav",
    "אות ז": "Letter Zayin",
    "אות ח": "Letter Chet",
    "אות ט": "Letter Tet",
    "אות י": "Letter Yod",
    "אות כ": "Letter Kaf",
    "אות ל": "Letter Lamed",
    "אות מ": "Letter Mem",
    "אות נ": "Letter Nun",
    "אות ס": "Letter Samekh",
    "אות ע": "Letter Ayin",
    "אות פ": "Letter Peh",
    "אות צ": "Letter Tzadi",
    "אות ק": "Letter Kof",
    "אות ר": "Letter Resh",
    "אות ש": "Letter Shin",
    "אות ת": "Letter Tav",
    "הקדמה לספר שמות": "Introduction to Exodus",
    "הקדמה לספר ויקרא": "Introduction to Leviticus",
    "הקדמה לספר במדבר": "Introduction to Numbers",
    "הקדמה לספר דברים": "Introduction to Deuteronomy",
  };
  const hebrewHeadings = new Map(
    Object.entries(headings).map(([he, en]) => [en, he]),
  );
  hebrewHeadings.set("intro", "הקדמה");
  const bookTitles = {
    בראשית: "Genesis",
    שמות: "Exodus",
    ויקרא: "Leviticus",
    במדבר: "Numbers",
    דברים: "Deuteronomy",
    יהושע: "Joshua",
    שופטים: "Judges",
    "שמואל א": "I Samuel",
    "שמואל ב": "II Samuel",
    "מלכים א": "I Kings",
    "מלכים ב": "II Kings",
    ישעיהו: "Isaiah",
    ירמיהו: "Jeremiah",
    יחזקאל: "Ezekiel",
    הושע: "Hosea",
    יואל: "Joel",
    עמוס: "Amos",
    עובדיה: "Obadiah",
    יונה: "Jonah",
    מיכה: "Micah",
    נחום: "Nahum",
    חבקוק: "Habakkuk",
    צפניה: "Zephaniah",
    חגי: "Haggai",
    זכריה: "Zechariah",
    מלאכי: "Malachi",
    תהילים: "Psalms",
    משלי: "Proverbs",
    איוב: "Job",
    "שיר השירים": "Song of Songs",
    רות: "Ruth",
    איכה: "Lamentations",
    קהלת: "Ecclesiastes",
    אסתר: "Esther",
    דניאל: "Daniel",
    עזרא: "Ezra",
    נחמיה: "Nehemiah",
    "דברי הימים א": "I Chronicles",
    "דברי הימים ב": "II Chronicles",
  };
  function address(addr) {
    return addr.replace(
      /^(.+?) (?=\d)/,
      (_, heading) =>
        heading
          .split(" · ")
          .map((part, i) => {
            const key = part.replace(/\s+/g, " ");
            if (!en) return hebrewHeadings.get(key) || key;
            return (i === 0 && bookTitles[key]) || headings[key] || t(key);
          })
          .join(" · ") + " ",
    );
  }
  window.ReaderUI = { en, t, address };

  const dir = en ? "ltr" : "rtl";
  if (en) {
    document.documentElement.lang = "en";
    // Navigation stays in book order. Only the interface changes direction.
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode;
      if (!n.parentElement.closest("script,style") && /[א-ת]/.test(n.data))
        n.data = t(n.data);
    }
    document.title = t(document.title);
    for (const el of document.querySelectorAll(
      "[aria-label],[title],[alt],[placeholder]",
    )) {
      for (const attr of ["title", "alt", "aria-label", "placeholder"]) {
        if (el.hasAttribute(attr))
          el.setAttribute(attr, t(el.getAttribute(attr)));
      }
    }
    for (const el of document.querySelectorAll(
      "dialog,aside,header nav,header .group,#menu,#passageMenu,#notes,#reading,#readingNotice",
    ))
      el.dir = "ltr";
    document.querySelector("#mfText").dir = "rtl";
    document.querySelector("#mfFilter").dir = "auto";
    document.querySelector("header .navigation,header nav:has(#book)").dir =
      "rtl";
  }
  function el(tag, cls = "", text = "") {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.textContent = text;
    return e;
  }
  function button(label, fn, cls = "") {
    const b = el("button", cls, label);
    b.type = "button";
    b.onclick = fn;
    return b;
  }
  const create = tr("יצירת דף מקורות", "Create a source sheet");
  const library = tr("דפי מקורות", "Source sheets");
  const close = tr("סגירה", "Close");

  const cancel = tr("ביטול", "Cancel");
  const editLabel = tr("עריכה", "Edit");
  const previewLabel = tr("תצוגה מקדימה", "Preview");
  const remove = tr("הסרה", "Remove");
  const problem = tr(
    "לא ניתן לשמור. בדקו את שטח האחסון ונסו שוב.",
    "Could not save. Check available storage and try again.",
  );
  const conflict = tr(
    "הדף השתנה בחלון אחר. פתחו אותו מחדש.",
    "This sheet changed in another window. Reopen it to see the latest version.",
  );
  const lang = el("select");
  lang.id = "uiLanguage";
  lang.setAttribute("aria-label", tr("שפת הממשק", "Interface language"));
  lang.add(new Option("עברית", "he"));
  lang.add(new Option("English", "en"));
  lang.value = en ? "en" : "he";
  lang.onchange = () => {
    try {
      write("language", lang.value);
      location.reload();
    } catch {
      lang.value = en ? "en" : "he";
      alert(problem);
    }
  };
  const bar = el("div", "studyBar");
  bar.dir = dir;
  const listButton = button(library, () => showList());
  listButton.id = "sheetList";
  const newButton = button("+", () => edit());
  newButton.id = "sheetNew";
  newButton.title = create;
  newButton.setAttribute("aria-label", create);
  const stop = button(tr("סיום", "Finish"), () => activate(""), "sheetStop");
  stop.title = tr("סיום בחירת מקורות", "Stop collecting sources");
  stop.setAttribute("aria-label", stop.title);
  const count = el("span", "sheetCount");
  count.setAttribute("aria-live", "polite");
  const nameLabel = el("span", "sheetName", library);
  nameLabel.dir = "auto";
  listButton.replaceChildren(nameLabel);
  listButton.append(count);
  bar.append(lang, listButton, newButton, stop);
  document.querySelector("header").append(bar);
  const dialog = el("dialog");
  dialog.id = "sheets";
  dialog.dir = dir;
  dialog.setAttribute("aria-labelledby", "sheetHeading");
  const paper = el("div");
  paper.id = "sheetPrint";
  paper.dir = dir;
  document.body.append(dialog, paper);
  let raw = "",
    db = { items: [], active: "" },
    active = null,
    dirty = false;
  const sourceKeys = new WeakMap();
  const sheetTitle = (sheet) => sheet.title + " · " + sheet.sources.length;
  function current() {
    return db.items.find((s) => s.id === db.active);
  }
  function sync() {
    active = current();
    nameLabel.textContent = active ? active.title : library;
    count.textContent = active ? " · " + active.sources.length : "";
    listButton.setAttribute(
      "aria-label",
      active ? library + " · " + sheetTitle(active) : library,
    );
    listButton.title = active ? sheetTitle(active) : library;
    stop.hidden = !active;
    const changed = document.body.classList.contains("collecting") !== !!active;
    document.body.classList.toggle("collecting", !!active);
    if (changed) window.dispatchEvent(new Event("collectionmode"));
    const selected = new Set(active?.sources.map((s) => s.key));
    for (const box of document.querySelectorAll(".sourceCheck")) {
      box.checked = selected.has(sourceKeys.get(box));
      box.disabled = !active;
    }
  }
  function refresh() {
    const latest = read("sheets");
    if (latest !== raw) {
      const next = latest ? JSON.parse(latest) : { items: [], active: "" };
      if (!Array.isArray(next.items)) throw Error("Invalid sheet library");
      db = next;
      raw = latest;
    }
    sync();
  }
  function save(change) {
    try {
      if (read("sheets") !== raw) {
        if (!dialog.open) refresh();
        alert(conflict);
        return false;
      }
      const next = structuredClone(db);
      change(next);
      const json = JSON.stringify(next);
      write("sheets", json, raw);
      raw = json;
      db = next;
      dirty = false;
      sync();
      return true;
    } catch {
      sync();
      alert(problem);
      return false;
    }
  }
  function activate(id) {
    if (save((next) => (next.active = id))) dialog.close();
  }
  function checkbox(key, ref, getText) {
    const box = el("input", "sourceCheck");
    box.type = "checkbox";
    box.autocomplete = "off";
    box.title = tr("הוספה לדף המקורות", "Add to source sheet") + " · " + ref;
    box.setAttribute("aria-label", box.title);
    box.disabled = !active;
    box.checked = !!active?.sources.some((s) => s.key === key);
    sourceKeys.set(box, key);
    for (const type of ["click", "dblclick", "keydown", "mousedown"])
      box.addEventListener(type, (e) => e.stopPropagation());
    box.onchange = () => {
      const checked = box.checked;
      if (!active) {
        sync();
        return;
      }
      const existing = active.sources.find((s) => s.key === key);
      if (
        !checked &&
        existing?.edited &&
        !confirm(tr("להסיר את המקור שערכתם?", "Remove this edited source?"))
      ) {
        sync();
        return;
      }
      save((next) => {
        const sheet = next.items.find((s) => s.id === next.active);
        sheet.sources = sheet.sources.filter((s) => s.key !== key);
        if (checked) {
          const text = getText().trim();
          if (!text) throw Error("Empty source");
          sheet.sources.push({ key, ref, text });
        }
      });
    };
    return box;
  }
  function askLeave() {
    return (
      !dirty ||
      confirm(tr("לצאת בלי לשמור שינויים?", "Discard unsaved changes?"))
    );
  }
  dialog.oncancel = (e) => {
    if (!askLeave()) e.preventDefault();
  };
  dialog.onclose = () => {
    dirty = false;
    paper.replaceChildren();
    document.body.classList.remove("sheetPreview");
  };
  function screen(title) {
    dirty = false;
    paper.replaceChildren();
    document.body.classList.remove("sheetPreview");
    const h = el("h2", "", title);
    h.id = "sheetHeading";
    const x = button("×", () => {
      if (askLeave()) dialog.close();
    });
    x.setAttribute("aria-label", close);
    const head = el("div", "sheetHead");
    head.append(h, x);
    const body = el("div", "sheetBody");
    const actions = el("div", "sheetActions");
    dialog.replaceChildren(head, body, actions);
    if (!dialog.open) dialog.showModal();
    return { body, actions };
  }
  function dateLabel(date) {
    if (!date) return "";
    return new Intl.DateTimeFormat(
      en ? "en-u-ca-hebrew" : "he-IL-u-ca-hebrew",
      { day: "numeric", month: "long", year: "numeric" },
    ).format(new Date(date + "T12:00:00"));
  }
  function today() {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  }
  const collect = tr("בחירת מקורות", "Collect sources");
  function showList() {
    try {
      refresh();
    } catch {
      alert(problem);
      return;
    }
    const { body, actions } = screen(library);
    body.append(
      el(
        "p",
        "sheetHint",
        tr(
          "צרו דף ובחרו מקורות באמצעות תיבות הסימון לצד הפסוקים והפירושים. הבחירה נשמרת אוטומטית במכשיר זה.",
          "Create a sheet, then check passages and comments to add their full text. Selections save automatically on this device.",
        ),
      ),
    );
    for (const item of db.items) {
      const row = el("div", "sheetRow");
      const title = el("b", "", item.title);
      title.dir = "auto";
      row.append(
        title,
        el(
          "div",
          "sheetMeta",
          [
            item.name,
            item.date,
            dateLabel(item.date),
            tr("מקורות", "Sources") + " · " + item.sources.length,
          ].join(" · "),
        ),
      );
      const buttons = el("div", "sheetButtons");
      const selected = item.id === db.active;
      if (selected) row.classList.add("current");
      buttons.append(
        button(
          selected ? tr("המשך בחירה", "Continue collecting") : collect,
          () => activate(item.id),
          "primary",
        ),
        button(editLabel, () => edit(item)),
        button(previewLabel, () => preview(item)),
        button(
          tr("מחיקה", "Delete"),
          () => {
            if (
              confirm(
                tr("למחוק את דף המקורות?", "Delete this sheet?") +
                  "\n" +
                  item.title,
              ) &&
              save((next) => {
                next.items = next.items.filter((s) => s.id !== item.id);
                if (next.active === item.id) next.active = "";
              })
            )
              showList();
          },
          "danger",
        ),
      );
      row.append(buttons);
      body.append(row);
    }
    actions.append(button(create, () => edit(), "primary"));
    if (active) actions.append(button(stop.title, () => activate("")));
  }
  function edit(item) {
    if (!dialog.open)
      try {
        refresh();
      } catch {
        alert(problem);
        return;
      }
    const draft = item
      ? structuredClone(item)
      : {
          id: crypto.randomUUID(),
          date: today(),
          name: "",
          title: "",
          sources: [],
        };
    const { body, actions } = screen(
      item ? tr("עריכת דף מקורות", "Edit source sheet") : create,
    );
    const form = el("form", "sheetFields");
    form.id = "sheetForm";
    form.oninput = () => (dirty = true);
    function field(key, label, type = "text") {
      const wrap = el("label", "", label);
      const field = el("input");
      field.type = type;
      field.name = key;
      field.id = "sheet-" + key;
      field.required = true;
      field.dir = "auto";
      field.value = draft[key];
      if (type === "text") field.maxLength = 180;
      field.oninput = () => {
        draft[key] = field.value;
        field.setCustomValidity("");
      };
      wrap.append(field);
      form.append(wrap);
      return field;
    }
    const title = field("title", tr("כותרת", "Title"));
    const name = field("name", tr("שם", "Name"));
    const date = field("date", tr("תאריך", "Date"), "date");
    const hebrew = el("output");
    hebrew.id = "sheetHebrewDate";
    const update = () => (hebrew.textContent = dateLabel(date.value));
    date.addEventListener("input", update);
    update();
    const label = el("label", "", tr("תאריך עברי", "Hebrew date"));
    label.append(hebrew);
    form.append(label);
    body.append(form);
    const sources = el("div");
    body.append(sources);
    function draw() {
      sources.replaceChildren();
      draft.sources.forEach((source, i) => {
        const row = el("div", "sheetRow");
        const ref = el("b", "", source.ref);
        ref.dir = "auto";
        const text = el("textarea");
        text.rows = 4;
        text.dir = "auto";
        text.value = source.text;
        text.required = true;
        text.setAttribute("aria-label", source.ref);
        text.oninput = () => {
          dirty = true;
          source.text = text.value;
          source.edited = true;
        };
        function move(delta) {
          dirty = true;
          draft.sources.splice(i, 1);
          if (delta) draft.sources.splice(i + delta, 0, source);
          draw();
        }
        const up = button("↑", () => move(-1)),
          down = button("↓", () => move(1));
        up.disabled = i === 0;
        down.disabled = i === draft.sources.length - 1;
        up.title = tr("העברה למעלה", "Move up");
        down.title = tr("העברה למטה", "Move down");
        up.setAttribute("aria-label", up.title);
        down.setAttribute("aria-label", down.title);
        row.append(
          ref,
          text,
          up,
          down,
          button(remove, () => move(0), "danger"),
        );
        sources.append(row);
      });
    }
    draw();
    if (!item)
      body.append(
        el(
          "p",
          "sheetHint",
          tr(
            "לאחר השמירה סמנו קטעים בקורא כדי להוסיפם לדף.",
            "After saving, check passages in the reader to add them to this sheet.",
          ),
        ),
      );
    form.onsubmit = (e) => {
      e.preventDefault();
      for (const field of [title, name]) {
        if (!field.value.trim()) {
          field.setCustomValidity(tr("יש למלא שדה זה", "Enter a value"));
          field.reportValidity();
          return;
        }
      }
      for (const text of sources.querySelectorAll("textarea"))
        if (!text.reportValidity()) return;
      if (
        save((next) => {
          next.items = next.items.filter((s) => s.id !== draft.id);
          next.items.unshift(draft);
          next.active = e.submitter === finish ? "" : draft.id;
        })
      ) {
        dialog.close();
      }
    };
    const finish = el("button");
    finish.hidden = true;
    finish.type = "submit";
    form.append(finish);
    if (item)
      actions.append(
        button(
          tr("שמירה וסיום", "Save and finish"),
          () => form.requestSubmit(finish),
          "primary",
        ),
      );
    actions.append(
      button(
        item
          ? tr("שמירה והמשך בחירה", "Save and continue collecting")
          : tr("שמירה ובחירת מקורות", "Save and collect sources"),
        () => form.requestSubmit(),
        item ? "" : "primary",
      ),
      button(cancel, () => {
        if (askLeave()) showList();
      }),
    );
    title.focus();
  }
  // The preview and the printable document share the same content and order.
  function sheetDocument(item) {
    const page = el("div", "sourcePage");
    const masthead = el("div", "sheetMasthead");
    const brand = el("div", "sheetBrand");
    brand.dir = "ltr";
    brand.lang = "en";
    const logo = el("img");
    logo.src = "sheet-logo.svg";
    logo.alt = "";
    logo.width = logo.height = 44;
    const credit = el("div", "sheetCredit", "Created with ");
    credit.append(el("span", "", "KitveiKodesh"));
    brand.append(logo, credit);

    const dates = el("div", "sheetDates");
    const civil = el(
      "time",
      "",
      new Intl.DateTimeFormat(en ? "en-US" : "he-IL", {
        dateStyle: "long",
      }).format(new Date(item.date + "T12:00:00")),
    );
    civil.dateTime = item.date;
    dates.append(civil, el("div", "", dateLabel(item.date)));
    masthead.append(brand, dates);
    const title = el("div", "sourceTitle", item.title);
    const author = el("div", "sourceAuthor", item.name);
    title.dir = author.dir = "auto";
    page.append(masthead, title, author);

    item.sources.forEach(({ ref, text }, i) => {
      const entry = el("div", "sourceEntry");
      const caption = el("div", "sourceCaption");
      const reference = el("bdi", "", ref);
      const passage = el("div", "sourceQuote", text);
      passage.dir = "auto";
      caption.append(
        el("span", "sourceNumber", String(i + 1).padStart(2, "0")),
        reference,
      );
      entry.append(caption, passage);
      page.append(entry);
    });
    return page;
  }
  function preview(item) {
    const { body, actions } = screen(previewLabel);
    const page = sheetDocument(item);
    body.append(page);
    paper.append(page.cloneNode(true));
    document.body.classList.add("sheetPreview");
    const pdf = button(
      tr("ייצוא ל־PDF", "Export PDF"),
      async () => {
        if (!window.desktopPDF) {
          const previous = document.title;
          try {
            document.title = item.title;
            window.print();
          } finally {
            document.title = previous;
          }
          return;
        }
        pdf.disabled = true;
        try {
          await window.desktopPDF.save(item.title, en);
        } catch {
          alert(problem);
        } finally {
          pdf.disabled = false;
        }
      },
      "primary",
    );
    if (!window.desktopPDF)
      body.prepend(
        el(
          "p",
          "sheetHint",
          tr(
            "לייצוא בחרו בשמירה כ־PDF בחלון ההדפסה.",
            "To export, choose Save as PDF in the print dialog.",
          ),
        ),
      );
    actions.append(
      pdf,
      button(tr("הדפסה", "Print"), () => window.print()),
      button(editLabel, () => edit(item)),
      button(library, showList),
    );
  }
  function reload() {
    if (dialog.open) return;
    try {
      refresh();
    } catch {
      console.warn("Sheet storage unavailable");
    }
  }
  addEventListener("storage", reload);
  addEventListener("focus", reload);
  window.SourceSheets = {
    checkbox,
    get open() {
      return dialog.open;
    },
  };
  reload();
})();
