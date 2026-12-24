#!/usr/bin/env python3
"""3 videos a day (CEO 2026-12-24): 8 to 20 s verticals from app footage or live store screens, captions and own synth sound.
Usage: yap.py <work dir> <id> [<id> ...]   (work dir needs geist-latin.woff2 and end_<app>.png is made here)"""
import sys, subprocess, json, pathlib
OUT = pathlib.Path(__file__).parent
W = pathlib.Path(sys.argv[1])
DR = pathlib.Path("/tmp/claude-0/w/dr")
ST = pathlib.Path("/tmp/claude-0/w/hf")
def sh(*a): subprocess.run(a, check=True, cwd=W)
ENC = ["-r","30","-c:v","libx264","-crf","18","-pix_fmt","yuv420p","-an"]
APPS = {"dropolis": ("Dropolis","#0a1a3a","#ffffff"), "dovelet": ("Dovelet","#fbf1e6","#3a0d12")}
OV = """const {chromium}=require('playwright');const fs=require('fs');const J=JSON.parse(fs.readFileSync('ov.json'));
const b=f=>fs.readFileSync(f).toString('base64');
const css=`<style>@font-face{font-family:G;src:url(data:font/woff2;base64,${b('geist-latin.woff2')}) format('woff2');font-weight:100 900}html,body{margin:0;width:1080px;height:1920px;font-family:G;background:transparent}
.t{position:absolute;left:70px;right:70px;top:320px;text-align:center}.t span{display:inline;padding:6px 26px;border-radius:22px;background:#ffc233;color:#0b1220;font-size:68px;font-weight:820;letter-spacing:-.035em;line-height:1.55;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.e{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;padding-top:460px}.e img{width:320px;border-radius:72px}.e b{margin-top:56px;font-size:118px;letter-spacing:-.04em}
.r{position:absolute;border:14px solid #d92b2f;border-radius:50%;box-sizing:border-box}</style>`;
(async()=>{const br=await chromium.launch();const p=await br.newPage({viewport:{width:1080,height:1920}});
for(const x of J){let h=x.text?`<div class="t"><span>${x.text}</span></div>`:`<div class="e" style="background:${x.bg};color:${x.fg}"><img src="data:image/jpeg;base64,${b(x.icon)}"><b>${x.name}</b></div>`;
await p.setContent(css+h);await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:x.out,omitBackground:true});}
await br.close();})();"""

def frames(d, start, n, crop="", zoom=0.0):
    """A cut from recorded 30 fps frames. zoom: how much it pushes in over the cut."""
    f = ["-framerate","30","-start_number",str(start),"-i",str(DR/d/"%04d.jpg")]
    flt = f"trim=end_frame={n},setpts=PTS-STARTPTS," + (crop + "," if crop else "") + "scale=2160:3840:flags=lanczos"
    flt += f",zoompan=z='1+{zoom}*on/{n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=1080x1920:fps=30"
    return f, flt, n/30

def still(app, shot, sec, z0, z1, cx, cy, bg="0xfbf1e6", shake=False):
    """A push in (or out) on a live store screen, below its printed headline."""
    n = int(sec*30)
    sh_x = "+22*sin(on*2.6)*(between(on,6,18)+between(on,24,36))" if shake else ""
    f = ["-loop","1","-framerate","30","-t",str(sec),"-i",str(ST/app/"assets"/f"{shot}.jpg")]
    flt = (f"crop=iw:ih*0.80:0:ih*0.20,scale=2160:-2:flags=lanczos,pad=2160:4700:0:900:{bg},crop=2160:3840:0:0,"
           f"zoompan=z='{z0}+({z1}-{z0})*on/{n}':x='max(0,min(iw-iw/zoom,iw*{cx}-iw/zoom/2{sh_x}))':y='max(0,min(ih-ih/zoom,ih*{cy}-ih/zoom/2))':d=1:s=1080x1920:fps=30")
    return f, flt, sec

