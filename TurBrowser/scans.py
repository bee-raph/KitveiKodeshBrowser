"""Stage private facsimiles by filename, independent of directory ordering."""
import json
import shutil
import sys
from pathlib import Path

root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("../../ארבעה טורים")
Path(".cache/scans").mkdir(parents=True, exist_ok=True)
for i, volume in enumerate(json.loads(Path("volumes.json").read_text())):
    if i == 10:  # Duplicate Choshen Mishpat excerpt
        continue
    source = root / volume["file"]
    target = Path(f".cache/scans/v{i}.pdf")
    if not source.exists():
        print("Missing", source)
        continue
    if not target.exists() or target.stat().st_size != source.stat().st_size or target.stat().st_mtime < source.stat().st_mtime:
        shutil.copy2(source, target)
