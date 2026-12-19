#!/usr/bin/env python3
"""2026-12-11 daily: Dovelet 1.4 (App Store note and the in-app creature page text), EN TR ES."""
import sys, json, pathlib, importlib.util
spec = importlib.util.spec_from_file_location("p12", pathlib.Path(__file__).parent / "plan_1212.py")
p12 = importlib.util.module_from_spec(spec); spec.loader.exec_module(p12)
pm = p12.pm; pm.V.clear()
p12.add("hauling-2510","2026-12-19","hauling-empire",["s8","s7","s1","s6","s2"],65.41,{
 "en":(["New in","2.5.10"],[["Big fleets, grouped by type","See what is on the road, idle or in the shop"],["Find vehicles fast","Search by plate, or open all idle vehicles on one page"],["Truck stops running dry?","Fill them with your own idle tankers"]]),
 "tr":(["2.5.10'da","yenilikler"],[["Büyük filolar, türe göre gruplu","Yolda, boşta ya da serviste olanları gör"],["Araçları hızlı bul","Plakayla ara, ya da boştaki tüm araçları tek sayfada aç"],["İstasyonun yakıtı mı azaldı?","Boştaki kendi tankerlerinle doldur"]]),
 "es":(["Novedad en","2.5.10"],[["Flotas grandes, por tipo","Mira qué está en ruta, libre o en el taller"],["Encuentra vehículos rápido","Busca por matrícula o abre todos los libres en una página"],["¿Se queda sin combustible una estación?","Llénala con tus cisternas libres"]])})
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
