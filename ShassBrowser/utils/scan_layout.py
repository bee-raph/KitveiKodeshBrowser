"""Measure one local PDF amud and write its layout to SQLite, entirely offline."""
import argparse
from contextlib import closing
from pathlib import Path
import re
import shutil
import subprocess
from functools import lru_cache

import pymupdf as fitz
import cv2 as cv
import numpy as np
from ink_geometry import refine
from layout_db import DEFAULT_DB, fingerprint, store, writer
from vilna_pdf import DEFAULT_ROOT, discover, load_map, locate, native_lines, rounded
from scan_catalog import PAGES, clean

VERSION = 6
WIDTH = 1500

PAGES_BY_KEY = {name.lower(): name for name in PAGES}


def page_name(value):
    key = " ".join(re.sub(r"[._]", " ", value).lower().split())
    if key not in PAGES_BY_KEY:
        raise argparse.ArgumentTypeError(f"Unknown amud {value!r}, e.g. 'Bava Batra 63a'")
    return PAGES_BY_KEY[key]


@lru_cache(maxsize=1)
def check_ocr():
    if not shutil.which("tesseract"):
        raise RuntimeError("Install Tesseract with Hebrew language data first")
    result = subprocess.run(["tesseract", "--list-langs"], capture_output=True, text=True, check=True)
    if "heb" not in result.stdout.splitlines():
        raise RuntimeError("Missing Hebrew OCR data. Install heb.traineddata or set TESSDATA_PREFIX.")


def preprocess(image):
    if image is None or image.shape[0] < image.shape[1] or image.shape[1] < 700:
        raise ValueError("Expected a portrait scan at least 700 pixels wide")
    height, width = image.shape
    image = cv.resize(image, (WIDTH, round(height * WIDTH / width)), interpolation=cv.INTER_AREA)
    ink = cv.adaptiveThreshold(image, 255, cv.ADAPTIVE_THRESH_GAUSSIAN_C,
                               cv.THRESH_BINARY_INV, 45, 32)
    ink = cv.medianBlur(ink, 3)
    # Repeated baselines create a peak in vertical autocorrelation. Narrow
    # marginal notes generally have a shorter pitch than the main columns.
    signal = cv.blur(ink, (35, 5)).astype("f")
    signal -= cv.blur(signal, (1, 51))
    corr = np.array([np.mean(signal[n:] * signal[:-n], axis=0) for n in range(22, 34)])
    pitch = int(corr[:, 250:1250].mean(axis=1).argmax()) + 22
    strength = corr.max(axis=0)
    target = np.percentile(strength, 70)
    if target < 10:
        raise ValueError("No reliable printed baselines detected")
    scores = np.cumsum(np.clip(strength / target - .46, -.45, .38))
    edge = cv.blur(ink, (9, 1)).mean(0) * 1.9
    # Search for a contiguous body bounded by two low-ink gutters.
    candidates = ((l, r) for l in range(40, 440, 2)
                  for r in range(max(1050, l + 810), min(1470, l + 1170), 2))
    left, right = max(candidates, key=lambda pair: scores[pair[1]] - scores[pair[0]]
                      - edge[pair[0]] - edge[pair[1]])
    ink[:, :left] = 0
    ink[:, right:] = 0
    return image, ink, pitch, (left + right) / 2, [width, height]


def detect(ink, pitch):
    # Trace horizontal ridges of ink. A single global projection would
    # incorrectly join adjacent columns with different line heights.
    smoothed = cv.blur(ink, (49, round(pitch * .52)))
    local_max = cv.dilate(smoothed, np.ones((round(pitch * 1.24), 1), "uint8"))
    dense = cv.blur(ink, (12, pitch * 3)) > 20
    peaks = (smoothed == local_max) & (smoothed > 38) & dense
    mask = cv.dilate(peaks.astype("uint8"), np.ones((8, 8), "uint8"))
    pieces = []
    for x, y, w, h, _ in cv.connectedComponentsWithStats(mask)[2][1:].tolist():
        cy = y + h // 2
        if w < pitch * .82 or h > pitch * 1.1 or not pitch < cy < len(ink) - pitch:
            continue
        d = int(pitch * .33)
        cols = np.flatnonzero(ink[cy-d:cy+d, x:x+w].sum(0) > 510)
        if len(cols):
            pieces.append((x + int(cols[0]), cy, x + int(cols[-1]) + 1))
    lines = []
    for x, y, r in sorted(pieces):
        for idx, (a, b, c) in enumerate(lines):
            if abs(b - y) < pitch * .31 and -5 <= x - c < pitch * .67:
                center = round((b * (c-a) + y * (r-x)) / (c-a+r-x))
                lines[idx] = (a, center, r)
                break
        else:
            lines.append((x, y, r))
    return sorted((l for l in lines if l[2]-l[0] > pitch * 3.1), key=lambda l: (l[1], -l[2]))


