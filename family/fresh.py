"""Tells the starter whether the built window (dist/) is newer than everything it is made from.

`python -m family.fresh` exits with 0 when it is, and with 1 when it has to be built again,
as after an update.
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ("src", "index.html", "package.json", "package-lock.json", "vite.config.ts", "tsconfig.json")


def is_fresh(root=ROOT):
    built = Path(root, "dist", "index.html")
    if not built.is_file():
        return False
    made = built.stat().st_mtime
    for name in SOURCES:
        source = Path(root, name)
        files = source.rglob("*") if source.is_dir() else [source]
        if any(f.is_file() and f.stat().st_mtime > made for f in files):
            return False
    return True


if __name__ == "__main__":
    sys.exit(0 if is_fresh() else 1)
