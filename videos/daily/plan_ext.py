#!/usr/bin/env python3
"""22 Dec 2026 to 3 Jan 2027 (CEO request 2026-12-21): one vertical video a day, EN TR ES (Poleris also FR PT).
Only features that are LIVE in the stores (Hauling 2.5.10, Poleris 2.10, Dovelet 1.4, Dropolis Play, PromoVote 1.1.1).
No invented sales or events, no links, no H58 words, no dashes as punctuation."""
import sys, json, pathlib, importlib.util
spec = importlib.util.spec_from_file_location("p12", pathlib.Path(__file__).parent / "plan_1212.py")
p12 = importlib.util.module_from_spec(spec); spec.loader.exec_module(p12)
pm = p12.pm; B = pm.B; pm.V.clear()
pm.STORE["poleris"] = {"en":"Manifest & Rituals, on the App Store","tr":"App Store'da Manifest & Rituals","es":"Manifest & Rituals en la App Store","fr":"Manifest & Rituals sur l'App Store","pt":"Manifest & Rituals na App Store"}
pm.STORE["promovote"] = {"en":"The prediction game, on the App Store","tr":"App Store'da tahmin oyunu","es":"El juego de predicción en la App Store"}
pm.NAME["promovote"] = "PromoVote"
# Play listing title is now "Dropolis: Delivery Tycoon Game" (checked 2026-12-22)
pm.STORE["dropolis"] = {"en":"Delivery Tycoon Game, on Google Play","tr":"Google Play'de Delivery Tycoon Game","es":"Delivery Tycoon Game, en Google Play"}
p12.TAGS["promovote"] = "#PromoVote #Scout"
V = {}
def add(vid, date, app, slides, hz, langs, mode="full"):
    V[vid] = (date, app, slides, hz, langs, mode)

# 22 Dec
add("hauling-shifts","2026-12-22","hauling-empire",["s6","s3","s1","s4","s5"],53.4,{
 "en":(["Dispatchers","around the clock."],[["Morning, evening and night shifts","As you grow"],["Manage a large fleet","Grouped by type, on the road, idle or in the shop"],["Start small","Close to home"]]),
 "tr":(["Dispeçerler","günün her saatinde."],[["Sabah, akşam ve gece vardiyaları","Büyüdükçe"],["Büyük filoyu yönet","Türe göre grup, yolda, boşta ya da serviste"],["Küçük başla","Evine yakın"]]),
 "es":(["Despachadores","las 24 horas."],[["Turnos de mañana, tarde y noche","A medida que creces"],["Gestiona una flota grande","Por tipo: en ruta, libre o en el taller"],["Empieza pequeño","Cerca de casa"]])})
# 23 Dec
add("promovote-call","2026-12-23","promovote",["s1","s2","s3","s4"],57.2,{
 "en":(["Call the","next hit."],[["7 short promos a day","Watch, then make your call"],["Will blow up, or Not for me","Seven days later the crowd decides"],["Right calls grow your Scout Score","A weekly streak keeps you coming back"]]),
 "tr":(["Sıradaki hiti","tahmin et."],[["Günde 7 kısa tanıtım","İzle, sonra tahminini yap"],["Patlar ya da Bana göre değil","Yedi gün sonra kalabalık karar verir"],["Doğru tahminler Kaşif Puanını büyütür","Haftalık seri seni geri getirir"]]),
 "es":(["Adivina el","próximo éxito."],[["7 promos cortas al día","Mira y haz tu predicción"],["Explotará o No es para mí","Siete días después decide la multitud"],["Los aciertos suben tu Scout Score","Una racha semanal te hace volver"]])})
# 24 Dec
add("dovelet-holiday","2026-12-24","dovelet",["s2","s1","s4","s3","s5"],62.1,{
 "en":(["Far apart for","the holidays?"],[["One touch","Their phone buzzes"],["Their latest note","On your home screen"],["Chat with hand-drawn emoji","Just for the two of you"]]),
 "tr":(["Tatilde","uzakta mısınız?"],[["Tek dokunuş","Telefonu titrer"],["Son notu","Ana ekranında"],["Elle çizilmiş emojilerle sohbet","Sadece ikiniz için"]]),
 "es":(["¿Lejos en","estas fiestas?"],[["Un toque","Su teléfono vibra"],["Su última nota","En tu pantalla de inicio"],["Chat con emoji dibujados a mano","Únicamente para ustedes dos"]])})
