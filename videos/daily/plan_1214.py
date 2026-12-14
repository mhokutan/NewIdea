#!/usr/bin/env python3
"""2026-12-11 daily: Dovelet 1.4 (App Store note and the in-app creature page text), EN TR ES."""
import sys, json, pathlib, importlib.util
spec = importlib.util.spec_from_file_location("p12", pathlib.Path(__file__).parent / "plan_1212.py")
p12 = importlib.util.module_from_spec(spec); spec.loader.exec_module(p12)
pm = p12.pm; pm.V.clear()
p12.add("hauling-259","2026-12-14","hauling-empire",["s8","s7","s1","s6","s2"],65.41,{
 "en":(["New in","2.5.9"],[["Your own truck, in its own paint","On the delivery screen"],["Big fleets","10 or more vehicles show short truck cards"],["Easier to read and tap","Stronger contrast, larger buttons"]]),
 "tr":(["2.5.9'da","yenilikler"],[["Kendi kamyonun, kendi boyasıyla","Teslimat ekranında"],["Büyük filolar","10 ya da daha fazla araçta kısa kamyon kartları"],["Okuması ve dokunması kolay","Daha güçlü kontrast, daha büyük düğmeler"]]),
 "es":(["Novedad en","2.5.9"],[["Tu propio camión, con su pintura","En la pantalla de entrega"],["Flotas grandes","Con 10 o más vehículos, tarjetas cortas de camión"],["Más fácil de leer y tocar","Más contraste, botones más grandes"]])})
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
