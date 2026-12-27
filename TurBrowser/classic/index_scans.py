"""Locate potential Tur openings and flag uncertain scans before typesetting."""

import csv
import json
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

from match import norm, plain, works
from rapidfuzz import fuzz

status = Path("reports/scan-status.json")
prior = json.loads(Path("public/pages.json").read_text())
names = ["Orach Chayim", "Yoreh Deah", "Even HaEzer", "Choshen Mishpat"]


def heb(n):
    out = ""
    for v, c in zip(
        [
            400,
            300,
            200,
            100,
            90,
            80,
            70,
            60,
            50,
            40,
            30,
            20,
            10,
            9,
            8,
            7,
            6,
            5,
            4,
            3,
            2,
            1,
        ],
        "תשרקצפעסנמלכיטחזוהדגבא",
    ):
        out += c * (n // v)
        n %= v
    return out.replace("יה", "טו").replace("יו", "טז")


def grams(s):
    return {s[i : i + 6] for i in range(len(s) - 5)}


def index_volume(v):
    part, vid = v["part"], v["volume"]
    root = Path(v["cache"])
    start = {int(k.split("-")[1]): p for k, (i, p) in prior.items() if i == vid}
    index = defaultdict(set)
    for n in start:
        doc = json.loads(Path(f"public/texts/{part}-{n}.json").read_text())
        for k in works:
            for chunk in doc.get(k, []):
                for g in grams(norm(plain(chunk))):
                    index[g].add(n)
    rare = {g: next(iter(ns)) for g, ns in index.items() if len(ns) == 1}
    votes = defaultdict(Counter)
    markers = []
    stats = {}
    for p in range(min(start.values()), v["pages"] + 1):
        lines = json.loads((root / f"{p}.json").read_text())
        strong = 0
        for x, y, z, h, t in lines:
            token = t.replace(" ", "")
            if (
                55 < z - x < 225
                and 485 < x < 1280
                and h >= 17
                and (
                    token[1:3] == "ימ"
                    or token.startswith(("םיוק", "ימן", "ימז", "םינקן"))
                    or token[2:5] in ("ימן", "ימז")
                )
                and len(token) <= 10
            ):
                markers.append((p, (x + z) // 2, y, token[4:]))
            if len(t) < 12:
                continue
            matches = Counter(rare[g] for g in grams(norm(t)) if g in rare)
            if matches:
                n, hits = matches.most_common(1)[0]
                if hits >= 4:
                    votes[n][p] += 1
                    strong += 1
        stats[p] = (len(lines), strong)
    # Ordered matching permits missing headings and multiple openings on one page.
    costs = {-1: (0, [])}
    for n, estimate in sorted(start.items()):
        refs = votes[n]
        supported = [p for p, c in refs.items() if c >= 5 and abs(p - estimate) < 9]
        expected = min(supported, key=lambda p: abs(estimate - p), default=estimate)
        new = {i: (score - 4, path + [None]) for i, (score, path) in costs.items()}
        for j, (p, x, y, raw) in enumerate(markers):
            if abs(p - expected) > 9 and abs(p - estimate) > 6:
                continue
            options = [v for i, v in costs.items() if i < j]
            if not options:
                continue
            score, path = max(options, key=lambda v: v[0])
            similar = fuzz.ratio(norm(heb(n)), norm(raw))
            support = refs[p] + refs[p + 1]
            delta = (
                similar * 0.045
                + min(5, support * 0.3)
                - min(abs(p - expected), abs(p - estimate)) * 1.5
                - abs(p - estimate) * 0.35
            )
            if delta < 0:
                continue
            if j not in new or score + delta > new[j][0]:
                new[j] = (score + delta, path + [(p, x, y, round(similar), support)])
        costs = dict(sorted(new.items(), key=lambda v: -v[1][0])[:25])
    _, path = max(costs.values(), key=lambda v: v[0])
    rows = []
    for n, match in zip(sorted(start), path):
        p, x, y, score, support = match or ("", "", "", 0, 0)
        reason = (
            "Missing heading"
            if not match
            else "Weak text support"
            if support < 5
            else "Check page shift"
            if abs(p - start[n]) > 3 and score < 65
            else ""
        )
        rows.append([names[part], vid, n, start[n], p, x, y, support, reason])
    end = max(
        [max(start.values())]
        + [
            p
            for p, (_, c) in stats.items()
            if c > 12 and votes[max(start)][p] > 8 and p <= max(start.values()) + 40
        ]
    )
    queue = [
        [names[part], vid, p, size, c]
        for p, (size, c) in stats.items()
        if p <= end and (c < 5 or size < 20)
    ]
    return rows, queue


def write(filename, fields, rows):
    dest = Path("reports") / filename
    tmp = dest.with_suffix(".tmp")
    with tmp.open("w", encoding="utf-8-sig", newline="") as handle:
        w = csv.writer(handle)
        w.writerow(fields)
        w.writerows(rows)
    tmp.replace(dest)


def export_csv(openings, issues):
    write(
        "scan-openings.csv",
        [
            "Chelek",
            "Volume ID",
            "Siman",
            "Prior PDF page",
            "Candidate PDF page",
            "Center x",
            "Center y",
            "Supporting lines",
            "Review",
        ],
        openings,
    )
    write(
        "scan-review.csv",
        [
            "Chelek",
            "Volume ID",
            "PDF page",
            "Detected rows",
            "Supporting lines",
        ],
        issues,
    )


def publish(openings, issues):
    export_csv(openings, issues)
    report = Path("public/scan-index.json")
    temp = report.with_suffix(".tmp")
    temp.write_text(
        json.dumps({"openings": openings, "issues": issues}, separators=(",", ":"))
    )
    temp.replace(report)


if __name__ == "__main__":
    done = set()
    openings = []
    issues = []
    while True:
        state = json.loads(status.read_text())
        for v in state["volumes"]:
            if v["volume"] in done or v["recognized"] != v["pages"]:
                continue
            rows, queue = index_volume(v)
            openings.extend(rows)
            issues.extend(queue)
            done.add(v["volume"])
            publish(openings, issues)
            print(
                v["volume"],
                len(rows),
                sum(bool(r[-1]) for r in rows),
                "to check",
                len(queue),
                "weak pages",
                flush=True,
            )
        if state["phase"] != "recognizing" or "--follow" not in sys.argv:
            break
        time.sleep(5)
