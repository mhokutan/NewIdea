#!/usr/bin/env python3
"""Calendar 12-21 Dec 2026 (owner yes in chat 2026-12-09): new videos only, EN TR ES (+FR PT for Poleris).
Sentences come from live store texts (App Store notes, Play notes, store descriptions). no voice assistant lines, no links, no H58 words, no dashes as punctuation."""
import sys, json, pathlib, importlib.util
spec = importlib.util.spec_from_file_location("pm", pathlib.Path(__file__).parent / "plan_multi.py")
pm = importlib.util.module_from_spec(spec); spec.loader.exec_module(pm)
pm.V.clear()
APPSTORE = {"hauling-empire":{"en":"Truck Tycoon on the App Store","tr":"App Store'da Truck Tycoon","es":"Truck Tycoon en la App Store"}}
PLAY = {"hauling-empire":{"en":"Truck Tycoon on Google Play","tr":"Google Play'de Truck Tycoon","es":"Truck Tycoon en Google Play"}}
pm.STORE["dropolis"] = {"en":"Delivery City, now on Google Play","tr":"Google Play'de Teslimat Şehri","es":"Ciudad de entregas, en Google Play"}
pm.NAME["dropolis"] = "Dropolis"
SEARCH_PLAY = {"en":"Search {n} on Google Play.","tr":"Google Play'de {n} ara.","es":"Busca {n} en Google Play."}
TAGS = {"hauling-empire":"#HaulingEmpire #TruckTycoon","dovelet":"#Dovelet #CouplesApp","dropolis":"#Dropolis #CityBuilder","poleris":"#Poleris #Manifestation"}
PLAYONLY = set()
STOREOVR = {}

def add(vid, date, app, slides, hz, langs, play=False):
    pm.add(vid, date, app, slides, hz, {l: dict(intro=v[0], notes=v[1], cap="", tags=TAGS[app]) for l, v in langs.items()})
    if play: PLAYONLY.add(vid)

# 13 Dec
add("hauling-tickets","2026-12-13","hauling-empire",["s5","s6","s4","s1","s7"],55,{
 "en":(["Tickets for","every truck."],[["Trucks at the port","Board with their ticket"],["Buy tickets for all","A new button"],["First sea delivery","The card says why a trip cannot start"]]),
 "tr":(["Her kamyon için","bilet."],[["Limandaki kamyonlar","Biletleriyle biner"],["Hepsine bilet al","Yeni bir düğme"],["İlk deniz teslimatı","Kart yolculuğun neden başlamadığını söyler"]]),
 "es":(["Billetes para","cada camión."],[["Camiones en el puerto","Embarcan con su billete"],["Comprar billetes para todos","Un botón nuevo"],["Primera entrega marítima","La tarjeta dice por qué no puede empezar"]])}, play=True)
add("dovelet-notescreen","2026-12-13","dovelet",["s1","s2","s5","s3","s4"],61.74,{
 "en":(["Which note is","on their screen?"],[["Right now","See which note is on their home screen"],["A clearer main screen","In three parts"],["Their latest note","And their mood"]]),
 "tr":(["Ekranında hangi","not var?"],[["Şu anda","Ana ekranında hangi not var gör"],["Daha net ana ekran","Üç bölümlü"],["Son notu","Ve ruh hali"]]),
 "es":(["¿Qué nota hay","en su pantalla?"],[["Ahora mismo","Mira qué nota está en su pantalla de inicio"],["Una pantalla principal más clara","En tres partes"],["Su última nota","Y su ánimo"]])})
# 14 Dec
add("hauling-paint","2026-12-14","hauling-empire",["s8","s7","s3","s1","s2"],65.41,{
 "en":(["Paint your","trucks."],[["Premium paints and vehicle looks","Cosmetic only"],["Never faster","Never paying more"],["Optional purchase","The Sundance Longhood, 8 paints"]]),
 "tr":(["Kamyonlarını","boya."],[["Premium boyalar ve araç görünümleri","Sadece görsel"],["Asla daha hızlı değil","Asla daha fazla kazandırmaz"],["İsteğe bağlı satın alma","Sundance Longhood, 8 boya"]]),
 "es":(["Pinta tus","camiones."],[["Pinturas premium y looks","Únicamente cosméticos"],["Nunca más rápido","Nunca pagan más"],["Compra opcional","El Sundance Longhood, 8 pinturas"]])})
