"""Detect central Tur baselines, then align in source order across chapter breaks."""

import json
from bisect import bisect_left

import numpy as np
from match import norm, root, texts
from rapidfuzz import fuzz
from rapidfuzz.distance import Levenshtein
from read import chars
from volume import count, first, last, lines, starts


def central(p):
    x, y, w, h, a, ids = np.load(root / f"g{p}.npy").astype(int).T
    cy = y + h * 0.5
    if len(x) < 100:
        return
    mid = (np.percentile(x, 1) + np.percentile(x + w, 99)) / 2
    data = lines(p)
    for l, t, r, height, text in data:
        if not (300 < t < 2350 and height >= 18 and r > mid - 190 and l < mid + 130):
            continue
        # Rejoin central text split by whitespace at the page center.
        if abs(l - mid) < 120 and abs(r - mid - 342) < 65:
            for x0, y0, z0, h0, _ in data:
                if (
                    abs(y0 - t) < 9
                    and abs(z0 - mid) < 80
                    and h0 >= 18
                    and x0 < mid - 180
                ):
                    l = x0
                    break
        edge = abs(r - mid - 342) < 60 or abs(l - mid + 342) < 60
        if not edge and (abs((l + r) / 2 - mid) > 245 or height < 21):
            continue
        if r - l < 80:
            continue
        ii = np.where(
            (abs(cy - t) < 16) & (x + w * 0.5 > l - 4) & (x + w * 0.5 < r + 4)
        )[0]
        ii = ii[np.argsort(-x[ii])]
        raw = norm("".join(chars[ids[i]] for i in ii))
        if len(raw) >= 4:
            yield (p, l, t, r, raw, edge)


def detect():
    rows = []
    for p in range(first, last + 1):
        for row in central(p):
            if rows and rows[-1][0] == p and row[2] - rows[-1][2] < 18:
                if len(row[4]) > len(rows[-1][4]):
                    rows[-1] = row
            else:
                rows.append(row)
    return rows


def align(rows):
    # Dynamic programming over word boundaries. Each line can be omitted.
    # Seed new paths with local matches so missing passages do not shift the rest.
    bases = {}
    offsets = [0]
    source = ""
    for n in range(1, count + 1):
        bases[n] = len(offsets) - 1
        for _, word in texts[n, 0][0]:
            source += norm(word)
            offsets.append(len(source))
    bases[count + 1] = len(offsets) - 1
    # Best path ending at each position, with a bonus for continuing without a gap.
    scores = {0: (0, None)}
    nearby = {
        p: [n for n in range(1, count + 1) if starts[n] - 10 <= p <= starts[n + 1] + 10]
        for p in range(first, last + 1)
    }
    for p, x, y, r, s, edge in rows:
        candidates = set()
        for n in nearby[p]:
            hit = fuzz.partial_ratio_alignment(s, texts[n, 0][1], score_cutoff=60)
            if not hit or hit.src_end - hit.src_start < len(s) * 0.65:
                continue
            at = bisect_left(offsets, offsets[bases[n]] + hit.dest_start)
            candidates.update(range(max(at - 3, bases[n]), min(at + 3, bases[n + 1])))
        recent = sorted(scores, key=lambda i: scores[i][0], reverse=True)[:10]
        candidates.update(recent)
        out = {}
        for i in sorted(candidates):
            if i >= bases[count + 1]:
                continue
            n = bisect_left(list(bases.values()), i + 1)
            if n not in nearby[p]:
                continue
            prev = [v for v in recent if v <= i]
            if i in scores:
                prev.append(i)
            if not prev:
                continue
            start = max(prev, key=lambda v: scores[v][0] - (0 if i == v else 5))
            value, path = scores[start]
            target = offsets[i] + len(s)
            pos = bisect_left(offsets, target)
            for j in range(max(i + 1, pos - 4), min(bases[n + 1] + 1, pos + 4)):
                body = source[offsets[i] : offsets[j]]
                fit = fuzz.ratio(s, body)
                if (
                    fit < (54 if edge else 63)
                    or (fit < 70 and start != i)
                    or (fit < 78 and len(s) < 9 and start != i)
                ):
                    continue
                reward = (
                    (len(s) + len(body)) * (0.45 if edge else 0.4)
                    - Levenshtein.distance(s, body)
                    - abs(len(body) - (r - x) / 22) * 0.13
                )
                score = value + reward - (0 if start == i else 5)
                if score > max(scores.get(j, (-1, None))[0], out.get(j, (-1, None))[0]):
                    out[j] = (
                        score,
                        (
                            [
                                p,
                                x,
                                y,
                                r,
                                n,
                                0,
                                i - bases[n],
                                j - bases[n],
                                22,
                                round(fit),
                                round(fit),
                                s,
                            ],
                            path,
                        ),
                    )
        scores.update(out)
        if len(scores) > 100:
            scores = dict(sorted(scores.items(), key=lambda a: -a[1][0])[:30])
    _, path = max(scores.values(), key=lambda a: a[0])
    result = []
    while path:
        row, path = path
        result.append(row)
    return result[::-1]


if __name__ == "__main__":
    rows = detect()
    tur = align(rows)
    (root / "central.json").write_text(json.dumps(tur, ensure_ascii=False))
    print(len(rows), len(tur), sum(r[7] - r[6] for r in tur))
    for n in range(1, count + 1):
        group = [r for r in tur if r[4] == n]
        total = len(texts[n, 0][0])
        matched = sum(r[7] - r[6] for r in group)
        print(n, group and group[0][0], starts[n], matched, total, total - matched)
