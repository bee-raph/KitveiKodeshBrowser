import json
import math
from bisect import bisect_left
from collections import Counter, defaultdict
from itertools import groupby
from pathlib import Path

from headings import fits_band, running
from match import norm, root, texts
from rapidfuzz import fuzz
from rapidfuzz.distance import Levenshtein
from volume import first, last, starts, pilot_volume

auto = json.load(open(root / "central.json"))
for row in reversed(auto):
    starts[row[4]] = row[0]
# Preserve the calibrated central lines from the pilot as reviewed overrides.
pilot = json.loads(Path(__file__).with_name("pilot-tur.json").read_text())
for row in pilot:
    if row[4] == 8 and row[6] == 0:
        row[6] = 2
pilot.append([109, 807, 376, 1039, 8, 0, 0, 2])
tur = (
    ([r + [22, None, None, ""] for r in pilot] + [r for r in auto if r[4] > 10])
    if pilot_volume
    else auto
)
by_page = defaultdict(list)
for r in tur:
    by_page[r[0]].append(r)


def data(page):
    return zip(
        json.load(open(root / f"{page}.json")),
        json.load(open(root / f"hit{page}.json")),
    )


bounds = {}
for k, (words, s) in texts.items():
    offsets = [0]
    for _, w in words:
        offsets.append(offsets[-1] + len(norm(w)))
    bounds[k] = offsets


def best(row, k, at):
    text = norm(row[4])
    body = texts[k][1]
    off = bounds[k]
    i = bisect_left(off, at)
    j = bisect_left(off, at + len(text))
    val = -1e6
    for a in range(max(0, i - 3), min(i + 3, len(off) - 1)):
        for b in range(max(a + 1, j - 4), min(j + 4, len(off))):
            target = body[off[a] : off[b]]
            d = Levenshtein.distance(text, target) + abs(off[a] - at) * 0.09
            if -d > val:
                val = -d
                start = a
                end = b
    return start, end, round(fuzz.ratio(text, body[off[start] : off[end]]))


def candidates(p):
    rows = []
    for row, options in data(p):
        x, y, z, h, t = row
        if z - x < 104 or h < 13:
            continue
        if any(
            page == p and abs(y - cy) < 21 and min(z, r) - max(x, l) > 16
            for page, l, cy, r, *_ in by_page[p]
        ):
            continue
        side = "R" if x >= 810 and z > 1050 else "L" if z < 1010 and x < 810 else "F"
        matches = {
            (n, k): (sc, at, end)
            for sc, n, k, at, end in options
            if k
            and fits_band(p, row, k)
            and starts[n] - 3 <= p <= starts[n + 1] + 3
            and sc >= 59
        }
        rows.append((row, side, matches))
    picks = []
    for row, side, options in rows:
        x, y, z, h, t = row
        bestScore = 0
        winner = None
        for key, (sc, at, end) in options.items():
            # Neighboring lines should agree on work, siman, and offset in reading order.
            support = 0
            for other, zone, others in rows:
                if other is row or key not in others or side != zone:
                    continue
                dy = other[1] - y
                if abs(dy) > 155 or not dy:
                    continue
                score, start, stop = others[key]
                if score < 66:
                    continue
                delta = start - end if dy > 0 else at - stop
                if -10 <= delta <= max(10, (abs(dy) - 23) * 1.9):
                    support += min(12, score - 60) * (1 if abs(delta) < 9 else 0.44)
            quality = sc + min(26, support)
            if quality > bestScore:
                bestScore = quality
                winner = (key, at, sc, support)
        if not winner:
            continue
        key, at, sc, support = winner
        if not support and (sc < 82 or len(norm(t)) < 21):
            continue
        if bestScore < 76:
            continue
        a, b, fit = best(row, key, at)
        if fit < 60 or (fit < 74 and support < 5):
            continue
        picks.append([p, x, y, z, *key, a, b, h, fit, round(bestScore), t])
    return picks


def weight(row):
    return (row[10] - 62) * math.sqrt(row[7] - row[6])


