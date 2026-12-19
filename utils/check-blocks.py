"""Find whole scan blocks missed by an audit of rendered rows alone.

Compare scan fragments with every rendered role. Require several distinct
Hebrew endpoint fingerprints from the surrounding amudim before reporting
a block. A hit is a review candidate, since other notes may quote the text.
"""
import csv
import hashlib
import json
import re
import unicodedata
from collections import defaultdict
from functools import lru_cache
from pathlib import Path

project = Path(__file__).resolve().parents[1]
root = project / 'comparison/results/raw/coverage'


def load(folder, ref):
    return json.loads((project / 'public' / folder / (ref.replace(' ', '_') + '.json')).read_text())


@lru_cache(12)
def source(ref):
    data = load('texts', ref)
    keys = set()
    for part in data.get('commentary', []):
        raw = part.get('he') or ''
        if not isinstance(raw, str):
            continue
        for token in re.sub('<[^>]*>', '', raw).split():
            word = re.sub('[^א-ת]', '', unicodedata.normalize('NFKD', token))
            if len(word) >= 4:
                keys.add(hashlib.blake2b(word.encode(), digest_size=12).hexdigest())
    return data.get('prev'), data.get('next'), keys


def blocks(ref, rows):
    bands = defaultdict(list)
    for _, left, y, right, *_ in rows:
        bands[round(y/5)].append((left, y, right))
    groups = []
    for line in sorted(load('geometry', ref)['lines'], key=lambda line: line['centerY']):
        l, r, y = line['left'], line['right'], line['centerY']
        if r-l < 40 or line['height'] < 4 or line['role'] == 'other':
            continue
        if any(abs(t-y) < 4 and min(r, b)-max(l, a) > .35*(r-l)
               for j in range(round(y/5)-1, round(y/5)+2) for a,t,b in bands[j]):
            continue
        for group in reversed(groups):
            a, b, t, *_ = group[-1]
            if 4 < y-t < 17 and min(r, b)-max(l, a) > .6*min(r-l, b-a):
                break
        else:
            group = []
            groups.append(group)
        group.append((l, r, y, line.get('firstKey'), line.get('lastKey')))
    for group in groups:
        if len(group) < 4:
            continue
        prev, nxt, local = source(ref)
        keys = local.union(*(source(q)[2] for q in (prev, nxt) if q))
        hits = {k for _, _, _, first, last in group for k in (first, last) if k in keys}
        if len(hits) >= 4:
            yield [ref, len(group), len(hits), round(min(g[0] for g in group)),
                   round(max(g[1] for g in group)), round(group[0][2]), round(group[-1][2])]


if __name__ == '__main__':
    with (root/'rows.jsonl').open() as rows, (root/'blocks.csv').open('w', newline='') as output:
        writer = csv.writer(output)
        writer.writerow(['page','lines','distinct_keys','left','right','top','bottom'])
        for ref, _, lines, *_ in map(json.loads, rows):
            writer.writerows(blocks(ref, lines))
