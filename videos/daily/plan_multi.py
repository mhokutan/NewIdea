#!/usr/bin/env python3
"""Multi language batch (owner decision 2026-12-07): 2 videos a day, EN TR ES (+FR PT for Poleris New Year).
Usage: plan_multi.py <workdir>   builds one HyperFrames project per (video, lang) from the app base project dir.
Texts use only store facts. No dashes as punctuation."""
import sys, json, shutil, pathlib, importlib.util
spec = importlib.util.spec_from_file_location("build", pathlib.Path(__file__).parent / "build.py")
B = importlib.util.module_from_spec(spec); spec.loader.exec_module(B)

STORE = {
 "hauling-empire": {"en":"Truck Tycoon on the App Store","tr":"App Store'da Truck Tycoon","es":"Truck Tycoon en la App Store"},
 "poleris": {"en":"Manifestation Journal, on the App Store","tr":"App Store'da Manifestasyon Günlüğü","es":"Diario de manifestación en la App Store","fr":"Journal de manifestation sur l'App Store","pt":"Diário de manifestação na App Store"},
 "dovelet": {"en":"Couple widget, on the App Store","tr":"App Store'da çiftler için widget","es":"Widget para parejas en la App Store"},
}
SEARCH = {"en":"Search {n} on the App Store.","tr":"App Store'da {n} ara.","es":"Busca {n} en la App Store.","fr":"Cherche {n} sur l'App Store.","pt":"Procure {n} na App Store."}
NAME = {"hauling-empire":"Hauling Empire","poleris":"Poleris","dovelet":"Dovelet"}

# id: (date, app, slides, music_hz, {lang: dict(intro, notes, caption, hashtags)})
V = {}
def add(vid, date, app, slides, hz, langs): V[vid] = (date, app, slides, hz, langs)