def combine(rows):
    # Reconcile the ends of adjacent lines and omit duplicate quotes.
    out = []
    used = defaultdict(set)
    for row in sorted(rows, key=weight, reverse=True):
        p, x, y, z, n, k, a, b, h, fit, quality, t = row
        taken = used[n, k]
        while a in taken:
            a += 1
        while b - 1 in taken:
            b -= 1
        if a >= b or any(i in taken for i in range(a, b)):
            continue
        if (b - a) < 0.69 * (row[7] - row[6]):
            continue
        row[6:8] = a, b
        taken.update(range(a, b))
        out.append(row)
    return sorted(out, key=lambda row: (row[4], row[5], row[6]))


def bridge(rows):
    for left, right in zip(rows, rows[1:]):
        p, x, y, z, n, k, a, b, h, *_ = left
        end = right[6]
        if left[4:6] != right[4:6] or not 0 < end - b <= 3:
            continue
        if (
            right[0] == p
            and 20 < right[2] - y < 56
            and abs(right[1] - x) < 450
            or right[0] == p + 1
            and right[2] < y
        ):

            def cost(r, a, b):
                off = bounds[n, k]
                return Levenshtein.distance(
                    norm(r[-1]), texts[n, k][1][off[a] : off[b]]
                )

            q = min(
                range(b, end + 1),
                key=lambda i: cost(left, a, i) + cost(right, i, right[7]),
            )
            left[7] = right[6] = q


def recover(rows):
    # Refine local omissions only where both the text and page are constrained
    # by the positions of surrounding matches.
    result = []
    for key, group in groupby(rows, key=lambda r: tuple(r[4:6])):
        group = list(group)
        for i, row in enumerate(group):
            around = group[max(0, i - 3) : i] + group[i + 1 : i + 4]
            if (
                around
                and all(abs(r[0] - row[0]) > 0 for r in around)
                and row[9] < 83
                and len(group) > 6
            ):
                continue
            result.append(row)
    occupied = {(r[0], r[2], r[1]) for r in result}
    unused = defaultdict(list)
    for page in range(first, last + 1):
        for r, v in data(page):
            x, y, z, h, t = r
            if (page, y, x) in occupied or h < 13 or z - x < 70:
                continue
            if any(
                p == page and abs(y - b) < 22 and min(z, c) - max(x, a) > 10
                for p, a, b, c, *_ in by_page[page]
            ):
                continue
            unused[page].append(r)
    extra = []
    for key, g in groupby(result, key=lambda r: tuple(r[4:6])):
        group = list(g)
        n, k = key
        w, body = texts[key]
        off = bounds[key]
        for left, right in zip(
            [[group[0][0]] + [0] * 7] + group,
            group + [[group[-1][0]] + [0] * 5 + [len(w)]],
        ):
            a, b = left[7], right[6]
            if b - a < 2:
                continue
            for page in range(left[0], right[0] + 1):
                for row in unused[page]:
                    if not fits_band(page, row, k):
                        continue
                    x, y, z, h, t = row
                    text = norm(t)
                    if len(text) < 6:
                        continue
                    hit = fuzz.partial_ratio_alignment(
                        text, body[off[a] : off[b]], score_cutoff=59
                    )
                    if not hit or hit.src_end - hit.src_start < len(text) * 0.75:
                        continue
                    u, v, score = best(row, key, off[a] + hit.dest_start)
                    if (
                        u < a
                        or v > b
                        or score < 60
                        or len(body[off[u] : off[v]]) < len(text) * 0.65
                    ):
                        continue
                    if (
                        min(
                            abs(y - r[2]) if r[0] == page and len(r) > 8 else 4000
                            for r in (left, right)
                        )
                        > 175
                        and score < 71
                    ):
                        continue
                    extra.append([page, x, y, z, n, k, u, v, h, score, score + 8, t])
    for r in sorted(extra, key=weight, reverse=True):
        pos = r[0], r[2], r[1]
        if pos not in occupied:
            result.append(r)
            occupied.add(pos)
    return combine(result)


