#!/usr/bin/env python3
"""2026-12-07 daily: Dovelet 1.3 and Dropolis (Play notes), EN TR ES. Reuses plan_multi machinery."""
import sys, json, pathlib, importlib.util
spec = importlib.util.spec_from_file_location("pm", pathlib.Path(__file__).parent / "plan_multi.py")
pm = importlib.util.module_from_spec(spec); spec.loader.exec_module(pm)
pm.V.clear()
pm.STORE["dropolis"] = {"en":"Delivery City, now on Google Play","tr":"Google Play'de Teslimat Şehri","es":"Ciudad de entregas, en Google Play"}
pm.NAME["dropolis"] = "Dropolis"
pm.SEARCH_PLAY = {"en":"Search Dropolis on Google Play.","tr":"Google Play'de Dropolis ara.","es":"Busca Dropolis en Google Play."}
pm.add("dovelet-13","2026-12-07","dovelet",["s3","s1","s2","s5","s4"],69.3,{
 "en":dict(intro=["New in","Dovelet 1.3"],notes=[["A clearer main screen","In three parts"],["Ask Siri","Send a touch or a note, hear the countdown or today's question"],["Which note is on their screen","See it right now"]],
   cap="New in Dovelet 1.3: a clearer main screen in three parts, Siri for a touch, a note, the countdown or today's question, and you can see which note is on their home screen.",tags="#Dovelet #CouplesApp"),
 "tr":dict(intro=["Dovelet 1.3'te","yeni"],notes=[["Daha net ana ekran","Üç bölümlü"],["Siri'ye sor","Dokunuş ya da not gönder, geri sayımı ve günün sorusunu dinle"],["Onun ekranında hangi not var","Şu anda gör"]],
   cap="Dovelet 1.3'te yeni: üç bölümlü daha net ana ekran, dokunuş, not, geri sayım ve günün sorusu için Siri, ve onun ana ekranında hangi notun durduğunu görme.",tags="#Dovelet #ÇiftlerİçinUygulama"),
 "es":dict(intro=["Novedad en","Dovelet 1.3"],notes=[["Una pantalla principal más clara","En tres partes"],["Pregunta a Siri","Envía un toque o una nota, escucha la cuenta atrás o la pregunta de hoy"],["Qué nota está en su pantalla","Velo ahora mismo"]],
   cap="Novedad en Dovelet 1.3: una pantalla principal más clara en tres partes, Siri para un toque, una nota, la cuenta atrás o la pregunta de hoy, y ver qué nota está en su pantalla de inicio.",tags="#Dovelet #AppParaParejas"),
})
pm.add("dropolis-start","2026-12-07","dropolis",["s1","s2","s3","s4","s5"],58.27,{
 "en":dict(intro=["A clearer","start."],notes=[["A welcome line","Skip the tour any time"],["Shorter waits in the first goals","Your first Finish now is free"],["Goals tell you what to build next","Small fixes too"]],
   cap="A clearer start in Dropolis: a welcome line, a tour you can skip any time, shorter waits in the first goals and a free first Finish now. Goals now tell you what to build next.",tags="#Dropolis #CityBuilder"),
 "tr":dict(intro=["Daha net","bir başlangıç."],notes=[["Bir karşılama cümlesi","Turu istediğin an atla"],["İlk hedeflerde daha kısa bekleme","İlk Hemen bitir ücretsiz"],["Hedefler sıradaki yapıyı söyler","Küçük düzeltmeler de var"]],
   cap="Dropolis'te daha net bir başlangıç: bir karşılama cümlesi, istediğin an atlayabileceğin tur, ilk hedeflerde daha kısa bekleme ve ücretsiz ilk Hemen bitir. Hedefler artık sıradaki yapıyı söylüyor.",tags="#Dropolis #ŞehirKurma"),
 "es":dict(intro=["Un comienzo","más claro."],notes=[["Una línea de bienvenida","Omite el tutorial cuando quieras"],["Esperas más cortas en las primeras metas","Tu primer Terminar ya es gratis"],["Las metas te dicen qué construir","También hay arreglos pequeños"]],
   cap="Un comienzo más claro en Dropolis: una línea de bienvenida, un tutorial que puedes omitir cuando quieras, esperas más cortas en las primeras metas y un primer Terminar ya gratis. Las metas ahora te dicen qué construir.",tags="#Dropolis #ConstructorDeCiudades"),
})
if __name__ == "__main__":
    work = sys.argv[1]; pathlib.Path(work).mkdir(parents=True, exist_ok=True)
    manifest = []
    for vid,(date,app,slides,hz,langs) in pm.V.items():
        for lang,c in langs.items():
            p = pm.project_for(app, work, vid, lang)
            cfg = dict(pm.B.APPS[app]); cfg.update(dict(intro=c["intro"], intro_acc=1, slides=slides, notes=[tuple(n) for n in c["notes"]], name=pm.NAME[app], store=pm.STORE[app][lang], lang=lang))
            cfg.pop("caps", None)
            pm.B.APPS[f"{vid}.{lang}"] = cfg
            pm.B.build(str(p), f"{vid}.{lang}")
            search = pm.SEARCH_PLAY[lang] if app == "dropolis" else pm.SEARCH[lang].format(n=pm.NAME[app])
            manifest.append(dict(vid=vid,lang=lang,date=date,app=app,dir=str(p),hz=hz,caption=c["cap"]+" "+search,tags=c["tags"]))
    json.dump(manifest, open(pathlib.Path(work)/"manifest.json","w"), indent=1, ensure_ascii=False)
    print(len(manifest), "projects")
