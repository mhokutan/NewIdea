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
.t{position:absolute;left:70px;right:70px;top:120px;text-align:center}.t span{display:inline;padding:6px 26px;border-radius:22px;background:#ffc233;color:#0b1220;font-size:82px;font-weight:820;letter-spacing:-.035em;line-height:1.55;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.e{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;padding-top:460px}.e img{width:320px;border-radius:72px}.e b{margin-top:56px;font-size:118px;letter-spacing:-.04em}
.r{position:absolute;border:14px solid #d92b2f;border-radius:50%;box-sizing:border-box}</style>`;
(async()=>{const br=await chromium.launch();const p=await br.newPage({viewport:{width:1080,height:1920}});
for(const x of J){let h=x.text!==undefined?(x.text?`<div class="t"><span style="font-size:${x.text.length>27?64:x.text.length>22?72:82}px">${x.text}</span></div>`:""):`<div class="e" style="background:${x.bg};color:${x.fg}"><img src="data:image/jpeg;base64,${b(x.icon)}"><b>${x.name}</b></div>`;
await p.setContent(css+h);await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:x.out,omitBackground:true});}
await br.close();})();"""

def frames(d, start, n, crop="", zoom=0.0):
    """A cut from recorded 30 fps frames. zoom: how much it pushes in over the cut."""
    f = ["-framerate","30","-start_number",str(start),"-i",str(DR/d/"%04d.jpg")]
    flt = f"trim=end_frame={n},setpts=PTS-STARTPTS," + (crop + "," if crop else "") + "scale=2160:3840:flags=lanczos"
    flt += f",zoompan=z='1+{zoom}*on/{n}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=1080x1920:fps=30"
    return f, flt, n/30

def still(app, shot, sec, z0, z1, cx, cy, bg="0xfbf1e6", shake=False, top=0.20):
    """A push in (or out) on a live store screen, below its printed headline."""
    n = int(sec*30)
    sh_x = "+22*sin(on*2.6)*(between(on,6,18)+between(on,24,36))" if shake else ""
    f = ["-loop","1","-framerate","30","-t",str(sec),"-i",str(ST/app/"assets"/f"{shot}.jpg")]
    pad = f"pad=2160:4700:0:900:{bg},crop=2160:3840:0:0," if top else f"pad=2160:5200:0:1000:{bg},crop=2160:3840:0:0,"
    flt = (f"crop=iw:ih*{1-top}:0:ih*{top},scale=2160:-2:flags=lanczos,{pad}"
           f"zoompan=z='{z0}+({z1}-{z0})*on/{n}':x='max(0,min(iw-iw/zoom,iw*{cx}-iw/zoom/2{sh_x}))':y='max(0,min(ih-ih/zoom,ih*{cy}-ih/zoom/2))':d=1:s=1080x1920:fps=30")
    return f, flt, sec

def card(app, sec, big):
    """A plain colour opening card with one short line."""
    name, bg, fg = APPS[app]
    c = "0x" + bg[1:]
    return ["-f","lavfi","-t",str(sec),"-i",f"color=c={c}:s=1080x1920:r=30"], "null", sec

def split(d1, s1, d2, s2, n):
    """Two recorded scenes at once, top and bottom."""
    f = ["-framerate","30","-start_number",str(s1),"-i",str(DR/d1/"%04d.jpg"),"-framerate","30","-start_number",str(s2),"-i",str(DR/d2/"%04d.jpg")]
    return f, f"SPLIT{n}", n/30

def pull(d, start, n, z0, z1, cx=0.5, cy=0.55):
    """Recorded frames with a camera that pulls from z0 to z1."""
    f = ["-framerate","30","-start_number",str(start),"-i",str(DR/d/"%04d.jpg")]
    flt = (f"trim=end_frame={n},setpts=PTS-STARTPTS,scale=2160:3840:flags=lanczos,"
           f"zoompan=z='{z0}+({z1}-{z0})*on/{n}':x='max(0,min(iw-iw/zoom,iw*{cx}-iw/zoom/2))':y='max(0,min(ih-ih/zoom,ih*{cy}-ih/zoom/2))':d=1:s=1080x1920:fps=30")
    return f, flt, n/30

def anim(kind, sec, tag):
    """A moving Dovelet scene (see dovelet_sahne.py)."""
    import dovelet_sahne
    d = W / f"d_{kind}_{tag}"
    dovelet_sahne.render(kind, d, sec)
    return ["-framerate","30","-i",str(d/"%04d.jpg")], "format=yuv420p", sec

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

V.update({
 "dropolis-grow": ("dropolis", [
    (pull("s_grow",0,150,1.0,1.25), "Watch a town grow.", "Bir kasabanın büyüyüşü."),
    (frames("s_city",35,115,"",0.25), "Then deliver to it.", "Sonra ona teslimat yap.")],
    60, [0.2, 5.0], "From empty plots to a busy town. Build it your way.", "Boş arsalardan hareketli bir kasabaya. Kendi yolunla kur.", ["Dropolis","CityBuilder","MobileGame"]),
 "dropolis-upgrade": ("dropolis", [
    (pull("s_upgrade",0,105,2.4,2.0,0.51,0.62), "Upgrade one house.", "Bir evi yükselt."),
    (pull("s_upgrade",105,45,1.5,1.0,0.5,0.6), "Then the whole street.", "Sonra bütün sokağı."),
    (frames("s_city",0,120,"",0.12), "Every order counts.", "Her sipariş değerli.")],
    72, [0.2, 3.5, 5.0], "One upgrade at a time, the whole street changes.", "Her yükseltmede sokak biraz daha değişiyor.", ["Dropolis","CityBuilder","TycoonGame"]),
 "dropolis-zoomout": ("dropolis", [
    (pull("s_zoomout",0,150,3.0,1.0,0.5,0.6), "One front door.", "Tek bir kapı."),
    (pull("s_grow",30,120,1.6,1.0,0.5,0.45), "A whole city behind it.", "Arkasında koca bir şehir.")],
    50, [0.15, 5.0], "It looks like one delivery. Then you zoom out.", "Tek bir teslimat gibi görünüyor. Sonra uzaklaşınca her şey ortaya çıkıyor.", ["Dropolis","CozyGames","CityBuilder"]),
 "dropolis-mars": ("dropolis", [
    (frames("f",90,90,"crop=880:1564:200:260",0.45), "This is not Earth.", "Burası Dünya değil."),
    (frames("f",0,90), "Send more colonists.", "Yeni kolonici gönder."),
    (frames("s_city",60,90,"",0.0), "Orders still wait at home.", "Evde siparişler bekliyor.")],
    46, [0.1, 3.0, 6.0], "A delivery game where the last stop is Mars.", "Son durağı Mars olan bir teslimat oyunu.", ["Dropolis","Mars","MobileGame"]),
 "dropolis-split": ("dropolis", [
    (split("s_inside",0,"s_city",0,120), "Robots or couriers?", "Robot mu kurye mi?"),
    (frames("s_city",60,90,"",0.3), "You need both.", "İkisi de lazım."),
    (frames("s_inside",40,75,C,0.2), "Pack faster.", "Daha hızlı paketle.")],
    76, [0.2, 4.0, 7.0], "Robots inside, couriers outside. Which one do you upgrade first?", "İçeride robotlar, dışarıda kuryeler. Önce hangisini yükseltirdin?", ["Dropolis","TycoonGame","Robots"]),
 "dropolis-steps": ("dropolis", [
    (frames("s_inside",0,66,C,0.1), "1. Pack.", "1. Paketle."),
    (frames("s_city",30,66,"",0.2), "2. Deliver.", "2. Teslim et."),
    (pull("s_upgrade",20,66,2.3,2.0,0.51,0.62), "3. Build.", "3. İnşa et."),
    (frames("f",10,80), "4. Fly.", "4. Uç.")],
    82, [0.1, 2.2, 4.4, 6.6], "Four steps, from a parcel to a rocket.", "Dört adımda paketten rokete.", ["Dropolis","MobileGame","CityBuilder"]),
 "dovelet-question": ("dovelet", [
    (card("dovelet",1.8,""), "What do you love doing with them?", "Onunla en çok neyi seversin?"),
    (still("dovelet","s3",4.6,1.3,1.1,0.5,0.40), "A question a day, for two.", "İkinize günde bir soru."),
    (still("dovelet","s4",3.4,1.0,1.12,0.5,0.45), "Then keep talking.", "Sonra konuşmaya devam.")],
    57, [0.15, 1.8, 6.4], "A small question a day can start a long talk.", "Günde küçük bir soru uzun bir sohbet açabilir.", ["Dovelet","CouplesApp","Couples"]),
 "dovelet-flower": ("dovelet", [
    (still("dovelet","s5",5.0,1.3,1.1,0.5,0.43), "Grow it together.", "Birlikte büyüttüğünüz bir şey."),
    (still("dovelet","s1",3.8,1.0,1.2,0.45,0.42), "It sits on your home screen.", "Ana ekranınızda durur.")],
    65, [0.2, 5.0], "A heart flower for two, right on the home screen.", "İkiniz için bir kalp çiçeği, ana ekranda.", ["Dovelet","CouplesApp","LongDistance"]),
 "dovelet-faraway": ("dovelet", [
    (card("dovelet",1.6,""), "Far apart?", "Uzakta mısınız?"),
    (still("dovelet","s1",4.0,1.3,1.05,0.45,0.42), "Their words stay close.", "Sözleri yakınında."),
    (still("dovelet","s2",4.0,1.1,1.35,0.5,0.45,shake=True), "One touch reaches them.", "Bir dokunuş ona ulaşır.")],
    53, [0.15, 1.6, 5.8, 6.1], "Far apart does not have to feel far.", "Uzakta olmak uzak hissettirmek zorunda değil.", ["Dovelet","LongDistance","CouplesApp"]),
 "dovelet-private": ("dovelet", [
    (card("dovelet",1.8,""), "Who can see where you are?", "Nerede olduğunu kim görüyor?"),
    (still("dovelet","s6",5.0,1.0,1.08,0.5,0.48,top=0), "", ""),
    (still("dovelet","s1",3.0,1.15,1.0,0.45,0.42), "Small things, close by.", "Küçük şeyler, yakınında.")],
    59, [0.15, 1.8, 6.8], "No live location. Only your city, and only if you both turn it on.", "Canlı konum yok. Yalnız şehir, o da ikiniz açarsanız.", ["Dovelet","Privacy","CouplesApp"]),
 "dovelet-countdown": ("dovelet", [
    (still("dovelet","s3",4.2,1.0,1.15,0.5,0.46,shake=True), "Counting the days?", "Günleri mi sayıyorsun?"),
    (still("dovelet","s3",3.4,1.1,1.2,0.5,0.62), "Reminders ring for them.", "Onda çalan hatırlatıcılar."),
    (still("dovelet","s4",3.2,1.2,1.0,0.5,0.45), "Until you meet, say it.", "Buluşana kadar yaz.")],
    69, [0.3, 0.6, 4.2, 7.6], "A countdown, a reminder, a doodle. The days go by together.", "Bir geri sayım, bir hatırlatma, bir çizim. Günler birlikte geçiyor.", ["Dovelet","LongDistance","Couples"]),
})

if any(v.startswith("p2") for v in []): pass
P2 = {
 "dovelet-faraway": ("dovelet", [("note",3.9,"Far apart?","Uzakta mısınız?"), ("tap",5.0,"One touch reaches.","Bir dokunuş ulaşır.")],
    53, [0.65, 4.1, 4.4], "Far apart does not have to feel far.", "Uzakta olmak uzak hissettirmek zorunda değil.", ["Dovelet","LongDistance","CouplesApp"]),
 "dovelet-private": ("dovelet", [("loc",4.6,"Who can see you?","Seni kim görüyor?"), ("note",4.2,"Small things, close by.","Küçük şeyler, yakınında.")],
    59, [1.15, 5.25], "No live location. Only your city, and only if you both turn it on.", "Canlı konum yok. Yalnız şehir, o da ikiniz açarsanız.", ["Dovelet","Privacy","CouplesApp"]),
 "dovelet-question": ("dovelet", [("quest",5.0,"Today, one question.","Bugün, tek soru."), ("chat",4.0,"Then keep talking.","Sonra konuşmaya devam.")],
    57, [0.3, 2.0, 5.1, 6.0, 6.9], "A small question a day can start a long talk.", "Günde küçük bir soru uzun bir sohbet açabilir.", ["Dovelet","CouplesApp","Couples"]),
 "dovelet-buzz": ("dovelet", [("tap",4.6,"Thinking of them? Tap.","Aklında mı? Dokun."), ("chat",4.2,"Or send a doodle.","Ya da bir çizim yolla.")],
    71, [0.5, 0.8, 4.65, 5.55, 6.45], "No words needed. One tap says you are thinking of them.", "Söze gerek yok. Bir dokunuş aklında olduğunu söyler.", ["Dovelet","LongDistance","Couples"]),
 "dovelet-newnote": ("dovelet", [("note",4.0,"You have a note.","Bir notun var."), ("grow",5.0,"And a flower to grow.","Büyütecek bir de çiçek.")],
    63, [0.65, 4.2, 6.8], "A note on your home screen, and a flower you grow as two.", "Ana ekranında bir not, ikinizin büyüttüğü bir çiçek.", ["Dovelet","CouplesApp","HomeScreen"]),
 "dovelet-grow": ("dovelet", [("grow",4.6,"Watch it grow.","Büyümesini izle."), ("tap",4.4,"Then say hello.","Sonra selam ver.")],
    66, [0.2, 2.7, 5.1], "It grows on the days you stop by. Both of you.", "Uğradığınız günlerde büyür. İkiniz de.", ["Dovelet","CouplesApp","LongDistance"]),
}
for k,(app,cuts,hz,ev,post,post_tr,tags) in P2.items():
    V[k] = (app, [(("ANIM",kind,sec,f"{k}{i}"), en, tr) for i,(kind,sec,en,tr) in enumerate(cuts)], hz, ev, post, post_tr, tags)
V.update({
 "dropolis-zoomout": ("dropolis", [
    (pull("s_zoomout",0,150,2.0,1.0,0.5,0.6), "One front door.", "Tek bir kapı."),
    (pull("s_grow",30,120,1.6,1.0,0.5,0.45), "A whole city behind it.", "Arkasında koca bir şehir.")],
    50, [0.15, 5.0], "It looks like one delivery. Then you zoom out.", "Tek bir teslimat gibi görünüyor. Sonra uzaklaşınca her şey ortaya çıkıyor.", ["Dropolis","CozyGames","CityBuilder"]),
 "dropolis-finish": ("dropolis", [
    (pull("s_build",100,50,2.6,2.3,0.5,0.62), "Watch it finish.", "Bitişini izle."),
    (pull("s_build",60,90,1.0,1.3,0.5,0.6), "Every home sends orders.", "Her ev sipariş verir."),
    (pull("s_belt",0,126,1.9,1.5,0.35,0.78), "So pack them.", "Hadi paketle.")],
    61, [0.9, 1.7, 4.7], "One house finishes, a new customer moves in.", "Bir ev bitiyor, yeni bir müşteri geliyor.", ["Dropolis","CityBuilder","BuildingGame"]),
 "dropolis-night": ("dropolis", [
    (frames("s_night",0,90), "The night shift.", "Gece vardiyası."),
    (pull("s_night",90,60,2.4,2.0,0.3,0.55), "Lights on, orders in.", "Işıklar yandı, sipariş geldi."),
    (pull("s_night",0,120,1.0,1.8,0.75,0.3), "The city does not sleep.", "Şehir uyumuyor.")],
    44, [0.2, 3.0, 5.0], "Night falls and the orders keep coming.", "Gece çöküyor, siparişler gelmeye devam ediyor.", ["Dropolis","NightCity","MobileGame"]),
 "dropolis-belt": ("dropolis", [
    (pull("s_belt",0,100,2.2,1.9,0.3,0.8), "Parcel on the belt.", "Paket bantta."),
    (pull("s_belt",40,110,1.5,1.7,0.7,0.75), "Robots take it from there.", "Gerisi robotlarda."),
    (pull("s_belt",0,70,1.0,1.0,0.5,0.5), "Plan your own line.", "Kendi hattını kur.")],
    74, [0.2, 3.4, 7.0], "Belts, packers and scanners. You decide where each one goes.", "Bant, paketleyici, tarayıcı. Yerlerini sen seçiyorsun.", ["Dropolis","FactoryGame","TycoonGame"]),
 "dropolis-countdown": ("dropolis", [
    (pull("f",0,42,2.6,2.4,0.52,0.58), "Three, two, one.", "Üç, iki, bir."),
    (pull("f",42,48,1.9,1.3,0.52,0.45), "Go!", "Kalktı!"),
    (pull("f",90,90,2.2,1.4,0.5,0.45), "Meet your colony.", "Kolonine merhaba de."),
    (pull("s_build",0,90,1.5,1.1,0.5,0.55), "Orders wait at home.", "Evde siparişler bekler.")],
    80, [0.15, 0.6, 1.05, 1.4, 3.0], "Three, two, one. Your next delivery zone is another planet.", "Üç, iki, bir. Sıradaki teslimat bölgesi başka bir gezegen.", ["Dropolis","SpaceGame","MobileGame"]),
})
(W/"ov.js").write_text(OV)
for vid in sys.argv[2:]:
    app, cuts, hz, ev, post, post_tr, tags = V[vid]
    name, bg, fg = APPS[app]
    for lang in ("en","tr"):
        ov = [{"text": c[1] if lang=="en" else c[2], "out": f"t{i}.png"} for i,c in enumerate(cuts)]
        ov.append({"bg":bg,"fg":fg,"name":name,"icon":str(ST/app/"assets"/"icon.jpg"),"out":"end.png"})
        (W/"ov.json").write_text(json.dumps(ov)); sh("node","ov.js")
        parts, total = [], 0.0
        for i,(cut, _, _) in enumerate(cuts):
            inp, flt, sec = anim(cut[1], cut[2], cut[3]) if cut[0] == "ANIM" else cut
            sh("ffmpeg","-loglevel","error","-y",*inp,"-i",f"t{i}.png","-filter_complex",(f"[0]scale=1080:1920,crop=1080:960:0:420,trim=end_frame={flt[5:]},setpts=PTS-STARTPTS[a];[1]scale=1080:1920,crop=1080:960:0:520,trim=end_frame={flt[5:]},setpts=PTS-STARTPTS[b];[a][b]vstack,setsar=1[v];[v][2]overlay=0:0" if flt.startswith("SPLIT") else (f"[0]{flt},setsar=1[v];[v][1]overlay=0:'if(lt(t,0.35),150+(0.35-t)*1400,150-22*(t-0.35))':eval=frame" if flt=="null" else f"[0]{flt},setsar=1[v];[v][1]overlay=0:0:shortest=0")),"-t",f"{sec:.3f}",*ENC,f"p{i}.mp4")
            parts.append(f"p{i}.mp4"); total += sec
        sh("ffmpeg","-loglevel","error","-y","-loop","1","-t","1.2","-i","end.png",*ENC,"pe.mp4")
        (W/"l.txt").write_text("".join(f"file {p}\n" for p in parts+["pe.mp4"]))
        sh("ffmpeg","-loglevel","error","-y","-f","concat","-safe","0","-i","l.txt","-c","copy","v.mp4")
        D = float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",str(W/"v.mp4")]))
        ding = "".join(f"+0.22*(sin(2*PI*{8*hz*3}*(t-{e}))+sin(2*PI*{10*hz*3}*(t-{e}-0.09)))*exp(-8*(t-{e}))*between(t,{e},{e}+0.8)" for e in ev)
        rumble = "+0.3*(random(1)*2-1)*between(t,0.15,2.4)*exp(-1.2*max(0,t-0.4))" if vid=="dropolis-rocket" else ""
        sh("ffmpeg","-loglevel","error","-y","-f","lavfi","-i",
           f"aevalsrc='0.42*sin(2*PI*{hz}*mod(t,0.48))*exp(-9*mod(t,0.48))+0.08*(random(0)*2-1)*exp(-70*mod(t+0.24,0.48)){ding}{rumble}+0.05*(sin(2*PI*4*{hz}*t)+sin(2*PI*5*{hz}*t)+sin(2*PI*6*{hz}*t))*(0.6+0.4*sin(2*PI*0.25*t))':s=48000:d={D}",
           "-af",f"afade=t=out:st={D-0.7}:d=0.7,loudnorm=I=-14:TP=-1.5:LRA=11","-ar","48000","a.wav")
        out = OUT/f"{vid}.{lang}.mp4"
        sh("ffmpeg","-loglevel","error","-y","-i","v.mp4","-i","a.wav","-c:v","libx264","-crf","23","-preset","slow","-pix_fmt","yuv420p","-c:a","aac","-b:a","128k","-shortest","-movflags","+faststart",str(out))
        store = "Search Dropolis on Google Play." if app=="dropolis" else "Search Dovelet on the App Store."
        store_tr = "Google Play'de Dropolis ara." if app=="dropolis" else "App Store'da Dovelet ara."
        cap = (post+" "+store) if lang=="en" else (post_tr+" "+store_tr)
        json.dump({"app":app,"video_id":vid,"lang":lang,"date":"2026-12-24","caption":cap,"hashtags":tags[:2],"social":(post if lang=="en" else post_tr)+" #"+tags[0],
                   "list_hashtags":["#"+t for t in tags],"link":None,"video":out.name}, open(OUT/f"{vid}.{lang}.json","w"), indent=2, ensure_ascii=False)
        print(vid, lang, round(D,1))
