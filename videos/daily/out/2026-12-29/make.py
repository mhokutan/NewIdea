#!/usr/bin/env python3
"""29 December: the company name on the building and the truck (one test career). Usage: make.py <work dir>"""
import pathlib, sys
from PIL import Image
here = pathlib.Path(__file__).parent.resolve()
sys.path.insert(0, str(here.parent.parent / "gunde3"))
src = (here.parent.parent / "hauling-0101" / "make.py").read_text()
exec(compile(src[:src.index('H = "hauling-empire"')], "base", "exec"), g := {"__file__": str(here / "make.py"), "__name__": "base"})
W, seq, hold, stretch = g["W"], g["seq"], g["hold"], g["stretch"]
(W / "nm").mkdir(exist_ok=True)
def save(im, n):
    out = W / "nm" / n; im.save(out, quality=95); return out
def close(path, n):  # the sign on the company building, closer
    return save(Image.open(path).convert("RGB").crop((315, 600, 975, 1541)).resize((1080, 1540), Image.LANCZOS), n)
sign = close(seq("nzoom")[30], "sign.jpg")
c = Image.new("RGB", (1080, 1540), (11, 26, 51))
c.paste(Image.open(seq("card8")[20]).convert("RGB").crop((186, 255, 870, 1111)).resize((1040, 1301), Image.LANCZOS), (20, 40))
card = save(c, "card.jpg")
g["render"]("hauling-name", [hold(sign, 1.2), stretch(seq("ncity"), 1.2), stretch(seq("nzoom"), 1.6), hold(card, 1.4), hold(sign, 0.8)],
            "Your name on the building.", "What would you call yours?", "Time-lapse of a test career", 57,
            ("hauling-empire", "2026-12-29", "Your company name goes on your building and your truck.", ["#HaulingEmpire", "#TycoonGame"]))