def recognize(image, lines, pitch):
    # Stack separate line crops with blank gutters to keep OCR from
    # mixing columns. Recover each line by the TSV word's vertical center.
    results = [""] * len(lines)
    d = round(pitch * .44)
    for start in range(0, len(lines), 65):
        group = lines[start:start+65]
        canvas = np.full((50 * len(group), WIDTH + 50), 255, "uint8")
        for j, (x, y, r) in enumerate(group):
            cy = 25 + j * 50
            canvas[cy-d:cy+d, 20:20+r-x] = image[y-d:y+d, x:r]
        png = cv.imencode(".png", cv.resize(canvas, None, fx=2, fy=2))[1]
        proc = subprocess.run(
            ["tesseract", "stdin", "stdout", "-l", "heb", "--psm", "6",
             "-c", "tessedit_create_tsv=1"], input=png.tobytes(),
            capture_output=True, check=True, timeout=120)
        for line in proc.stdout.decode().splitlines()[1:]:
            row = line.split("\t", 11)
            if row[0] == "5" and len(row) == 12:
                idx = (int(row[7]) + int(row[9]) // 2) // 100
                if 0 <= idx < len(group):
                    results[start + idx] += clean(row[-1]) + " "
    return results


def raster_lines(page):
    check_ocr()
    pix = page.get_pixmap(matrix=fitz.Matrix(1800/page.rect.width, 1800/page.rect.width),
                          colorspace=fitz.csGRAY, alpha=False, annots=False)
    image = np.frombuffer(pix.samples, np.uint8).reshape(pix.height, pix.width)
    image, ink, pitch, mid, _ = preprocess(image)
    lines = detect(ink, pitch)
    if not lines:
        raise ValueError("No text lines detected")
    ocr = recognize(image, lines, pitch)
    scale = page.rect.width / WIDTH
    d = round(pitch*.44)
    return [{"box": rounded([x*scale, (y-d)*scale, r*scale, (y+d)*scale])}
            for x, y, r in lines], ocr


def extract(page, force_ocr=False):
    records = [] if force_ocr else native_lines(page)
    printed = ["".join(run["_text"] for run in rec["runs"]) for rec in records]
    if sum(len(clean(text)) for text in printed) >= 80:
        traces = page.get_texttrace()
        method = "embedded-ocr" if traces and all(t["type"] == 3 for t in traces) else "native"
    else:
        records, printed = raster_lines(page)
        method = "raster"
    rows = []
    for rec, text in zip(records, printed, strict=True):
        x, y, r, b = rec["box"]
        if r <= x or b <= y:
            continue
        # Sequence order is geometric. No assignment to a commentary,
        # segment, or Sefaria edition is made during the PDF pass.
        run = max(rec.get("runs", []), key=lambda s: len(s["glyphs"]), default={})
        words = [w for w in map(clean, text.split()) if w]
        first = fingerprint(words[0]) if words else None
        last = fingerprint(words[-1]) if words else None
        rows.append((x, y, r, b, run.get("baseline"), run.get("font"),
                     run.get("size"), first, last))
    return page.rect.width, page.rect.height, method, refine(page, rows)


def signature(path, n, force_ocr):
    stat = path.stat()
    return path.name, n, stat.st_size, stat.st_mtime_ns, VERSION, int(force_ocr)


@lru_cache(maxsize=1)
def volume(path, size, modified):
    return fitz.open(path)


def measure(path, source):
    _, n, size, modified, _, force = source
    doc = volume(path, size, modified)
    if not 1 <= n <= len(doc):
        raise ValueError(f"PDF page {n} out of range 1..{len(doc)}")
    return extract(doc[n-1], force)


def options(parser):
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--root", type=Path, default=DEFAULT_ROOT)
    parser.add_argument("--map", type=Path, help="Volume mapping JSON")
    parser.add_argument("--ocr", action="store_true", help="Ignore the embedded PDF text layer")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("page", type=page_name, help="e.g. Nedarim.2a or 'Bava Batra 63a'")
    parser.add_argument("--pdf", type=Path)
    parser.add_argument("--pdf-page", type=int, help="One-based physical PDF page")
    options(parser)
    args = parser.parse_args()
    try:
        if args.pdf and args.pdf_page:
            path, n = args.pdf, args.pdf_page
        elif args.pdf or args.pdf_page is not None:
            parser.error("Supply --pdf and --pdf-page together")
        else:
            mapping = load_map(args.root, args.map) if args.map else discover(args.root)
            path, n = locate(mapping, args.page)
        source = signature(path, n, args.ocr)
        result = measure(path, source)
        with closing(writer(args.db)) as db:
            keyed = store(db, args.page, source, result)
    except Exception as exc:
        parser.exit(1, f"{args.page}: {exc}\n")
    print(f"{args.page} ({result[2]}): {keyed}/{len(result[3])} lines with keys in {args.db}")


if __name__ == "__main__":
    main()
