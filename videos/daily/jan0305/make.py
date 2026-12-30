#!/usr/bin/env python3
"""3, 4 and 5 January (CEO 2026-12-30): real game frames from a test career bought with earned money. Usage: make.py <work dir>"""
import pathlib, sys
here = pathlib.Path(__file__).parent.resolve()
sys.path.insert(0, str(here.parent / "gunde3"))
src = (here.parent / "hauling-0101" / "make.py").read_text()
src = src[:src.index('H = "hauling-empire"')]
g = {"__file__": str(here / "make.py"), "__name__": "base"}
exec(compile(src, "base", "exec"), g)
seq, hold, stretch, OSM = g["seq"], g["hold"], g["stretch"], g["OSM"]
TL = "Time-lapse of a test career"
def render(date, name, *a):
    out = here.parent / "out" / date; out.mkdir(parents=True, exist_ok=True)
    g["OUT"] = out
    hook, q, attr, hz, parts, post = a
    g["render"](name, parts, hook, q, attr, hz, ("hauling-empire", date, post, ["#HaulingEmpire", "#TruckTycoon"]))
render("2027-01-03", "hauling-trip", "Loaded. Driven. Delivered.", "What would you haul?", TL + " · " + OSM, 64,
       [hold(seq("tdone")[95], 1.1), stretch(seq("tload"), 1.4), stretch(seq("tdrive"), 2.6), stretch(seq("tdone", 0, 80), 1.8)],
       "One load: packed at the dock, driven, delivered, paid.")
render("2027-01-04", "hauling-citynight", "Your city, day to night.", "Day city or night city?", TL, 52,
       [hold(seq("cnite")[60], 1.2), stretch(seq("cday"), 2.0), stretch(seq("cnite"), 2.8)],
       "Same street, a few hours later. The city lights come on.")
render("2027-01-05", "hauling-24h", "24 hours, 30 trucks.", "Where would yours go?", TL + " · " + OSM, 72,
       [hold(seq("dayrun")[149], 1.0), stretch(seq("dayrun"), 5.0)],
       "A whole game day of the fleet in five seconds.")
