import json
from collections import defaultdict
from pathlib import Path

import numpy as np
from cluster import feats
from match import norm, root, texts
from rapidfuzz import fuzz
from rapidfuzz.distance import Levenshtein
from read import chars
from regions import areas
from scipy.spatial.distance import cdist
from vision import image


def collect():
    groups = defaultdict(list)
    for p, regions in areas.items():
        a = image(p)
        s, X = feats(a)
        ids = cdist(X, np.load(Path(__file__).with_name("glyphs.npy")), "sqeuclidean").argmin(1)
        x, y, w, h, _ = s.T
        mid = x + w / 2
        for n, t, b in regions:
            for cy in np.linspace(t, b, round((b - t) / 42.6) + 1):
                l, r = {
                    100: (500, 1160),
                    128: (482, 1190),
                    81: (556, 1250),
                    83: (548, 1260),
                    95: (550, 1265),
                    92: (545, 1260),
                    107: (545, 1260),
                    105: (545, 1260),
                }.get(p, (562, 1286))
                if p == 79 and cy > 810:
                    r = 1740
                if (p == 116 and cy > 550) or p == 125:
                    l = 110
                j = np.where((mid > l) & (mid < r) & (abs(y + h * 0.5 - cy) < 16))[0]
                j = j[np.argsort(-x[j])]
                raw = "".join(chars[ids[k]] for k in j)
                groups[n].append(
                    [p, int(min(x[j])), round(cy), int(max(x[j] + w[j])), raw]
                )
    return groups


def split(words, rows):
    # Global sequence alignment at complete word boundaries, with a modest penalty for distorted spacing.
    scores = {0: (0, [])}
    for row in rows:
        s = norm(row[-1])
        w = row[3] - row[1]
        out = {}
        for i, (cost, seq) in sorted(scores.items(), key=lambda a: a[1][0])[:30]:
            r = ""
            for j in range(i, min(i + 24, len(words))):
                r += norm(words[j][1])
                if len(r) > len(s) * 1.65 + 10:
                    break
                value = cost + Levenshtein.distance(r, s) + abs(len(r) - w / 22) * 0.18
                if j + 1 not in out or value < out[j + 1][0]:
                    out[j + 1] = value, seq + [(i, j + 1)]
        scores = out
    return scores[len(words)][1]


if __name__ == "__main__":
    groups = collect()
    out = []
    for n, rows in groups.items():
        words, _ = texts[n, 0]
        for row, (i, j) in zip(rows, split(words, rows)):
            p, x, y, r, raw = row
            text = " ".join(w for k, w in words[i:j])
            print(p, y, x, r, i, j, round(fuzz.ratio(norm(raw), norm(text))), text)
            out.append([p, x, y, r, n, 0, i, j])
    json.dump(out, open(root / "tur.json", "w"))
