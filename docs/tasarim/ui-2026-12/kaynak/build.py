#!/usr/bin/env python3
"""Builds the standalone HTML screens of this design study. Sample screens only, no app code.

Run:  FONT_DIR=/path/to/node_modules/@expo-google-fonts/instrument-sans python3 -I build.py
Outputs ../ekranlar/*.html (proposal) and ../bugun/*.html (today's screens, drawn from code).
Every file is self contained: fonts and video frames are data URIs, no external requests.
"""
import base64, json, os, pathlib, re, sys

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent
FONT_DIR = pathlib.Path(os.environ.get('FONT_DIR') or HERE.parents[3] / 'apps/mobile/node_modules/@expo-google-fonts/instrument-sans')
if not FONT_DIR.exists():
    sys.exit('Set FONT_DIR to .../node_modules/@expo-google-fonts/instrument-sans')


def b64(p):
    return base64.b64encode(pathlib.Path(p).read_bytes()).decode()


def img(name):
    return 'data:image/jpeg;base64,' + b64(HERE / 'kare' / (name + '.jpg'))


FONTS = ''.join(
    "@font-face{font-family:IS;font-weight:%d;src:url(data:font/ttf;base64,%s) format('truetype')}" % (w, b64(FONT_DIR / d / f))
    for w, d, f in ((400, '400Regular', 'InstrumentSans_400Regular.ttf'), (600, '600SemiBold', 'InstrumentSans_600SemiBold.ttf'), (700, '700Bold', 'InstrumentSans_700Bold.ttf')))

# ---------------------------------------------------------------- icons (inline SVG)
def svg(body, size=22, vb='0 0 24 24', extra=''):
    return f'<svg width="{size}" height="{size}" viewBox="{vb}" aria-hidden="true" {extra}>{body}</svg>'


def stroke(d, size=22, w=2):
    return svg(f'<path d="{d}" fill="none" stroke="currentColor" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>', size)


def chevrons(size=28, c1='currentColor', c2='currentColor', cls=''):
    # The app icon: two sharp, mitered chevrons.
    return (f'<svg class="chev {cls}" width="{size}" height="{size}" viewBox="0 0 64 64" aria-hidden="true">'
            f'<path class="c1" d="M8 33 32 9 56 33" fill="none" stroke="{c1}" stroke-width="10" stroke-linejoin="miter"/>'
            f'<path class="c2" d="M8 56 32 32 56 56" fill="none" stroke="{c2}" stroke-width="10" stroke-linejoin="miter"/></svg>')


def chevdown(size=28, c='currentColor', cls=''):
    return (f'<svg class="chev {cls}" width="{size}" height="{size}" viewBox="0 0 64 64" aria-hidden="true">'
            f'<path d="M8 8 32 32 56 8M8 31 32 55 56 31" fill="none" stroke="{c}" stroke-width="10" stroke-linejoin="miter"/></svg>')


I = {
    'save': stroke('M6 3h12v18l-6-4.5L6 21z'),
    'share': stroke('M14 5l6 6-6 6M20 11h-7c-5 0-8 3-9 8'),
    'more': svg('<g fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g>'),
    'sound': stroke('M4 9h4l5-4v14l-5-4H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11'),
    'down': stroke('M6 9l6 6 6-6', 16, 2.4),
    'x': stroke('M6 6l12 12M18 6L6 18'),
    'arrow': stroke('M4 12h15M13 6l6 6-6 6', 20, 2.4),
    'bell': stroke('M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4'),
    'check': stroke('M5 12.5l4.5 4.5L19 7', 16, 3),
    'back': stroke('M15 5l-7 7 7 7'),
    'out': stroke('M8 16l8-8M9 8h7v7', 16),
    'feed': svg('<rect x="3" y="4" width="18" height="16" rx="3" fill="currentColor"/><path d="M10 8.5l6 3.5-6 3.5z" fill="#0B1B3A"/>'),
    'feed_o': stroke('M4 6h16v12H4zM10 9l5 3-5 3z'),
    'explore': stroke('M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20'),
    'chain': stroke('M10 14a4 4 0 0 1 0-6l2-2a4 4 0 0 1 6 6l-1.5 1.5M14 10a4 4 0 0 1 0 6l-2 2a4 4 0 0 1-6-6l1.5-1.5'),
    'me': stroke('M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 8a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM6.5 18.5c1.5-2.5 3.5-3.5 5.5-3.5s4 1 5.5 3.5'),
}

