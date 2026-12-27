"""Export the page geometry, coverage, and a review queue without any OCR text."""

import csv
import json
from collections import Counter, defaultdict
from pathlib import Path

from headings import make_headers
from map import auto, pack
from match import root, texts, works
from volume import count, first, last, lines

rows = json.loads((root / "mapped.json").read_text())
conflicts = json.loads((root / "conflicts.json").read_text())
pages = pack(rows)
bywork = defaultdict(list)
bypage = defaultdict(list)
for r in rows:
    bywork[tuple(r[4:6])].append(r)
    bypage[r[0]].append(r)
opening = [0]
for n in range(1, count + 1):
    opening.append(min(r[0] for r in bywork[n, 0]))
opening, headers = make_headers(pages, opening)
assert opening == sorted(opening)
assert set(pages) == set(range(first, last + 1)), set(range(first, last + 1)) - set(
    pages
)

issues = defaultdict(list)
missing = defaultdict(Counter)
coverage = []
folder = Path("reports")
folder.mkdir(exist_ok=True)


def issue(p, priority, reason):
    if (priority, reason) not in issues[p]:
        issues[p].append((priority, reason))


def csvfile(name, fields, records):
    with (folder / name).open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(fields)
        w.writerows(records)


gaps = []
for (n, k), (words, _) in texts.items():
    group = sorted(bywork[n, k], key=lambda r: r[6])
    prev = 0
    prevpage = opening[n]
    mapped = 0
    for row in group + [None]:
        end = row[6] if row else len(words)
        assert prev <= end <= len(words)
        if end > prev:
            p = row[0] if row and prev else prevpage
            missing[p][k] += end - prev
            gaps.append(
                [
                    p,
                    n,
                    works[k],
                    prev + 1,
                    end,
                    end - prev,
                    words[prev][0] + 1,
                    words[end - 1][0] + 1,
                ]
            )
        if row:
            if row[0] < prevpage and prev:
                issue(row[0], 2, f"{works[k]} {n} goes back from PDF {prevpage}")
            prevpage = row[0]
            prev = row[7]
            mapped += prev - end
    coverage.append(
        [
            n,
            works[k],
            opening[n],
            mapped,
            len(words),
            len(words) - mapped,
            round(100 * mapped / len(words), 2),
        ]
    )

csvfile(
    "gaps.csv",
    [
        "Nearby PDF page",
        "Siman",
        "Work",
        "First word",
        "Last word",
        "Unmapped words",
        "First segment",
        "Last segment",
    ],
    sorted(gaps),
)
csvfile(
    "coverage.csv",
    [
        "Siman",
        "Work",
        "Opening PDF page",
        "Mapped words",
        "Available words",
        "Unmapped words",
        "Mapped %",
    ],
    coverage,
)
records = []
for p in range(first, last + 1):
    group = bypage[p]
    for k, num in missing[p].items():
        if not k:
            issue(
                p,
                2,
                f"Tur gap near this page ({num} words, siman {', '.join(map(str, sorted({g[1] for g in gaps if g[0] == p and g[2] == works[k]})))})",
            )
        elif num >= 20:
            issue(p, 2 if num >= 80 else 1, f"{works[k]} gaps nearby ({num} words)")
    weak = [r for r in group if not r[5] and r[9] is not None and r[9] < 65]
    if weak:
        issue(
            p,
            2 if len(weak) >= 3 else 1,
            f"Weak Tur matches at y = {', '.join(str(r[2]) for r in weak)}",
        )
    weak_comm = sum(1 for r in group if r[5] and r[9] < 68)
    if weak_comm >= max(5, len(group) * 0.08):
        issue(p, 1, f"{weak_comm} weak commentary lines")
    if str(p) in conflicts:
        issue(p, 1, f"{conflicts[str(p)]} overlapping lines omitted")
    if len(group) < 30:
        issue(p, 2, "Sparse page")
    src = sum(z - x for x, y, z, h, t in lines(p) if z - x > 120 and h >= 14)
    ratio = sum(r[3] - r[1] for r in group) / max(src, 1)
    if ratio < 0.60:
        issue(p, 2 if ratio < 0.45 else 1, f"Low line coverage ({ratio:.0%})")
    n = max(i for i, v in enumerate(opening) if v <= p)
    priority = max([s for s, _ in issues[p]] or [0])
    records.append(
        [
            p,
            n,
            priority,
            len(group),
            missing[p][0],
            sum(missing[p].values()) - missing[p][0],
            weak_comm,
            " · ".join(t for _, t in sorted(issues[p], reverse=True)),
        ]
    )

csvfile(
    "pages.csv",
    [
        "PDF page",
        "Navigation siman",
        "Priority (2 high, 1 review, 0 below thresholds)",
        "Lines",
        "Nearby Tur gaps (words)",
        "Nearby commentary gaps (words)",
        "Weak commentary lines",
        "Reasons",
    ],
    records,
)
totals = []
for work in works:
    mapped, total = [sum(row[j] for row in coverage if row[1] == work) for j in (3, 4)]
    totals.append([work, mapped, total])
    print(work, mapped, total, round(100 * mapped / total, 2))
print("Page priorities", Counter(r[2] for r in records))
print(
    "Pilot auto",
    sum(r[7] - r[6] for r in auto if r[4] <= 10),
    "of",
    sum(len(texts[n, 0][0]) for n in range(1, 11)),
)
print("Lines", len(rows))


def save(name, obj):
    path = Path("public") / name
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, separators=(",", ":")))
    tmp.replace(path)


save("classic.json", pages)
save("folios.json", {"starts": opening, "last": last, "headers": headers})
template = Path(__file__).with_name("report.html").read_text()
Path("public/review.html").write_text(
    template.replace("/*DATA*/", json.dumps([records, totals]))
)
