#!/usr/bin/env python3
"""2026-12-11 daily: Dovelet 1.4 (App Store note and the in-app creature page text), EN TR ES."""
import sys, json, pathlib, importlib.util
spec = importlib.util.spec_from_file_location("p12", pathlib.Path(__file__).parent / "plan_1212.py")
p12 = importlib.util.module_from_spec(spec); spec.loader.exec_module(p12)
pm = p12.pm; pm.V.clear()
p12.add("dovelet-14","2026-12-11","dovelet",["s5","s1","s2","s3","s4"],69.3,{
 "en":(["New in","Dovelet 1.4"],[["The creature you grow together","Big on your home screen"],["Pick one","Heart flower, tulip, cactus, cat or dog"],["The heart flower is free","The others come with Plus"]]),
 "tr":(["Dovelet 1.4'te","yenilikler"],[["Birlikte büyüttüğünüz canlı","Ana ekranınızda büyük"],["Birini seç","Kalp çiçeği, lale, kaktüs, kedi ya da köpek"],["Kalp çiçeği ücretsiz","Diğerleri Plus ile gelir"]]),
 "es":(["Novedad en","Dovelet 1.4"],[["La criatura que cuidan juntos","Grande en tu pantalla de inicio"],["Elige una","Flor del corazón, tulipán, cactus, gato o perro"],["La flor del corazón es gratis","Las demás vienen con Plus"]])})
if __name__ == "__main__":
    work = sys.argv[1]; pathlib.Path(work).mkdir(parents=True, exist_ok=True)
    manifest = []
    for vid,(date,app,slides,hz,langs) in pm.V.items():
        for lang,c in langs.items():
            c = dict(intro=c["intro"], notes=c["notes"], tags=p12.TAGS[app])
            p = pm.project_for(app, work, vid, lang)
            cfg = dict(pm.B.APPS[app]); cfg.update(dict(intro=c["intro"], intro_acc=1, slides=slides, notes=[tuple(n) for n in c["notes"]], name=pm.NAME[app], lang=lang, store=pm.STORE[app][lang]))
            cfg.pop("caps", None)
            pm.B.APPS[f"{vid}.{lang}"] = cfg
            pm.B.build(str(p), f"{vid}.{lang}")
            cap = " ".join(c["intro"]) + " " + " ".join(n[0].rstrip(".") + "." for n in c["notes"]) + " " + pm.SEARCH[lang].format(n=pm.NAME[app])
            manifest.append(dict(vid=vid,lang=lang,date=date,app=app,dir=str(p),hz=hz,caption=cap,tags=c["tags"]))
    json.dump(manifest, open(pathlib.Path(work)/"manifest.json","w"), indent=1, ensure_ascii=False)
    print(len(manifest), "projects")
