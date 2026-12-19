"""Compare the reader's line assignments against the corresponding printed ink.
Run from the repository root after node scripts/measure-columns.mjs --audit.
Input and output are JSON Lines. No transcription or OCR required.
"""
import json
import sys
from pathlib import Path
from functools import lru_cache
from multiprocessing import Pool

import numpy as np
import pymupdf

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from vilna_pdf import load_map, locate, DEFAULT_ROOT, COLLECTION_MAP

mapping = load_map(DEFAULT_ROOT, COLLECTION_MAP)


@lru_cache(2)
def volume(path):
    return pymupdf.open(path)


def measure(raw):
    ref, _, rows, *_ = json.loads(raw)
    path, number = locate(mapping, ref)
    page = volume(path)[number - 1]
    pix = page.get_pixmap(matrix=pymupdf.Matrix(2, 2), colorspace=pymupdf.csGRAY)
    image = np.frombuffer(pix.samples_mv, np.uint8).reshape(pix.height, pix.width)
    results = []
    for k, x, y, right, h, words, letters in rows:
        # A narrow strip through the baseline avoids ink from adjacent lines.
        radius = max(3, round(.63 * min(15,h)))
        mid = round(2*y)
        strip = image[max(0,mid-radius):mid+radius, max(0,round(x*2)):round(right*2)]
        if not strip.size:
            raise ValueError((ref,x,y,right))
        ink = (strip < 165).sum(axis=0)
        # Number of occupied horizontal pixels is insensitive to justified spaces.
        width = int((ink >= 2).sum())
        results.append([width, int(ink.sum())])
    return json.dumps([ref, number, results], separators=(',', ':'))


if __name__ == '__main__':
    with Pool(5) as workers:
        for line in workers.imap(measure, sys.stdin, chunksize=8):
            print(line, flush=True)
