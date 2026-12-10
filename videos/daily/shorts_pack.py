#!/usr/bin/env python3
"""YouTube week 1 Shorts pack: copies the burned TR videos, writes EN .srt and a metadata json for each.
Source videos already exist from the calendar set. Timings follow build.py (intro 2.2 s, 5 shots x 2.6 s, notes 3.8 s, end card 3.4 s)."""
import json, shutil, pathlib, importlib.util
here = pathlib.Path(__file__).parent
def load(name):
    s = importlib.util.spec_from_file_location(name, here/f"{name}.py"); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
pm0 = load("plan_multi"); p12 = load("plan_1212")
EN = {}
for V in (pm0.V, p12.pm.V):
    for vid,(date,app,slides,hz,langs) in V.items():
        if "en" in langs: EN[vid] = (langs["en"] if isinstance(langs["en"], dict) else dict(intro=langs["en"][0], notes=langs["en"][1]))
OUT = here/"out"/"youtube-hafta-1"; OUT.mkdir(parents=True, exist_ok=True)
S = [
 ("kisa-1-2026-12-14","hauling-paint","2026-12-14","Hauling Empire","Tırını boya: premium boyalar sadece görsel","Paint your trucks: premium paints are cosmetic only","Tırını boya",["Hauling Empire","tır oyunu","nakliye oyunu","Truck Tycoon"]),
 ("kisa-2-2026-12-15","dropolis-handrobot","2026-12-15","Dropolis","Dropolis: paketi elle yap ya da robota bırak","Dropolis: pack by hand or let robots do it","Elle ya da robot",["Dropolis","şehir kurma oyunu","teslimat oyunu","Google Play"]),
 ("kisa-3-2026-12-16","hauling-bigfleet","2026-12-10","Hauling Empire","Hauling Empire büyük filolar için tasarlandı","Hauling Empire is built for big fleets","Büyük filo",["Hauling Empire","tır oyunu","filo yönetimi","Truck Tycoon"]),
 ("kisa-4-2026-12-17","dropolis-goals","2026-12-17","Dropolis","Dropolis: hedefler sıradaki yapıyı söyler","Dropolis: goals tell you what to build next","Hedefler yol gösterir",["Dropolis","şehir kurma oyunu","Google Play"]),
 ("kisa-5-2026-12-18","hauling-firstsea","2026-12-18","Hauling Empire","Hauling Empire: ilk deniz teslimatı","Hauling Empire: your first sea delivery","İlk deniz teslimatı",["Hauling Empire","deniz taşımacılığı","tır oyunu"]),
 ("kisa-6-2026-12-19","dropolis-power","2026-12-19","Dropolis","Dropolis: her binanın elektriğe ihtiyacı var","Dropolis: every building needs power","Elektrik gerekli",["Dropolis","şehir kurma oyunu","Google Play"]),
 ("kisa-7-2026-12-20","hauling-holding","2026-12-20","Hauling Empire","Hauling Empire: Holding yönetim maliyeti tavanı","Hauling Empire: one cap for Holding management costs","Holding tavanı",["Hauling Empire","tır oyunu","holding","Truck Tycoon"]),
]
def tc(t):
    ms = int(round(t*1000)); h, r = divmod(ms, 3600000); m, r = divmod(r, 60000); s, ms = divmod(r, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"
index = []
for name, vid, date, app, ttr, ten, thumb, tags in S:
    src = here/"out"/date/f"{vid}.tr.mp4"; srcj = here/"out"/date/f"{vid}.tr.json"
    shutil.copy(src, OUT/f"{name}.tr.mp4")
    e = EN[vid]; n = e["notes"]
    cues = [(0.2, 2.1, " ".join(e["intro"]))]
    for i,(t,d) in enumerate(n): cues.append((15.3+1.2*i, 15.3+1.2*(i+1), f"{t}. {d}"))
    cues.append((19.1, 22.3, f"{app}. " + ("Truck Tycoon on Google Play." if vid in ("hauling-firstsea",) else ("Delivery City, on Google Play." if app == "Dropolis" else "Truck Tycoon on the App Store."))))
    (OUT/f"{name}.en.srt").write_text("".join(f"{k}\n{tc(a)} --> {tc(b)}\n{t}\n\n" for k,(a,b,t) in enumerate(cues,1)))
    cap = json.load(open(srcj))["caption"]
    meta = dict(video=f"{name}.tr.mp4", subtitles_en=f"{name}.en.srt", planned_day=date if name.startswith("kisa") else None, title_tr=ttr, title_en=ten, description_tr=cap + " Mağaza bağlantısı yayın günü sahibin onayıyla eklenecek.", tags=tags, thumbnail_text_tr=thumb, source_video=f"out/{date}/{vid}.tr.mp4", links_in_video=False, note="Only live store sentences. Burned TR text, separate EN srt. Upload is the owner's decision.")
    meta["planned_day"] = "2026-12-" + name.split("-")[-1]
    json.dump(meta, open(OUT/f"{name}.json","w"), indent=2, ensure_ascii=False)
    index.append((name, ttr, len(ttr)))
(OUT/"README.txt").write_text("YouTube week 1 pack (owner yes through the CEO, 2026-12-10). 7 Shorts (burned TR text, 22.4 s, 1080x1920, EN srt, title under 60 chars) and one short horizontal guide (ilk-tirdan-holdinge-rehber, 16:9, TR burned, EN srt). Nothing is uploaded. Link in the description only with the owner's OK. A 10 minute guide needs real game screen recording.\n")
for n,t,l in index: print(n, l, t)
