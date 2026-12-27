"""Build the local review table from the mapping and layout checks."""
import csv
import json
from pathlib import Path


def read_report(name):
    with Path("reports/tur-" + name + ".csv").open(encoding="utf-8-sig") as file:
        yield from list(csv.reader(file))[1:]


edition = json.loads(Path("public/edition.json").read_text())
review = {}
for name, vol, page, reason in read_report("mapping"):
    book = edition[vol]
    p = int(page)
    n = max((int(n) for n, start in book["starts"].items() if start <= p), default=0)
    review[vol, page] = [name, vol, p, n if p in book["pages"] else 0, reason, "", 0]

for name, vol, page, n, count, flag, _ in read_report("spacing"):
    row = review.setdefault((vol, page), [name, vol, int(page), int(n), "", "", 0])
    row[5:] = [flag, int(count)]

Path("public/tur-review.json").write_text(
    json.dumps(list(review.values()), ensure_ascii=False, separators=(",", ":"))
)
