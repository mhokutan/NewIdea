#!/usr/bin/env python3
"""Seven Hauling videos for 1 to 7 January plus one Dovelet and one Dropolis test (CEO 2026-12-25).
Pattern: result in the first second, then before, then growth, one question at the end. Real game frames.
Hauling frames are recorded outside this public repo, from the private game checkout.
Usage: make.py <work dir with geist-latin.woff2>"""
import sys, json, pathlib, subprocess, shutil
from PIL import Image, ImageDraw
OUT = pathlib.Path(__file__).parent.resolve()
sys.path.insert(0, str(OUT.parent / "gunde3"))
import dovelet_sahne
W = pathlib.Path(sys.argv[1]); HE = W / "build/en-US/pv"
def sh(*a): subprocess.run(a, check=True, cwd=W)
def seq(scene, a=0, b=None):
    return sorted((HE / scene).glob("*.jpg"))[a:b]
def hold(path, sec): return [path] * round(sec * 30)
def stretch(frames, sec):
    n = round(sec * 30); return [frames[min(len(frames) - 1, i * len(frames) // n)] for i in range(n)]

# captions and the map source line, at the very top
OV = """const {chromium}=require('playwright');const fs=require('fs');const J=JSON.parse(fs.readFileSync('ov.json'));
const b=f=>fs.readFileSync(f).toString('base64');
const css=`<style>@font-face{font-family:G;src:url(data:font/woff2;base64,${b('geist-latin.woff2')}) format('woff2');font-weight:100 900}html,body{margin:0;width:1080px;height:1920px;font-family:G;background:transparent}
.t{position:absolute;left:50px;right:50px;top:110px;text-align:center}.t span{padding:6px 26px;border-radius:22px;background:#ffc233;color:#0b1220;font-size:76px;font-weight:820;letter-spacing:-.035em;line-height:1.55;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.a{position:absolute;left:0;right:0;top:300px;text-align:center;font-size:30px;font-weight:600;color:#c9d4e8}</style>`;
(async()=>{const br=await chromium.launch();const p=await br.newPage({viewport:{width:1080,height:1920}});
for(const x of J){await p.setContent(css+`<div class="t"><span style="font-size:${x.text.length>24?64:76}px">${x.text}</span></div>`+(x.attr?`<div class="a">${x.attr}</div>`:''));await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:x.out,omitBackground:true});}
await br.close();})();"""
(W / "ov.js").write_text(OV)
OSM = "Map data © OpenStreetMap contributors · © OpenMapTiles"
STORE = {"hauling-empire": "Search Hauling Empire on the App Store or Google Play.", "dovelet": "Search Dovelet on the App Store.",
         "dropolis": "Search Dropolis on Google Play."}

def render(name, parts, hook, question, attr, hz, meta, band=True, qsec=1.8):
    frames = [f for p in parts for f in p]
    events, s = [], 0
    for p in parts[:-1]: s += len(p) / 30; events.append(round(s, 2))
    d = W / "fr"; shutil.rmtree(d, ignore_errors=True); d.mkdir()
    qfrom = len(frames); frames = frames + [frames[-1]] * round(qsec * 30)
    (W / "ov.json").write_text(json.dumps([{"text": hook, "attr": attr, "out": "h.png"}, {"text": question, "attr": attr, "out": "q.png"}]))
    sh("node", "ov.js")
    ov = [Image.open(W / "h.png").convert("RGBA"), Image.open(W / "q.png").convert("RGBA")]
    cache = {}
    for i, f in enumerate(frames):
        k = (str(f), i >= qfrom)
        if k in cache: shutil.copy(cache[k], d / f"{i:04d}.jpg"); continue
        src = Image.open(f).convert("RGB")
        if band:
            c = Image.new("RGB", (1080, 1920), (11, 26, 51)); c.paste(src.resize((1080, 1540), Image.LANCZOS), (0, 380))
        else:
            c = src.resize((1080, 1920), Image.LANCZOS)
        c.paste(ov[i >= qfrom], (0, 0), ov[i >= qfrom])
        c.save(d / f"{i:04d}.jpg", quality=93); cache[k] = d / f"{i:04d}.jpg"
    D = len(frames) / 30
    ding = "".join(f"+0.22*(sin(2*PI*{24*hz}*(t-{e}))+sin(2*PI*{30*hz}*(t-{e}-0.09)))*exp(-8*(t-{e}))*between(t,{e},{e}+0.8)" for e in events + [qfrom / 30])
    sh("ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i",
       f"aevalsrc='0.42*sin(2*PI*{hz}*mod(t,0.46))*exp(-9*mod(t,0.46))+0.08*(random(0)*2-1)*exp(-70*mod(t+0.23,0.46)){ding}+0.05*(sin(2*PI*4*{hz}*t)+sin(2*PI*5*{hz}*t)+sin(2*PI*6*{hz}*t))*(0.6+0.4*sin(2*PI*0.25*t))':s=48000:d={D}",
       "-af", f"afade=t=out:st={D-0.6}:d=0.6,loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "a.wav")
    sh("ffmpeg", "-loglevel", "error", "-y", "-framerate", "30", "-i", "fr/%04d.jpg", "-i", "a.wav", "-c:v", "libx264", "-crf", "22", "-preset", "slow",
       "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", str(OUT / f"{name}.en.mp4"))
    app, date, post, tags = meta
    json.dump({"app": app, "video_id": name, "lang": "en", "date": date, "title": hook, "caption": f"{post} {STORE[app]}", "hashtags": tags,
               "social": f"{post} {tags[0]}", "link": None, "video": f"{name}.en.mp4"}, open(OUT / f"{name}.en.json", "w"), indent=2)
    print(name, round(D, 1))

H = "hauling-empire"
TL = "Time-lapse of a test career · "
render("h1-fleet", [hold(seq("rus30")[60], 1.2), seq("rus1", 6, 36), seq("rus4", 10, 31), seq("rus9", 10, 31), seq("rus18", 10, 34), seq("rus30", 0, 75)],
       "1 truck. Then 30.", "How many would you run?", TL + OSM, 55, (H, "2027-01-01", "It starts with one truck. How big would your fleet get?", ["#HaulingEmpire", "#TruckTycoon"]))
c = lambda tier, sec: stretch(seq(f"city_{tier}", 14, 51), sec)
render("h2-city", [c("holding", 1.2), c("sofor", 1.2), c("sahis", 0.8), c("filo", 0.8), c("sirket", 0.8), c("holding", 1.4)],
       "Empty lot to tower.", "Which one is yours?", "", 62, (H, "2027-01-02", "Your company building starts as an empty lot.", ["#HaulingEmpire", "#TycoonGame"]))
m = lambda d, sec: stretch(seq(d, 6, 36), sec)
render("h3-money", [m("d116", 1.2), m("d1", 1.0), m("d6", 0.6), m("d16", 0.6), m("d36", 0.6), m("d61", 0.6), m("d91", 0.6), m("d116", 0.8)],
       "Day 3 to day 279.", "What would you buy first?", "Time-lapse of a test career · " + OSM, 68, (H, "2027-01-03", "One truck, one test career, from day 3 to day 279.", ["#HaulingEmpire", "#TruckTycoon"]))
render("h4-europe", [hold(seq("reuzoom")[-1], 1.2), stretch(seq("reu1", 6, 54), 1.4), seq("reuzoom")],
       "One city. Then Europe.", "Which country next?", TL + OSM, 50, (H, "2027-01-04", "Start around one city and grow across the map.", ["#HaulingEmpire", "#LogisticsGame"]))
render("h5-payday", [hold(seq("pay")[100], 1.0), seq("pay", 0, 120)],
       "Watch the load pay.", "Which load is next?", OSM, 72, (H, "2027-01-05", "Truck arrived. One tap and the money is in.", ["#HaulingEmpire", "#TruckGame"]))
render("h6-night", [stretch(seq("night", 60, 105), 1.2), seq("night"), seq("night", 0, 45)],
       "Night on the road.", "Day shift or night shift?", OSM, 44, (H, "2027-01-06", "Thirty trucks and the lights on the map. Shown on a demo save.", ["#HaulingEmpire", "#NightDrive"]))
render("h7-zoom", [hold(seq("zoom")[-1], 1.0), seq("zoom")],
       "Coast to coast.", "Where would you start?", OSM, 58, (H, "2027-01-07", "Zoom out from one city and see how far the fleet goes. Shown on a demo save.", ["#HaulingEmpire", "#TruckTycoon"]))

# Dovelet test: quiet home screen, then the note arrives
dv = W / "dv_note"; dovelet_sahne.render("note", dv, 3.2)
note = sorted(dv.glob("*.jpg"))
src = Image.open(dovelet_sahne.ST / "s1.jpg").convert("RGB"); sw, sht = src.size
ImageDraw.Draw(src).rounded_rectangle((171, 759, 1089, 1201), 50, fill=src.getpixel((150, 1215)))
y0 = int(0.19 * sht); base = Image.new("RGB", (1080, 1920), src.getpixel((8, 8)))
base.paste(src.crop((0, y0, sw, sht)).resize((1000, round((sht - y0) * 1000 / sw)), Image.LANCZOS), (40, 340)); base.save(W / "quiet.jpg", quality=93)
render("t1-dovelet", [hold(note[-1], 1.0), hold(W / "quiet.jpg", 1.2), note[:90]], "Quiet screen. Then this.", "What would you write?", "", 60,
       ("dovelet", "2027-01-01", "A quiet home screen, then their note.", ["#Dovelet", "#LongDistance"]), band=False, qsec=1.6)
# Dropolis test: empty plots, then a town
g = sorted(pathlib.Path("/tmp/claude-0/w/dr/s_grow").glob("*.jpg"))
render("t2-dropolis", [hold(g[-1], 1.0), hold(g[0], 0.8), stretch(g, 3.4)], "Empty lots to a town.", "What would you build first?", "", 65,
       ("dropolis", "2027-01-01", "Empty plots at first, then a busy town.", ["#Dropolis", "#CityBuilder"]), band=False)
