"""Identify printed heading positions. Never export the recognized text."""

from functools import lru_cache

import numpy as np
from match import root
from read import chars
from volume import count, first, last, lines, pilot_volume


@lru_cache(None)
def positions(p):
    # Small headings in the lower half occupy a line of their own across both columns.
    data = lines(p)
    lower = {}
    chapters = []
    for x, y, z, h, t in data:
        mid = (x + z) // 2
        w = z - x
        token = t.replace(" ", "")
        if (
            55 < w < 180
            and 550 < x < 1200
            and h >= 18
            and (token[1:3] == "ימ" or token.startswith("םיוק"))
        ):
            chapters.append([mid, y])
        if not (
            630 < mid < 1150 and 58 < w < 105 and (y > 500 or p == 122) and h >= 12
        ):
            continue
        if any(abs(b - y) < 15 and c - a > 150 for a, b, c, *_ in data):
            continue
        k = 3 if token.startswith("פ") else 4 if token.startswith("ד") else None
        if pilot_volume and (p, y) in [(101, 1922), (116, 1490)]:
            k = 3
        if pilot_volume and (p, y) in [(104, 2288), (438, 1831)]:
            k = 4
        if k and (k not in lower or "יש" in token):
            lower[k] = [mid, y]
    return chapters, lower


def running(p, rows):
    # Match each side separately. Sometimes both columns carry Beit Yosef.
    x, y, w, h, _, ids = np.load(root / f"g{p}.npy").T
    cy = y + h / 2
    cx = x + w / 2
    mid = int((np.percentile(x, 1) + np.percentile(x + w, 99)) / 2)
    top = 188 if pilot_volume and p in (100, 128) else 96
    titles = []
    present = set(r[5] for r in rows if r[5] in (1, 2))
    for side in (-1, 1):
        target = mid + side * (440 if top > 130 else 466)
        sel = np.where((abs(cy - top) < 26) & (abs(cx - target) < 82) & (h > 10))[0]
        sel = sel[np.argsort(-x[sel])]
        label = "".join(chars[j] for j in ids[sel])
        k = (
            2
            if "ש" in label
            else 1
            if "יו" in label or "ם" in label
            else (1 if (side == 1) == bool(p % 2) else 2)
        )
        if k not in present:
            k = next(iter(present), 0)
        if k:
            titles.append([k, target, top + 3])
    if len(present) == 2 and titles[0][0] == titles[1][0]:
        titles[0][0], titles[1][0] = (2, 1) if p % 2 else (1, 2)
    return mid, top, titles


def make_headers(pages, opening):
    result = {}
    detected = [0]
    for p in range(first, last + 1):
        rows = pages[p]
        mid, top, heads = running(p, rows)
        markers, lower = positions(p)
        chapters = []
        for x, y in markers:
            n = len(detected)
            assert n <= count and 0 <= opening[n] - p <= 1, (p, n, opening[n])
            chapters.append([n, x, y])
            detected.append(p)
        for k, (x, y) in lower.items():
            if any(r[5] == k for r in rows):
                heads.append([k, x, y])
        result[p] = dict(center=mid, top=top, works=heads, chapters=chapters)
    assert len(detected) == count + 1, len(detected)
    return detected, result


def fits_band(page, row, k):
    x, y, z = row[:3]
    chapters, lower = positions(page)
    if any(abs(y - b) < 34 and x < a + 105 and z > a - 105 for a, b in chapters):
        return False
    for author, (_, heading) in lower.items():
        if abs(y - heading) < 24:
            return False
        if k < author and y > heading:
            return False
    if k >= 3:
        return k in lower and y > lower[k][1]
    return y > (220 if pilot_volume and page in (100, 128) else 130)
