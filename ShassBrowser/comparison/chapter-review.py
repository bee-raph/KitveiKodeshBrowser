"""After node comparison/render-check.mjs candidate --chapters, supply the local PDF root."""
import csv
import json
from multiprocessing import Pool
from pathlib import Path
import sys

sys.path.insert(0, str(Path('utils').resolve()))
from full_text_review import init, review
from scan_catalog import clean
from vilna_pdf import load_map, locate, COLLECTION_MAP, FIRST

# Transcribed from the decorative frames of the local PDFs in volumes.json.
FRAME_WORDS = {
    'Arakhin':'הכל', 'Avodah Zarah':'לפני', 'Bava Batra':'השותפין', 'Bava Kamma':'ארבעה',
    'Bava Metzia':'שנים', 'Beitzah':'ביצה', 'Bekhorot':'הלוקח', 'Berakhot':'מאימתי',
    'Chagigah':'הכל', 'Chullin':'הכל', 'Eruvin':'מבוי', 'Gittin':'המביא', 'Horayot':'הורו',
    'Keritot':'שלשים', 'Ketubot':'בתולה', 'Kiddushin':'האשה', 'Makkot':'כיצד',
    'Megillah':'מגילה', 'Meilah':'קדשי', 'Menachot':'כל', 'Moed Katan':'משקין',
    'Nazir':'כל', 'Nedarim':'כל', 'Niddah':'שמאי', 'Pesachim':'אור', 'Rosh Hashanah':'ארבעה',
    'Sanhedrin':'דיני', 'Shabbat':'יציאות', 'Shevuot':'שבועות', 'Sotah':'המקנא',
    'Sukkah':'סוכה', 'Taanit':'מאימתי', 'Tamid':'בשלשה', 'Temurah':'הכל',
    'Yevamot':'חמש', 'Yoma':'שבעת', 'Zevachim':'כל'
}


def check(task):
    page, path, number = task
    changes = [(0, i, (l-1, y, r+1, h), clean(text), '')
               for i, (l, y, r, h, text) in enumerate(page['rows'])]
    rows = review((page['ref'], path, number, changes))
    errors = sum(row[5] for row in rows)
    letters = sum(max(len(row[3]), len(row[7])) for row in rows)
    return dict(amud=page['ref'], pdf_page=number, opening=page['word'],
                framed=int(page['framed']), body_rows=len(rows),
                ocr_edits=errors, compared_letters=letters,
                overlaps=page['overlaps'], missing_ranges=page['missing'],
                below_half_width=page['squeezed'])


if __name__ == '__main__':
    mapping = load_map(Path(sys.argv[1]), COLLECTION_MAP)
    out = Path('comparison/results')
    pages = {p['ref']: p for p in map(json.loads, (out/'raw/full/chapters-candidate.jsonl').open())}
    assert len(pages) == 313 and sum(p['framed'] for p in pages.values()) == 37
    for book, word in FRAME_WORDS.items():
        page = pages[book+' '+FIRST[book]]
        assert page['framed'] and page['word'] == word, book
    assert all(clean(p['word']) != 'מתני' and p['rows'] for p in pages.values())
    edits = json.loads(Path('scripts/chapter-rows.json').read_text())
    assert edits.keys() <= pages.keys()
    tasks = [(p, *locate(mapping, p['ref'])) for p in sorted(pages.values(), key=lambda p:p['ref'])]
    with Pool(5, initializer=init) as pool:
        results = pool.map(check, tasks)
    for row in results:
        row['row_repair'] = int(row['amud'] in edits)
    with (out/'chapter-openings.csv').open('w', newline='') as stream:
        writer = csv.DictWriter(stream, fieldnames=results[0], lineterminator='\n')
        writer.writeheader()
        writer.writerows(results)
    print({k:sum(row[k] for row in results) for k in list(results[0])[3:]})