# ---------------------------------------------------------------- strings
# en, tr, de. Reused app strings are taken from apps/mobile/src/lib/i18n.ts; the rest are new (proposal) texts.
S = {
    'time': ('9:41', '9:41', '9:41'),
    'drop': ("Today's Drop", 'Günün seçkisi', 'Drop von heute'),
    'duel': ('Duel', 'Düello', 'Duell'),
    'of7': ('1 / 7', '1 / 7', '1 / 7'),
    'of7_2': ('1 of 7 called', '7 tahminden 1 tanesi', '1 von 7 getippt'),
    'sound': ('Sound', 'Ses', 'Ton'),
    'save': ('Save', 'Kaydet', 'Merken'),
    'share': ('Share', 'Paylaş', 'Teilen'),
    'more': ('More', 'Daha fazla', 'Mehr'),
    'follow': ('Follow', 'Takip et', 'Folgen'),
    'founder': ('Made by the PromoVote founder', 'PromoVote kurucusunun yapımı', 'Gemacht vom PromoVote-Gründer'),
    'ask': ('Will it blow up?', 'Tutacak mı?', 'Wird das was?'),
    'wait': ('Result in 7 days at the earliest', 'Sonuç en erken 7 gün sonra', 'Ergebnis frühestens in 7 Tagen'),
    'safe': ('A wrong call costs no points', 'Yanlış tahmin puan düşürmez', 'Falsche Tipps kosten nichts'),
    'no': ('Not for me', 'Bana göre değil', 'Nicht meins'),
    'yes': ('Will blow up', 'Patlayacak', 'Wird explodieren'),
    'tab_feed': ('Feed', 'Akış', 'Feed'),
    'tab_explore': ('Explore', 'Keşfet', 'Entdecken'),
    'tab_chain': ('Chain', 'Zincir', 'Kette'),
    'tab_me': ('Profile', 'Profil', 'Profil'),
    'saved_t': ('Call saved', 'Tahminin kaydedildi', 'Tipp gespeichert'),
    'rank': ('You are scout #4 on this promo.', 'Bu tanıtımda 4. kaşifsin.', 'Du bist Scout Nr. 4 bei dieser Promo.'),
    'today': ('Today', 'Bugün', 'Heute'),
    'd_early': ('Dec 28', '28 Ara', '28. Dez.'),
    'd_late': ('Jan 11', '11 Oca', '11. Jan.'),
    'early': ('at the earliest', 'en erken', 'frühestens'),
    'late': ('at the latest', 'en geç', 'spätestens'),
    'range': ('Opens Dec 28 at the earliest, Jan 11 at the latest.', 'En erken 28 Aralık, en geç 11 Ocak açılır.', 'Öffnet frühestens am 28. Dez., spätestens am 11. Jan.'),
    'split': ('The crowd split shows from 5 calls.', 'Çoğunluğun tahmini 5 tahminden sonra görünür.', 'Die Verteilung erscheint ab 5 Tipps.'),
    'next': ('Next promo', 'Sonraki tanıtım', 'Nächste Promo'),
    'close': ('Close', 'Kapat', 'Schließen'),
    'open_t': ('Your ticket opened', 'Biletin açıldı', 'Dein Ticket ist offen'),
    'called_on': ('You called it on Dec 14', '14 Aralık’ta tahmin ettin', 'Getippt am 14. Dez.'),
    'stamp': ('RIGHT CALL', 'TUTTU', 'TREFFER'),
    'you_said': ('You said: Will blow up', 'Sen dedin: Patlayacak', 'Dein Tipp: Wird explodieren'),
    'points': ('points', 'puan', 'Punkte'),
    'mult': ('You were scout #4. A right call is 10 points, very early ones get 20 or 30.', '4. kaşiftin. Doğru tahmin 10 puan, çok erken olanlar 20 ya da 30 alır.', 'Du warst Scout Nr. 4. Ein Treffer bringt 10 Punkte, sehr frühe 20 oder 30.'),
    'score': ('Scout Score', 'Kaşif Puanı', 'Scout Score'),
    'level1': ('Level 1', 'Seviye 1', 'Level 1'),
    'from_to': ('0 → 10', '0 → 10', '0 → 10'),
    'share_t': ('Share my ticket', 'Biletimi paylaş', 'Mein Ticket teilen'),
    'see': ('See my results', 'Sonuçlarımı gör', 'Meine Ergebnisse ansehen'),
    'scout': ('Scout', 'Kaşif', 'Scout'),
    'activity': ('Activity', 'Bildirimler', 'Aktivität'),
    'settings': ('Settings', 'Ayarlar', 'Einstellungen'),
    'to_next': ('15 points to level 2', 'Seviye 2 için 15 puan kaldı', '15 Punkte bis Level 2'),
    'to_next0': ('25 points to level 2', 'Seviye 2 için 25 puan kaldı', '25 Punkte bis Level 2'),
    'void_stamp': ('NOT COUNTED', 'SAYILMADI', 'NICHT GEWERTET'),
    'miss_stamp': ('NOT THIS TIME', 'BU SEFER DEĞİL', 'DIESMAL NICHT'),
    'nolose': ('No points lost', 'Puan kaybın yok', 'Keine Punkte verloren'),
    'void_why': ('Not enough scouts called this one within 21 days, so it was not scored. That is not on you.', '21 gün içinde yeterince kaşif tahmin yapmadı, bu yüzden puanlanmadı. Senlik bir şey yok.', 'In 21 Tagen haben nicht genug Scouts getippt, darum wurde nicht gewertet. Das liegt nicht an dir.'),
    'miss_why': ('The crowd saw it differently. Every scout misses some.', 'Çoğunluk farklı düşündü. Her kaşifin tutmayan tahmini olur.', 'Die Menge hat es anders gesehen. Jeder Scout liegt mal daneben.'),
    'same_score': ('unchanged', 'değişmedi', 'unverändert'),
    'again': ("Call today's drop", 'Günün seçkisinde tahmin yap', 'Heute neu tippen'),
    'on_void': ('You called it on Nov 30', '30 Kasım’da tahmin ettin', 'Getippt am 30. Nov.'),
    'first_t': ('Your first ticket goes here', 'İlk biletin burada duracak', 'Hier kommt dein erstes Ticket hin'),
    'first_p': ("Call one of today's 7 promos. Its result comes in 7 days at the earliest.", 'Bugünün 7 tanıtımından birine tahmin yap. Sonuç en erken 7 gün sonra gelir.', 'Tippe auf eine der 7 Promos von heute. Das Ergebnis kommt frühestens nach 7 Tagen.'),
    'go_drop': ("Go to today's drop", 'Günün seçkisine git', 'Zum Drop von heute'),
    'p4': ('New year. New plan. Simple pages.', 'Yeni yıl. Yeni plan. Sade sayfalar.', 'New year. New plan. Simple pages.'),
    'p5': ('First truck, first route', 'İlk çekici, ilk sefer', 'First truck, first route'),
    'short': ('Result Dec 28 at the earliest', 'Sonuç en erken 28 Aralık', 'Ergebnis frühestens 28. Dez.'),
    'note': ('Reputation only. No cash value.', 'Sadece itibar. Nakit değeri yok.', 'Nur Reputation. Kein Geldwert.'),
    'st_right': ('Right calls', 'Doğru tahmin', 'Richtige Tipps'),
    'st_early': ('Early hits', 'Erken isabet', 'Frühe Treffer'),
    'st_open': ('Waiting', 'Bekleyen', 'Offen'),
    'streak': ('1 week streak', '1 haftalık seri', '1 Woche Serie'),
    'streak_w': ('1 of 3 call days this week', 'Bu hafta 3 günün 1’i tamam', '1 von 3 Tipp-Tagen'),
    't_calls': ('Calls', 'Tahminler', 'Tipps'),
    't_saved': ('Saved', 'Kayıtlı', 'Gespeichert'),
    't_following': ('Following', 'Takip', 'Gefolgt'),
    't_gifts': ('Gifts', 'Hediyeler', 'Geschenke'),
    'h_open': ('Waiting tickets', 'Bekleyen biletler', 'Wartende Tickets'),
    'h_done': ('Opened today', 'Bugün açılan', 'Heute geöffnet'),
    'p1': ('Start small, grow your map', 'Küçük başla, haritanı büyüt', 'Start small, grow your map'),
    'p2': ('One intention, 21 days', 'Tek niyet, 21 gün', 'One intention, 21 days'),
    'p3': ('Undated planners for focus, budget and life', 'Odak, bütçe ve hayat için tarihsiz planlayıcılar', 'Undated planners for focus, budget and life'),
    'pd': ('One parcel shop. One day, Mars.', 'Tek bir kargo dükkanı. Bir gün, Mars.', 'One parcel shop. One day, Mars.'),
    'e1': ('Waiting · Dec 28 at the earliest', 'Bekliyor · en erken 28 Ara', 'Wartet · frühestens 28. Dez.'),
    'e2': ('Waiting · Dec 27 at the earliest', 'Bekliyor · en erken 27 Ara', 'Wartet · frühestens 27. Dez.'),
    'e3': ('Waiting · Dec 26 at the earliest', 'Bekliyor · en erken 26 Ara', 'Wartet · frühestens 26. Dez.'),
    'last': ('Last step', 'Son adım', 'Letzter Schritt'),
    'name_t': ('Put your name on the ticket', 'Biletine adını yaz', 'Dein Name aufs Ticket'),
    'name_p': ('Your call is kept on this phone. Add your birth date and you are a Scout.', 'Tahminin bu telefonda duruyor. Doğum tarihini ekle, Kaşif ol.', 'Dein Tipp liegt auf diesem Handy. Geburtsdatum dazu, und du bist Scout.'),
    'kept': ('Kept on this phone for now', 'Şimdilik bu telefonda duruyor', 'Vorerst auf diesem Handy'),
    'kept24': ('Save within 24 hours and it counts.', '24 saat içinde kaydet, sayılsın.', 'In 24 Stunden speichern, dann zählt er.'),
    'f_name': ('Display name', 'Görünen ad', 'Anzeigename'),
    'f_handle': ('Username', 'Kullanıcı adı', 'Benutzername'),
    'free': ('Free', 'Boşta', 'Frei'),
    'f_birth': ('Date of birth', 'Doğum tarihi', 'Geburtsdatum'),
    'pick': ('Choose a date', 'Tarih seç', 'Datum wählen'),
    'birth_note': ('18+. Only the year is kept, never shown.', '18 yaş ve üstü. Sadece yıl saklanır, gösterilmez.', 'Ab 18. Nur das Jahr wird gespeichert.'),
    'terms': ('I am 18 or older and accept the Terms and Community Guidelines.', '18 yaşında veya daha büyüğüm, Kullanım Şartları’nı ve Topluluk Kuralları’nı kabul ediyorum.', 'Ich bin 18 oder älter und akzeptiere die Nutzungsbedingungen und die Community-Richtlinien.'),
    'keep': ('Save my ticket', 'Biletimi kaydet', 'Ticket speichern'),
    'biz': ('Own a business? Open a Creator account', 'İşletmen mi var? Üretici hesabı aç', 'Eigene Firma? Creator-Konto öffnen'),
    'later': ('Not now', 'Şimdi değil', 'Nicht jetzt'),
    # title menu (labels: home_following, home_new, home_picks in i18n.ts; helper lines are new)
    'm_following': ('Following', 'Takip', 'Gefolgt'),
    'm_new': ('New', 'Yeni', 'Neu'),
    'm_picks': ('Team picks', 'Ekip seçimi', 'Team-Picks'),
    'h_drop_m': ('7 promos a day', 'Her gün 7 tanıtım', 'Jeden Tag 7 Promos'),
    'h_follow_m': ('New from who you follow', 'Takip ettiklerinden yeniler', 'Neues von deinen Gefolgten'),
    'h_follow_0': ('Nobody yet. Tap Follow on a promo.', 'Kimse yok. Tanıtımda Takip et’e dokun.', 'Noch niemand. Tippe auf Folgen.'),
    'h_new_m': ('Newest promos first', 'En yeni tanıtımlar en üstte', 'Die neuesten Promos zuerst'),
    'h_picks_m': ('Team choice, never paid', 'Ekibin seçimi, ücretli değil', 'Vom Team gewählt, nie bezahlt'),
    # sign up states (handle_taken from i18n.ts; under 18 follows the API message and onb_birth_note)
    'need_birth': ('Choose your date of birth to continue.', 'Devam etmek için doğum tarihini seç.', 'Wähle dein Geburtsdatum, um weiterzumachen.'),
    'need_terms': ('Tick this box to continue.', 'Devam etmek için bu kutuyu işaretle.', 'Setze diesen Haken, um weiterzumachen.'),
    'need_sum': ('Something is missing above.', 'Yukarıda eksik var.', 'Oben fehlt noch etwas.'),
    'taken': ('That username is taken. Try another.', 'Bu kullanıcı adı alınmış. Başka bir tane dene.', 'Dieser Benutzername ist vergeben. Probier einen anderen.'),
    'use_sugg': ('Use @deniz_7', '@deniz_7 adını kullan', '@deniz_7 nehmen'),
    'age_t': ('PromoVote is for people 18 and older.', 'PromoVote 18 yaş ve üstü içindir.', 'PromoVote ist ab 18.'),
    'age_p': ('No account was created and your email address was not kept.', 'Hesap açılmadı ve e-posta adresin saklanmadı.', 'Es wurde kein Konto erstellt und deine E-Mail-Adresse wurde nicht gespeichert.'),
    'ok_btn': ('OK', 'Tamam', 'OK'),
}
LANGS = ('en', 'tr', 'de')
DICT = {l: {k: v[i] for k, v in S.items()} for i, l in enumerate(LANGS)}


