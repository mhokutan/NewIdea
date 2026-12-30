#!/usr/bin/env python3
"""30 December: the in-game vehicle dealer (game prices, test career). Usage: make.py <work dir>"""
import pathlib, sys
here = pathlib.Path(__file__).parent.resolve()
sys.path.insert(0, str(here.parent.parent / "gunde3"))
src = (here.parent.parent / "hauling-0101" / "make.py").read_text()
exec(compile(src[:src.index('H = "hauling-empire"')], "base", "exec"), g := {"__file__": str(here / "make.py"), "__name__": "base"})
seq, hold, stretch = g["seq"], g["hold"], g["stretch"]
g["render"]("hauling-dealer", [hold(seq("dealer")[117], 1.2), hold(seq("dealer")[0], 0.6), stretch(seq("dealer"), 4.2)],
            "Meet the truck dealer.", "Which would you buy?", "In-game prices", 70,
            ("hauling-empire", "2026-12-30", "Old long-nose or new sleeper? The dealer is open.", ["#HaulingEmpire", "#TruckGame"]))
