"""Publish only page counts to the local reader, keeping private cache paths out."""

import json
import time
from pathlib import Path


def publish():
    src = Path("reports/scan-status.json")
    state = json.loads(src.read_text())
    summary = {k: state[k] for k in ("pages", "recognized", "phase", "updated")}
    summary["errors"] = len(state["errors"])
    summary["volumes"] = [
        {k: v[k] for k in ("part", "from", "to", "pages", "recognized")}
        for v in state["volumes"]
    ]
    tmp = Path("public/progress.tmp")
    tmp.write_text(json.dumps(summary))
    tmp.replace("public/progress.json")
    return state["phase"] == "recognizing"


if __name__ == "__main__":
    while publish():
        time.sleep(3)