def t(k, tag='span', cls='', attrs=''):
    return f'<{tag} data-t="{k}"{f" class={chr(34)}{cls}{chr(34)}" if cls else ""} {attrs}>{S[k][1]}</{tag}>'


def scalable(css):
    """Text sizes and line heights follow --ts (the phone font size). Display sizes (28px and up) follow --tc,
    which stops at 1.3. Icons, gutters and boxes do not scale."""
    def block(b):
        body = b.group(0)
        size = re.search(r'font-size:(\d+)px', body)

        def f(m):
            n = int(size.group(1) if size else m.group(2))
            return f'{m.group(1)}:calc({m.group(2)}px*var({"--tc" if n >= 28 else "--ts"}))'
        return re.sub(r'(font-size|line-height):(\d+)px', f, body)
    css = re.sub(r'\{[^{}]*\}', block, css)
    # the system status bar and the tab bar labels do not grow without limit on real phones
    css = css.replace('font-weight:700;font-size:calc(16px*var(--ts))}', 'font-weight:700;font-size:16px}')
    css = css.replace('gap:3px;font-size:calc(12px*var(--ts))', 'gap:3px;font-size:calc(12px*var(--tc))')
    return css


# Large text reflow (html.big from 130%, html.huge at 200%) and the sheets.
LARGE = '''
:root{--ts:1;--tc:1}
body{font-size:calc(16px*var(--ts))}
.foot{flex:none;padding:8px 16px}
.foot .btn{width:100%;min-height:54px}
html.big .foot .btn{line-height:1.15;hyphens:auto;-webkit-hyphens:auto}
html.big .head{display:flex;flex-wrap:wrap;align-items:center;column-gap:8px;row-gap:2px}
html.big .head .row{display:contents}
html.big .head .pick{order:1;width:100%;line-height:1.15;font-size:calc(20px*var(--ts))}
html.big .head .sp{display:none}
html.big .railrow{order:2;flex:1;height:auto;min-width:0;gap:6px;white-space:nowrap}
html.big .duel{order:3;padding:0 2px}
html.big .head .iconbtn{order:4}
html.big .keys{flex-direction:column;gap:6px}
html.big .key{flex:none;width:100%;min-height:max(56px,calc(30px*var(--ts)));line-height:1.1;padding:4px 8px;margin-bottom:4px}
html.big .q{margin-bottom:6px}
html.big .scrim .who{flex-wrap:wrap;row-gap:4px}
html.big .scrim .who .n{flex-basis:calc(100% - 50px)}
html.big .side{flex-direction:row;top:6px}
html.big .scrim{padding:28px 12px 8px;background:linear-gradient(to top,rgba(5,12,30,.96) 0,rgba(5,12,30,.93) calc(100% - 28px),rgba(5,12,30,0) 100%)}
html.big .scrim h1{line-height:1.15}
html.huge .scrim .follow,html.huge .stub .q span,html.huge .stub .safe{display:none}
html.huge .keys{margin-top:0}
@media (max-height:700px){
html.big .scrim h1,html.big .scrim .who small,html.big .scrim .who img,html.big .scrim .follow,html.big .stub .q,html.big .stub .safe{display:none}
html.big .scrim{padding:0 8px 8px;background:none}
html.big .scrim .who .n{flex:0 1 auto;background:rgba(5,12,30,.94);border-radius:14px;padding:4px 12px}
html.big .stub{padding:2px 10px 6px}
html.big .perf{height:12px}
html.big .perf:before,html.big .perf:after{width:12px;height:12px}
html.big .perf:before{left:-6px}html.big .perf:after{right:-6px}
html.big .perf i{top:5px}
html.big .key{min-height:max(48px,calc(24px*var(--ts)));padding:2px 8px}
html.big .ticket{margin-bottom:4px}
html.huge .tabs{padding:4px 8px 6px}
}
@media (max-width:350px){html.big .key .chev{display:none}html.big .head .pick{font-size:calc(17px*var(--ts))}}
/* after the call */
html.big .peek{flex:0 0 120px;min-height:120px}
html.big .rise{width:64px;height:64px;margin-left:-32px;bottom:34px}
html.big .track,html.big .lab,html.big .range.mini{display:none}
html.big .range.full,html.big p.under{display:block}
html.big .slip h1{font-size:calc(24px*var(--tc));line-height:1.15;hyphens:auto;-webkit-hyphens:auto}
html.big .slip .top{flex-wrap:wrap;row-gap:2px;padding:12px 16px 2px}
html.big .slip .body{padding:2px 16px 14px}
html.big .slip .ok,html.big .slip .rank,html.big .range{line-height:1.25}
/* result */
html.big .top h1{line-height:1.15}
html.big .slip .art{flex:none;min-height:0;display:block;background:var(--surface)}
html.big .slip .art>img{position:static;display:block;height:200px}
html.big .cap{position:static;padding:8px 16px;background:none}
html.big .cap b{line-height:1.2}
html.big .stamp{top:100px;white-space:normal;width:max-content;max-width:calc(100% - 32px);text-align:center;font-size:calc(28px*var(--tc));padding:10px 12px}
html.big .stamp.plain{top:100px;font-size:calc(22px*var(--tc))}
html.big .gain{flex-wrap:wrap}
html.big .nolose,html.big .mult,html.big .why2{line-height:1.25}
/* profile */
html.big .who h1{line-height:1.2}
html.big .hero{flex-wrap:wrap;margin-top:16px}
html.big .hero .big{line-height:1.22}
html.big .hero .r{text-align:left}
html.big .stats{grid-template-columns:1fr}
html.big .stats div{display:flex;align-items:baseline;gap:12px;text-align:left;padding:6px 4px}
html.big .stats b{line-height:1.2;min-width:2ch}
html.big .stats span{line-height:1.25}
html.big .streak{flex-wrap:wrap}
html.big .seg{display:grid;grid-template-columns:1fr 1fr}
html.big .tk{flex-wrap:wrap}
html.big .tk img{align-self:stretch;width:48px;border-radius:16px 0 0 0}
html.big .tk .m{flex:1 1 calc(100% - 48px)}
html.big .tk b,html.big .tk small{line-height:1.25}
html.big .tk small{flex-wrap:wrap}
html.big .tk .st{width:100%;flex:none;flex-direction:row;gap:10px;padding:6px 10px;border-left:0;border-top:2px dashed #4A6AA5;border-radius:0 0 16px 16px}
html.big .tk.won .st,html.big .tk.void .st{border-radius:0 0 16px 16px;border-top-color:var(--ink)}
html.big .st b,html.big .st span{line-height:1.2}
/* sign up */
@media (max-width:350px){html.big .slip img+.m{border-left:0}html.big .scroll.form .slip img{display:none}html.big .foot .btn .arrow,html.big .foot .btn svg{display:none}}
html.big .lead,html.big .slip p,html.big .check,html.big .hint{line-height:1.25}
html.big h1{hyphens:auto;-webkit-hyphens:auto}
html.big .scroll.form>*{flex-shrink:0}
html.big .check span{min-width:0;overflow-wrap:anywhere;hyphens:auto;-webkit-hyphens:auto}
@media (max-width:350px){html.big .tabs a{font-size:calc(12px*1.1)}html.big .scroll.form h1{font-size:calc(25px*var(--tc));line-height:1.15}html.big .top h1{font-size:calc(22px*var(--tc))}html.huge .check{flex-wrap:wrap;gap:6px}html.huge .seg{grid-template-columns:1fr}}
html.big .slip b{flex-wrap:wrap;line-height:1.2}
html.big .in{flex-wrap:wrap;padding:4px 12px}
html.big .in input{flex:1 1 60%;min-height:calc(30px*var(--ts))}
html.big .top{flex-wrap:wrap}
'''