# 25 Dec
add("poleris-calm","2026-12-25","poleris",["s7","s3","s1","s2","s4"],49.5,{
 "en":(["A calm moment","for yourself."],[["Two quiet minutes","Every day"],["A redesigned Calm space","Breathing, meditation and sleep sounds"],["Simpler reminders","An easy remind me tomorrow after your first ritual"]]),
 "tr":(["Kendin için","sakin bir an."],[["İki sessiz dakika","Her gün"],["Yeniden tasarlanan Sakin alan","Nefes, meditasyon ve uyku sesleri"],["Daha basit hatırlatıcılar","İlk ritüelinden sonra kolay bir yarın hatırlat"]]),
 "es":(["Un momento","de calma para ti."],[["Dos minutos de calma","Cada día"],["Un espacio de calma rediseñado","Respiración, meditación y sonidos para dormir"],["Recordatorios más simples","Un fácil recuérdamelo mañana tras tu primer ritual"]]),
 "fr":(["Un moment de","calme pour toi."],[["Deux minutes de calme","Chaque jour"],["Un espace Calme repensé","Respiration, méditation et sons pour dormir"],["Des rappels plus simples","Un simple rappelle-moi demain après ton premier rituel"]]),
 "pt":(["Um momento de","calma para você."],[["Dois minutos de calma","Todos os dias"],["Um espaço Calma redesenhado","Respiração, meditação e sons para dormir"],["Lembretes mais simples","Um fácil me lembre amanhã depois do primeiro ritual"]])})
# 26 Dec
add("dropolis-rocket","2026-12-26","dropolis",["s5","s6","s4","s3","s1"],70.3,{
 "en":(["Launch your","first rocket."],[["Build a colony on Mars","Robots take over the work"],["Robots, drones and Mars","From a small town to a city"],["Pack orders","Deliver fast"]]),
 "tr":(["İlk roketini","fırlat."],[["Mars'ta koloni kur","İşi robotlar devralır"],["Robotlar, dronlar ve Mars","Küçük bir kasabadan şehre"],["Siparişleri paketle","Hızlı teslim et"]]),
 "es":(["Lanza tu","primer cohete."],[["Construye una colonia en Marte","Los robots se encargan del trabajo"],["Robots, drones y Marte","De un pueblo pequeño a una ciudad"],["Empaqueta pedidos","Entrega rápido"]])})
# 27 Dec
add("dovelet-chat","2026-12-27","dovelet",["s4","s2","s3","s1","s5"],66.6,{
 "en":(["Chat with","hand-drawn emoji."],[["Their mood","Visible for 24 hours"],["A question a day","A countdown, your lists"],["One touch","Their phone buzzes"]]),
 "tr":(["Elle çizilmiş","emojilerle sohbet."],[["Ruh hali","24 saat görünür"],["Günde bir soru","Bir geri sayım, listelerin"],["Tek dokunuş","Telefonu titrer"]]),
 "es":(["Chatea con","emoji dibujados a mano."],[["Su ánimo","Visible durante 24 horas"],["Una pregunta al día","Una cuenta atrás, tus listas"],["Un toque","Su teléfono vibra"]])})
# 28 Dec
add("hauling-borders","2026-12-28","hauling-empire",["s5","s4","s1","s2","s3"],59.8,{
 "en":(["Cross borders,","go farther."],[["Neighboring countries","Then farther lanes"],["Truck stops running dry?","Fill them with your own idle tankers"],["Deliver the load","See your pay"]]),
 "tr":(["Sınırları geç,","daha uzağa git."],[["Komşu ülkeler","Sonra daha uzak hatlar"],["İstasyonun yakıtı mı azaldı?","Boştaki kendi tankerlerinle doldur"],["Yükü teslim et","Kazancını gör"]]),
 "es":(["Cruza fronteras,","llega más lejos."],[["Países vecinos","Luego rutas más lejanas"],["¿Se queda sin combustible una estación?","Llénala con tus cisternas libres"],["Entrega la carga","Mira tu pago"]])})
