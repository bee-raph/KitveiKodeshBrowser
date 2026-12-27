"""Rasterize the local Vilna PDFs into private, reusable ink masks."""
import sys
from pathlib import Path
from multiprocessing import Pool
import numpy as np
import pymupdf as fitz
sys.path.insert(0, str(Path('utils').resolve()))
from full_text import OUT, volume
from vilna_pdf import load_map, locate, COLLECTION_MAP
from scan_catalog import PAGES

DIR = OUT/'edges'
def scan(task):
    ref, path, number = task
    target = DIR/(ref+'.npz')
    page = volume(path)[number-1]
    pix = page.get_pixmap(matrix=fitz.Matrix(3,3), colorspace=fitz.csGRAY)
    im = np.frombuffer(pix.samples_mv,np.uint8).reshape(pix.height,pix.width)
    np.savez_compressed(target, light=np.packbits(im<175,axis=1), dark=np.packbits(im<115,axis=1))

if __name__=='__main__':
    mapping = load_map(Path(sys.argv[1]), COLLECTION_MAP)
    DIR.mkdir(exist_ok=True)
    jobs = [(ref,*locate(mapping,ref)) for ref in PAGES]
    assert len(jobs)==5350
    with Pool(5) as pool:
        for i,_ in enumerate(pool.imap(scan,jobs),1):
            if i%250==0: print(i,flush=True)