SHEET_CSS = '''
body.nofollow .has-f,body:not(.nofollow) .no-f{display:none!important}
.ov{position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;justify-content:flex-end;max-width:430px;margin:0 auto}
.ov[hidden]{display:none}
.ov .back{position:absolute;inset:0;width:100%;background:rgba(2,6,16,.72);cursor:default}
.panel{position:relative;background:var(--surface);border-radius:22px 22px 0 0;max-height:calc(100% - 47px);display:flex;flex-direction:column;padding:6px 8px 14px;box-shadow:0 -10px 30px rgba(0,0,0,.45)}
.ph{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-left:12px;flex:none}
.ph h2{font-size:15px;line-height:20px;color:var(--muted);min-width:0}
.ov .scroll{min-height:0;overflow-y:auto;padding:0;display:block;flex:0 1 auto}
.mrow{width:100%;min-height:64px;display:flex;align-items:center;gap:12px;text-align:left;padding:10px 12px;border-radius:14px}
.mrow:focus-visible{outline-offset:-3px}
.mrow[aria-current=true]{background:var(--surface2)}
.mrow .mk{width:22px;flex:none;display:grid;place-items:center;color:var(--y)}
.mrow .tx{flex:1;min-width:0}
.mrow b{display:block;font-size:17px;line-height:22px}
.mrow small{display:block;font-size:13px;line-height:18px;color:var(--text2)}
.mrow .pr{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:5px;font-size:13px;line-height:16px;font-weight:700}
.mrow .pr .rail{flex:none;width:58px;gap:2px}
.mrow .pr .rail i{height:6px;background:#0B1B3A}
.mrow .pr .rail i.f{background:var(--y)}
.mrow .pr .rail i.n{background:#fff}
html.big .mrow{flex-wrap:wrap;row-gap:4px}
html.big .mrow b,html.big .mrow small{line-height:1.2}
html.big .mrow .pr{flex-direction:row;align-items:center;gap:10px;width:100%;padding-left:34px;line-height:1.2}
.info{padding:0 12px}
.info p{font-size:15px;line-height:1.3;margin-bottom:8px}
.info p.t{font-weight:700;font-size:19px}
.info p.m{color:var(--muted)}
.info .follow{margin:2px 0 10px}
'''

BEHAVE = '''
var H=document.documentElement,P=document.querySelector('.phone'),ov=null,opener=null;
if(tx){H.style.setProperty('--ts',tx/100);H.style.setProperty('--tc',1.3);H.classList.add('big');if(tx==='200')H.classList.add('huge')}
function $(s){return document.querySelector(s)}
function openSheet(id,from,first){ov=$(id);opener=from;ov.hidden=false;[].forEach.call(P.children,function(c){if(c!==ov)c.inert=true});var f=ov.querySelector(first);if(f)f.focus()}
function closeSheet(){if(!ov)return;ov.hidden=true;[].forEach.call(P.children,function(c){c.inert=false});ov=null;if(opener)opener.focus()}
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeSheet()});
document.querySelectorAll('[data-close]').forEach(function(b){b.addEventListener('click',closeSheet)});
var pick=$('.pick'),menu=$('#menu');
if(menu){
 pick.setAttribute('aria-haspopup','dialog');
 pick.addEventListener('click',function(){openSheet('#menu',pick,'[aria-current=true]')});
 var name=$('.who .n');name.addEventListener('click',function(){openSheet('#info',name,'.iconbtn')});
 var more=$('.side [data-a=more]');more.addEventListener('click',function(){openSheet('#info',more,'.iconbtn')});
 if(q.get('follow')==='0')document.body.classList.add('nofollow');
 if(q.get('menu')==='1'){
  document.querySelectorAll('.head .rail i').forEach(function(i,n){i.className=n<3?'f':(n===3?'n':'')});
  $('.head .num').textContent='4 / 7';openSheet('#menu',pick,'[aria-current=true]')}
 if(q.get('info')==='1')openSheet('#info',name,'.iconbtn');
}
var st=q.get('s'),save=$('#save');
if(save){
 var box=$('input[name=terms]');
 var missing=function(){document.body.classList.add('s-eksik');box.setAttribute('aria-invalid',!box.checked);
  document.body.classList.toggle('has-terms',box.checked);
  $('.in.todo').setAttribute('aria-describedby','e-birth');box.setAttribute('aria-describedby','e-terms')};
 save.addEventListener('click',function(e){e.preventDefault();missing();var f=$('.in.todo');f.scrollIntoView({block:'center'});f.focus()});
 box.addEventListener('change',function(){document.body.classList.toggle('has-terms',box.checked)});
 var handle=$('input[name=username]');
 if(st==='alinmis'){document.body.classList.add('s-alinmis');handle.setAttribute('aria-invalid','true');handle.setAttribute('aria-describedby','e-handle');
  $('#sugg').addEventListener('click',function(){handle.value='deniz_7';handle.removeAttribute('aria-invalid');document.body.classList.remove('s-alinmis');handle.focus()})}
 if(st==='yas'){document.body.classList.add('s-yas')}
}
if(tx){
 var prim=null;
 if($('#save'))prim=st==='yas'?$('.yas .btn'):$('#save');
 else if($('.under.btnwrap'))prim=$('.under.btnwrap .btn');
 else if($('.acts'))prim=document.body.classList.contains('r-right')?$('.rightacts .btn'):$('.nextacts .btn');
 if(prim){var home=prim.parentElement,after=prim.nextSibling,foot=document.createElement('div');foot.className='foot';var sum=prim.id==='save'?$('#e-sum'):null;if(sum)foot.appendChild(sum);foot.appendChild(prim);P.insertBefore(foot,$('.tabs'));
  /* a button that would take a big part of a short screen stays in the scrolling content instead */
  var fit=function(){if(innerHeight<700&&prim.offsetHeight>90){home.insertBefore(prim,after);if(sum)home.insertBefore(sum,prim);foot.remove()}else{var w=$('.under.btnwrap');if(w)w.remove()}};
  if(document.fonts&&document.fonts.status!=='loaded')document.fonts.ready.then(fit);else fit()}
}
if(st==='eksik'&&save){missing();var f=$('.in.todo');f.scrollIntoView({block:'center'})}
if(st==='alinmis'&&save)$('#e-handle').scrollIntoView({block:'center'});
'''


def page(name, title, body, css, frames=None):
    """frames: {(mode, lang): data uri} for the video area, switched by ?frame= and ?lang=."""
    fr = json.dumps({f'{m}-{l}': u for (m, l), u in (frames or {}).items()})
    style = BASE + css
    if name.startswith('ekranlar/'):
        style = scalable(style + LARGE)
    html = f'''<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="theme-color" content="#0B1B3A"><meta name="color-scheme" content="dark">
<style>{FONTS}{style}</style></head>
<body>{body}
<script>
(function(){{
var D={json.dumps(DICT, ensure_ascii=False)},F={fr},q=new URLSearchParams(location.search);
var l=D[q.get('lang')]?q.get('lang'):'tr',m=q.get('frame')||'';
document.documentElement.lang=l;
var no=q.get('call')==='no',r=q.get('r'),nw=q.get('state')==='new';
document.body.classList.add(no?'call-no':'call-yes',r==='void'||r==='miss'?'r-'+r:'r-right',nw?'st-new':'st-full');
document.querySelectorAll('[data-t]').forEach(function(e){{e.textContent=D[l][e.dataset.t]}});
document.querySelectorAll('[data-a]').forEach(function(e){{e.setAttribute('aria-label',D[l][e.dataset.a])}});
document.querySelectorAll('img[data-frame]').forEach(function(e){{var fl=F[(m||e.dataset.frame)+'-'+(l==='tr'?'tr':'en')];if(fl)e.src=fl}});
var tx=q.get('text')==='200'?'200':(q.get('text')==='130'?'130':'');
document.querySelectorAll('a[data-go]').forEach(function(a){{a.href=a.dataset.go+'?lang='+l+(a.dataset.q||'')+(tx?'&text='+tx:'')}});
{BEHAVE if name.startswith('ekranlar/') else ''}
}})();
</script></body></html>'''
    (OUT / name).write_text(html, encoding='utf-8')


