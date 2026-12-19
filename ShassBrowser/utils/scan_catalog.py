"""Shared page bounds and word normalization for offline scan tools."""
import html
import json
from pathlib import Path
import re
import unicodedata

def clean(text):
    text = html.unescape(re.sub('<[^>]*>', '', text))
    return re.sub('[^א-ת]', '', unicodedata.normalize('NFKD', text))


# Use the same inclusive page bounds as the reader.
_catalog = (Path(__file__).resolve().parents[1] / "public/catalog.js").read_text(encoding="utf-8")
CATALOG = json.loads(_catalog.split("=", 1)[1].strip().rstrip(";"))

def number(leaf):
    return int(leaf[:-1])*2 + int(leaf.endswith("b"))

PAGES = tuple(f"{book} {n//2}{'ab'[n%2]}" for book,_,first,last in CATALOG
              for n in range(number(first),number(last)+1))