add("poleris-newyear","2026-12-08","poleris",["s2","s1","s3","s6","s4"],55,{
 "en":dict(intro=["Set your","2027 intention."],notes=[["New Year intentions","A 7-day journey"],["One intention for 2027","Set it in seven calm days"],["Your 369 day","Morning 3, afternoon 6, evening 9"]],
   cap="Set your 2027 intention. Poleris has a 7-day New Year journey, and your 369 day with morning 3, afternoon 6 and evening 9.",tags="#Poleris #2027Goals"),
 "tr":dict(intro=["2027 niyetini","belirle."],notes=[["Yeni Yıl niyetleri","7 günlük bir yolculuk"],["2027 için bir niyet","Yedi sakin günde belirle"],["369 günün","Sabah 3, öğleden sonra 6, akşam 9"]],
   cap="2027 niyetini belirle. Poleris'te 7 günlük Yeni Yıl yolculuğu var, 369 günün de sabah 3, öğleden sonra 6 ve akşam 9 adımıyla.",tags="#Poleris #2027Hedefleri"),
 "es":dict(intro=["Define tu","intención 2027."],notes=[["Intenciones de Año Nuevo","Un viaje de 7 días"],["Una intención para 2027","Defínela en siete días tranquilos"],["Tu día 369","Mañana 3, tarde 6, noche 9"]],
   cap="Define tu intención para 2027. Poleris tiene un viaje de Año Nuevo de 7 días y tu día 369 con mañana 3, tarde 6 y noche 9.",tags="#Poleris #Metas2027"),
 "fr":dict(intro=["Fixe ton","intention 2027."],notes=[["Intentions du Nouvel An","Un parcours de 7 jours"],["Une intention pour 2027","Fixe-la en sept jours calmes"],["Ta journée 369","Matin 3, après-midi 6, soir 9"]],
   cap="Fixe ton intention pour 2027. Poleris propose un parcours du Nouvel An de 7 jours et ta journée 369 avec matin 3, après-midi 6 et soir 9.",tags="#Poleris #Objectifs2027"),
 "pt":dict(intro=["Defina sua","intenção 2027."],notes=[["Intenções de Ano Novo","Uma jornada de 7 dias"],["Uma intenção para 2027","Defina em sete dias tranquilos"],["Seu dia 369","Manhã 3, tarde 6, noite 9"]],
   cap="Defina sua intenção para 2027. O Poleris tem uma jornada de Ano Novo de 7 dias e seu dia 369 com manhã 3, tarde 6 e noite 9.",tags="#Poleris #Metas2027"),
})
add("hauling-grow","2026-12-08","hauling-empire",["s1","s3","s7","s2","s8"],61.74,{
 "en":dict(intro=["How do I","grow faster?"],notes=[["Up to three next steps","Read from your own company"],["A button for each","Straight to the screen that fixes it"],["Company page and Loads","Find the new card in both"]],
   cap="How do I grow faster? Hauling Empire 2.5.8 reads up to three next steps from your own company, each with a button to the screen that fixes it.",tags="#HaulingEmpire #TruckTycoon"),
 "tr":dict(intro=["Nasıl daha hızlı","büyürüm?"],notes=[["En fazla üç sonraki adım","Kendi şirketinden okunur"],["Her biri için bir düğme","Sorunu çözen ekrana gider"],["Şirket sayfası ve Yükler","Yeni kartı ikisinde de bul"]],
   cap="Nasıl daha hızlı büyürüm? Hauling Empire 2.5.8, kendi şirketinden en fazla üç sonraki adımı okur, her birinde sorunu çözen ekrana giden bir düğme var.",tags="#HaulingEmpire #TruckTycoon"),
 "es":dict(intro=["¿Cómo crezco","más rápido?"],notes=[["Hasta tres próximos pasos","Leídos de tu propia empresa"],["Un botón para cada uno","Directo a la pantalla que lo arregla"],["Página Empresa y Cargas","Encuentra la nueva tarjeta en ambas"]],
   cap="¿Cómo crezco más rápido? Hauling Empire 2.5.8 lee hasta tres próximos pasos de tu propia empresa, cada uno con un botón a la pantalla que lo arregla.",tags="#HaulingEmpire #TruckTycoon"),
})
add("poleris-vision","2026-12-09","poleris",["s2","s6","s1","s3","s4"],65.41,{
 "en":dict(intro=["Your 2027","vision board."],notes=[["Add photos","And draw sketches"],["Keep goals close","Next to your intentions"],["Export as wallpaper","See it every day"]],
   cap="Your 2027 vision board. Add photos, draw sketches, keep your goals next to your intentions and export it as a wallpaper in Poleris.",tags="#Poleris #VisionBoard"),
 "tr":dict(intro=["2027","vizyon panon."],notes=[["Fotoğraf ekle","Ve çizim yap"],["Hedeflerini yakında tut","Niyetlerinin yanında"],["Duvar kağıdı olarak aktar","Her gün gör"]],
   cap="2027 vizyon panon. Poleris'te fotoğraf ekle, çizim yap, hedeflerini niyetlerinin yanında tut ve duvar kağıdı olarak dışa aktar.",tags="#Poleris #VizyonPanosu"),
 "es":dict(intro=["Tu tablero","de visión 2027."],notes=[["Añade fotos","Y dibuja bocetos"],["Mantén tus metas cerca","Junto a tus intenciones"],["Exporta como fondo","Velo cada día"]],
   cap="Tu tablero de visión 2027. En Poleris añade fotos, dibuja bocetos, mantén tus metas junto a tus intenciones y expórtalo como fondo de pantalla.",tags="#Poleris #TableroDeVisión"),
})
add("dovelet-question","2026-12-09","dovelet",["s1","s3","s5","s2","s4"],73.42,{
 "en":dict(intro=["Today's question,","for two."],notes=[["Answer it","Your answers open together"],["On your widget","The question and the countdown"],["Joining is quicker","With an invite link"]],
   cap="Today's question, for two. Answer it in Dovelet 1.1 and your answers open together. The question also shows on your widget.",tags="#Dovelet #CouplesApp"),
 "tr":dict(intro=["Günün sorusu,","ikiniz için."],notes=[["Cevapla","Cevaplarınız birlikte açılır"],["Widget'ında","Soru ve geri sayım"],["Katılmak daha hızlı","Davet bağlantısıyla"]],
   cap="Günün sorusu, ikiniz için. Dovelet 1.1'de cevapla, cevaplarınız birlikte açılsın. Soru widget'ında da görünür.",tags="#Dovelet #ÇiftlerİçinUygulama"),
 "es":dict(intro=["La pregunta","de hoy, para dos."],notes=[["Respóndela","Sus respuestas se abren juntas"],["En tu widget","La pregunta y la cuenta atrás"],["Unirse es más rápido","Con un enlace de invitación"]],
   cap="La pregunta de hoy, para dos. Respóndela en Dovelet 1.1 y sus respuestas se abren juntas. La pregunta también aparece en tu widget.",tags="#Dovelet #AppParaParejas"),
})
add("hauling-bigfleet","2026-12-10","hauling-empire",["s7","s8","s3","s6","s1"],58.27,{
 "en":dict(intro=["Built for","big fleets."],notes=[["A smooth fleet list","It keeps its place"],["Show on map button","Tapping a truck card stays in the list"],["Dispatcher suggestions","At the top of the truck list"]],
   cap="Built for big fleets. In Hauling Empire the fleet list scrolls smoothly and keeps its place, with a separate Show on map button and dispatcher suggestions on top.",tags="#HaulingEmpire #TruckTycoon"),
 "tr":dict(intro=["Büyük filolar","için tasarlandı."],notes=[["Akıcı filo listesi","Yerini korur"],["Haritada göster düğmesi","Kamyon kartına dokunmak listede kalır"],["Dispatcher önerileri","Kamyon listesinin en üstünde"]],
   cap="Büyük filolar için tasarlandı. Hauling Empire'da filo listesi akıcı kayar ve yerini korur, ayrı bir Haritada göster düğmesi ve en üstte dispatcher önerileri var.",tags="#HaulingEmpire #TruckTycoon"),
 "es":dict(intro=["Hecho para","flotas grandes."],notes=[["Una lista de flota fluida","Mantiene su posición"],["Botón Mostrar en el mapa","Tocar una tarjeta se queda en la lista"],["Sugerencias del despachador","Arriba de la lista de camiones"]],
   cap="Hecho para flotas grandes. En Hauling Empire la lista de flota se desplaza con fluidez y mantiene su posición, con un botón Mostrar en el mapa y sugerencias del despachador arriba.",tags="#HaulingEmpire #TruckTycoon"),
})
add("poleris-369day","2026-12-10","poleris",["s1","s3","s4","s2","s6"],51.91,{
 "en":dict(intro=["Your 369 day,","in three steps."],notes=[["Morning 3, afternoon 6, evening 9","Shown on your Today screen"],["Gentle reminders","For each step, only if you want them"],["Your week","A calm recap of rituals, streak and mood"]],
   cap="Your 369 day, in three steps. Poleris 2.8.0 shows morning 3, afternoon 6 and evening 9 on Today, with gentle reminders only if you want them.",tags="#Poleris #369Method"),
 "tr":dict(intro=["369 günün,","üç adımda."],notes=[["Sabah 3, öğleden sonra 6, akşam 9","Bugün ekranında görünür"],["Nazik hatırlatıcılar","Her adım için, yalnızca istersen"],["Haftan","Ritüeller, seri ve ruh halinin sakin özeti"]],
   cap="369 günün, üç adımda. Poleris 2.8.0, Bugün ekranında sabah 3, öğleden sonra 6 ve akşam 9 adımını gösterir, nazik hatırlatıcılar yalnızca istersen açılır.",tags="#Poleris #369Yöntemi"),
 "es":dict(intro=["Tu día 369,","en tres pasos."],notes=[["Mañana 3, tarde 6, noche 9","Se muestra en tu pantalla Hoy"],["Recordatorios suaves","Para cada paso, solo si quieres"],["Tu semana","Un resumen tranquilo de rituales, racha y ánimo"]],
   cap="Tu día 369, en tres pasos. Poleris 2.8.0 muestra mañana 3, tarde 6 y noche 9 en Hoy, con recordatorios suaves solo si quieres.",tags="#Poleris #Método369"),
})
add("hauling-sea","2026-12-11","hauling-empire",["s5","s6","s4","s1","s7"],65.41,{
 "en":dict(intro=["Take your trucks","to sea."],notes=[["Load onto ship","One tap, any deck fee is paid with it"],["Waiting at the port","Does not make a load late, up to 24 game hours"],["Sea loads ready sooner","At most 2 game hours for a transit permit"]],
   cap="Take your trucks to sea. In Hauling Empire 2.5.7 you tap Load onto ship, and waiting at the port does not make a load late for up to 24 game hours.",tags="#HaulingEmpire #TruckTycoon"),
 "tr":dict(intro=["Kamyonlarını","denize çıkar."],notes=[["Gemiye yükle","Tek dokunuş, güverte ücreti de onunla ödenir"],["Limanda beklemek","Yükü geciktirmez, 24 oyun saatine kadar"],["Deniz yükleri daha erken hazır","Geçiş izni için en fazla 2 oyun saati"]],
   cap="Kamyonlarını denize çıkar. Hauling Empire 2.5.7'de Gemiye yükle'ye dokunursun, limanda beklemek 24 oyun saatine kadar yükü geciktirmez.",tags="#HaulingEmpire #TruckTycoon"),
 "es":dict(intro=["Lleva tus camiones","al mar."],notes=[["Cargar en el barco","Un toque, la tarifa de cubierta se paga con él"],["Esperar en el puerto","No retrasa una carga, hasta 24 horas de juego"],["Cargas marítimas listas antes","Como máximo 2 horas de juego por el permiso"]],
   cap="Lleva tus camiones al mar. En Hauling Empire 2.5.7 tocas Cargar en el barco, y esperar en el puerto no retrasa una carga hasta 24 horas de juego.",tags="#HaulingEmpire #TruckTycoon"),
})
add("dovelet-together","2026-12-11","dovelet",["s1","s2","s3","s5","s4"],61.74,{
 "en":dict(intro=["Count down to","your next hello."],notes=[["Next time you meet","A countdown to it"],["Special days","With a countdown"],["Shared lists","To do and shopping"]],
   cap="Count down to your next hello. Dovelet 1.1 has a countdown to the next time you meet, special days with a countdown and shared lists.",tags="#Dovelet #LongDistance"),
 "tr":dict(intro=["Bir sonraki","buluşmaya geri say."],notes=[["Bir sonraki buluşma","Geri sayımı var"],["Özel günler","Geri sayımla"],["Ortak listeler","Yapılacaklar ve alışveriş"]],
   cap="Bir sonraki buluşmaya geri say. Dovelet 1.1'de buluşmaya geri sayım, geri sayımlı özel günler ve ortak listeler var.",tags="#Dovelet #UzakMesafe"),
 "es":dict(intro=["Cuenta atrás","hasta verte."],notes=[["La próxima vez que se vean","Una cuenta atrás"],["Días especiales","Con cuenta atrás"],["Listas compartidas","Pendientes y compras"]],
   cap="Cuenta atrás hasta verte. Dovelet 1.1 tiene una cuenta atrás hasta la próxima vez que se vean, días especiales con cuenta atrás y listas compartidas.",tags="#Dovelet #RelaciónADistancia"),
})