BASE = '''
:root{--bg:#0B1B3A;--surface:#132A55;--surface2:#1A3566;--line:#284777;--text:#fff;--text2:#DCE3EF;--muted:#B6C2D9;--y:#FFD60A;--ink:#0B1B3A}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--bg);color:var(--text);font-family:IS,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
button,a,label{touch-action:manipulation}
button,a{font:inherit;color:inherit;border:0;background:none;text-decoration:none;cursor:pointer}
button:focus-visible,a:focus-visible,input:focus-visible,label:focus-within{outline:3px solid var(--y);outline-offset:2px}
.phone{height:100vh;height:100dvh;min-height:568px;display:flex;flex-direction:column;max-width:430px;margin:0 auto;overflow:hidden}
.status{height:47px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:4px 24px 0;font-weight:700;font-size:16px}
.status .dev{display:flex;gap:6px;align-items:center}
.tabs{flex:none;display:flex;gap:2px;padding:6px 8px 14px;border-top:1px solid #1E3560}
.tabs a{flex:1;min-width:0;min-height:52px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:12px;font-weight:600;color:var(--muted);border-radius:14px}
.tabs a.on{color:var(--text);background:var(--surface)}
.iconbtn{width:44px;height:44px;flex:none;display:grid;place-items:center;border-radius:22px}
.num{font-variant-numeric:tabular-nums}
.btn{min-height:54px;border-radius:16px;display:flex;align-items:center;justify-content:center;gap:10px;font-weight:700;font-size:17px;padding:8px 16px;text-align:center}
.btn.white{background:#fff;color:var(--ink)}
.btn.yellow{background:var(--y);color:var(--ink)}
/* the ticket: a perforation with two notches, cut out of the page */
.perf{position:relative;height:18px;flex:none;background:var(--stub,var(--surface))}
.perf:before,.perf:after{content:'';position:absolute;top:0;width:18px;height:18px;border-radius:50%;background:var(--bg)}
.perf:before{left:-9px}.perf:after{right:-9px}
.perf i{position:absolute;left:16px;right:16px;top:8px;border-top:2px dashed var(--dash,#4A6AA5)}
body:not(.call-no) .only-no,body.call-no .only-yes{display:none!important}
body.r-void .not-void,body.r-miss .not-miss,body.r-right .not-right{display:none!important}
body.st-new .only-full,body:not(.st-new) .only-new{display:none!important}
@media (prefers-reduced-motion:reduce){*,*:before,*:after{animation:none!important;transition:none!important}}
'''

BATTERY = svg('<rect x="1" y="7" width="19" height="10" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="9" width="13" height="6" rx="1.5" fill="currentColor"/><path d="M22 10v4" stroke="currentColor" stroke-width="2"/>', 24)
SIGNAL = svg('<g fill="currentColor"><rect x="2" y="14" width="3.5" height="5" rx="1"/><rect x="7.5" y="11" width="3.5" height="8" rx="1"/><rect x="13" y="8" width="3.5" height="11" rx="1"/><rect x="18.5" y="5" width="3.5" height="14" rx="1"/></g>', 18)
STATUS = f'<div class="status" aria-hidden="true"><span>9:41</span><span class="dev">{SIGNAL}{BATTERY}</span></div>'


def tabbar(on):
    items = (('tab_feed', 'feed' if on == 'tab_feed' else 'feed_o'), ('tab_explore', 'explore'), ('tab_chain', 'chain'), ('tab_me', 'me'))
    return '<nav class="tabs">' + ''.join(f'<a href="#" class="{"on" if k == on else ""}">{I[i]}{t(k)}</a>' for k, i in items) + '</nav>'


def rail(filled):
    return ('<div class="rail">' + ''.join(f'<i class="{"f" if i < filled else ("n" if i == filled else "")}"></i>' for i in range(7)) + '</div>')


HEADER_CSS = '''
.head{flex:none;padding:0 12px 6px}
.head .row{display:flex;align-items:center;gap:4px;height:44px}
.pick{min-height:44px;display:flex;align-items:center;gap:6px;font-weight:700;font-size:20px;letter-spacing:-.3px;text-align:left;min-width:0}
.sp{flex:1}
.duel{min-height:44px;min-width:44px;display:flex;align-items:center;gap:4px;font-weight:600;font-size:14px;color:var(--text2);padding:0 6px}
.railrow{display:flex;align-items:center;gap:10px;font-size:13px;font-weight:700;color:var(--muted);height:14px}
.rail{flex:1;display:flex;gap:4px}
.rail i{flex:1;height:8px;border-radius:2px;background:var(--surface2);position:relative}
.rail i.n{background:#fff}
.rail i.f{background:var(--y)}
'''


def header(filled):
    return (f'<header class="head"><div class="row"><button class="pick">{t("drop")}{I["down"]}</button><span class="sp"></span>'
            f'<a class="duel" href="#">{t("duel")}{I["out"]}</a><button class="iconbtn" data-a="sound" aria-label="Ses">{I["sound"]}</button></div>'
            f'<div class="railrow">{rail(filled)}<span class="num">{"1 / 7"}</span></div></header>')


def fr(a, b):
    return {('bright', 'tr'): img('bright-tr'), ('bright', 'en'): img('bright-en'), ('dark', 'tr'): img('dark-tr'), ('dark', 'en'): img('dark-en')}


FRAMES = fr(0, 0)

def sheet(sid, head, body):
    return (f'<div class="ov" id="{sid}" hidden><button class="back" tabindex="-1" aria-hidden="true" data-close></button>'
            f'<div class="panel" role="dialog" aria-modal="true" aria-labelledby="{sid}-h"><div class="ph">{t(head, "h2", attrs=f"id={sid}-h")}'
            f'<button class="iconbtn" data-a="close" aria-label="Kapat" data-close>{I["x"]}</button></div><div class="scroll">{body}</div></div></div>')


def mrow(label, helper, current=False, extra=''):
    return (f'<button class="mrow" data-close{" aria-current=true" if current else ""}><span class="mk">{I["check"] if current else ""}</span>'
            f'<span class="tx">{t(label, "b")}{helper}</span>{extra}</button>')


PROG = '<span class="pr"><span class="rail" aria-hidden="true">' + ''.join(f'<i class="{"f" if i < 3 else ("n" if i == 3 else "")}"></i>' for i in range(7)) + '</span><span class="num">3 / 7</span></span>'
MENU = sheet('menu', 'tab_feed',
             mrow('drop', t('h_drop_m', 'small'), True, PROG)
             + mrow('m_following', t('h_follow_m', 'small', 'has-f') + t('h_follow_0', 'small', 'no-f'))
             + mrow('m_new', t('h_new_m', 'small')) + mrow('m_picks', t('h_picks_m', 'small')))
INFO = sheet('info', 'more', f'<div class="info">{t("p1", "p", "t")}<p><b translate="no">Hauling Empire</b></p>{t("founder", "p", "m")}<button class="follow">{t("follow")}</button>{t("wait", "p", "m")}{t("safe", "p", "m")}</div>')

# ================================================================ (a) Drop with the call
css_a = HEADER_CSS + '''
.ticket{flex:1;min-height:0;display:flex;flex-direction:column;margin:2px 8px 8px}
.art{flex:1;min-height:0;position:relative;border-radius:22px 22px 0 0;overflow:hidden;background:var(--surface)}
.art>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 0}
.scrim{position:absolute;left:0;right:0;bottom:0;padding:96px 12px 6px;background:linear-gradient(to top,rgba(5,12,30,.96) 0,rgba(5,12,30,.9) 55%,rgba(5,12,30,.62) 74%,rgba(5,12,30,0) 100%)}
.who{display:flex;align-items:center;gap:10px}
.who img{width:40px;height:40px;border-radius:12px}
.who b{display:block;font-size:15px;line-height:19px}
.who small{display:block;font-size:12px;line-height:15px;color:var(--text2)}
.who .n{flex:1;min-width:0;min-height:44px;text-align:left}
.follow{min-height:44px;padding:0 14px;border-radius:12px;border:1.5px solid rgba(255,255,255,.7);font-weight:700;font-size:13px;flex:none;background:rgba(5,12,30,.6)}
.scrim h1{font-size:19px;line-height:23px;margin-top:6px;letter-spacing:-.3px}
.side{position:absolute;z-index:2;right:8px;top:8px;display:flex;flex-direction:column;gap:2px;padding:2px;border-radius:26px;background:rgba(11,27,58,.94);border:1px solid rgba(255,255,255,.28);box-shadow:0 6px 18px rgba(0,0,0,.45)}
.stub{flex:none;background:var(--surface);border-radius:0 0 22px 22px;padding:0 12px 12px;margin-top:0}
.q{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:9px;flex-wrap:wrap}
.q b{font-size:17px;letter-spacing:-.2px}
.q span{font-size:13px;color:var(--muted)}
.keys{display:flex;gap:8px}
.key{flex:1 1 0;min-width:0;min-height:66px;border-radius:18px;font-weight:700;font-size:17px;letter-spacing:-.2px;display:flex;align-items:center;justify-content:center;gap:8px;text-align:center;line-height:1.1;padding:6px 6px;color:var(--ink);margin-bottom:5px}
.key .chev{flex:none;width:20px;height:20px}
.key.no{background:#fff;box-shadow:0 5px 0 #8FA0C4}
.key.yes{background:var(--y);box-shadow:0 5px 0 #B89900}
.key:active{transform:translateY(4px);box-shadow:none}
.safe{font-size:12px;color:var(--muted);text-align:center;margin-top:5px}
@media (max-width:350px){.key{font-size:16px}.key .chev{display:none}.q span{font-size:12px}.who small{display:none}.pick{font-size:17px}}
@media (max-height:640px){.safe{display:none}.key{min-height:54px}.scrim{padding-top:60px}}
'''
body_a = f'''<main class="phone">{STATUS}{header(0)}
<section class="ticket">
<div class="art"><img alt="" data-frame="bright" src="{img('bright-tr')}">
<div class="side"><button class="iconbtn" data-a="save" aria-label="Kaydet">{I['save']}</button><button class="iconbtn" data-a="share" aria-label="Paylaş">{I['share']}</button><button class="iconbtn" data-a="more" aria-label="Daha fazla">{I['more']}</button></div>
<div class="scrim"><div class="who"><img alt="" src="{img('icon-hauling-empire')}"><button class="n"><b translate="no">Hauling Empire</b>{t('founder','small')}</button><button class="follow">{t('follow')}</button></div>{t('p1','h1')}</div></div>
<div class="perf"><i></i></div>
<div class="stub"><div class="q">{t('ask','b')}{t('wait')}</div>
<div class="keys"><a class="key no" href="#" data-go="b-tahmin.html" data-q="&call=no">{chevdown(20,'#0B1B3A')}{t('no')}</a><a class="key yes" data-go="b-tahmin.html" href="#">{chevrons(20,'#0B1B3A','#0B1B3A')}{t('yes')}</a></div>
{t('safe','p','safe')}</div>
</section>{tabbar('tab_feed')}{MENU}{INFO}</main>'''
page('ekranlar/a-secki.html', 'PromoVote öneri: seçki', body_a, css_a + SHEET_CSS, FRAMES)

