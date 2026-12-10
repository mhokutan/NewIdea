#!/usr/bin/env python3
"""YouTube week 1 prep (owner yes via CEO 2026-12-10): Poleris vision board FR and PT for 9 Dec. Reuses plan_1212 helpers."""
import sys, json, pathlib, importlib.util
spec = importlib.util.spec_from_file_location("p12", pathlib.Path(__file__).parent / "plan_1212.py")
p12 = importlib.util.module_from_spec(spec); spec.loader.exec_module(p12)
pm = p12.pm
pm.V.clear()
p12.add("poleris-vision","2026-12-09","poleris",["s2","s6","s1","s3","s4"],65.41,{
 "fr":(["Ton tableau de","vision 2027."],[["Ajoute des photos","Et dessine des croquis"],["Garde tes objectifs près","À côté de tes intentions"],["Exporte en fond d'écran","Vois-le chaque jour"]]),
 "pt":(["Seu quadro de","visão 2027."],[["Adicione fotos","E desenhe esboços"],["Mantenha as metas por perto","Junto das suas intenções"],["Exporte como papel de parede","Veja todos os dias"]])})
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