def project_for(app, workroot, vid, lang):
    d = pathlib.Path(workroot) / f"{vid}.{lang}"
    if not d.exists():
        shutil.copytree(pathlib.Path("/tmp/claude-0/w/hf")/app, d, ignore=shutil.ignore_patterns("renders",".hyperframes","render.mp4","snapshots","node_modules"))
    return d

if __name__ == "__main__":
    work = sys.argv[1]; pathlib.Path(work).mkdir(parents=True, exist_ok=True)
    manifest = []
    for vid,(date,app,slides,hz,langs) in V.items():
        for lang,c in langs.items():
            p = project_for(app, work, vid, lang)
            cfg = dict(B.APPS[app]); cfg.update(dict(intro=c["intro"], intro_acc=1, slides=slides, notes=[tuple(n) for n in c["notes"]], name=NAME[app], store=STORE[app][lang], lang=lang))
            cfg.pop("caps", None)
            B.APPS[f"{vid}.{lang}"] = cfg
            B.build(str(p), f"{vid}.{lang}")
            manifest.append(dict(vid=vid,lang=lang,date=date,app=app,dir=str(p),hz=hz,caption=c["cap"]+" "+SEARCH[lang].format(n=NAME[app]),tags=c["tags"]))
    json.dump(manifest, open(pathlib.Path(work)/"manifest.json","w"), indent=1, ensure_ascii=False)
    print(len(manifest), "projects")