# ================================================================ (b) right after the call
css_b = HEADER_CSS + '''
.scroll{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;padding:2px 8px 8px}
.peek{flex:1;min-height:72px;position:relative;border-radius:22px;overflow:hidden}
.peek img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 30%;filter:brightness(.62)}
.rise{position:absolute;left:50%;bottom:34px;margin-left:-48px;animation:rise .9s cubic-bezier(.2,.8,.2,1) both}
.slip{flex:none;margin:-22px 8px 0;position:relative;transform:rotate(-1.2deg);animation:tear .65s cubic-bezier(.2,1.3,.4,1) both;--stub:var(--y);--dash:#6B5900;color:var(--ink);filter:drop-shadow(0 14px 22px rgba(0,0,0,.45))}
.slip .top{background:var(--stub);border-radius:22px 22px 0 0;padding:16px 18px 6px;display:flex;align-items:center;gap:14px}
.slip h1{font-size:28px;line-height:40px;letter-spacing:-.8px;text-transform:uppercase;min-width:0;overflow-wrap:break-word}
.slip .top .chev{flex:none}
.slip .body{background:var(--stub);border-radius:0 0 22px 22px;padding:4px 18px 16px}
.slip .ok{display:flex;align-items:center;gap:6px;font-weight:700;font-size:14px}
.slip .rank{font-size:17px;font-weight:700;margin-top:2px}
.track{position:relative;height:30px;margin-top:12px}
.track .days{display:flex;gap:2px;position:absolute;left:0;right:0;top:9px}
.track .days i{flex:1;height:12px;border-radius:2px;background:rgba(11,27,58,.2)}
.track .days i.win{background:rgba(11,27,58,.55)}
.track .days i.now{background:var(--ink);height:22px;margin-top:-5px}
.lab{position:relative;height:34px;font-size:12px;line-height:15px;font-weight:600}
.lab>span{position:absolute;top:0}
.lab b{display:block;font-size:14px}
.lab .l1{left:0}.lab .l2{left:31.8%}.lab .l3{right:0;text-align:right}
.range{font-size:13px;line-height:17px;margin-top:8px;font-weight:600}
.under{flex:none;padding:14px 8px 0;text-align:center;font-size:13px;line-height:18px;color:var(--muted)}
.under.btnwrap{padding-top:10px}
body.call-no .slip{--stub:#fff;--dash:#5B6B8C;transform:rotate(1.2deg)}
.range.mini{display:none}
@keyframes tear{from{transform:translateY(120px) rotate(3deg);opacity:0}}
@keyframes rise{from{transform:translateY(90px) scale(.6);opacity:0}}
@media (max-height:720px){.peek{min-height:176px;flex-basis:176px}.rise{width:64px;height:64px;margin-left:-32px;bottom:40px}
.slip{margin-top:-10px}.slip .top{padding:8px 16px 0}.slip h1{font-size:21px;line-height:26px}.slip .top .chev{width:24px;height:24px}
.slip .body{padding:0 16px 10px}.slip .rank{font-size:14px;line-height:18px}.track,.lab,.range.full,p.under{display:none}.range.mini{display:block;margin-top:2px}
.under.btnwrap{padding-top:8px}.under.btnwrap .btn{min-height:48px}}
@media (max-height:600px){.head .row{height:44px}.tabs{padding:4px 8px 6px}.scroll{padding-bottom:4px}}
@media (max-width:350px){.slip h1{font-size:20px}.slip .top{gap:10px}.pick{font-size:17px}}
'''
days = ''.join(f'<i class="{"now" if d == 0 else ("win" if d >= 7 else "")}"></i>' for d in range(22))
body_b = f'''<main class="phone">{STATUS}{header(1)}
<div class="scroll">
<div class="peek"><img alt="" data-frame="bright" src="{img('bright-tr')}">{chevrons(96,'#FFD60A','#FFFFFF','rise only-yes')}{chevdown(96,'#FFFFFF','rise only-no')}</div>
<section class="slip" role="status">
<div class="top">{chevrons(40,'#0B1B3A','#0B1B3A','only-yes')}{chevdown(40,'#0B1B3A','only-no')}{t('yes','h1','only-yes')}{t('no','h1','only-no')}</div>
<div class="perf"><i></i></div>
<div class="body"><p class="ok">{I['check']}{t('saved_t')}</p>{t('rank','p','rank')}{t('short','p','range mini')}
<div class="track" aria-hidden="true"><div class="days">{days}</div></div>
<div class="lab" aria-hidden="true"><span class="l1">{t('today','b')}</span><span class="l2">{t('d_early','b')}{t('early')}</span><span class="l3">{t('d_late','b')}{t('late')}</span></div>
{t('range','p','range full')}</div></section>
{t('split','p','under')}
<div class="under btnwrap"><a class="btn white" data-go="c-sonuc.html" href="#">{t('next')}{I['arrow']}</a></div>
</div>{tabbar('tab_feed')}</main>'''
page('ekranlar/b-tahmin.html', 'PromoVote öneri: tahmin anı', body_b, css_b, FRAMES)

