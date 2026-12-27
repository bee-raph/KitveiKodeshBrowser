"""Cache glyphs and line boxes locally. Limit concurrent raster jobs."""
import os, subprocess, hashlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from vision import root
from read import process

pdf=Path(".cache/scans/v11.pdf")
def recognize(n):
    subprocess.run(["pdftoppm","-f",str(n),"-l",str(n),"-singlefile","-scale-to","2600","-gray",str(pdf),str(root/f"p-{n:03}")],check=True)
    process(n)
    (root/f"p-{n:03}.pgm").unlink()
    return n

if __name__=="__main__":
    root.mkdir(exist_ok=True,parents=True)
    digest=hashlib.sha256()
    for file in [pdf,*(Path(__file__).with_name(s) for s in ("read.py","vision.py","cluster.py","glyphs.npy","ocr.py"))]:
        digest.update(file.read_bytes())
    token=root/"ocr.sha256"
    cached=token.exists() and token.read_text()==digest.hexdigest()
    todo=[n for n in range(75,656) if not cached or not all((root/f).exists() for f in [f"g{n}.npy",f"{n}.json"])]
    token.unlink(missing_ok=True)
    with ProcessPoolExecutor(max_workers=int(os.getenv("TUR_WORKERS","4"))) as pool:
        for n in pool.map(recognize,todo):
            if n%25==0: print("Recognized",n,flush=True)
    token.write_text(digest.hexdigest())