# 29 Dec
add("poleris-voice","2026-12-29","poleris",["s5","s1","s4","s6","s3"],51.1,{
 "en":(["Affirmations in","your own voice."],[["Your own voice","Recordings stay on your device"],["Your ritual as a widget","Today's affirmation at a glance"],["9:16 lock screen wallpapers","Your words, always in sight"]]),
 "tr":(["Olumlamalar","kendi sesinle."],[["Kendi sesin","Kayıtlar cihazında kalır"],["Ritüelin bir widget olarak","Bugünün olumlaması tek bakışta"],["9:16 kilit ekranı duvar kağıtları","Sözlerin hep gözünün önünde"]]),
 "es":(["Afirmaciones con","tu propia voz."],[["Tu propia voz","Las grabaciones se quedan en tu dispositivo"],["Tu ritual como widget","La afirmación de hoy de un vistazo"],["Fondos de pantalla de bloqueo 9:16","Tus palabras, siempre a la vista"]]),
 "fr":(["Des affirmations","avec ta propre voix."],[["Ta propre voix","Les enregistrements restent sur ton appareil"],["Ton rituel en widget","L'affirmation du jour d'un coup d'œil"],["Fonds d'écran de verrouillage 9:16","Tes mots, toujours sous les yeux"]]),
 "pt":(["Afirmações com","a sua própria voz."],[["Sua própria voz","As gravações ficam no seu dispositivo"],["Seu ritual como widget","A afirmação de hoje num relance"],["Papéis de parede 9:16 para a tela de bloqueio","Suas palavras, sempre à vista"]])})
# 30 Dec
add("dropolis-yourway","2026-12-30","dropolis",["s4","s3","s2","s1","s6"],74.9,{
 "en":(["Build your city","your way."],[["Pack orders","Deliver fast"],["A clearer start","Skip the tour any time"],["Grow a small town","Into a city on Mars"]]),
 "tr":(["Şehrini","kendi yolunla kur."],[["Siparişleri paketle","Hızlı teslim et"],["Daha net bir başlangıç","Turu istediğin an atla"],["Küçük bir kasabayı büyüt","Mars'ta bir şehre dönüştür"]]),
 "es":(["Construye tu ciudad","a tu manera."],[["Empaqueta pedidos","Entrega rápido"],["Un comienzo más claro","Omite el tutorial cuando quieras"],["Haz crecer un pueblo","Hasta una ciudad en Marte"]])})
# 31 Dec
add("poleris-board2027","2026-12-31","poleris",["s8","s2","s6","s1","s7"],55.5,{
 "en":(["Build your","2027 board."],[["Six frames, one card","Your 2027 vision board"],["Share it","As a card to share"],["Affirmations in your own voice","Recordings stay on your device"]]),
 "tr":(["2027 panonu","kur."],[["Altı kare, tek kart","2027 vizyon panon"],["Paylaş","Paylaşılabilir bir kart olarak"],["Kendi sesinle olumlamalar","Kayıtlar cihazında kalır"]]),
 "es":(["Crea tu","tablero 2027."],[["Seis marcos, una tarjeta","Tu tablero de visión 2027"],["Compártelo","Como tarjeta para compartir"],["Afirmaciones con tu propia voz","Las grabaciones se quedan en tu dispositivo"]]),
 "fr":(["Crée ton","tableau 2027."],[["Six cadres, une carte","Ton tableau de vision 2027"],["Partage-le","En carte à partager"],["Des affirmations avec ta propre voix","Les enregistrements restent sur ton appareil"]]),
 "pt":(["Monte seu","quadro 2027."],[["Seis molduras, um cartão","Seu quadro de visão 2027"],["Compartilhe","Como cartão para compartilhar"],["Afirmações com a sua própria voz","As gravações ficam no seu dispositivo"]])})
# 1 Jan
add("hauling-startsmall","2027-01-01","hauling-empire",["s4","s1","s3","s7","s5"],61.0,{
 "en":(["Start small,","close to home."],[["Start small","The map opens as you grow"],["Deliver the load","See your pay"],["Manage a large fleet","When you are ready"]]),
 "tr":(["Küçük başla,","evine yakın."],[["Küçük başla","Harita büyüdükçe açılır"],["Yükü teslim et","Kazancını gör"],["Büyük filoyu yönet","Hazır olduğunda"]]),
 "es":(["Empieza pequeño,","cerca de casa."],[["Empieza pequeño","El mapa se abre a medida que creces"],["Entrega la carga","Mira tu pago"],["Gestiona una flota grande","Cuando estés listo"]])})