# ================================================================ (c) result arrived
css_c = '''
.top{flex:none;display:flex;align-items:center;gap:8px;padding:0 10px 4px 20px;min-height:48px}
.top div{flex:1;min-width:0}
.top h1{font-size:28px;line-height:32px;letter-spacing:-.8px}
.scroll{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;padding:4px 16px 18px}
.date{font-size:14px;color:var(--muted);padding:0 4px 10px}
.slip{flex:1 0 auto;display:flex;flex-direction:column}
.art{flex:1;min-height:190px;position:relative;border-radius:22px 22px 0 0;overflow:hidden}
.art>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 12%}
.cap{position:absolute;left:0;right:0;bottom:0;padding:50px 16px 6px;background:linear-gradient(to top,rgba(5,12,30,.96) 0,rgba(5,12,30,.88) 55%,rgba(5,12,30,0) 100%)}
.cap small{display:block;font-size:13px;color:var(--text2)}
.cap b{display:block;font-size:17px;line-height:21px}
.stamp{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%) rotate(-9deg);background:var(--y);color:var(--ink);font-weight:700;font-size:44px;line-height:1;letter-spacing:-.5px;padding:14px 20px 12px;border:4px solid var(--ink);outline:5px solid var(--y);border-radius:8px;white-space:nowrap;box-shadow:0 18px 40px rgba(0,0,0,.45);animation:slam .5s .25s cubic-bezier(.2,1.5,.4,1) both}
.stub{background:var(--surface);border-radius:0 0 22px 22px;padding:0 18px 16px}
.said{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600;color:var(--text2)}
.gain{display:flex;align-items:baseline;gap:8px;margin-top:4px}
.gain b{font-size:64px;line-height:76px;color:var(--y);letter-spacing:-2px}
.gain span{font-size:20px;font-weight:700}
.mult{font-size:14px;line-height:19px;color:var(--text2)}
.meter{display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px;font-size:13px;font-weight:600;color:var(--muted);margin-top:12px}
.meter b{color:var(--text)}
.bar{height:8px;border-radius:4px;background:#0B1B3A;margin-top:6px;overflow:hidden}
.bar i{display:block;height:100%;width:40%;background:var(--y);border-radius:4px;animation:fill .8s .6s ease-out both}
.acts{flex:none;display:flex;flex-direction:column;gap:6px;padding-top:14px}
.link{min-height:46px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px;color:var(--text2)}
.stamp.plain{top:24%;background:#fff;outline-color:#fff;font-size:32px;padding:14px 16px 12px}
.art>img.truck{object-position:50% 55%}
.nolose{font-size:30px;line-height:34px;letter-spacing:-.8px;margin-top:8px;font-weight:700}
.why2{font-size:14px;line-height:19px;color:var(--text2);margin-top:4px}
body.r-void .bar i,body.r-miss .bar i{display:none}
body.r-right .nextacts{display:none}body:not(.r-right) .rightacts{display:none}
@keyframes slam{from{transform:translate(-50%,-50%) rotate(-9deg) scale(2.6);opacity:0}}
@keyframes fill{from{width:0}}
@media (max-width:350px){.stamp{font-size:30px;padding:10px 12px}.stamp.plain{font-size:22px}.nolose{font-size:24px;line-height:28px}.top h1{font-size:22px;line-height:26px}.gain b{font-size:48px;line-height:60px}}
'''
body_c = f'''<main class="phone">{STATUS}
<header class="top"><div>{t('open_t','h1')}</div><button class="iconbtn" data-a="close" aria-label="Kapat">{I['x']}</button></header>
<div class="scroll">{t('called_on','p','date not-void not-miss')}{t('called_on','p','date not-void not-right')}{t('on_void','p','date not-right not-miss')}
<section class="slip">
<div class="art"><img alt="" class="not-void not-miss" src="{img('rocket')}"><img alt="" class="not-right not-miss" src="{img('newplan')}"><img alt="" class="truck not-right not-void" src="{img('truck')}">
{t('stamp','strong','stamp not-void not-miss')}{t('void_stamp','strong','stamp plain not-right not-miss')}{t('miss_stamp','strong','stamp plain not-right not-void')}
<div class="cap"><small class="not-void not-miss">Dropolis</small><small class="not-right not-miss">Nicheable</small><small class="not-right not-void">Hauling Empire</small>{t('pd','b','not-void not-miss')}{t('p4','b','not-right not-miss')}{t('p5','b','not-right not-void')}</div></div>
<div class="perf"><i></i></div>
<div class="stub"><p class="said">{chevrons(14,'#FFD60A','#FFFFFF')}{t('you_said')}</p>
<div class="not-void not-miss"><p class="gain"><b class="num">+10</b>{t('points')}</p>{t('mult','p','mult')}</div>
<div class="not-right">{t('nolose','p','nolose')}{t('void_why','p','why2 not-miss')}{t('miss_why','p','why2 not-void')}</div>
<div class="meter not-void not-miss"><span>{t('score')} <b class="num">0 → 10</b></span>{t('level1')}</div><div class="bar not-void not-miss" aria-hidden="true"><i></i></div>
<div class="meter not-right"><span>{t('score')} <b class="num">0</b> · {t('same_score')}</span>{t('level1')}</div></div>
</section>
<div class="acts rightacts"><button class="btn white">{I['share']}{t('share_t')}</button><a class="link" data-go="d-profil.html" href="#">{t('see')}</a></div>
<div class="acts nextacts"><a class="btn white" data-go="a-secki.html" href="#">{t('again')}{I['arrow']}</a><a class="link" data-go="d-profil.html" href="#">{t('see')}</a></div>
</div></main>'''
page('ekranlar/c-sonuc.html', 'PromoVote öneri: sonuç', body_c, css_c)

# ================================================================ (d) profile and score
css_d = '''
.scroll{flex:1;min-height:0;overflow-y:auto;padding:2px 16px 16px}
.who{display:flex;align-items:center;gap:10px;min-height:52px}
.av{width:46px;height:46px;border-radius:14px;background:var(--surface2);display:grid;place-items:center;font-weight:700;font-size:20px;flex:none}
.who .n{flex:1;min-width:0}
.who h1{font-size:20px;line-height:24px}
.who p{font-size:13px;color:var(--muted)}
.hero{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;margin-top:8px}
.hero .big{font-size:104px;line-height:96px;font-weight:700;letter-spacing:-5px}
.hero .r{text-align:right;padding-bottom:6px}
.hero .r b{display:block;font-size:15px}
.hero .r span{display:inline-block;margin-top:6px;background:var(--y);color:var(--ink);font-weight:700;font-size:14px;border-radius:8px;padding:4px 10px}
.bar{height:8px;border-radius:4px;background:var(--surface2);margin-top:12px;overflow:hidden}
.bar i{display:block;height:100%;width:40%;background:var(--y)}
body.st-new .bar i{width:0}
.empty{margin-top:22px;border-radius:22px;background:var(--surface);--stub:var(--surface)}
.empty .e1{padding:22px 18px 8px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:10px}
.empty h2{margin:0;font-size:22px;line-height:26px;letter-spacing:-.4px}
.empty .e1 p{font-size:14px;line-height:20px;color:var(--text2)}
.empty .e2{padding:8px 14px 16px}
.sub{display:flex;justify-content:space-between;flex-wrap:wrap;gap:2px 10px;margin-top:8px;font-size:13px;color:var(--muted)}
.sub b{color:var(--text);font-weight:600}
.stats{display:grid;grid-template-columns:repeat(3,1fr);margin-top:14px;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.stats div{padding:10px 4px;text-align:center;min-width:0}
.stats b{display:block;font-size:24px;line-height:28px}
.stats span{display:block;font-size:12px;color:var(--muted);line-height:15px}
.streak{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px;font-size:13px}
.streak b{font-size:14px}
.streak p{color:var(--muted)}
.dots{display:flex;gap:6px;flex:none}
.dots i{width:14px;height:14px;border-radius:3px;border:2px solid var(--muted)}
.dots i.f{background:var(--y);border-color:var(--y)}
.seg{display:flex;gap:4px;margin-top:12px;background:var(--surface);border-radius:14px;padding:4px}
.seg button{flex:1 1 auto;min-width:0;min-height:44px;border-radius:10px;font-weight:700;font-size:13px;color:var(--text2);padding:0 4px}
.seg button.on{background:#fff;color:var(--ink)}
h2{font-size:15px;margin:16px 0 8px}
.tk{display:flex;align-items:stretch;background:var(--surface);border-radius:16px;margin-bottom:8px;min-height:84px;position:relative}
.tk img{width:56px;object-fit:cover;border-radius:16px 0 0 16px;flex:none}
.tk .m{flex:1;min-width:0;padding:10px 12px}
.tk b{display:block;font-size:14px;line-height:18px}
.tk small{display:flex;align-items:center;gap:5px;font-size:12px;line-height:16px;color:var(--muted);margin-top:2px}
.days{display:flex;gap:1.5px;margin-top:7px}
.days i{flex:1;height:6px;background:#0B1B3A;border-radius:1px}
.days i.p{background:#fff}
.days i.w{background:#3D5F9E}
.tk .st{flex:none;width:76px;border-left:2px dashed #4A6AA5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
.tk.won .st{background:var(--y);color:var(--ink);border-radius:0 16px 16px 0;border-left-color:var(--ink)}
.st b{font-size:20px;line-height:24px}
.st span{font-size:10px;font-weight:700;text-align:center;line-height:12px;padding:0 3px}
.tk.void .st{background:#fff;color:var(--ink);border-radius:0 16px 16px 0;border-left-color:var(--ink)}
@media (max-width:350px){.hero .big{font-size:80px;line-height:76px}.tk .st{width:62px}.seg{flex-wrap:wrap}}
'''


def track(passed):
    return '<div class="days" aria-hidden="true">' + ''.join(f'<i class="{"p" if d < passed else ("w" if d >= 7 else "")}"></i>' for d in range(21)) + '</div>'


def openrow(pic, title, e, passed):
    return f'<a class="tk" href="#"><img alt="" src="{img(pic)}"><div class="m">{t(title,"b")}<small>{chevrons(11,"#FFD60A","#FFFFFF")}{t("yes")}</small><small>{t(e)}</small>{track(passed)}</div></a>'


