#!/usr/bin/env python3
"""2026-12-24 (CEO request): missing language versions. Same template, music and length as the originals.
"8 paints" is left out: the current store texts and screenshots no longer say it."""
import sys, json, pathlib, importlib.util
spec = importlib.util.spec_from_file_location("p12", pathlib.Path(__file__).parent / "plan_1212.py")
p12 = importlib.util.module_from_spec(spec); spec.loader.exec_module(p12)
pm = p12.pm; B = pm.B
STORE = {"poleris":{"de":"Manifest & Rituals im App Store"},
         "hauling-empire":{"de":"Truck Tycoon im App Store","pt":"Truck Tycoon na App Store","fr":"Truck Tycoon sur l'App Store"}}
SEARCH = {"de":"Suche {n} im App Store.","pt":pm.SEARCH["pt"],"fr":pm.SEARCH["fr"]}
NAME = {"poleris":"Poleris","hauling-empire":"Hauling Empire"}
V = {
 "poleris-week": ("poleris",["s3","s1","s4","s2","s5"],51.91,{
  "de":(["Deine Woche,","ganz in Ruhe."],[["Deine Woche","Ein ruhiger Rückblick auf Rituale, Serie und Stimmung"],["Heute zeigt deine Absicht","In drei Schritten"],["Sanfte Erinnerungen","Nur wenn du sie willst"]])}),
 "poleris-lockscreen": ("poleris",["s6","s4","s1","s3","s2"],65.41,{
  "de":(["Dein Ritual auf dem","Sperrbildschirm."],[["Sieh dein Ritual","Auf dem Sperrbildschirm, während du es machst"],["Ein Ring auf dem Sperrbildschirm","Neu in 2.8.0"],["Eine Taste im Kontrollzentrum","Und neue Widgets"]])}),
 "hauling-paint": ("hauling-empire",["s7","s3","s1","s4","s2"],65.41,{
  "de":(["Lackiere deine","Trucks."],[["Premium-Lacke und Fahrzeug-Looks","Rein optisch"],["Nie schneller","Nie besser bezahlt"],["Optionaler Kauf","Der Look Sundance Longhood"]]),
  "pt":(["Pinte os seus","caminhões."],[["Pinturas premium e visuais","Só mudam a aparência"],["Nunca mais rápido","Nunca ganha mais"],["Compra opcional","O visual Sundance Longhood"]]),
  "fr":(["Peins tes","camions."],[["Peintures premium et looks","Seulement pour le style"],["Jamais plus rapide","Jamais mieux payé"],["Achat facultatif","Le look Sundance Longhood"]])}),
}
if __name__ == "__main__":
    work = sys.argv[1]; pathlib.Path(work).mkdir(parents=True, exist_ok=True)
    manifest = []
    for vid,(app,slides,hz,langs) in V.items():
        for lang,(intro,notes) in langs.items():
            p = pm.project_for(app, work, vid, lang)
            cfg = dict(B.APPS[app]); cfg.update(dict(intro=intro, intro_acc=1, slides=slides, notes=[tuple(n) for n in notes], name=NAME[app], lang=lang, store=STORE[app][lang], mode="full"))
            cfg.pop("caps", None)
            B.APPS[f"{vid}.{lang}"] = cfg
            B.build(str(p), f"{vid}.{lang}")
            cap = " ".join(intro) + " " + " ".join(n[0].rstrip(".") + "." for n in notes) + " " + SEARCH[lang].format(n=NAME[app])
            manifest.append(dict(vid=vid,lang=lang,date="2026-12-24",app=app,dir=str(p),hz=hz,caption=cap,tags=p12.TAGS[app]))
    json.dump(manifest, open(pathlib.Path(work)/"manifest.json","w"), indent=1, ensure_ascii=False)
    print(len(manifest), "projects")