# 15 Dec
add("dropolis-handrobot","2026-12-15","dropolis",["s1","s4","s3","s2","s5"],69.3,{
 "en":(["By hand,","or robots."],[["Pack orders by hand","Or let robots do it"],["Send couriers","Bike and scooter couriers before the food gets cold"],["VIP orders and lunch rushes","Keep every day different"]]),
 "tr":(["Elle ya da","robotlarla."],[["Siparişleri elle paketle","Ya da robotlara bırak"],["Kuryeleri gönder","Yemek soğumadan bisiklet ve scooter kuryeleri"],["VIP siparişler ve öğle yoğunluğu","Her günü farklı kılar"]]),
 "es":(["A mano","o con robots."],[["Empaqueta pedidos a mano","O deja que lo hagan los robots"],["Envía repartidores","En bici y scooter antes de que se enfríe la comida"],["Pedidos VIP y horas punta","Cada día es distinto"]])})
# 16 Dec
add("poleris-week","2026-12-16","poleris",["s3","s1","s4","s2","s5"],51.91,{
 "en":(["Your week,","a calm recap."],[["Your week","A calm recap of your rituals, streak and mood"],["Today shows your intention","With three steps"],["Gentle reminders","Only if you want them"]]),
 "tr":(["Haftan,","sakin bir özet."],[["Haftan","Ritüel, seri ve ruh halinin sakin özeti"],["Bugün niyetini gösterir","Üç adımda"],["Nazik hatırlatıcılar","Yalnızca istersen"]]),
 "es":(["Tu semana,","un resumen tranquilo."],[["Tu semana","Un resumen tranquilo de rituales, racha y ánimo"],["Hoy muestra tu intención","En tres pasos"],["Recordatorios suaves","Cuando tú quieras"]]),
 "fr":(["Ta semaine,","un récap tranquille."],[["Ta semaine","Un récap tranquille de tes rituels, de ta série et de ton humeur"],["Aujourd'hui montre ton intention","En trois étapes"],["Rappels doux","Seulement si tu veux"]]),
 "pt":(["Sua semana,","um resumo tranquilo."],[["Sua semana","Um resumo tranquilo dos rituais, da sequência e do humor"],["Hoje mostra sua intenção","Em três passos"],["Lembretes gentis","Só se você quiser"]])})
# 17 Dec
add("dropolis-goals","2026-12-17","dropolis",["s2","s1","s4","s3","s5"],58.27,{
 "en":(["Goals tell you","what to build."],[["Goals tell you","What to build next"],["A clearer start","A welcome line, skip the tour any time"],["Shorter waits","Your first Finish now is free"]]),
 "tr":(["Hedefler neyi","kuracağını söyler."],[["Hedefler söyler","Sıradaki yapıyı"],["Daha net başlangıç","Karşılama satırı, turu istediğin an atla"],["Daha kısa beklemeler","İlk Hemen bitir ücretsiz"]]),
 "es":(["Las metas dicen","qué construir."],[["Las metas te dicen","Qué construir a continuación"],["Un comienzo más claro","Línea de bienvenida, omite el tutorial cuando quieras"],["Esperas más cortas","Tu primer Terminar ya es gratis"]])})
# 18 Dec
add("hauling-firstsea","2026-12-18","hauling-empire",["s5","s6","s4","s7","s1"],73.42,{
 "en":(["First sea","delivery."],[["Where the truck is","On the trip"],["Time left","And what is next"],["Cannot start?","The card says why"]]),
 "tr":(["İlk deniz","teslimatı."],[["Kamyonun yeri","Yolculukta"],["Kalan süre","Ve sırada ne var"],["Başlayamıyor mu?","Kart nedenini söyler"]]),
 "es":(["Primera entrega","marítima."],[["Dónde está el camión","En el viaje"],["Tiempo restante","Y qué viene después"],["¿No puede empezar?","La tarjeta dice por qué"]])}, play=True)