body_d = f'''<main class="phone">{STATUS}
<div class="scroll">
<header class="who"><div class="av" aria-hidden="true">D</div><div class="n"><h1>Deniz</h1><p>@deniz · {t('scout')}</p></div>
<button class="iconbtn" data-a="activity" aria-label="Bildirimler">{I['bell']}</button><button class="iconbtn" data-a="settings" aria-label="Ayarlar">{I['more']}</button></header>
<div class="hero"><span class="big num only-full">10</span><span class="big num only-new">0</span><div class="r">{t('score','b')}{t('level1')}</div></div>
<div class="bar" aria-hidden="true"><i></i></div>
<div class="sub">{t('to_next','b','only-full')}{t('to_next0','b','only-new')}{t('note')}</div>
<section class="empty only-new"><div class="e1">{chevrons(44,'#FFD60A','#FFFFFF')}{t('first_t','h2')}{t('first_p','p')}</div>
<div class="perf"><i></i></div><div class="e2"><a class="btn white" data-go="a-secki.html" href="#">{t('go_drop')}{I['arrow']}</a></div></section>
<div class="only-full">
<div class="stats"><div><b class="num">1</b>{t('st_right')}</div><div><b class="num">0</b>{t('st_early')}</div><div><b class="num">3</b>{t('st_open')}</div></div>
<div class="streak"><div>{t('streak','b')}{t('streak_w','p')}</div><div class="dots" aria-hidden="true"><i class="f"></i><i></i><i></i></div></div>
<div class="seg" role="tablist"><button class="on" role="tab" aria-selected="true">{t('t_calls')}</button><button role="tab">{t('t_saved')}</button><button role="tab">{t('t_following')}</button><button role="tab">{t('t_gifts')}</button></div>
{t('h_done','h2')}
<a class="tk won" href="#"><img alt="" src="{img('rocket')}"><div class="m">{t('pd','b')}<small>{chevrons(11,'#FFD60A','#FFFFFF')}{t('yes')}</small></div><div class="st"><b class="num">+10</b>{t('stamp')}</div></a>
<a class="tk void" href="#"><img alt="" src="{img('newplan')}"><div class="m">{t('p4','b')}<small>{chevrons(11,'#FFD60A','#FFFFFF')}{t('yes')}</small><small>{t('nolose')}</small></div><div class="st"><b class="num">0</b>{t('void_stamp')}</div></a>
{t('h_open','h2')}
{openrow('bright-tr','p1','e1',1)}{openrow('poleris','p2','e2',2)}{openrow('planner','p3','e3',3)}
</div></div>{tabbar('tab_me')}</main>'''
page('ekranlar/d-profil.html', 'PromoVote öneri: profil', body_d, css_d)

# ================================================================ (e) one sign up step
css_e = '''
.top{flex:none;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 16px}
.top span{font-size:13px;font-weight:700;color:var(--muted)}
.top button{min-height:44px;min-width:44px;font-weight:600;font-size:15px;color:var(--text2)}
.scroll{flex:1;min-height:0;overflow-y:auto;padding:4px 16px 14px;display:flex;flex-direction:column}
h1{font-size:30px;line-height:33px;letter-spacing:-.9px}
.lead{font-size:15px;line-height:20px;color:var(--text2);margin-top:6px}
.slip{display:flex;margin-top:14px;background:var(--y);color:var(--ink);border-radius:16px;min-height:88px;flex:none;transform:rotate(-1deg)}
.slip img{width:58px;object-fit:cover;border-radius:16px 0 0 16px;flex:none}
.slip .m{flex:1;min-width:0;padding:10px 12px;border-left:3px dashed var(--ink)}
.slip b{display:flex;align-items:center;gap:6px;font-size:18px;text-transform:uppercase;letter-spacing:-.3px}
.slip p{font-size:13px;line-height:17px;font-weight:600}
.slip p.ttl{font-size:14px;font-weight:700;margin:2px 0}
.f{margin-top:12px}
.f>.l{display:block;font-size:13px;font-weight:600;color:var(--text2);margin-bottom:5px}
.in{width:100%;min-height:48px;background:var(--surface);border:1.5px solid var(--line);border-radius:14px;display:flex;align-items:center;gap:8px;padding:0 14px;font-size:16px;text-align:left}
.in input{flex:1;min-width:0;min-height:44px;background:none;border:0;color:var(--text);font:inherit}
.ok{display:flex;align-items:center;gap:4px;font-size:13px;font-weight:700;color:var(--y);flex:none}
.in.todo{border:2px solid var(--y);justify-content:space-between;font-weight:700}
.hint{font-size:12px;color:var(--muted);margin-top:5px}
.check{display:flex;align-items:center;gap:12px;min-height:48px;margin-top:10px;font-size:13px;line-height:18px;color:var(--text2)}
.check input{appearance:none;-webkit-appearance:none;width:26px;height:26px;border-radius:7px;border:2px solid var(--y);flex:none}
.check input:checked{background:var(--y)}
.end{margin-top:auto;padding-top:10px;flex:none}
.biz{min-height:46px;display:flex;align-items:center;justify-content:center;text-align:center;font-size:14px;font-weight:600;color:var(--text2);text-decoration:underline;margin-top:4px}
@media (max-width:350px){h1{font-size:25px;line-height:29px}}
.err{display:none;align-items:flex-start;gap:8px;margin-top:6px;font-size:14px;line-height:19px;font-weight:700;color:var(--y)}
.err i{flex:none;width:18px;height:18px;border-radius:9px;background:var(--y);color:var(--ink);display:grid;place-items:center;font:700 13px/1 IS;font-style:normal}
.err span{min-width:0}
.sugg{display:none;min-height:44px;max-width:100%;margin-top:6px;padding:4px 14px;border-radius:12px;border:1.5px solid var(--text2);font-weight:700;font-size:14px}
body.s-eksik .err.birth{display:flex}
body.s-eksik:not(.has-terms) .err.terms,body.s-eksik .err.sum{display:flex}
.err.sum{justify-content:center;margin:0 0 8px}
body.s-eksik .check input{outline:3px solid var(--y);outline-offset:2px}
body.s-eksik .check input[aria-invalid=false]{outline:0}
body.s-alinmis .err.handle{display:flex}
body.s-alinmis .sugg{display:inline-block}
body.s-alinmis .ok{display:none}
body.s-alinmis .in.user{border:2px solid var(--y)}
.yas{display:none}
body.s-yas .top,body.s-yas .scroll.form{display:none}
body.s-yas .yas{display:flex;justify-content:center;gap:12px;padding-top:24px}
.yas h1{font-size:28px;line-height:33px}
.yas p{font-size:15px;line-height:21px;color:var(--text2)}
html.big .err,html.big .yas h1,html.big .yas p{line-height:1.2}
'''
ERR = lambda k, cls, i: f'<p class="err {cls}" id="{i}" role="alert"><i aria-hidden="true">!</i>{t(k)}</p>'
body_e = f'''<main class="phone">{STATUS}
<div class="top">{t('last')}<button>{t('later')}</button></div>
<div class="scroll form">
{t('name_t','h1')}{t('name_p','p','lead')}
<div class="slip"><img alt="" src="{img('bright-tr')}" data-frame="bright"><div class="m"><b>{chevrons(16,'#0B1B3A','#0B1B3A')}{t('yes')}</b>{t('p1','p','ttl')}{t('kept24','p')}</div></div>
<div class="f">{t('f_name','span','l')}<div class="in"><input name="name" autocomplete="name" value="Deniz" data-a="f_name" aria-label="Görünen ad"></div></div>
<div class="f">{t('f_handle','span','l')}<div class="in user"><span aria-hidden="true">@</span><input name="username" autocomplete="username" spellcheck="false" autocapitalize="none" value="deniz" data-a="f_handle" aria-label="Kullanıcı adı"><span class="ok">{I['check']}{t('free')}</span></div>{ERR('taken','handle','e-handle')}<button class="sugg" id="sugg">{t('use_sugg')}</button></div>
<div class="f">{t('f_birth','span','l')}<button class="in todo">{t('pick')}{I['down']}</button>{ERR('need_birth','birth','e-birth')}{t('birth_note','p','hint')}</div>
<label class="check"><input type="checkbox" name="terms">{t('terms')}</label>{ERR('need_terms','terms','e-terms')}
<div class="end">{ERR('need_sum','sum','e-sum')}<a class="btn yellow" id="save" data-go="d-profil.html" href="#">{t('keep')}</a><a class="biz" href="#">{t('biz')}</a></div>
</div><div class="scroll yas">{t('age_t','h1')}{t('age_p','p')}<div class="end"><a class="btn white" data-go="a-secki.html" href="#">{t('ok_btn')}</a></div></div></main>'''
page('ekranlar/e-kayit.html', 'PromoVote öneri: kayıt', body_e, css_e, FRAMES)

exec((HERE / 'today.py').read_text(encoding='utf-8'))
print('built', sorted(p.name for p in (OUT / 'ekranlar').glob('*.html')), sorted(p.name for p in (OUT / 'bugun').glob('*.html')))
