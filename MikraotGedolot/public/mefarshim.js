// Keep all optional study material inside the dialog, separate from the printable spread.
export function createLibrary(prefs, save) {
  const $ = (selector) => document.querySelector(selector);
  function node(tag, cls = "", value = "") {
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = value;
    return el;
  }
  const tabs = {
    all: ReaderUI.t("הכל"),
    early: ReaderUI.t("ראשונים"),
    rashi: ReaderUI.t("מפרשי רש״י"),
    late: ReaderUI.t("אחרונים"),
    targum: ReaderUI.t("תרגום"),
    writings: ReaderUI.t("כתובים ומגילות"),
    star: "★",
  };
  const favorites = new Set(prefs.favoriteCommentaries || []);
  const dialog = $("#mf"),
    text = $("#mfText"),
    tools = $("#mfTools"),
    list = $("#mfList"),
    filter = $("#mfFilter");
  const cache = new Map(),
    pending = new Map();
  let worker,
    request = 0,
    generation = 0,
    series,
    editions,
    book,
    segment,
    index,
    scope,
    tab,
    active;
  let font = Number(prefs.commentarySize) || 23;
  function resize(delta) {
    font = Math.max(16, Math.min(40, font + delta));
    text.style.setProperty("--mfSize", font + "px");
    if (delta) {
      prefs.commentarySize = font;
      save();
    }
  }
  resize(0);
  $("#mfLess").onclick = () => resize(-2);
  $("#mfMore").onclick = () => resize(2);
  function load(key) {
    if (cache.has(key)) {
      const hit = cache.get(key);
      cache.delete(key);
      cache.set(key, hit);
      return hit;
    }
    const result = new Promise((resolve, reject) => {
      if (!worker) {
        worker = new Worker(new URL("./mefarshim-worker.js", import.meta.url));
        worker.onmessage = ({ data: { id, error, value } }) => {
          const task = pending.get(id);
          pending.delete(id);
          if (error) task.reject(Error(error));
          else task.resolve(value);
        };
        worker.onerror = () => {
          for (const task of pending.values())
            task.reject(Error("Commentary worker failed"));
          pending.clear();
          worker.terminate();
          worker = null;
        };
      }
      pending.set(++request, { resolve, reject });
      worker.postMessage({ id: request, key });
    });
    cache.set(key, result);
    result.catch(() => cache.delete(key));
    if (cache.size > 10) cache.delete(cache.keys().next().value);
    return result;
  }
  function action(label, fn, pressed) {
    const b = node("button", "", label);
    b.onclick = fn;
    if (pressed !== undefined) b.setAttribute("aria-pressed", pressed);
    return b;
  }
  function select(label, options, value, fn) {
    const el = node("select");
    el.setAttribute("aria-label", label);
    for (const [id, name] of options) el.add(new Option(name, id));
    el.value = value;
    el.onchange = () => fn(+el.value);
    return el;
  }
  function name(sid) {
    return series[sid][ReaderUI.en ? 0 : 1];
  }
  function normalize(s) {
    return s
      .normalize("NFD")
      .replace(/[\u0591-\u05c7"'׳״\s]/g, "")
      .toLowerCase();
  }
  // Copy only known text formatting and embedded offline diagrams. Never
  // insert source HTML, event handlers, remote images or external styles.
  function formatted(raw) {
    const tpl = node("template");
    tpl.innerHTML = raw;
    const root = node("div", "mfContent");
    function append(src, parent) {
      for (const child of src.childNodes) {
        if (child.nodeType === 3) {
          parent.append(child.data);
          continue;
        }
        if (child.nodeType !== 1) continue;
        if (child.localName === "img") {
          const src = child.getAttribute("src") || "";
          if (/^data:image\/png;base64,[\w+/=\s]+$/.test(src)) {
            const img = node("img");
            img.alt = ReaderUI.t("תרשים");
            img.src = src;
            parent.append(img);
          }
        } else if (
          ["b", "strong", "big", "small", "i", "br", "sup"].includes(
            child.localName,
          )
        ) {
          const el = node(child.localName);
          append(child, el);
          parent.append(el);
        } else append(child, parent);
      }
    }
    append(tpl.content, root);
    return root;
  }
  function scopeRows(mode) {
    if (mode === "library") return editions.map((_, eid) => [eid]);
    if (mode === "page") return index;
    return index.filter(
      ([, i, lo, hi]) => lo && segment >= lo && segment <= hi,
    );
  }
  function fail(error, id) {
    if (generation !== id) return;
    text.textContent = ReaderUI.t(
      "לא ניתן לקרוא את הקובץ המקומי. נסו לפתוח שוב.",
    );
    text.setAttribute("aria-busy", "false");
    console.error(error);
  }
  async function read(eid, rows, chunk = 0, variants) {
    const id = ++generation;
    const [sid, enTitle, heTitle, , version, license, count, chunks] =
      editions[eid];
    const title = ReaderUI.en ? enTitle : heTitle;
    const library = scope === "library";
    const slice = library
      ? [chunks[chunk]]
      : chunks.filter(([start], n) =>
          rows.some(([i]) => i >= start && i < (chunks[n + 1]?.[0] ?? count)),
        );
    const star = action(
      favorites.has(sid) ? "★" : "☆",
      () => {
        if (favorites.has(sid)) favorites.delete(sid);
        else favorites.add(sid);
        prefs.favoriteCommentaries = [...favorites];
        save();
        $("#mfTabs button:last-child").disabled = !scopeRows(scope).some(
          ([id]) => favorites.has(editions[id][0]),
        );
        if (tab === "star") {
          if (!favorites.size) tab = "all";
          draw();
        } else {
          star.textContent = favorites.has(sid) ? "★" : "☆";
          star.setAttribute("aria-pressed", favorites.has(sid));
        }
      },
      favorites.has(sid),
    );
    star.setAttribute("aria-label", ReaderUI.t("מועדפים"));
    tools.replaceChildren(star);
    if (library) {
      const opts = editions.flatMap(([s, , he], n) =>
        sid === s ? [[n, ReaderUI.en ? editions[n][1] : he]] : [],
      );
      tools.append(
        select(ReaderUI.t("חיבור וספר"), opts, eid, (n) => read(n, [])),
      );
      if (chunks.length > 1) {
        const prev = action("→", () => read(eid, [], chunk - 1)),
          next = action("←", () => read(eid, [], chunk + 1));
        prev.disabled = !chunk;
        next.disabled = chunk === chunks.length - 1;
        prev.title = ReaderUI.t("הקודם");
        next.title = ReaderUI.t("הבא");
        tools.append(
          prev,
          select(
            ReaderUI.t("מתחיל בקטע"),
            chunks.map(([, a], i) => [i, ReaderUI.address(a)]),
            chunk,
            (n) => read(eid, [], n),
          ),
          next,
        );
      }
    } else {
      if (variants.size > 1) {
        const options = [...variants.keys()].map((n) => [
          n,
          editions[n][ReaderUI.en ? 1 : 2],
        ]);
        tools.append(
          select(ReaderUI.t("מהדורה"), options, eid, (n) =>
            read(n, [...variants.get(n)], 0, variants),
          ),
        );
      } else tools.append(node("strong", "", title));
      tools.append(
        action(ReaderUI.t("לחיבור המלא"), () => {
          scope = "library";
          filter.value = "";
          draw(
            sid,
            eid,
            chunks.findLastIndex(([start]) => start <= rows[0][0]),
          );
        }),
      );
    }
    text.setAttribute("aria-busy", "true");
    text.textContent = ReaderUI.t("טוען…");
    try {
      const parts = await Promise.all(
        slice.map(([start]) => load("t" + eid + "-" + start)),
      );
      if (generation !== id) return;
      const body = document.createDocumentFragment();
      const wanted = new Map(rows);
      parts.forEach((part, j) =>
        part.forEach(([addr, raw], offset) => {
          const i = slice[j][0] + offset;
          if (!library && !wanted.has(i)) return;
          const item = node("article"),
            head = node("div", "mfRef");
          const ref = title + " · " + ReaderUI.address(addr);
          const src = [
            ReaderUI.t("לפי הפסוק"),
            ReaderUI.t("קישור ישיר"),
            ReaderUI.t("דרך פירוש לפסוק"),
          ][wanted.get(i)];
          const content = formatted(raw);
          const copy = action(ReaderUI.t("העתקה"), async () => {
            try {
              await navigator.clipboard.writeText(
                ref + "\n" + content.innerText,
              );
              copy.textContent = ReaderUI.t("הועתק");
            } catch {
              copy.textContent = ReaderUI.t("ההעתקה נכשלה");
            }
          });
          head.append(
            node(
              "span",
              "",
              ReaderUI.address(addr) + (library ? "" : " · " + src),
            ),
            SourceSheets.checkbox(
              "tanakh-mf:" + enTitle + ":" + addr,
              ref,
              () => content.innerText,
            ),
            copy,
          );
          item.append(head, content);
          body.append(item);
        }),
      );
      body.append(
        node(
          "p",
          "mfEdition",
          [ReaderUI.t("ספריא"), version, license].filter(Boolean).join(" · "),
        ),
      );
      text.replaceChildren(body);
      text.scrollTop = 0;
      text.setAttribute("aria-busy", "false");
    } catch (error) {
      fail(error, id);
    }
  }
  function draw(preferred, edition, chunk) {
    const rows = scopeRows(scope),
      groups = new Map();
    for (const [eid, i, , , via] of rows) {
      const sid = editions[eid][0];
      if (!groups.has(sid)) groups.set(sid, new Map());
      const works = groups.get(sid);
      if (!works.has(eid)) works.set(eid, new Map());
      const items = works.get(eid);
      if (!items.has(i) || items.get(i) > via) items.set(i, via);
    }
    $("#mfScope").replaceChildren(
      ...[
        ["segment", ReaderUI.t("הפסוק")],
        ["page", ReaderUI.t("הפרק")],
        ["library", ReaderUI.t("כל הספרייה")],
      ].map(([k, label]) => {
        const b = action(
          label,
          () => {
            scope = k;
            tab = "all";
            filter.value = "";
            draw();
          },
          scope === k,
        );
        b.disabled = k === "segment" && !segment;
        return b;
      }),
    );
    const belongs = (k, sid) =>
      k === "all" || (k === "star" ? favorites.has(sid) : series[sid][2] === k);
    $("#mfTabs").replaceChildren(
      ...Object.entries(tabs).map(([k, label]) => {
        const b = action(
          label,
          () => {
            tab = k;
            filter.value = "";
            draw();
          },
          tab === k,
        );
        b.disabled = ![...groups.keys()].some((sid) => belongs(k, sid));
        if (k === "star") b.title = ReaderUI.t("מועדפים");
        return b;
      }),
    );
    const query = normalize(filter.value);
    const choices = [...groups.keys()].filter(
      (sid) =>
        belongs(tab, sid) &&
        normalize(name(sid) + series[sid].slice(0, 2).join("")).includes(query),
    );
    active = choices.includes(preferred) ? preferred : choices[0];
    const show = (sid, initial = false) => {
      active = sid;
      for (const b of list.children)
        b.setAttribute("aria-pressed", +b.dataset.sid === sid);
      const works = groups.get(sid);
      const eid =
        initial && works.has(edition)
          ? edition
          : ([...works.keys()].find((n) => editions[n][3] === book) ??
            works.keys().next().value);
      return read(
        eid,
        [...works.get(eid)],
        initial && eid === edition ? chunk : 0,
        works,
      );
    };
    list.replaceChildren(
      ...choices.map((sid) => {
        const b = action(name(sid), () => show(sid));
        // Library groups have one entry per edition, without individual links.
        const count = [...groups.get(sid)].reduce(
          (n, [eid, items]) =>
            n + (scope === "library" ? editions[eid][6] : items.size),
          0,
        );
        b.append(node("small", "", String(count)));
        b.dataset.sid = sid;
        return b;
      }),
    );
    list.scrollTop = 0;
    if (active !== undefined) {
      list
        .querySelector('[data-sid="' + active + '"]')
        .scrollIntoView({ block: "nearest", inline: "nearest" });
      return show(active, true);
    }
    generation++;
    tools.replaceChildren();
    text.setAttribute("aria-busy", "false");
    text.textContent = query
      ? ReaderUI.t("לא נמצאו מפרשים בחיפוש זה.")
      : scope === "segment"
        ? ReaderUI.t("אין קישור ישיר לפסוק זה.")
        : ReaderUI.t("אין פירושים בתצוגה זו.");
    if (scope !== "library")
      text.append(
        action(
          scope === "segment"
            ? ReaderUI.t("לכל הפרק")
            : ReaderUI.t("לכל הספרייה"),
          () => {
            scope = scope === "segment" ? "page" : "library";
            tab = "all";
            filter.value = "";
            draw();
          },
        ),
      );
  }
  filter.oninput = () => draw(active);
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    generation++;
    index = null;
    for (const el of [tools, list, text, $("#mfTabs"), $("#mfScope")])
      el.replaceChildren();
  });
  async function open(location) {
    const id = ++generation;
    segment = location.verse == null ? 0 : location.verse + 1;
    book = location.book;
    filter.value = "";
    filter.disabled = true;
    try {
      const [catalog, chapters] = await Promise.all([
        load("catalog"),
        load("book" + book),
      ]);
      if (id !== generation) return;
      [series, editions] = catalog;
      index = chapters[location.chapter];
      scope = segment ? "segment" : "page";
      tab = "all";
      filter.disabled = false;
      return draw();
    } catch (error) {
      fail(error, id);
    }
  }
  return { open };
}
