"""Build local, independently readable commentary and page index files."""
import gzip
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

raw = Path(sys.argv[1])
out = Path('public/mefarshim')
out.mkdir(exist_ok=True)
groups = json.loads(Path('scripts/mefarshim.json').read_text())
catalog = json.loads(Path('public/catalog.js').read_text().split(' = ')[1].strip().rstrip(';'))
books = [x[0] for x in catalog]
titles = {}
editions = []
series = []
addresses = {}
by_page = defaultdict(set)
parents = defaultdict(set)
children = []
glosses = defaultdict(set)
pages = {p.stem.replace('_', ' ') for p in Path('public/geometry').glob('*.json')}


def write(key, value):
    data = json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()
    (out / (key + '.bin')).write_bytes(gzip.compress(data, compresslevel=6, mtime=0))


def daf(n):
    return str((n + 1) // 2) + ('a' if n % 2 else 'b')


def number(side):
    return int(side[:-1]) * 2 - int(side[-1] == 'a')


def flatten(tree, talmud, path=(), section=''):
    if isinstance(tree, dict):
        for key, value in tree.items():
            yield from flatten(value, talmud and key == 'default', path,
                               section if key == 'default' else (section + ', ' + key).strip(', '))
    elif isinstance(tree, list):
        for i, value in enumerate(tree, 1):
            yield from flatten(value, talmud, path + (daf(i) if talmud and not path else str(i),), section)
    elif tree:
        yield ((section + ' ' if section else '') + ':'.join(path), tree)


def split(ref):
    match = re.match(r'^(.*?) (\d.*)$', ref)
    return match.groups() if match else (ref, '')


links = [json.loads(line) for line in (raw / 'links.ndjson').open()]
folio = {split(ref)[0] for pair in links for ref in pair if re.match(r'\d+[ab]', split(ref)[1])}
for sid, (name, label, group, works) in enumerate(groups):
    series.append([name, label, group])
    for title, version, he in works:
        eid = len(editions)
        titles[title] = eid
        original, license_name, chapter = json.loads((raw / f'{eid}.json').read_text())
        assert original == title
        book = next((k for k in sorted(books, key=len, reverse=True) if title.endswith(' ' + k)), '')
        talmud = title in folio or name in ['Rav Nissim Gaon', "Haggahot Ya'avetz",
                    'Chiddushei Anshei Shem', 'Ha\'atakat Teshuvat HaRif', "Hasagot HaRa'avad"] or name.startswith('Tziyyun ')
        # Fill only whole empty folios. Different editions do not necessarily
        # number individual comments identically within an occupied folio.
        supplements = {}
        if talmud and isinstance(chapter, list):
            for extra in sorted(raw.glob(f'{eid}-alt-*.json')):
                alt_title, alt_license, values = json.loads(extra.read_text())
                for j, value in enumerate(values):
                    if value and (j >= len(chapter) or not chapter[j]):
                        chapter.extend([None] * (j + 1 - len(chapter)))
                        chapter[j] = value
                        supplements[daf(j + 1)] = [alt_title, alt_license]
        rows = list(flatten(chapter, talmud))
        assert rows, title
        # Chunk by size as well as row count. A single illustrated entry may exceed the target.
        chunks = []
        start = 0
        weight = 0
        for i, (addr, text) in enumerate(rows):
            if weight >= 48000 or i - start >= 160:
                write(f't{eid}-{start}', rows[start:i])
                chunks.append([start, rows[start][0]])
                start, weight = i, 0
            weight += len(text)
            addresses[title + ' ' + addr] = (eid, i)
            # Only use the actual Gemara foliation for same-daf browsing.
            side = addr.split(':')[0]
            page = book + ' ' + side
            if group not in ('rif', 'rosh') and talmud and page in pages:
                by_page[page].add((eid, i, 0, 0, 0))
        write(f't{eid}-{start}', rows[start:])
        chunks.append([start, rows[start][0]])
        editions.append([sid, title, he, book, version, license_name, len(rows), chunks, supplements])
    print(sid+1, name, len(editions), flush=True)


def resolve(ref):
    first, sep, end = ref.partition('-')
    hit = addresses.get(first)
    if not hit:
        return []
    if sep:
        last = ':'.join(first.split(':')[:-len(end.split(':'))] + end.split(':'))
        if re.fullmatch(r'\d+[ab](:\d+)*', end):
            last = split(first)[0] + ' ' + end
        final = addresses.get(last)
        if final and final[0] == hit[0]:
            return [(hit[0], n) for n in range(hit[1], final[1]+1)]
    return [hit]


# Anchor supercommentaries via the same local links used by the Vilna page.
for file in Path('public/texts').glob('*.json'):
    data = json.loads(file.read_text())
    for link in data['links']:
        if link['type'] != 'commentary':
            continue
        for base, gloss in (link['refs'], link['refs'][::-1]):
            if re.fullmatch(r'[A-Za-z ]+ \d+[ab]:\d+', base):
                page, segment = base.split(':')
                glosses[gloss].add((page, int(segment)))


def anchors(ref):
    if ref in glosses:
        for page, segment in glosses[ref]:
            yield page, segment, segment, 2
        return

    # Sefaria ranges can span several segments or even adjacent amudim.
    m = re.fullmatch(r'(.+?) (\d+[ab])(?::(\d+))?(?:-(?:(\d+[ab]):?)?(\d+)?)?', ref)
    if not m:
        return
    book, side, first, end, last = m.groups()
    via = 1
    if book not in books:
        book = re.sub(r'^(Rashi|Tosafot|Rashbam|Ran|Rabbeinu Chananel|Mefaresh) on ', '', book)
        if book not in books:
            return
        via = 2
    for i in range(number(side), number(end or side)+1):
        page = book + ' ' + daf(i)
        if page not in pages:
            continue
        lo = int(first or 0) if daf(i) == side else 1
        hi = int(last or (9999 if end else lo)) if daf(i) == (end or side) else 9999
        yield page, lo if via == 1 else 0, hi if via == 1 else 0, via


unresolved = defaultdict(int)
missed = 0
for pair in links:
    for base, ref in (pair, pair[::-1]):
        if split(ref)[0] not in titles:
            continue
        pos = resolve(ref)
        if split(base)[0] in titles:
            if split(base)[0].startswith(('Rif ', 'Rosh on ', 'HaMaor ')):
                children.append((resolve(base), pos))
            continue
        for page, lo, hi, via in anchors(base):
            if not pos:
                missed += 1
                if via == 1:
                    unresolved[split(ref)[0]] += 1
            for eid, i in pos:
                by_page[page].add((eid, i, lo, hi, via))
                if via == 1 and editions[eid][1].startswith(('Rif ', 'Rosh on ', 'HaMaor ')):
                    parents[eid, i].add((page, lo, hi))
# Each extra step must have an explicit source link, never a guessed folio.
for depth in range(2):
    for base, refs in children:
        for parent in base:
            for page, lo, hi in parents[parent]:
                for eid, i in refs:
                    by_page[page].add((eid, i, lo, hi, 3))
                    if depth == 0 and editions[eid][1].startswith('HaMaor '):
                        parents[eid, i].add((page, lo, hi))

for book in books:
    index = {}
    for page in sorted(pages):
        if page.rsplit(' ', 1)[0] != book:
            continue
        rows = by_page[page]
        mapped = {(eid, i) for eid, i, lo, hi, via in rows if via}
        index[page] = sorted(r for r in rows if r[-1] or r[:2] not in mapped)
    write(book.replace(' ', '_'), index)
write('catalog', [series, editions])
# Prune obsolete generated slices only after the entire export succeeded.
expected = {f't{i}-{start}.bin' for i, ed in enumerate(editions) for start, _ in ed[7]}
for file in out.glob('t[0-9]*-*.bin'):
    if re.fullmatch(r't\d+-\d+\.bin', file.name) and file.name not in expected:
        file.unlink()
print('Unresolved direct',sum(unresolved.values()),sorted(unresolved.items(),key=lambda z:-z[1])[:6])
print('Pages', len(by_page), 'unresolved links', missed, 'segments', len(addresses))
