#!/usr/bin/env python3
"""2026-12-11 daily: Dovelet 1.4 (App Store note and the in-app creature page text), EN TR ES."""
import sys, json, pathlib, importlib.util
spec = importlib.util.spec_from_file_location("p12", pathlib.Path(__file__).parent / "plan_1212.py")
p12 = importlib.util.module_from_spec(spec); spec.loader.exec_module(p12)
pm = p12.pm; pm.V.clear()
p12.add("poleris-291","2026-12-15","poleris",["s1","s2","s3","s4","s6"],58.27,{
 "en":(["New in","Poleris 2.9.1"],[["Your 2027 vision board","As a card to share"],["A clearer Today","Bigger 369 numbers"],["A sunrise moment","After each ritual"]]),
 "tr":(["Poleris 2.9.1'de","yenilikler"],[["2027 vizyon panon","Paylaşılabilir bir kart olarak"],["Daha net Bugün","Daha büyük 369 sayıları"],["Bir gün doğumu anı","Her ritüelden sonra"]]),
 "es":(["Novedad en","Poleris 2.9.1"],[["Tu tablero de visión 2027","Como tarjeta para compartir"],["Un Hoy más claro","Números 369 más grandes"],["Un momento de amanecer","Después de cada ritual"]]),
 "fr":(["Nouveau dans","Poleris 2.9.1"],[["Ton tableau de vision 2027","En carte à partager"],["Un Aujourd'hui plus clair","Des chiffres 369 plus grands"],["Un moment de lever de soleil","Après chaque rituel"]]),
 "pt":(["Novo no","Poleris 2.9.1"],[["Seu quadro de visão 2027","Como cartão para compartilhar"],["Um Hoje mais claro","Números 369 maiores"],["Um momento de nascer do sol","Depois de cada ritual"]])})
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