# 2 Jan
add("dovelet-photos","2027-01-02","dovelet",["s1","s3","s2","s5","s4"],64.2,{
 "en":(["Your shared photos,","on both widgets."],[["Photo widget","The newest of your shared photos"],["Distance and weather","Only if you both turn it on"],["No live location","Only your city"]]),
 "tr":(["Fotoğraflarınız","iki widget'ta."],[["Fotoğraf widget'ı","Paylaştığınız fotoğrafların en yenisi"],["Mesafe ve hava durumu","Yalnızca ikiniz de açarsanız"],["Canlı konum yok","Sadece şehrin"]]),
 "es":(["Las fotos de los dos,","en ambos widgets."],[["Widget de fotos","La más nueva de sus fotos compartidas"],["Distancia y clima","Únicamente si ambos lo activan"],["Sin ubicación en vivo","Únicamente tu ciudad"]])})
# 3 Jan
add("promovote-duel","2027-01-03","promovote",["s2","s3","s4","s1"],56.3,{
 "en":(["Two promos.","One pick."],[["Play the Duel","Two promos side by side, pick the one that blows up first"],["Follow creators","Save promos and share them"],["Fair by design","Paying never buys a spot on the charts"]]),
 "tr":(["İki tanıtım.","Tek seçim."],[["Düello'yu oyna","İki tanıtım yan yana, önce patlayacak olanı seç"],["Üreticileri takip et","Tanıtımları kaydet ve paylaş"],["Baştan adil","Parayla listede yer alınmaz"]]),
 "es":(["Dos promos.","Una elección."],[["Juega el Duelo","Dos promos lado a lado, elige la que explota primero"],["Sigue a creadores","Guarda promos y compártelas"],["Justo por diseño","Pagar nunca compra un lugar en las listas"]])})
# fix of 19 Dec: use the fleet screen that matches the notes
add("hauling-2510","2026-12-19","hauling-empire",["s3","s1","s7","s2","s4"],65.41,{
 "en":(["New in","2.5.10"],[["Big fleets, grouped by type","See what is on the road, idle or in the shop"],["Find vehicles fast","Search by plate, or open all idle vehicles on one page"],["Truck stops running dry?","Fill them with your own idle tankers"]]),
 "tr":(["2.5.10'da","yenilikler"],[["Büyük filolar, türe göre gruplu","Yolda, boşta ya da serviste olanları gör"],["Araçları hızlı bul","Plakayla ara, ya da boştaki tüm araçları tek sayfada aç"],["İstasyonun yakıtı mı azaldı?","Boştaki kendi tankerlerinle doldur"]]),
 "es":(["Novedad en","2.5.10"],[["Flotas grandes, por tipo","Mira qué está en ruta, libre o en el taller"],["Encuentra vehículos rápido","Busca por matrícula o abre todos los libres en una página"],["¿Se queda sin combustible una estación?","Llénala con tus cisternas libres"]])})

if __name__ == "__main__":
    work = sys.argv[1]; pathlib.Path(work).mkdir(parents=True, exist_ok=True)
    manifest = []
    for vid,(date,app,slides,hz,langs,mode) in V.items():
        for lang,(intro,notes) in langs.items():
            p = pm.project_for(app, work, vid, lang)
            cfg = dict(B.APPS[app]); cfg.update(dict(intro=intro, intro_acc=1, slides=slides, notes=[tuple(n) for n in notes], name=pm.NAME[app], lang=lang, store=pm.STORE[app][lang], mode=mode))
            cfg.pop("caps", None)
            B.APPS[f"{vid}.{lang}"] = cfg
            B.build(str(p), f"{vid}.{lang}")
            search = (p12.SEARCH_PLAY if app == "dropolis" else pm.SEARCH)[lang].format(n=pm.NAME[app])
            cap = " ".join(intro) + " " + " ".join(n[0].rstrip(".") + "." for n in notes) + " " + search
            manifest.append(dict(vid=vid,lang=lang,date=date,app=app,dir=str(p),hz=hz,caption=cap,tags=p12.TAGS[app]))
    json.dump(manifest, open(pathlib.Path(work)/"manifest.json","w"), indent=1, ensure_ascii=False)
    print(len(manifest), "projects")
