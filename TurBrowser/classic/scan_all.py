"""Local resumable page recognition across the supplied Tur volumes."""

import hashlib
import json
import os
import subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from datetime import datetime

import read
import vision

cache = Path(".cache/volumes")
status = Path("reports/scan-status.json")
volumes = json.loads(Path("volumes.json").read_text())


def recognize(task):
    pdf, folder, n = task
    read.root = vision.root = folder
    stem = folder / f"p-{n:03}"
    try:
        subprocess.run(
            [
                "pdftoppm",
                "-singlefile",
                "-f",
                str(n),
                "-l",
                str(n),
                "-scale-to",
                "2600",
                "-gray",
                str(pdf),
                str(stem),
            ],
            check=True,
            capture_output=True,
        )
        read.process(n)
        length = len(json.loads((folder / f"{n}.json").read_text()))
        (folder / f"{n}.done").write_text(str(length))
        return n, length, None
    except Exception as exc:
        return n, 0, str(exc)
    finally:
        stem.with_suffix(".pgm").unlink(missing_ok=True)


def save(state):
    state["updated"] = datetime.now().astimezone().isoformat(timespec="seconds")
    temp = status.with_suffix(".tmp")
    temp.write_text(json.dumps(state, indent=2))
    temp.replace(status)


def run():
    status.parent.mkdir(exist_ok=True)
    state = {
        "pages": sum(v["count"] for i, v in enumerate(volumes) if i != 10),
        "recognized": 0,
        "errors": [],
        "volumes": [],
        "phase": "recognizing",
    }
    files = ["read.py", "vision.py", "cluster.py", "glyphs.npy", "scan_all.py"]
    version = hashlib.sha256()
    for file in files:
        version.update(Path(__file__).with_name(file).read_bytes())
    with ProcessPoolExecutor(
        max_workers=int(os.environ.get("TUR_WORKERS", "6"))
    ) as pool:
        for i in sorted(
            range(len(volumes)), key=lambda i: (volumes[i]["part"], volumes[i]["lo"])
        ):
            if i == 10:
                continue  # Same Choshen Mishpat pages also in volume 2.
            v = volumes[i]
            summary = {
                "volume": i,
                "part": v["part"],
                "from": v["lo"],
                "to": v["hi"],
                "pages": v["count"],
                "recognized": 0,
                "sparse": [],
            }
            state["volumes"].append(summary)
            pdf = Path(f".cache/scans/v{i}.pdf")
            if not pdf.exists():
                state["errors"].append([i, None, "Missing scan"])
                continue
            stamp = version.copy()
            with pdf.open("rb") as f:
                for chunk in iter(lambda: f.read(1048576), b""):
                    stamp.update(chunk)
            folder = cache / f"v{i}" / stamp.hexdigest()[:16]
            folder.mkdir(parents=True, exist_ok=True)
            summary["cache"] = str(folder)
            pending = []

            def record(n, length, err):
                if err:
                    state["errors"].append([i, n, err])
                else:
                    summary["recognized"] += 1
                    state["recognized"] += 1
                    if length < 20:
                        summary["sparse"].append(n)

            for n in range(1, v["count"] + 1):
                marker = folder / f"{n}.done"
                if (
                    marker.exists()
                    and (folder / f"{n}.json").exists()
                    and (folder / f"g{n}.npy").exists()
                ):
                    record(n, int(marker.read_text()), None)
                else:
                    pending.append((pdf, folder, n))
            save(state)
            for result in pool.map(recognize, pending):
                record(*result)
                if result[0] % 25 == 0:
                    save(state)
            save(state)
            print(i, state["recognized"], "of", state["pages"], flush=True)
    state["phase"] = (
        "finished with errors" if state["errors"] else "recognition complete"
    )
    save(state)
    if state["errors"]:
        raise SystemExit(1)


if __name__ == "__main__":
    run()
