import json
import sys
from pathlib import Path

import numpy as np
from cluster import feats
from scipy.ndimage import gaussian_filter1d
from scipy.signal import find_peaks
from scipy.spatial.distance import cdist
from vision import image, root

# Manually identified letter for each of the 256 glyph prototypes.
chars = [
    "דרכלויאתיארסילסד",
    "ונושיעש.זמרבנתךן",
    "ימלוערחונושביארט",
    "תצדכאליפסזדומראק",
    "מגשרנישונבנלןמפר",
    "ורא.ינס רזגנתינוש".replace(" ", ""),
    "יבפמאבכיתר ןד ר.רנ".replace(" ", ""),
    "יףםךו.ריכדרשםדרל",
    "תרתושאארו ויןילמ.".replace(" ", ""),
    "ערטיוו דדעונמרלאד".replace(" ", ""),
    "ביתלאדלימםורעליפ",
    "ייאיתןואשיבמפכלך",
    "תטורם.עזראיד ותקד".replace(" ", ""),
    "ייייוי מדריזיכמשל".replace(" ", ""),
    "פל.דרנרםתפנאסעשס",
    "כתבסרתאעבוגאכגור",
]
assert all(len(row) == 16 for row in chars)
chars = "".join(chars)


def process(n):
    a = image(n)
    stats, X = feats(a)
    centers = np.load(Path(__file__).with_name("glyphs.npy"))
    ids = np.argmin(cdist(X, centers, "sqeuclidean"), 1)
    x, y, w, h, area = stats.T
    np.save(root / f"g{n}.npy", np.column_stack((stats,ids)).astype("int16"))
    cy = y + h * 0.5
    # horizontal lines may have different pitches in the text and the margins
    bands = []
    if len(stats) < 20:
        (root / f"{n}.json").write_text("[]")
        return
    center = int((np.percentile(x, 1) + np.percentile(x + w, 99)) / 2)
    span = np.percentile(x + w, 99) - np.percentile(x, 1)
    center = max(780, min(1060, center))

    def gutter(col, p):
        # Find the narrow vertical strip of unprinted paper between columns
        strip = a[p - 15 : p + 15, col - 42 : col + 42].sum(0)
        yy = np.where(strip > 1)[0]
        bounds = np.r_[-1, yy, 84]
        for l, r in zip(bounds, bounds[1:]):
            if r - l >= 24 and l < 58 and r > 26:
                mid = max(23, min(61, (r + l) // 2))
                if (
                    a[p - 58 : p + 58, col - 42 + mid - 7 : col - 42 + mid + 7].mean()
                    < 0.022
                ):
                    return True
        return False

    offset = round(max(312, min(373, span * .236)))
    cuts = [0, center - offset, center, center + offset, 1838]
    for left, right in zip(cuts, cuts[1:]):
        good = (x + w / 2 >= left) & (x + w / 2 < right) & (cy > 120) & (cy < 2488)
        hist = np.bincount(
            np.round(cy[good]).astype(int),
            weights=np.minimum(h[good], 24),
            minlength=2600,
        )
        peaks = find_peaks(gaussian_filter1d(hist, 4), distance=23, height=2)[0]
        for p in peaks:
            ii = np.where(good & (abs(cy - p) < 14))[0]
            if not len(ii):
                continue
            ii = sorted(ii, key=lambda j: -x[j])

            target = next(
                (
                    g
                    for g in reversed(bands)
                    if abs(g[0] - p) < 13
                    and abs(x[g[1][0]] + w[g[1][0]] - left) < 45
                    and x[ii[-1]] - left < 45
                    and x[ii[-1]] - x[g[1][0]] - w[g[1][0]] < 29
                    and not gutter(left, p)
                ),
                None,
            )
            if target:
                target[1][:0] = ii
            else:
                bands.append([p, ii])
    lines = []
    for p, ii in sorted(bands):
        if len(ii) < 2:
            continue
        x0 = min(x[ii])
        x1 = max(x[ii] + w[ii])
        text = ""
        prev = x1
        for j in ii:
            if prev - x[j] - w[j] >= 8:
                text += " "
            c = chars[ids[j]]
            if (
                c == "י"
                and text.endswith("ר")
                and prev - x[j] - w[j] <= 4
                and y[j] > p - 5
            ):
                text = text[:-1] + "ה"
            elif c == "ן" and text.endswith("ר") and prev - x[j] - w[j] <= 4:
                text = text[:-1] + "ק"
            else:
                text += c
            prev = x[j]
        lines.append([int(x0), int(p), int(x1), int(np.median(h[ii])), text])
    json.dump(lines, open(root / f"{n}.json", "w"), ensure_ascii=False)


if __name__ == "__main__":
    for n in range(int(sys.argv[1]), int(sys.argv[2])):
        process(n)
