#!/usr/bin/env python3
"""Short horizontal guide: From first truck to holding (Hauling Empire). 1920x1080, burned TR subtitles, EN srt.
Every sentence comes from live store texts (App Store description and release notes 2.5.7 and 2.5.8). No sea tickets, no voice assistant lines, no links."""
import sys, json, shutil, pathlib
SC = [  # (screenshot, TR title, TR subtitle, EN subtitle)
 ("s1","İlk tırdan holdinge","Hauling Empire rehberi","From first truck to holding. A Hauling Empire guide."),
 ("s1","Tırı sen sürmüyorsun","İşi sen yönetiyorsun: yük seç, rota planla, insan al","You don't drive the truck. You run the business: pick loads, plan routes and hire people."),
 ("s3","Küçük başla","İlk yüklerin yakınında","Start small: your first loads are nearby."),
 ("s2","İlk aracını seç","Minivan, panelvan ya da küçük kasa kamyon","Pick your first vehicle: a minivan, a panel van or a small box truck."),
 ("s7","Basamakları çık","Şoför, kendi tırının sahibi, filo sahibi, şirket, holding","Climb the ladder: driver, owner operator, fleet owner, company, holding."),
 ("s6","Harita seninle büyür","Teslimatların ve itibarın arttıkça açılır","The map opens as your deliveries and reputation grow."),
 ("s8","Tır ve dorse al ya da kirala","Tankerler, frigolar, açık kasalar ve daha fazlası","Buy or rent semis and trailers: tankers, reefers, flatbeds, curtainsiders and more."),
 ("s7","Dispeçer işe al","Bir dispeçer en çok beş tıra bakar","Hire dispatchers, brokers, mechanics and drivers. A dispatcher looks after up to five trucks."),
 ("s7","Vardiyalar","Sabah, akşam ve gece vardiyaları, sen büyüdükçe","Morning, evening and night shifts as you grow."),
 ("s5","Denizde: gemiye bindir","Şirket, Deniz bölümünde tek dokunuş, güverte ücreti de onunla ödenir","Tap Load onto ship, or Load all onto ships in Company, Sea, and any deck fee is paid with that tap."),
 ("s5","Limanda beklemek yükü geciktirmez","24 oyun saatine kadar","Waiting at the port for your tap does not make a load late, for up to 24 game hours."),
 ("s7","Holding yönetim maliyeti","İdari giderlerle aynı tavan, en fazla gelirin yüzde 30'u","The Holding management cost now falls under the same cap as admin costs, at most 30% of your freight and warehouse income."),
 ("s1","Nasıl daha hızlı büyürüm?","En fazla üç sonraki adım, her biri için düzelten ekrana bir düğme","Up to three next steps read from your own company, each with a button to the screen that fixes it."),
 ("s2","Adil tasarım","Elmas yok, enerji çubuğu yok, zorunlu reklam yok","Fair by design: no gems, no energy bars, no forced ads."),
]
D = 10.0; T0 = 6.0; END = 4.0
def tc(t):
    ms = int(round(t*1000)); h, r = divmod(ms, 3600000); m, r = divmod(r, 60000); s, ms = divmod(r, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"
def build(proj):
    p = pathlib.Path(proj); a = p/"assets"
    total = T0 + D*(len(SC)-1) + END
    scenes = ""; srt = []
    for i,(img,t,sub,en) in enumerate(SC):
        st = 0.0 if i == 0 else T0 + D*(i-1); du = T0 if i == 0 else D
        if i == 0:
            scenes += f'<div id="c{i}" class="clip card" data-start="0" data-duration="{du}" data-track-index="1"><div class="big"><span class="o">Hauling Empire</span></div><div class="mid">{t}</div><div class="sm">{sub}</div></div>\n'
        else:
            scenes += (f'<div id="c{i}" class="clip scene" data-start="{st}" data-duration="{du}" data-track-index="1">'
                       f'<img class="bgb" src="assets/{img}.jpg" alt=""><div class="txt"><div class="ttl">{t}</div></div>'
                       f'<img class="ph" src="assets/{img}.jpg" alt=""><div class="sub">{sub}</div></div>\n')
        srt.append((st+0.6, st+du-0.5, en))
    es = T0 + D*(len(SC)-1)
    scenes += (f'<div id="end" class="clip card" data-start="{es}" data-duration="{END}" data-track-index="1"><img class="icon" src="assets/icon.jpg" alt=""><div class="mid">Hauling Empire</div>'
               f'<div class="sm">App Store\'da Truck Tycoon</div><div class="url">promovote.com</div></div>\n')
    srt.append((es+0.5, total-0.3, "Hauling Empire. Truck Tycoon on the App Store."))
    ids = "".join(f'tl.from("#c{i} .ttl, #c{i} .ph, #c{i} .sub", {{opacity:0, y:30, duration:0.6, ease:E, stagger:0.15}}, {0 if i==0 else T0+D*(i-1)}+0.1);\n' for i in range(1,len(SC)))
    html = f'''<!doctype html>
<html lang="tr" data-resolution="landscape"><head><meta charset="UTF-8" /><meta name="viewport" content="width=1920, height=1080" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
@font-face {{ font-family:"Geist"; src:url("assets/geist-latin.woff2") format("woff2"); font-weight:100 900; font-display:block; }}
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:1920px; height:1080px; overflow:hidden; background:#0b1220; }}
#root {{ position:relative; width:1920px; height:1080px; font-family:"Geist",sans-serif; color:#f5f5f7; background:#0b1220; }}
.clip {{ position:absolute; inset:0; overflow:hidden; }}
.o {{ color:#ff7a1a; }}
.card {{ display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; gap:24px; background:radial-gradient(900px 600px at 50% 100%, rgba(255,122,26,.22), rgba(255,122,26,0) 70%), #0b1220; }}
.big {{ font-size:150px; font-weight:760; letter-spacing:-0.045em; line-height:1; }}
.mid {{ font-size:84px; font-weight:720; letter-spacing:-0.04em; line-height:1.05; }}
.sm {{ font-size:46px; font-weight:500; color:#9aa6bb; }}
.icon {{ width:260px; height:260px; border-radius:60px; }}
.url {{ margin-top:30px; padding:22px 52px; border-radius:999px; background:#ff7a1a; color:#0b1220; font-size:44px; font-weight:740; }}
.bgb {{ position:absolute; left:-200px; top:-300px; width:2320px; height:1680px; object-fit:cover; filter:blur(60px) brightness(.45); }}
.scene .txt {{ position:absolute; left:110px; top:230px; width:900px; }}
.ttl {{ font-size:92px; font-weight:750; letter-spacing:-0.04em; line-height:1.05; }}
.ph {{ position:absolute; right:150px; top:70px; height:940px; border-radius:48px; box-shadow:0 30px 90px rgba(0,0,0,.5); }}
.sub {{ position:absolute; left:110px; bottom:90px; width:1000px; padding:22px 30px; border-radius:22px; background:rgba(0,0,0,.55); font-size:44px; font-weight:560; line-height:1.25; }}
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="{total}" data-width="1920" data-height="1080">
<audio id="music" src="assets/music.wav" data-start="0" data-duration="{total}" data-track-index="9" data-volume="0.5"></audio>
{scenes}</div>
<script>
const tl = gsap.timeline({{ paused:true }}); const E = "power4.out";
tl.from("#c0 .big, #c0 .mid, #c0 .sm", {{ opacity:0, y:40, duration:0.7, ease:E, stagger:0.15 }}, 0.1);
{ids}tl.from("#end .icon, #end .mid, #end .sm, #end .url", {{ opacity:0, y:30, duration:0.6, ease:E, stagger:0.15 }}, {es}+0.1);
window.__timelines = window.__timelines || {{}}; window.__timelines["main"] = tl; tl.seek(0);
</script></body></html>'''
    (p/"index.html").write_text(html)
    out = ""
    for n,(s,e,t) in enumerate(srt,1):
        out += f"{n}\n{tc(s)} --> {tc(e)}\n{t}\n\n"
    (p/"guide.en.srt").write_text(out)
    return total
if __name__ == "__main__":
    print(build(sys.argv[1]))