C = "crop=780:1387:150:30"  # drops the marker at the bottom of the depot view
# id: app, [(cut, english, turkish)], beat hz, sound events (seconds), english post, turkish post, tags
V = {
 "dropolis-rocket": ("dropolis", [
    (frames("f",0,90), "Lift off!", "Kalktı!"),
    (frames("f",90,90,"crop=880:1564:200:260",0.12), "Next stop: Mars.", "Sıradaki durak: Mars."),
    (frames("s_city",20,100,"",0.10), "It starts with one parcel.", "Her şey tek paketle başlar.")],
    55, [0.15, 3.0, 6.0], "It starts with one parcel. It ends with a rocket to Mars.", "Tek bir paketle başlıyor, Mars'a giden roketle bitiyor.",
    ["Dropolis","CityBuilder","MobileGame"]),
 "dropolis-robots": ("dropolis", [
    (frames("s_inside",0,105,C,0.18), "Robots pack orders.", "Siparişleri robotlar paketler."),
    (frames("s_city",0,135,"",0.0), "Couriers ride out.", "Sonra kuryeler yola çıkar."),
    (frames("s_inside",105,45,C,0.0), "Back to packing.", "Paketlemeye devam.")],
    68, [0.1, 3.5, 8.0], "Robots pack, couriers ride, your town keeps growing.", "Robotlar paketliyor, kuryeler yola çıkıyor, kasaban büyüyor.",
    ["Dropolis","TycoonGame","Robots"]),
 "dovelet-onetap": ("dovelet", [
    (still("dovelet","s2",3.6,1.12,1.3,0.5,0.45,shake=True), "One tap.", "Tek dokunuş."),
    (still("dovelet","s1",3.6,1.0,1.18,0.45,0.42), "Their note, right there.", "Notu ana ekranında."),
    (still("dovelet","s4",3.4,1.15,1.0,0.5,0.45), "Say it with a doodle.", "Bir çizimle anlat.")],
    62, [0.25, 0.5, 3.6, 7.2], "One tap and their phone buzzes. Small things, every day.", "Tek dokunuşla telefonu titriyor. Küçük şeyler, her gün.",
    ["Dovelet","CouplesApp","LongDistance"]),
}
(W/"ov.js").write_text(OV)
for vid in sys.argv[2:]:
    app, cuts, hz, ev, post, post_tr, tags = V[vid]
    name, bg, fg = APPS[app]
    for lang in ("en","tr"):
        ov = [{"text": c[1] if lang=="en" else c[2], "out": f"t{i}.png"} for i,c in enumerate(cuts)]
        ov.append({"bg":bg,"fg":fg,"name":name,"icon":str(ST/app/"assets"/"icon.jpg"),"out":"end.png"})
        (W/"ov.json").write_text(json.dumps(ov)); sh("node","ov.js")
        parts, total = [], 0.0
        for i,((inp, flt, sec), _, _) in enumerate(cuts):
            sh("ffmpeg","-loglevel","error","-y",*inp,"-i",f"t{i}.png","-filter_complex",f"[0]{flt},setsar=1[v];[v][1]overlay=0:0:shortest=0","-t",f"{sec:.3f}",*ENC,f"p{i}.mp4")
            parts.append(f"p{i}.mp4"); total += sec
        sh("ffmpeg","-loglevel","error","-y","-loop","1","-t","1.2","-i","end.png",*ENC,"pe.mp4")
        (W/"l.txt").write_text("".join(f"file {p}\n" for p in parts+["pe.mp4"]))
        sh("ffmpeg","-loglevel","error","-y","-f","concat","-safe","0","-i","l.txt","-c","copy","v.mp4")
        D = float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",str(W/"v.mp4")]))
        ding = "".join(f"+0.22*(sin(2*PI*{8*hz*3}*(t-{e}))+sin(2*PI*{10*hz*3}*(t-{e}-0.09)))*exp(-8*(t-{e}))*between(t,{e},{e}+0.8)" for e in ev)
        rumble = "+0.3*(random(1)*2-1)*between(t,0.15,2.4)*exp(-1.2*max(0,t-0.4))" if vid=="dropolis-rocket" else ""
        sh("ffmpeg","-loglevel","error","-y","-f","lavfi","-i",
           f"aevalsrc='0.42*sin(2*PI*{hz}*mod(t,0.48))*exp(-9*mod(t,0.48))+0.08*(random(0)*2-1)*exp(-70*mod(t+0.24,0.48)){ding}{rumble}+0.05*(sin(2*PI*4*{hz}*t)+sin(2*PI*5*{hz}*t)+sin(2*PI*6*{hz}*t))*(0.6+0.4*sin(2*PI*0.25*t))':s=48000:d={D}",
           "-af",f"afade=t=out:st={D-0.7}:d=0.7","a.wav")
        out = OUT/f"{vid}.{lang}.mp4"
        sh("ffmpeg","-loglevel","error","-y","-i","v.mp4","-i","a.wav","-c:v","libx264","-crf","23","-preset","slow","-pix_fmt","yuv420p","-c:a","aac","-b:a","128k","-shortest","-movflags","+faststart",str(out))
        store = "Search Dropolis on Google Play." if app=="dropolis" else "Search Dovelet on the App Store."
        store_tr = "Google Play'de Dropolis ara." if app=="dropolis" else "App Store'da Dovelet ara."
        cap = (post+" "+store) if lang=="en" else (post_tr+" "+store_tr)
        json.dump({"app":app,"video_id":vid,"lang":lang,"date":"2026-12-24","caption":cap,"hashtags":tags[:2],"social":(post if lang=="en" else post_tr)+" #"+tags[0],
                   "list_hashtags":["#"+t for t in tags],"link":None,"video":out.name}, open(OUT/f"{vid}.{lang}.json","w"), indent=2, ensure_ascii=False)
        print(vid, lang, round(D,1))
