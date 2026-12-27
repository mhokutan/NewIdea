#!/usr/bin/env python3
"""27 December: the postcards one test career earned, from the first van to the company. Usage: make.py <work dir>"""
import pathlib, sys
from PIL import Image
here = pathlib.Path(__file__).parent.resolve()
sys.path.insert(0, str(here.parent.parent / "gunde3"))
src = (here.parent.parent / "hauling-0101" / "make.py").read_text()
exec(compile(src[:src.index('H = "hauling-empire"')], "base", "exec"), g := {"__file__": str(here / "make.py"), "__name__": "base"})
W, seq, hold = g["W"], g["seq"], g["hold"]
(W / "pc").mkdir(exist_ok=True)
def card(n):
    c = Image.new("RGB", (1080, 1540), (11, 26, 51))
    part = Image.open(seq(f"card{n}")[20]).convert("RGB").crop((186, 255, 870, 1111))
    c.paste(part.resize((1040, round(856 * 1040 / 684)), Image.LANCZOS), (20, 40))
    out = W / "pc" / f"{n}.jpg"; c.save(out, quality=95); return out
g["render"]("hauling-postcards", [hold(card(8), 1.2)] + [hold(card(n), 0.65) for n in (1, 2, 3, 4, 5, 6, 7)] + [hold(card(8), 0.9)],
            "Every milestone, a postcard.", "Which one would you get first?", "Time-lapse of a test career", 66,
            ("hauling-empire", "2026-12-27", "From the first van to a logistics company, one postcard at a time.", ["#HaulingEmpire", "#TruckTycoon"]))