add("poleris-reminders","2026-12-18","poleris",["s1","s3","s4","s2","s6"],55,{
 "en":(["Gentle reminders,","only if you want."],[["Gentle reminders","For each step"],["Only if you want them","You choose"],["Today shows three steps","Morning 3, afternoon 6, evening 9"]]),
 "tr":(["Nazik hatırlatıcılar,","yalnızca istersen."],[["Nazik hatırlatıcılar","Her adım için"],["Yalnızca istersen","Sen seçersin"],["Bugün üç adım gösterir","Sabah 3, öğleden sonra 6, akşam 9"]]),
 "es":(["Recordatorios suaves,","cuando tú quieras."],[["Recordatorios suaves","Para cada paso"],["Cuando tú quieras","Tú decides"],["Hoy muestra tres pasos","Mañana 3, tarde 6, noche 9"]]),
 "fr":(["Rappels doux,","seulement si tu veux."],[["Rappels doux","Pour chaque étape"],["Seulement si tu veux","C'est toi qui choisis"],["Aujourd'hui montre trois étapes","Matin 3, après-midi 6, soir 9"]]),
 "pt":(["Lembretes gentis,","só se você quiser."],[["Lembretes gentis","Para cada passo"],["Só se você quiser","Você escolhe"],["Hoje mostra três passos","Manhã 3, tarde 6, noite 9"]])})
# 19 Dec
add("dovelet-preview","2026-12-19","dovelet",["s1","s2","s3","s5","s4"],69.3,{
 "en":(["A preview","for two."],[["While you wait","A preview for two"],["A sign","When your link is opened"],["Your invite code","Stays the same after you close the app"]]),
 "tr":(["İkiniz için","bir önizleme."],[["Beklerken","İkiniz için bir önizleme"],["Bir işaret","Bağlantın açıldığında"],["Davet kodun","Uygulamayı kapatınca da aynı kalır"]]),
 "es":(["Una vista previa","para dos."],[["Mientras esperas","Una vista previa para dos"],["Una señal","Cuando se abre tu enlace"],["Tu código de invitación","Sigue igual al cerrar la app"]])})
add("dropolis-power","2026-12-19","dropolis",["s2","s1","s3","s4","s5"],77.78,{
 "en":(["Every building","needs power."],[["Keep the lights on","Every building needs power"],["Power plants and solar farms","Open them in your city"],["Restaurants and parcel shops","Open those too"]]),
 "tr":(["Her binanın","elektriğe ihtiyacı var."],[["Işıkları açık tut","Her binanın elektriğe ihtiyacı var"],["Enerji santralleri ve güneş çiftlikleri","Şehrinde aç"],["Restoranlar ve kargo dükkanları","Onları da aç"]]),
 "es":(["Cada edificio","necesita energía."],[["Mantén las luces encendidas","Cada edificio necesita energía"],["Centrales eléctricas y granjas solares","Ábrelas en tu ciudad"],["Restaurantes y tiendas de paquetes","Ábrelas también"]])})
# 20 Dec
add("poleris-lockscreen","2026-12-20","poleris",["s6","s4","s1","s3","s2"],65.41,{
 "en":(["Your ritual on","the Lock Screen."],[["See your ritual","On the Lock Screen while you do it"],["A Lock Screen ring","New in 2.8.0"],["A Control Center button","And new widgets"]]),
 "tr":(["Ritüelin Kilit","Ekranında."],[["Ritüelini gör","Yaparken Kilit Ekranında"],["Kilit Ekranı halkası","2.8.0'da yeni"],["Denetim Merkezi düğmesi","Ve yeni widget'lar"]]),
 "es":(["Tu ritual en la","pantalla de bloqueo."],[["Mira tu ritual","En la pantalla de bloqueo mientras lo haces"],["Un anillo en la pantalla de bloqueo","Novedad de 2.8.0"],["Un botón del Centro de control","Y widgets nuevos"]]),
 "fr":(["Ton rituel sur","l'écran verrouillé."],[["Vois ton rituel","Sur l'écran verrouillé pendant que tu le fais"],["Un anneau sur l'écran verrouillé","Nouveau dans 2.8.0"],["Un bouton du Centre de contrôle","Et de nouveaux widgets"]]),
 "pt":(["Seu ritual na","tela de bloqueio."],[["Veja seu ritual","Na tela de bloqueio enquanto você o faz"],["Um anel na tela de bloqueio","Novidade da 2.8.0"],["Um botão da Central de Controle","E novos widgets"]])})
