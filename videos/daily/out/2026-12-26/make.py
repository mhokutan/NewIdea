#!/usr/bin/env python3
"""26 December: a new career's first delivery (real game frames, no prepared save). Usage: make.py <work dir>"""
import pathlib, sys
here = pathlib.Path(__file__).parent.resolve()
sys.path.insert(0, str(here.parent.parent / "gunde3"))
src = (here.parent.parent / "hauling-0101" / "make.py").read_text()
src = src[:src.index('H = "hauling-empire"')]
exec(compile(src, "base", "exec"), g := {"__file__": str(here / "make.py"), "__name__": "base"})
seq, hold, stretch = g["seq"], g["hold"], g["stretch"]
g["render"]("hauling-first", [hold(seq("unload")[110], 1.2), hold(seq("training")[0], 0.7), stretch(seq("training", 25, 140), 2.2),
                              stretch(seq("unload", 0, 25), 0.8), seq("unload", 45, 110)],
            "Your first delivery.", "What would you haul first?", g["OSM"], 63,
            ("hauling-empire", "2026-12-26", "One van, one load, first pay. What would you haul first?", ["#HaulingEmpire", "#TruckTycoon"]))
