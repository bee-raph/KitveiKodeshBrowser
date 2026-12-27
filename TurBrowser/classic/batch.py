"""Run recognition and publish local progress. Index each complete volume."""

import subprocess
import sys
import time
from pathlib import Path

import progress

if __name__ == "__main__":
    subprocess.run([sys.executable, "scans.py"], check=True)
    with subprocess.Popen([sys.executable, "classic/scan_all.py"]) as job:
        while job.poll() is None:
            if Path("reports/scan-status.json").exists():
                progress.publish()
            time.sleep(3)
        progress.publish()
        subprocess.run([sys.executable, "classic/index_scans.py"], check=True)
        sys.exit(job.returncode)
