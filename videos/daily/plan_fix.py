#!/usr/bin/env python3
"""Fix batch 2026-12-09: replace hauling-tickets with hauling-loadall (2.5.7 store note) and re-make hauling-bigfleet.tr with the in-game Turkish term."""
import sys, json, pathlib, importlib.util
spec = importlib.util.spec_from_file_location("p12", pathlib.Path(__file__).parent / "plan_1212.py")
p12 = importlib.util.module_from_spec(spec); spec.loader.exec_module(p12)
pm = p12.pm
pm.V.clear()
p12.add("hauling-loadall","2026-12-13","hauling-empire",["s5","s6","s4","s1","s7"],55,{
 "en":(["Load all trucks","onto ships."],[["Load all onto ships","In Company, Sea"],["Any deck fee","Is paid with that tap"],["Waiting at the port","Does not make a load late, up to 24 game hours"]]),
 "tr":(["Tüm tırları","gemiye bindir."],[["Hepsini gemiye bindir","Şirket, Deniz bölümünde"],["Güverte ücreti","O dokunuşla ödenir"],["Limanda beklemek","Yükü geciktirmez, 24 oyun saatine kadar"]]),
 "es":(["Embarca todos","los camiones."],[["Cargar todos en barcos","En Empresa, Mar"],["Cualquier tarifa de cubierta","Se paga con ese toque"],["Esperar en el puerto","No retrasa una carga, hasta 24 horas de juego"]])})
p12.add("hauling-bigfleet","2026-12-10","hauling-empire",["s7","s8","s3","s6","s1"],58.27,{
 "tr":(["Büyük filolar","için tasarlandı."],[["Akıcı filo listesi","Yerini korur"],["Haritada göster düğmesi","Kamyon kartına dokunmak listede kalır"],["Dispeçer önerileri","Kamyon listesinin en üstünde"]])})
if __name__ == "__main__":
    work = sys.argv[1]; pathlib.Path(work).mkdir(parents=True, exist_ok=True)
    manifest = []
    for vid,(date,app,slides,hz,langs) in pm.V.items():
        for lang,c in langs.items():
            c = dict(intro=c["intro"], notes=c["notes"], tags=p12.TAGS[app])
            p = pm.project_for(app, work, vid, lang)
            cfg = dict(pm.B.APPS[app]); cfg.update(dict(intro=c["intro"], intro_acc=1, slides=slides, notes=[tuple(n) for n in c["notes"]], name=pm.NAME[app], lang=lang, store=p12.APPSTORE[app][lang]))
            cfg.pop("caps", None)
            pm.B.APPS[f"{vid}.{lang}"] = cfg
            pm.B.build(str(p), f"{vid}.{lang}")
            cap = " ".join(c["intro"]) + " " + " ".join(n[0].rstrip(".") + "." for n in c["notes"]) + " " + pm.SEARCH[lang].format(n=pm.NAME[app])
            manifest.append(dict(vid=vid,lang=lang,date=date,app=app,dir=str(p),hz=hz,caption=cap,tags=c["tags"]))
    json.dump(manifest, open(pathlib.Path(work)/"manifest.json","w"), indent=1, ensure_ascii=False)
    print(len(manifest), "projects")