add("hauling-holding","2026-12-20","hauling-empire",["s7","s8","s3","s6","s1"],58.27,{
 "en":(["One cap for","management costs."],[["Holding management cost","Now under the same cap as admin costs"],["At most 30%","Of your freight and warehouse income"],["Holding group share","Has its own line in Finance"]]),
 "tr":(["Yönetim maliyeti","için tek tavan."],[["Holding yönetim maliyeti","Artık idari giderlerle aynı tavanda"],["En fazla yüzde 30","Navlun ve depo gelirinin"],["Holding grup payı","Finans'ta kendi satırında"]]),
 "es":(["Un único tope para","costes de gestión."],[["Coste de gestión del Holding","Ahora bajo el mismo tope que los gastos de administración"],["Como máximo el 30 %","De tus ingresos de carga y almacén"],["Parte del grupo Holding","Tiene su propia línea en Finanzas"]])})
# 21 Dec
add("dovelet-notehome","2026-12-21","dovelet",["s1","s5","s2","s3","s4"],73.42,{
 "en":(["Their note on","your home screen."],[["Their latest note or emoji","On your home screen"],["Their mood","And your days together"],["Your heart flower","On the widget too"]]),
 "tr":(["Notu ana","ekranında."],[["Son notu ya da emojisi","Ana ekranında"],["Ruh hali","Ve birlikte geçen günler"],["Kalp çiçeğin","Widget'ta da"]]),
 "es":(["Su nota en tu","pantalla de inicio."],[["Su última nota o emoji","En tu pantalla de inicio"],["Su ánimo","Y vuestros días juntos"],["Tu flor del corazón","También en el widget"]])})
add("poleris-newyear2","2026-12-21","poleris",["s2","s1","s3","s6","s5"],61.74,{
 "en":(["Start 2027 with","one intention."],[["New Year intentions","A 7-day journey"],["Today shows your intention","With three steps"],["Your week","A calm recap"]]),
 "tr":(["2027'ye tek bir","niyetle başla."],[["Yeni Yıl niyetleri","7 günlük bir yolculuk"],["Bugün niyetini gösterir","Üç adımda"],["Haftan","Sakin bir özet"]]),
 "es":(["Empieza 2027 con","una intención."],[["Intenciones de Año Nuevo","Un viaje de 7 días"],["Hoy muestra tu intención","En tres pasos"],["Tu semana","Un resumen tranquilo"]]),
 "fr":(["Commence 2027 avec","une intention."],[["Intentions du Nouvel An","Un parcours de 7 jours"],["Aujourd'hui montre ton intention","En trois étapes"],["Ta semaine","Un récap tranquille"]]),
 "pt":(["Comece 2027 com","uma intenção."],[["Intenções de Ano Novo","Uma jornada de 7 dias"],["Hoje mostra sua intenção","Em três passos"],["Sua semana","Um resumo tranquilo"]])})

if __name__ == "__main__":
    work = sys.argv[1]; pathlib.Path(work).mkdir(parents=True, exist_ok=True)
    manifest = []
    for vid,(date,app,slides,hz,langs) in pm.V.items():
        for lang,c in langs.items():
            p = pm.project_for(app, work, vid, lang)
            cfg = dict(pm.B.APPS[app]); cfg.update(dict(intro=c["intro"], intro_acc=1, slides=slides, notes=[tuple(n) for n in c["notes"]], name=pm.NAME[app], lang=lang))
            cfg["store"] = (PLAY if vid in PLAYONLY else APPSTORE)[app][lang] if app == "hauling-empire" else pm.STORE[app][lang]
            cfg.pop("caps", None)
            pm.B.APPS[f"{vid}.{lang}"] = cfg
            pm.B.build(str(p), f"{vid}.{lang}")
            play = vid in PLAYONLY or app == "dropolis"
            search = SEARCH_PLAY[lang].format(n=pm.NAME[app]) if play and lang in SEARCH_PLAY else pm.SEARCH[lang].format(n=pm.NAME[app])
            cap = " ".join(c["intro"]) + " " + " ".join(n[0].rstrip(".") + "." for n in c["notes"]) + " " + search
            manifest.append(dict(vid=vid,lang=lang,date=date,app=app,dir=str(p),hz=hz,caption=cap,tags=c["tags"]))
    json.dump(manifest, open(pathlib.Path(work)/"manifest.json","w"), indent=1, ensure_ascii=False)
    print(len(manifest), "projects")
