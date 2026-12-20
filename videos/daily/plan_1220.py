#!/usr/bin/env python3
"""2026-12-11 daily: Dovelet 1.4 (App Store note and the in-app creature page text), EN TR ES."""
import sys, json, pathlib, importlib.util
spec = importlib.util.spec_from_file_location("p12", pathlib.Path(__file__).parent / "plan_1212.py")
p12 = importlib.util.module_from_spec(spec); spec.loader.exec_module(p12)
pm = p12.pm; pm.V.clear()
pm.STORE["poleris"] = {"en":"Manifest & Rituals, on the App Store","tr":"App Store'da Manifest & Rituals","es":"Manifest & Rituals en la App Store","fr":"Manifest & Rituals sur l'App Store","pt":"Manifest & Rituals na App Store"}
p12.add("poleris-210","2026-12-20","poleris",["s1","s7","s3","s2","s8"],58.27,{
 "en":(["New in","Poleris 2.10"],[["A new Today screen","Your intention, one clear next step, your counters"],["Morning ritual in 4 short steps","With a step to write your intention"],["A gentler start","Your intention first, an account is optional"]]),
 "tr":(["Poleris 2.10'da","yenilikler"],[["Yeni Bugün ekranı","Niyetin, net bir sonraki adım, sayaçların"],["4 kısa adımda sabah ritüeli","Niyetini yazacağın bir adımla"],["Daha yumuşak bir başlangıç","Önce niyetin, hesap isteğe bağlı"]]),
 "es":(["Novedad en","Poleris 2.10"],[["Una nueva pantalla Hoy","Tu intención, un siguiente paso claro, tus contadores"],["Ritual de la mañana en 4 pasos cortos","Con un paso para escribir tu intención"],["Un comienzo más suave","Primero tu intención, la cuenta es opcional"]]),
 "fr":(["Nouveau dans","Poleris 2.10"],[["Un nouvel écran Aujourd'hui","Ton intention, une étape claire, tes compteurs"],["Rituel du matin en 4 courtes étapes","Avec une étape pour écrire ton intention"],["Un début plus doux","D'abord ton intention, le compte est facultatif"]]),
 "pt":(["Novo no","Poleris 2.10"],[["Uma nova tela Hoje","Sua intenção, um próximo passo claro, seus contadores"],["Ritual da manhã em 4 passos curtos","Com um passo para escrever sua intenção"],["Um começo mais suave","Primeiro sua intenção, a conta é opcional"]])})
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
