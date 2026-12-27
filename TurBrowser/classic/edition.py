"""Map one physical Tur volume per worker. OCR stays in the private cache."""

import json, os, sys, subprocess, hashlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from collections import defaultdict, Counter
from rapidfuzz import fuzz


def load(path):
    return json.loads(Path(path).read_text())


def save(path, value):
    path = Path(path)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")))
    temp.replace(path)


volumes = {v["volume"]: v for v in load("reports/scan-status.json")["volumes"]}
openings = load("public/scan-index.json")["openings"]


def setup(vid):
    import match, volume, central, headings

    v = volumes[vid]
    root = Path(v["cache"])
    part = v["part"]
    refs = [r for r in openings if r[1] == vid]
    base = refs[0][2] - 1
    count = len(refs)
    assert [r[2] for r in refs] == list(range(base + 1, base + count + 1))
    starts = [0] + [r[4] or r[3] for r in refs]
    first = max(1, min(starts[1:]) - 3)
    last = v["pages"]
    starts.append(last + 1)
    match.texts.clear()
    for n in range(1, count + 1):
        doc = load(f"public/texts/{part}-{n + base}.json")
        for k, name in enumerate(match.works):
            words = [
                (j, w)
                for j, s in enumerate(doc.get(name, []))
                for w in match.plain(s).split()
            ]
            if words:
                match.texts[n, k] = (words, "".join(match.norm(w) for _, w in words))
    for mod in [match, volume, central, headings]:
        mod.root = root
        mod.first, mod.last, mod.count, mod.starts = first, last, count, starts
    return root, part, base, refs


