"""Reviewed scan anchors. Only publish word intervals from the local Sefaria edition."""

import csv
import json
import re
from functools import cache
from pathlib import Path
from fontTools.ttLib import TTFont

root = Path("public")
works = ["Tur", "Beit Yosef", "Bach", "Prisha", "Drisha", "Darkhei Moshe"]
edition = json.loads((root / "edition.json").read_text())


def write(name, value):
    (root / name).write_text(
        json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    )


@cache
def source(part, n, k):
    doc = json.loads((root / f"texts/{part}-{n}.json").read_text())

    def plain(s):
        return re.sub("<[^>]*>", "", s).replace("&nbsp;", " ").replace("&amp;", "&")

    return [
        (j, i, w)
        for j, s in enumerate(doc[works[k]])
        for i, w in enumerate(plain(s).split())
    ]


@cache
def metrics(k):
    face = {0: "Vilna-Bold", 4: "Vilna"}.get(k, "Rashi")
    font = TTFont(root / f"fonts/Mekorot-{face}.ttf")
    scale = {0: 36, 3: 24}.get(k, 27) / font["head"].unitsPerEm
    return {
        chr(code): font["hmtx"][name][0] * scale
        for code, name in font.getBestCmap().items()
    }


# Volume, PDF page, siman, work, first word, column break, exclusive end, title Y
columns = [
    (14, 551, 478, 3, 851, 1438, 1981, 148),
    (20, 288, 99, 4, 2390, 3296, 4195, 148),
    (21, 34, 245, 5, 343, 750, 1239, 148),
    (8, 101, 4, 4, 1568, 2280, 2987, 148),
    (23, 49, 120, 4, 1690, 2312, 2937, 148),
    (23, 396, 154, 4, 2423, 3051, 3681, 148),
    (23, 397, 154, 4, 3681, 4309, 4958, 148),
    (6, 194, 49, 4, 2681, 3244, 3791, 445),
    (3, 71, 207, 4, 2999, 3595, 4267, 148),
    (3, 197, 216, 4, 2185, 2798, 3431, 460),
]
targets = (
    {(v, p) for v, p, *_ in columns}
    | {(0, p) for p in [183, 309, 310, 311, 324, 325, 365]}
    | {(5, 289)}
)
notes = {
    (14, p): "Calendar or editorial material without aligned Sefaria text"
    for p in range(325, 330)
}
notes.update(
    {
        (0, p): "Separate introduction without a continuous source match"
        for p in [397, 398, 399, 401, 402, 403, 404, 406]
    }
)
notes.update(
    {
        (6, 402): "Supplementary responsum without a source match",
        (19, 460): "Printed summary only",
        (8, 197): "Printed summary only",
    }
)
counts = {}
for v in sorted({v for v, p in targets}):
    book = edition[str(v)]
    part = book["part"]
    path = f"daf-{v}.json"
    data = json.loads((root / path).read_text())
    rows, headers = data["rows"], data["headers"]
    occupied = set()
    if v == 0:
        # These are part of the Darkhei Moshe introduction, after siman 38.
        for p in (400, 405, 407):
            notes[v, p] = "Separate introduction, rejected incidental Tur match"
            if p in book["pages"]:
                book["pages"].remove(p)
                del rows[str(p)], headers[str(p)]
        occupied.add((38, 0))

    def begin(p, titles, chapter=None):
        global lines, header
        assert str(p) not in rows or headers[str(p)].get("reviewed"), (v, p)
        lines = rows[str(p)] = []
        header = headers[str(p)] = dict(
            center=919, top=93, works=titles, chapters=[], reviewed=True
        )
        if p not in book["pages"]:
            book["pages"].append(p)
        if chapter:
            n, y = chapter
            old = book["starts"][str(n)]
            prev = headers[str(old)]
            prev["chapters"] = [c for c in prev["chapters"] if c[0] != n]
            book["starts"][str(n)] = p
            header["chapters"].append([n, 919, y])

    def add(n, k, a, b, y, side=0, below=0):
        # Stay on one side even after the center column ends.
        src = source(part, n, k)
        assert 0 <= a < b <= len(src), (v, n, k, b, len(src))
        key = (n, k)
        if key not in occupied:
            occupied.add(key)
            for page, rr in rows.items():
                if (v, int(page)) in targets:
                    continue
                for _, _, _, _, m, l, parts in rr:
                    if (m, l) == key:
                        for j, start, end in parts:
                            occupied.update((n, k, j, i) for i in range(start, end))
        widths = metrics(k)
        pitch = [48, 37, 37, 37, 32 if v == 20 else 37, 38][k]
        line = []
        for j, i, w in src[a:b]:
            if (n, k, j, i) in occupied:
                # Never join across an interval already assigned to another page.
                if line:
                    lines.append([x, y, z, 22, n, k, line])
                    y += pitch
                    line = []
                continue
            occupied.add((n, k, j, i))
            size = sum(widths.get(c, 15) for c in w)
            if line and used + widths[" "] + size > z - x - 6:
                lines.append([x, y, z, 22, n, k, line])
                y += pitch
                line = []
            if not line:
                x, z = (578, 1260) if not k else (115, 1723)
                if side:
                    x, z = (
                        ((1290, 1710) if y < below else (945, 1710))
                        if side > 0
                        else ((128, 548) if y < below else (128, 893))
                    )
                    if k >= 3:
                        x, z = (943, 1689) if side > 0 else (149, 895)
                used = 0
            used += size + (widths[" "] if line else 0)
            if line and line[-1][:1] == [j] and line[-1][2] == i:
                line[-1][2] += 1
            else:
                line.append([j, i, i + 1])
        if line:
            lines.append([x, y, z, 22, n, k, line])
            y += pitch
        return y

    for vol, p, n, k, a, m, b, y in columns:
        if vol != v:
            continue
        begin(p, [[k, 919, y]])
        if v == 14:
            header["printAttribution"] = "דרישה"
        add(n, k, a, m, y + 49, 1)
        add(n, k, m, b, y + 49, -1)
    if v == 5:
        begin(289, [[1, 1400, 98], [4, 919, 325]])
        add(383, 1, 436, 469, 165)
        add(383, 4, 182, 203, 375)
    if v == 0:
        right = [[1, 1480, 98], [2, 358, 98]]
        left = [[1, 358, 98], [2, 1480, 98]]
        begin(183, right, (15, 350))
        end = add(15, 0, 0, 18, 415)
        add(15, 1, 0, 94, 400, 1, end)
        add(15, 2, 0, 200, 170, -1, end)
        begin(309, right + [[5, 919, 1700]])
        end = add(32, 0, 505, 593, 168)
        add(32, 1, 2260, 2353, 575, 1, end)
        add(32, 2, 1967, 2200, 168, -1, end)
        add(32, 5, 0, 43, 1750, 1)
        add(32, 5, 43, 86, 1750, -1)
        begin(310, left)
        end = add(32, 0, 593, 693, 168)
        add(32, 1, 2353, 2770, 168, -1, end)
        add(32, 2, 2200, 2538, 168, 1, end)
        begin(311, right, (33, 350))
        end = add(33, 0, 0, 9, 415)
        add(32, 1, 2770, 2876, 168, 1, end)
        add(33, 2, 0, 106, 410, -1, end)
        begin(324, left + [[5, 919, 1850]])
        end = add(33, 0, 724, 747, 168)
        add(33, 1, 4059, 4408, 168, -1, end)
        add(33, 2, 2933, 3074, 168, 1, end)
        add(33, 5, 313, 352, 1900)
        begin(325, [[1, 1480, 98]])
        add(33, 1, 4408, 4543, 168, 1, 1500)
        begin(365, right, (37, 560))
        add(36, 0, 320, 342, 168)
        end = add(37, 0, 0, 9, 625)
        add(36, 1, 1242, 1260, 168, 1, end)
        add(37, 1, 0, 29, 625, 1, end)
        add(37, 2, 0, 12, 350, -1, end)
    book["pages"].sort()
    for vol, p in sorted(targets):
        if vol != v:
            continue
        rr = rows[str(p)]
        titles = sorted(set(r[5] for r in rr))
        notes[v, p] = "Reviewed partial alignment: " + ", ".join(
            works[k] for k in titles
        )
        if v == 14:
            notes[v, p] += " (scan credits Drisha)"
        print(v, p, len(rr), max(r[1] for r in rr), notes[v, p])
    for n, k in (pair for pair in occupied if len(pair) == 2):
        counts[str(v), str(n), works[k]] = [
            sum(
                b - a
                for rr in rows.values()
                for r in rr
                if r[4:6] == [n, k]
                for j, a, b in r[6]
            ),
            len(source(part, n, k)),
        ]
    write(path, data)
write("edition.json", edition)
for report in ("mapping", "coverage"):
    path = Path(f"reports/tur-{report}.csv")
    table = list(csv.reader(path.open()))
    for r in table[1:]:
        if report == "mapping":
            r[3] = notes.get((int(r[1]), int(r[2])), r[3])
        elif tuple(r[1:4]) in counts:
            r[4:] = counts.pop(tuple(r[1:4]))
    if report == "coverage":
        for (v, n, w), values in sorted(counts.items()):
            table.append([next(r[0] for r in table[1:] if r[1] == v), v, n, w, *values])
    with path.open("w", newline="") as f:
        csv.writer(f).writerows(table)
