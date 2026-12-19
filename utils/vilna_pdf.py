"""Resolve a Vilna reference to a local PDF and a one-based page number."""
from dataclasses import dataclass
import json
from pathlib import Path

from scan_catalog import CATALOG, number, clean

HERE = Path(__file__).resolve().parents[1]
DEFAULT_ROOT = HERE.parent / "גמרא 2"
COLLECTION_MAP = HERE / "volumes.json"
FIRST = {name: first for name, _, first, _ in CATALOG}
LAST = {name: last for name, _, _, last in CATALOG}


@dataclass(frozen=True)
class Volume:
    path: Path
    first: str
    last: str
    pdf_page: int

    def locate(self, leaf):
        if number(self.first) <= number(leaf) <= number(self.last):
            return self.pdf_page + number(leaf) - number(self.first)


def load_map(root, manifest):
    mapping = {}
    for item in json.loads(manifest.read_text(encoding="utf-8")):
        book = item["book"]
        volume = Volume(root / item["file"], item.get("first", FIRST[book]),
                        item.get("last", LAST[book]), int(item["page"]))
        if volume.pdf_page < 1 or number(volume.first) > number(volume.last):
            raise ValueError(f"Invalid page range for {book}")
        mapping.setdefault(book, []).append(volume)
    return mapping


def locate(mapping, name):
    book, leaf = name.rsplit(" ", 1)
    matches = [(v.path, v.locate(leaf)) for v in mapping.get(book, []) if v.locate(leaf)]
    if len(matches) != 1:
        raise ValueError(f"Expected one PDF mapping for {name}, found {len(matches)}")
    return matches[0]


def rounded(seq):
    return [round(v, 3) for v in seq]


def hebrew_tables(blocks):
    # Legacy typeset volumes store Hebrew 0xe0..0xfa as Mac Roman or Latin-1.
    # Detect per font, since both encodings can coexist on the same page.
    from collections import Counter, defaultdict
    counts = defaultdict(Counter)
    for block in blocks:
        for line in block.get("lines", []):
            for span in line["spans"]:
                counts[span["font"]].update(c["c"] for c in span["chars"])
    letters = bytes(range(224, 251)).decode("cp1255")
    tables = {}
    for font, freq in counts.items():
        for codec in ("mac_roman", "latin1"):
            codes = bytes(range(224, 251)).decode(codec)
            if sum(freq[c] for c in codes) <= max(5, sum(freq.values())*.4):
                continue
            table = str.maketrans(codes, letters)
            # In these Mac subsets the private-use glyph for nun is
            # extracted as a single font-specific control code.
            controls = [ord(c) for c in freq if ord(c) < 32]
            if codec == "mac_roman" and len(controls) == 1:
                table[controls[0]] = "נ"
            tables[font] = table
            break
    return tables


def native_lines(page):
    """Preserve exact typeset runs and character advances, in visual RTL order."""
    import pymupdf as fitz
    matrix = page.rotation_matrix
    lines = []
    blocks = page.get_text("rawdict", flags=fitz.TEXTFLAGS_RAWDICT & ~fitz.TEXT_PRESERVE_IMAGES)["blocks"]
    tables = hebrew_tables(blocks)
    for block in blocks:
        for line in block.get("lines", []):
            runs = []
            for span in line["spans"]:
                chars = span["chars"]
                if not chars:
                    continue
                box = fitz.Rect(span["bbox"]) * matrix
                origin = fitz.Point(span["origin"]) * matrix
                table = tables.get(span["font"], {})
                glyphs = [(fitz.Rect(c["bbox"]) * matrix, c["c"].translate(table)) for c in chars]
                glyphs.sort(key=lambda pair: -pair[0].x1)
                # Computational character indices must refer to the same
                # normalized Hebrew sequence used for the Sefaria anchors.
                ink = [(rect, c) for rect, c in glyphs if not c.isspace()]
                letter_indices = [i for i, (_, c) in enumerate(ink) for _ in clean(c)]
                runs.append({"font": span["font"], "size": round(span["size"], 3),
                             "box": rounded(box), "baseline": round(origin.y, 3),
                             "letterGlyphs": letter_indices,
                             "glyphs": [rounded(rect) for rect, _ in ink],
                             "_text": "".join(c for _, c in glyphs)})
            if runs:
                lines.append({"box": rounded(fitz.Rect(line["bbox"]) * matrix),
                              "runs": sorted(runs, key=lambda r: -r["box"][2])})
    # OCR often breaks a printed line at a superscript or a font change.
    # Join touching runs at equal baselines without spanning column gutters.
    merged = []
    for line in sorted(lines, key=lambda l: -l["box"][2]):
        x, y, r, b = line["box"]
        for other in merged:
            left, top, right, bottom = other["box"]
            if (abs(b-bottom) < 1.2 and abs(y-top) < 1.5
                    and -1 <= left-r <= min(3.5, (b-y)*.32)):
                other["runs"].extend(line["runs"])
                other["box"] = [x, min(y,top), right, max(b,bottom)]
                break
        else:
            merged.append(line)
    return sorted(merged, key=lambda l: (l["box"][1], -l["box"][2]))


def pdf_files(root):
    # Path.rglob can silently swallow permission errors on macOS.
    files = []
    for item in root.iterdir():
        if item.is_dir() and not item.is_symlink():
            files.extend(pdf_files(item))
        elif item.suffix.lower() == ".pdf":
            files.append(item)
    return sorted(files)


def discover(root):
    """Infer a mapping only when the filename and the page count agree."""
    import pymupdf as fitz
    import re
    if not root.is_dir():
        raise FileNotFoundError(root)
    if root.resolve() == DEFAULT_ROOT.resolve():
        return load_map(root, COLLECTION_MAP)
    mapping = {}
    for path in pdf_files(root):
        stem = " " + re.sub("[^a-zא-ת]+", " ", path.stem.lower()).strip() + " "
        matches = [book for book, he, _, _ in CATALOG
                   if any(" " + token + " " in stem for token in (he, book.lower()))]
        if len(matches) != 1:
            continue
        book = matches[0]
        with fitz.open(path) as doc:
            expected = number(LAST[book]) - number(FIRST[book]) + 1
            if len(doc) == expected:
                mapping.setdefault(book, []).append(Volume(path, FIRST[book], LAST[book], 1))
    if not mapping:
        raise ValueError(f"No unambiguous PDF volumes in {root}. Specify --map with page offsets.")
    return mapping


def inventory(root):
    """Summarize the local collection without exporting page contents."""
    import pymupdf as fitz
    if not root.is_dir():
        raise FileNotFoundError(root)
    for path in pdf_files(root):
        with fitz.open(path) as doc:
            page = doc[len(doc)//2]
            fonts = sorted({font[3] for font in page.get_fonts()})
            print(json.dumps({"file": str(path.relative_to(root)), "pages": len(doc),
                              "bookmarks": len(doc.get_toc()), "sampleFonts": fonts,
                              "sampleWords": len(page.get_text("words"))}, ensure_ascii=False))


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="List PDF volumes and their page counts")
    parser.add_argument("--root", type=Path, default=DEFAULT_ROOT)
    try:
        inventory(parser.parse_args().root)
    except OSError as exc:
        parser.exit(1, f"{exc}\n")