def restore_interior_lines(rows):
    """Resolve a single skipped baseline bounded by two reliable source matches.

    Expanded references often cause a poor full-line OCR score. Only consider
    unused words between adjacent intervals on the same page and column.
    """
    extra = []
    adjacent = {tuple(a[:8]): b for a, b in zip(rows, rows[1:])}
    for page, group in groupby(sorted(rows, key=lambda r: r[0]), key=lambda r: r[0]):
        placed = list(group)
        occupied = placed + by_page[page]
        extra_on_page = []
        raw = list(data(page))
        mid, _, labels = running(page, placed)

        def column(x, z):
            if x < mid - 60 and z > mid + 60:
                return "full"
            return "left" if x + z < 2 * mid else "right"

        for left, right in zip(placed, placed[1:]):
            _, x, y, z, n, k, _, a = left[:8]
            b = right[6]
            if (
                adjacent.get(tuple(left[:8])) is not right
                or left[4:6] != right[4:6]
                or not 0 < b - a <= 26
            ):
                continue
            pitch = 40 if k <= 2 else 35
            if abs(right[2] - y - 2 * pitch) > 11 or min(left[9], right[9]) < 65:
                continue
            if min(z, right[3]) - max(x, right[1]) < 50:
                continue
            text = texts[n, k][1][bounds[n, k][a] : bounds[n, k][b]]
            choices = []
            for row, matches in raw:
                l, cy, r, h, t = row
                if (
                    abs(cy - (y + right[2]) / 2) > 9
                    or h < 13
                    or not fits_band(page, row, k)
                ):
                    continue
                # Never use a full-width row to bridge two side columns, or
                # extend through a column change without a shared text area.
                side = column(l, r)
                if any(column(v[1], v[3]) not in (side, "full") for v in (left, right)):
                    continue
                if k <= 2 and side != "full" and cy < 660:
                    title = next(
                        (
                            author
                            for author, tx, _ in labels
                            if (tx < mid) == (side == "left")
                        ),
                        None,
                    )
                    if title != k:
                        continue
                if (
                    min(r, z) - max(l, x) < 40
                    or min(r, right[3]) - max(l, right[1]) < 40
                ):
                    continue
                if any(
                    abs(other[2] - cy) < 26 and min(other[3], r) - max(other[1], l) > 10
                    for other in occupied + extra_on_page
                ):
                    continue
                recognized = norm(t)
                if not recognized or not text or len(text) > (r - l) / 9 + 3:
                    continue
                fit = round(fuzz.ratio(text, recognized))
                partial = fuzz.partial_ratio(text, recognized)
                if any(
                    (nn, kk) != (n, k)
                    and kk
                    and score >= 80
                    and score > max(fit, partial) + 6
                    and fits_band(page, row, kk)
                    for score, nn, kk, *_ in matches
                ):
                    continue
                if (fit >= 55 or (fit >= 42 and partial >= 85)) and (
                    len(text) >= 5 or fit >= 75
                ):
                    choices.append([page, l, cy, r, n, k, a, b, h, fit, fit, t])
            if len(choices) == 1:
                extra_on_page.extend(choices)
        extra.extend(extra_on_page)
    return rows + extra


def pack(rows):
    pages = defaultdict(list)
    for p, x, y, z, n, k, a, b, h, *_ in rows:
        # Each line stores Sefaria segment and word intervals, never OCR output.
        src = texts[n, k][0]
        parts = []
        for j, chunk in groupby(range(a, b), lambda u: src[u][0]):
            loc = list(chunk)
            start = loc[0] - next(i for i, pair in enumerate(src) if pair[0] == j)
            parts.append([j, start, start + len(loc)])
        pages[p].append([x, y, z, h, n, k, parts])
    for p in pages:
        pages[p].sort(key=lambda r: (r[5], r[4], r[6][0]))
    return pages


def assemble():
    rows = combine([r for p in range(first, last + 1) for r in candidates(p)])
    rows = recover(rows)
    bridge(rows)
    # Reject collisions in physical space even when passages differ.
    conflicts = Counter()
    accepted = defaultdict(list)
    for row in tur + sorted(rows, key=weight, reverse=True):
        p, x, y, z = row[:4]
        if any(
            abs(y - v[2]) < 25 and min(z, v[3]) - max(x, v[1]) > 12 for v in accepted[p]
        ):
            conflicts[p] += 1
            continue
        accepted[p].append(row)
    rows = [r for page in accepted.values() for r in page]
    ordered = sorted((r for r in rows if r[5]), key=lambda r: (r[4], r[5], r[6]))
    rows = [r for r in rows if not r[5]] + restore_interior_lines(ordered)
    (root / "mapped.json").write_text(json.dumps(rows, ensure_ascii=False))
    (root / "conflicts.json").write_text(json.dumps(conflicts))


if __name__ == "__main__":
    assemble()
