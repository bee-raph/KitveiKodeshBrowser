import json
import re
from pathlib import Path

root = Path(".cache/daf")
works = ["Tur", "Beit Yosef", "Bach", "Prisha", "Drisha"]


def norm(s):
    return re.sub("[^א-ת]", "", s).translate(
        str.maketrans("ןםךףץהנורגתט", "זסכפצדבידכחח")
    )


def plain(s):
    return re.sub("<[^>]*>", "", s).replace("&nbsp;", " ").replace("&amp;", "&")


texts = {}
for n in range(1, 128):
    a = json.load(open("public/texts/0-%d.json" % n))
    for i, k in enumerate(works):
        words = [(j, w) for j, p in enumerate(a.get(k, [])) for w in plain(p).split()]
        if words:
            texts[n, i] = (words, "".join(norm(w) for j, w in words))