def align_comments(vid, root, rows, refresh):
    import volume, headings
    from match import norm, texts

    volume.pilot_volume = headings.pilot_volume = False
    for row in reversed(rows):
        volume.starts[row[4]] = row[0]
    last = max([volume.starts[-2]] + [r[0] for r in rows if r[9] >= 73])
    volume.last = min(volume.last, last + 6)
    volume.starts[-1] = volume.last + 1
    # Seed alignment with rare Hebrew six-letter sequences. Search only
    # bounded windows around these seeds, even on very long simanim.
    previous = None
    for page in range(volume.first, volume.last + 1):
        if not refresh and (root / f"hit{page}.json").exists():
            continue
        near = tuple(
            key
            for key in texts
            if key[1]
            and volume.starts[key[0]] - 4 <= page <= volume.starts[key[0] + 1] + 4
        )
        if page == volume.first or near != previous:
            index = defaultdict(list)
            for key in near:
                body = texts[key][1]
                for i in range(len(body) - 5):
                    found = index[body[i : i + 6]]
                    if len(found) < 10:
                        found.append((key, i))
            previous = near
        hits = []
        for x, y, z, h, t in volume.lines(page):
            s = norm(t)
            opts = []
            if h >= 13 and z - x >= 70 and len(s) > 6:
                votes = Counter()
                for i in range(len(s) - 5):
                    found = index.get(s[i : i + 6], ())
                    if len(found) < 10:
                        for key, pos in found:
                            votes[key, (pos - i + 12) // 24] += 1
                for (key, offset), votes_count in votes.most_common(4):
                    if any(r[1:3] == list(key) for r in opts):
                        continue
                    at = max(0, offset * 24 - 27)
                    hit = fuzz.partial_ratio_alignment(
                        s,
                        texts[key][1][at : offset * 24 + len(s) + 28],
                        score_cutoff=59,
                    )
                    if hit:
                        opts.append(
                            [
                                round(hit.score),
                                *key,
                                at + hit.dest_start,
                                at + hit.dest_end,
                            ]
                        )
            hits.append(sorted(opts, reverse=True))
        save(root / f"hit{page}.json", hits)
        if page % 100 == 0:
            print("Matched", vid, page, flush=True)
    import map as mapper

    if refresh or not (root / "mapped.json").exists():
        mapper.assemble()
    print("Mapped", vid, volume.last, flush=True)


def publish(vid, root, part, base, refs):
    import map as mapper, headings, match

    raw = load(root / "mapped.json")
    # The printed 168–169 is one Sefaria passage. 304 is a single wide
    # line split by the OCR on the last page of the preceding volume.
    if vid == 21:
        raw = [r for r in raw if r[0] <= 378 and r[4] != 60]
        raw.append(
            [
                378,
                205,
                883,
                1160,
                60,
                0,
                0,
                len(match.texts[60, 0][0]),
                25,
                100,
                100,
                "",
            ]
        )
        refs[-1][4:7] = 378, 920, 670
    if vid == 18:
        refs[56][4:7] = 413, 920, 605
    # Ignore isolated low-scoring central fragments in the appendices.
    tur = defaultdict(list)
    for r in raw:
        if not r[5] and r[9] >= 70:
            tur[r[4]].append(r[0])
    starts = {}
    markers = defaultdict(list)
    flags = defaultdict(list)
    for n, ref in enumerate(refs, 1):
        if not tur[n]:
            continue
        first = min(tur[n])
        p, x, y = ref[4:7]
        if not p or not 0 <= first - p <= 1:
            p = first
            x, y = (
                920,
                max(
                    160,
                    min(r[2] for r in raw if r[0] == p and r[4] == n and r[5] == 0)
                    - 62,
                ),
            )
            flags[p].append("estimated siman heading")
        elif ref[-1] and (vid, n) not in [(21, 60), (18, 57)]:
            flags[p].append("check heading")
        starts[n + base] = p
        markers[p].append([n + base, x, y])
    if vid == 18:
        starts[169] = starts[168]
    pages = defaultdict(list)
    end = max(max(v) for v in tur.values() if v)
    for r in raw:
        p, x, y, z, n, k = r[:6]
        if (
            p < min(starts.values())
            or p > end
            or not (0 <= x < z <= 1838 and 125 < y < 2560)
        ):
            continue
        if not k and (not tur[n] or p < starts[n + base] or p > max(tur[n]) + 1):
            continue
        if vid == 21 and p == 378 and k and abs(y - 883) < 32 and x < 1160:
            continue
        pages[p].append(r)
    accepted = []
    headers = {}
    for p in range(min(starts.values()), end + 1):
        rows = pages[p]
        if not rows:
            flags[p].append("no aligned text")
            continue
        # Some volumes have much narrower printable areas. Normalize the
        # coordinates to a common column grid, without scaling the glyphs.
        left = min(r[1] for r in rows)
        width = max(r[3] for r in rows) - left

        def column(x):
            return round(144 + (x - left) * 1550 / width) if 1250 <= width < 1520 else x

        for r in rows:
            r[1], r[3] = column(r[1]), column(r[3])
        for chapter in markers[p]:
            chapter[1] = column(chapter[1])
        # Infer column labels from the matched passages on that page.
        # Never repurpose an ambiguous row as a different commentary.
        mid = max(
            820, min(1010, (min(r[1] for r in rows) + max(r[3] for r in rows)) // 2)
        )
        side = lambda r: -1 if r[3] <= mid + 65 else 1 if r[1] >= mid - 65 else 0
        heads = []
        for d in (-1, 1):
            col = [r for r in rows if r[5] in (1, 2) and side(r) == d]
            if not col:
                continue
            votes = Counter()
            for r in col:
                votes[r[5]] += r[7] - r[6]
            winner = votes.most_common(1)[0][0]
            if len(votes) > 1:
                flags[p].append("ambiguous side matches omitted")
                rows = [
                    r
                    for r in rows
                    if not (side(r) == d and r[5] in (1, 2) and r[5] != winner)
                ]
            heads.append([winner, mid + d * 460, 99])
        _, lower = headings.positions(p)
        for k in (1, 2, 3, 4):
            band = [r for r in rows if r[5] == k]
            if not band or any(h[0] == k for h in heads):
                continue
            if k < 3:
                if len(heads) >= 2:
                    rows = [r for r in rows if r[5] != k]
                    flags[p].append("uncertain full width line omitted")
                    continue
                heads.append(
                    [k, mid + (460 if heads and heads[0][1] < mid else -460), 99]
                )
            else:
                x, y = lower[k]
                heads.append([k, column(x), y])
        if len(rows) < 30:
            flags[p].append("sparse page")
        if not any(r[5] == 0 for r in rows):
            flags[p].append("no aligned Tur line")
        if sum(r[9] < 65 for r in rows) > 4:
            flags[p].append("weak matches")
        headers[p] = dict(center=mid, top=96, works=heads, chapters=markers[p])
        accepted.extend(rows)
    for n, p in starts.items():
        if p not in headers:
            target = min(page for page in headers if page > p)
            starts[n] = target
            headers[target]["chapters"].append(
                [
                    n,
                    headers[target]["center"],
                    max(165, min(r[2] for r in pages[target] if not r[5]) - 65),
                ]
            )
            flags[target].append("heading moved from unmapped preceding page")
    packed = mapper.pack(accepted)
    for page, lines in packed.items():
        for r in lines:
            r[4] += base
    counts = Counter()
    for r in accepted:
        counts[r[4], r[5]] += r[7] - r[6]
    coverage = [
        [n + base, k, counts[n, k], len(words)]
        for (n, k), (words, _) in match.texts.items()
    ]
    save(f"public/daf-{vid}.json", dict(rows=packed, headers=headers))
    save(
        root / "publication.json",
        dict(
            part=part,
            starts=starts,
            pages=sorted(packed),
            flags=flags,
            coverage=coverage,
        ),
    )
    print("Published", vid, len(packed), len(starts), flush=True)


def catalogue():
    import csv

    pilot = load("public/folios.json")
    entries = {
        11: dict(
            part=0,
            starts=dict(enumerate(pilot["starts"][1:], 1)),
            pages=list(range(75, 549)),
        )
    }
    with (
        open("reports/tur-mapping.csv", "w", newline="") as fh,
        open("reports/tur-coverage.csv", "w", newline="") as cov,
    ):
        report = csv.writer(fh)
        report.writerow(["Chelek", "Volume", "PDF page", "Review"])
        coverage = csv.writer(cov)
        coverage.writerow(
            ["Chelek", "Volume", "Siman", "Work", "Mapped words", "Source words"]
        )
        with open("reports/coverage.csv", encoding="utf-8-sig") as pilot_coverage:
            for n, work, _, a, b, *_ in list(csv.reader(pilot_coverage))[1:]:
                coverage.writerow(["Orach Chayim", 11, n, work, a, b])
        with open("reports/pages.csv", encoding="utf-8-sig") as pilot_review:
            for row in list(csv.reader(pilot_review))[1:]:
                if int(row[2]):
                    report.writerow(["Orach Chayim", 11, row[0], row[-1]])
        for vid, v in volumes.items():
            if vid == 11:
                continue
            data = load(Path(v["cache"]) / "publication.json")
            name = next(r[0] for r in openings if r[1] == vid)
            for p, notes in data.pop("flags").items():
                report.writerow([name, vid, p, ", ".join(notes)])
            for n, k, a, b in data.pop("coverage"):
                coverage.writerow(
                    [
                        name,
                        vid,
                        n,
                        ["Tur", "Beit Yosef", "Bach", "Prisha", "Drisha"][k],
                        a,
                        b,
                    ]
                )
            entries[vid] = data
    save("public/edition.json", entries)


def fingerprint(part, refs):
    version = hashlib.sha256(json.dumps(refs).encode())
    for name in (
        "central.py",
        "volume.py",
        "headings.py",
        "match.py",
        "map.py",
        "edition.py",
    ):
        version.update(Path(__file__).with_name(name).read_bytes())
    for ref in refs:
        version.update(Path(f"public/texts/{part}-{ref[2]}.json").read_bytes())
    return version.hexdigest()


def run(vid):
    root, part, base, refs = setup(vid)
    import central

    file = root / "central.json"
    stamp = root / "alignment.version"
    version = fingerprint(part, refs)
    refresh = (
        "--fresh" in sys.argv or not stamp.exists() or stamp.read_text() != version
    )
    if refresh or not file.exists():
        rows = central.detect()
        aligned = central.align(rows)
        save(file, aligned)
    rows = load(file)
    print(
        "Central", vid, len(rows), len(set(r[4] for r in rows)), len(refs), flush=True
    )
    if "--central" not in sys.argv:
        align_comments(vid, root, rows, refresh)
        stamp.write_text(version)
        if "--align" not in sys.argv:
            publish(vid, root, part, base, refs)


def worker(vid):
    subprocess.run(
        [sys.executable, __file__, "--worker", str(vid), *sys.argv[1:]], check=True
    )


if __name__ == "__main__":
    if (
        not all(v["pages"] == v["recognized"] for v in volumes.values())
        or len(volumes) != len(load("volumes.json")) - 1
    ):
        raise SystemExit("Finish the full recognition pass before mapping the edition.")
    if "--worker" in sys.argv:
        run(int(sys.argv[2]))
    else:
        with ThreadPoolExecutor(max_workers=int(os.getenv("TUR_WORKERS", 5))) as pool:
            list(pool.map(worker, [v for v in volumes if v != 11]))
        if "--central" not in sys.argv and "--align" not in sys.argv:
            catalogue()
