#!/usr/bin/env python3
"""6 to 10 January (CEO 2026-12-31): real 3.0.0 game frames from a test career bought with earned money. Usage: make.py <work dir>"""
import pathlib, sys
from PIL import Image
here = pathlib.Path(__file__).parent.resolve()
sys.path.insert(0, str(here.parent / "gunde3"))
src = (here.parent / "hauling-0101" / "make.py").read_text()
g = {"__file__": str(here / "make.py"), "__name__": "base"}
exec(compile(src[:src.index('H = "hauling-empire"')], "base", "exec"), g)
seq, hold, stretch, OSM, W = g["seq"], g["hold"], g["stretch"], g["OSM"], g["W"]
TL = "Time-lapse of a test career"
def render(date, name, hook, q, attr, hz, parts, post, tag):
    out = here.parent / "out" / date; out.mkdir(parents=True, exist_ok=True)
    g["OUT"] = out
    g["render"](name, parts, hook, q, attr, hz, ("hauling-empire", date, post, ["#HaulingEmpire", tag]))

render("2027-01-06", "hauling-tapcity", "Your city, tap by tap.", "Which building first?", TL, 56,
       [hold(seq("pin0")[30], 1.1), stretch(seq("eucity"), 2.0), stretch(seq("pin0"), 1.3), stretch(seq("pin1"), 1.4)],
       "Tap a building in your city: the bank, the warehouses and more.", "#TycoonGame")
render("2027-01-07", "hauling-ferry", "By road, then by sea.", "Ship it or drive it?", TL + " · " + OSM, 60,
       [hold(seq("ferry")[149], 1.0), stretch(seq("ferry"), 5.2)],
       "This load starts in Kocaeli, takes the ferry to Trieste and ends in Bologna.", "#LogisticsGame")
render("2027-01-08", "hauling-nightroad", "One truck, one night road.", "Where to tonight?", TL + " · " + OSM, 42,
       [hold(seq("nightrun")[75], 1.0), stretch(seq("nightrun", 0, 105), 5.0)],
       "Follow one truck along the road at night.", "#NightDrive")

# numbers: the Garage / Rentals / Drivers tiles of the same career at five sizes, enlarged above the screen
(W / "st").mkdir(exist_ok=True)
def stats(name, top):
    src = Image.open(seq(name)[5]).convert("RGB")
    c = Image.new("RGB", (1080, 1540), (11, 26, 51))
    c.paste(src.crop((60, top, 1020, top + 215)).resize((1060, round(215 * 1060 / 960)), Image.LANCZOS), (10, 20))
    part = src.crop((0, 180, 1080, 1380)).resize((1080, 1200), Image.LANCZOS)
    c.paste(part, (0, 300))
    out = W / "st" / f"{name}.jpg"; c.save(out, quality=94); return out
s1, s4, s9, s18, s30 = stats("s1", 894), stats("s4", 585), stats("s9", 585), stats("s18", 585), stats("s30", 585)
render("2027-01-09", "hauling-numbers", "From 1 driver to 30.", "How big is your crew?", TL, 66,
       [hold(s30, 1.1), hold(s1, 1.0), hold(s4, 0.8), hold(s9, 0.8), hold(s18, 0.8), hold(s30, 1.2)],
       "One driver at first. The same career has thirty later.", "#TruckTycoon")
render("2027-01-10", "hauling-loadboard", "Pick your next load.", "Would you take this one?", TL, 74,
       [hold(seq("loads")[119], 1.1), stretch(seq("loads"), 4.6)],
       "Pay, time and profit per hour are on every load.", "#TruckGame")
