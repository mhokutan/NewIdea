#!/usr/bin/env python3
"""Week 2 shorts (approved sample style): real game recordings, hard cuts, at most 6 words, app name 1 s.
Usage: make.py <recordings dir> <work dir with ov.js, icon.jpg, geist-latin.woff2>"""
import sys, subprocess, json, pathlib
SRC, W = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
OUT = pathlib.Path(__file__).parent
def sh(*a): subprocess.run(a, check=True, cwd=W)
FULL = "crop=640:1138:40:0,scale=1080:1920:flags=lanczos"
GATE = "crop=510:906:105:94,scale=1080:1920:flags=lanczos"
def zoom(cx, cy, z):
    return (f"scale=2160:3840:flags=lanczos,zoompan=z='{z}+0.003*on':x='max(0,min(iw-iw/zoom,iw*{cx}-iw/zoom/2))'"
            f":y='max(0,min(ih-ih/zoom,ih*{cy}-ih/zoom*0.52))':d=1:s=1080x1920:fps=30")
P = "hauling-empire-{}.mp4"
# id: (two texts, [(file, start, length, filter, text index)], event times for the ding, caption, social)
V = {
 "2-ilk-tir": (["İlk tırın!","Değeri kaç?"], [("keys",1.0,2.8,FULL,0),("keys",3.8,1.9,zoom(0.5,0.579,1.5),1)], [0.1,2.8],
   "İlk tırın geldi. Değeri kaç?", "İlk tır gelince insan bir durup bakıyor. Sen ilk neye bakardın, fiyatına mı rengine mi?"),
 "3-gec-teslimat": (["Geç kaldın.","Kaça patladı?"], [("delivery-late",1.0,2.6,FULL,0),("delivery-late",3.4,2.0,zoom(0.71,0.80,2.2),1)], [0.1,2.6],
   "Geç kaldın. Kaça patladı?", "Teslimata geç kalınca kazanç bir anda küçülüyor. Bu da oldu işte."),
 "4-seviye": (["Seviye atladın.","Sırada ne var?"], [("ribbon",0.8,3.0,FULL,0),("ribbon",3.8,1.9,zoom(0.5,0.40,1.6),1)], [0.1,3.0],
   "Seviye atladın. Sırada ne var?", "Şahıs firması oldun, yeni kapılar açıldı. Sırada filo var."),
 "5-sinir": (["Sınırda kuyruk.","Bekler misin?"], [("border-night",1.6,2.4,FULL,0),("border-night",4.0,2.4,zoom(0.30,0.40,2.0),1)], [0.1,2.4],
   "Sınırda kuyruk. Bekler misin?", "Kapıkule'de on saat kuyruk yazıyor. Sen bekler miydin, başka yol mu bakardın?"),
 "6-depo": (["Depon hazır.","Kaç tır sığar?"], [("depot-night",1.6,2.6,zoom(0.5,0.40,1.15),0),("depot-night",4.2,2.2,zoom(0.73,0.80,2.2),1)], [0.1,2.6],
   "Depon hazır. Kaç tır sığar?", "Gece depo ışıkları yanınca oyun başka duruyor. On tırlık yer şimdilik yeter."),
 "7-kalkis": (["Kapı açıldı.","Yol senin."], [("departure-semi",1.0,3.2,GATE,0),("departure-semi",5.1,0.8,FULL,1)], [0.1,3.2],
   "Kapı açıldı. Yol senin.", "İlk sefer için kapı açılıyor, tır yola çıkıyor. Gerisi sende."),
}
OV = """const {chromium}=require('playwright');const fs=require('fs');
const font=fs.readFileSync('geist-latin.woff2').toString('base64');
const css=`<style>@font-face{font-family:G;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}html,body{margin:0;width:1080px;height:1920px;font-family:G;background:transparent}
.t{position:absolute;left:0;right:0;top:310px;text-align:center}.t span{display:inline-block;padding:14px 42px;border-radius:28px;background:#ffc233;color:#0b1220;font-size:88px;font-weight:820;letter-spacing:-.04em}</style>`;
(async()=>{const br=await chromium.launch();const p=await br.newPage({viewport:{width:1080,height:1920}});
for(const [n,t] of JSON.parse(fs.readFileSync('texts.json'))){await p.setContent(css+`<div class="t"><span>${t}</span></div>`);await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:n+'.png',omitBackground:true});}
await br.close();})();"""
(W/"ovv.js").write_text(OV)
(W/"texts.json").write_text(json.dumps([[f"{k}-{i}", t] for k, v in V.items() for i, t in enumerate(v[0])]))
sh("node", "ovv.js")
enc = ["-r","30","-c:v","libx264","-crf","18","-pix_fmt","yuv420p","-an"]
for k, (texts, segs, events, cap, social) in V.items():
    parts = []
    for n, (f, ss, t, flt, ti) in enumerate(segs):
        o = f"{k}-s{n}.mp4"
        # hold the last frame of the last cut so every short is at least 7.3 s (end card 1.1 s)
        hold = max(0.0, 6.2 - sum(x[2] for x in segs)) if n == len(segs) - 1 else 0.0
        pad = f"tpad=stop_mode=clone:stop_duration={hold:.2f}," if hold else ""
        sh("ffmpeg","-loglevel","error","-y","-ss",str(ss),"-t",str(t),"-i",str(SRC/P.format(f)),"-i",f"{k}-{ti}.png",
           "-filter_complex",f"[0]fps=30,{pad}{flt},setsar=1[v];[v][1]overlay=0:0",*enc,o)
        parts.append(o)
    sh("ffmpeg","-loglevel","error","-y","-loop","1","-t","1.1","-i","e.png",*enc,f"{k}-end.mp4")
    (W/"l.txt").write_text("".join(f"file {p}\n" for p in parts+[f"{k}-end.mp4"]))
    sh("ffmpeg","-loglevel","error","-y","-f","concat","-safe","0","-i","l.txt","-c","copy","v.mp4")
    D = float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",str(W/"v.mp4")]))
    ding = "".join(f"+0.2*(sin(2*PI*1568*(t-{e}))+sin(2*PI*2093*(t-{e}-0.1)))*exp(-7*(t-{e}))*between(t,{e},{e}+0.9)" for e in events)
    sh("ffmpeg","-loglevel","error","-y","-f","lavfi","-i",
       f"aevalsrc='0.45*sin(2*PI*62*mod(t,0.46))*exp(-9*mod(t,0.46))+0.09*(random(0)*2-1)*exp(-70*mod(t+0.23,0.46)){ding}+0.04*(sin(2*PI*186*t)+sin(2*PI*248*t)+sin(2*PI*310*t))':s=48000:d={D}",
       "-af",f"afade=t=out:st={D-0.6}:d=0.6","a.wav")
    out = OUT/f"{k}.tr.mp4"
    sh("ffmpeg","-loglevel","error","-y","-i","v.mp4","-i","a.wav","-c:v","libx264","-crf","23","-preset","slow","-pix_fmt","yuv420p","-c:a","aac","-b:a","128k","-shortest","-movflags","+faststart",str(out))
    json.dump({"app":"hauling-empire","video_id":k,"lang":"tr","date":"2026-12-24","caption":cap+" App Store'da Hauling Empire ara.",
      "hashtags":["#HaulingEmpire","#TruckTycoon"],"social":social+" #HaulingEmpire","link":None,"video":out.name,
      "note":"Real game recording from media/incoming (Turkish UI)."}, open(OUT/f"{k}.tr.json","w"), indent=2, ensure_ascii=False)
    print(k, round(D,1))
