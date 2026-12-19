"""Report identical nearby Hebrew under distinct Tosafot references."""
from functools import lru_cache
from pathlib import Path
import json
import re
import unicodedata

texts = Path(__file__).resolve().parents[1] / 'public/texts'


@lru_cache(48)
def tosafot(ref):
    file = texts / (ref.replace(' ', '_') + '.json')
    if not file.exists():
        return {}
    parts = {}
    prefix = 'Tosafot on ' + ref + ':'
    for c in json.loads(file.read_text()).get('commentary', []):
        if not c['ref'].startswith(prefix):
            continue
        tail = c['ref'][len(prefix):]
        if not re.fullmatch(r'\d+:\d+', tail):
            continue
        i, j = (int(x)-1 for x in tail.split(':'))
        plain = re.sub('<[^>]*>', '', c['he']).replace('&nbsp;', ' ')
        words = [re.sub('[^א-ת]', '', w) for w in unicodedata.normalize('NFKD', plain).split()]
        parts[ref,2,i,j] = list(filter(None, words))
    return parts


def matches(issues, placed):
    # Leave the audit counts intact. A second reference can share the
    # wording without being the correct place for a particular comment.
    for ref, role, i, j, kind, start, end, count, size, _ in issues:
        if role != 'Tosafot' or kind == 'repeat' or count < 5:
            continue
        original = ref,2,i,j
        words = tosafot(ref).get(original, [])
        if len(words) != size:
            continue
        needle = words[start:end]
        book, daf = ref.rsplit(' ', 1)
        index = 2 * int(daf[:-1]) + (daf[-1] == 'b')
        for n in range(index-3, index+4):
            page = f"{book} {n//2}{'ab'[n%2]}"
            for key, other in tosafot(page).items():
                if key == original:
                    continue
                for a, b, printed in placed.get(key, []):
                    for pos in range(a, b-count+1):
                        if other[pos:pos+count] == needle:
                            yield [ref,i,j,kind,start,end,page,key[2],key[3],pos,printed]
                            break
