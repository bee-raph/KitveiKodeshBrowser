"""Align local OCR lines to Sefaria using page priors and rare letter sequences."""

import json
import os
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor

from match import norm, root, texts
from rapidfuzz import fuzz

pilot_volume = True
first = 75
limit = 655
last = 548
count = 127
prior = json.load(open("public/pages.json"))
starts = [0] + [prior[f"0-{n}"][1] for n in range(1, count + 1)] + [551]


def lines(p):
    return json.loads((root / f"{p}.json").read_text())


index = defaultdict(set)


def grams(s):
    return {s[i : i + 6] for i in range(len(s) - 5)}


def init():
    central = json.load(open(root / "central.json"))
    for p, x, y, r, n, *_ in reversed(central):
        starts[n] = p
    for k, (_, body) in texts.items():
        for g in grams(body):
            index[g].add(k)


def hits(p):
    nearby = [key for key in texts if starts[key[0]] - 4 <= p <= starts[key[0] + 1] + 4]
    out = []
    for x, y, z, h, t in lines(p):
        s = norm(t)
        options = []
        if len(s) > 6 and z - x >= 70 and h >= 12:
            votes = Counter(
                k
                for g in grams(s)
                if len(index.get(g, ())) <= 6
                for k in index.get(g, ())
            )
            for key in set(nearby).union(k for k, v in votes.items() if v >= 3):
                hit = fuzz.partial_ratio_alignment(s, texts[key][1], score_cutoff=59)
                if hit:
                    options.append(
                        [round(hit.score), *key, hit.dest_start, hit.dest_end]
                    )
        out.append(sorted(options, reverse=True))
    (root / f"hit{p}.json").write_text(json.dumps(out))
    return p


if __name__ == "__main__":
    with ProcessPoolExecutor(
        max_workers=int(os.getenv("TUR_WORKERS", "4")), initializer=init
    ) as pool:
        for p in pool.map(hits, range(first, limit + 1)):
            if p % 25 == 0:
                print("Matched", p, flush=True)
