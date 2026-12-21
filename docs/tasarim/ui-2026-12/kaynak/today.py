# Today's screens that have no 1.2.0 store screenshot, redrawn from the app code (run by build.py).
# Sources: ui/ResultReveal.tsx, app/(tabs)/me.tsx (ScoutHome), ui/Onboarding.tsx (basics step), ui/DuelView.tsx.
# Turkish strings are the app's own (lib/i18n.ts). Same sample data as the proposal screens.
css_t = '''
.scroll{flex:1;min-height:0;overflow:hidden;padding:12px 16px;display:flex;flex-direction:column;gap:16px}
.g{min-height:44px;border-radius:14px;background:#1A3566;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:15px;text-align:center}
.g.p{background:#fff;color:#0B1B3A}
.muted{color:#B6C2D9;font-size:13px}
.t2{color:#DCE3EF;font-size:14px;line-height:21px}
'''

# ---- result reveal (bottom sheet over the feed)
body = f'''<main class="phone" style="position:relative;isolation:isolate">{STATUS}
<img alt="" src="{img('bright-tr')}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2">
<div style="position:absolute;inset:0;background:rgba(0,0,0,.6);z-index:-1"></div><div style="flex:1"></div>
<div style="background:#132A55;border-radius:22px 22px 0 0;padding:10px 20px 30px;display:flex;flex-direction:column;gap:12px">
<div style="width:40px;height:5px;border-radius:3px;background:#284777;align-self:center"></div>
<h1 style="font-size:22px">Doğru tahmin! 1 tanesi tuttu</h1>
<div style="display:flex;gap:12px;align-items:center;padding:12px;border-radius:16px;border:1.5px dashed #FFD60A;background:#1A3566">
<img alt="" src="{img('rocket')}" style="width:56px;height:84px;border-radius:10px;object-fit:cover">
<div style="flex:1"><div class="muted">Dropolis</div><b style="font-size:15px">Tek bir kargo dükkanı. Bir gün, Mars.</b><div class="muted">Patlayacak</div></div>
<b style="font-size:26px;color:#FFD60A">+10</b></div>
<p class="t2">Doğru tahmin. +10 puan</p>
<div class="g p">Sonuçlarımı gör</div><div class="g">Paylaş</div><div class="g">Şimdi değil</div></div></main>'''
page('bugun/sonuc.html', 'Bugün: sonuç (koddan çizildi)', body, css_t)


# ---- profile (ScoutHome)
def row(pic, title, sub, line, border='transparent', color='#B6C2D9'):
    return (f'<div style="display:flex;gap:12px;align-items:center;background:#132A55;border-radius:14px;padding:10px;border:1px solid {border}">'
            f'<img alt="" src="{img(pic)}" style="width:54px;height:72px;border-radius:10px;object-fit:cover">'
            f'<div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{title}</div>'
            f'<div class="muted">{sub}</div><div style="font-size:13px;color:{color}">{line}</div></div></div>')


stat = lambda n, l: f'<div style="flex:1"><div style="font-size:20px;font-weight:700">{n}</div><div class="muted" style="font-size:12px">{l}</div></div>'
ic = lambda i: f'<div style="width:40px;height:40px;border-radius:20px;background:#132A55;display:grid;place-items:center">{I[i]}</div>'
body = f'''<main class="phone">{STATUS}<div class="scroll">
<div style="display:flex;align-items:center;gap:14px;background:#0B1B3A;border:1px solid #284777;border-radius:14px;padding:14px 16px">
<div style="flex:1"><b style="font-size:18px">ZİNCİR YARIŞI</b><div class="muted">5 arkadaşını davet et. Hangi zincir önce 1.000'e ulaşacak?</div></div>{chevrons(22,'#FFD60A','#FFD60A')}</div>
<div style="display:flex;align-items:center;gap:12px"><div style="width:64px;height:64px;border-radius:18px;background:#1A3566;display:grid;place-items:center;font-size:26px;font-weight:700">D</div>
<div style="flex:1"><h1 style="font-size:22px">Deniz</h1><div class="t2">@deniz  ·  Kaşif</div></div>{ic('bell')}{ic('more')}</div>
<div style="background:#132A55;border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:10px">
<div style="display:flex;justify-content:space-between;align-items:flex-end"><div><div class="muted">Kaşif Puanı</div><div style="font-size:44px;font-weight:700">10</div></div><div style="border:1px solid #284777;border-radius:99px;padding:4px 12px;font-size:13px">Seviye 1</div></div>
<div style="height:6px;border-radius:3px;background:#1A3566"><div style="width:40%;height:6px;border-radius:3px;background:#FFD60A"></div></div>
<div class="muted">Seviye 2 için 15 puan kaldı</div><div class="muted">Sadece itibar. Nakit değeri yok.</div>
<div style="font-size:13px;font-weight:700">Haftalık seri: 1 hafta</div>
<div class="muted">● ○ ○  Bu hafta 3 günün 1 tanesinde tahmin</div>
<div style="display:flex">{stat(3,'Bekleyen tahminler')}{stat(1,'Doğru tahminler')}{stat(0,'Erken isabet')}</div></div>
<div style="display:flex;background:#132A55;border-radius:12px;padding:3px;font-size:13px;font-weight:700;text-align:center">
<div style="flex:1;background:#fff;color:#0B1B3A;border-radius:10px;padding:9px 0">Tahminler</div><div style="flex:1;padding:9px 0">Kayıtlı</div><div style="flex:1;padding:9px 0">Takip</div><div style="flex:1;padding:9px 0">Hediyeler</div></div>
<b style="font-size:15px">Sonuçlar  ·  İsabet 100%</b>
{row('rocket','Tek bir kargo dükkanı. Bir gün, Mars.','Patlayacak','Doğru tahmin. +10 puan','#FFD60A','#FFD60A')}
<b style="font-size:15px">Bekleyen tahminler</b>
{row('bright-tr','Küçük başla, haritanı büyüt','Hauling Empire','Patlayacak  ·  Sonuç 28 Ara','transparent','#FFD60A')}
</div>{tabbar('tab_me')}</main>'''
page('bugun/profil.html', 'Bugün: profil (koddan çizildi)', body, css_t)


# ---- onboarding, scout step 2 of 3 (inside the Profile tab)
def field(label, value, extra='', muted=False):
    return (f'<div style="display:flex;flex-direction:column;gap:8px"><div style="font-size:13px;font-weight:600;color:#DCE3EF">{label}</div>'
            f'<div style="background:#132A55;border:1px solid #284777;border-radius:12px;padding:13px 14px;font-size:15px;{"color:#B6C2D9" if muted else ""}">{value}</div>{extra}</div>')


body = f'''<main class="phone">{STATUS}<div class="scroll">
<div style="display:flex;flex-direction:column;gap:6px"><div class="muted">Adım 2 / 3</div>
<div style="display:flex;gap:4px"><i style="flex:1;height:4px;border-radius:2px;background:#fff"></i><i style="flex:1;height:4px;border-radius:2px;background:#fff"></i><i style="flex:1;height:4px;border-radius:2px;background:#1A3566"></i></div>
<h1 style="font-size:24px">Seni tanıyalım</h1><p class="t2">Adın ve kullanıcı adın kaşif profilinde görünür.</p></div>
{field('Görünen ad','Deniz')}
{field('Kullanıcı adı','deniz','<div style="color:#FFD60A;font-size:14px">Linkin bu olacak: promovote.com/@deniz</div>')}
{field('Doğum tarihi','Tarih seç','<div class="muted">PromoVote 18 yaş üstü içindir. Sadece yıl saklanır, hiç gösterilmez.</div>',True)}
<div class="g" style="opacity:.45">İleri</div>
<div style="text-align:center;color:#B6C2D9;font-size:14px">Geri</div>
<div class="g" style="margin-top:8px">Çıkış yap</div><div class="g">Hesabı sil</div>
</div>{tabbar('tab_me')}</main>'''
page('bugun/kayit.html', 'Bugün: kayıt (koddan çizildi)', body, css_t)


# ---- duel
def side(pic, who, name):
    return (f'<div style="flex:1;min-height:0;position:relative;border-radius:18px;border:2px solid #284777;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end">'
            f'<img alt="" src="{img(pic)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">'
            f'<div style="position:relative;display:flex;align-items:center;gap:10px;padding:10px;background:rgba(10,10,10,.6)"><div style="flex:1;min-width:0"><b style="font-size:13px">{who}</b>'
            f'<div class="t2" style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">{name}</div></div>'
            f'<div style="display:flex;align-items:center;gap:6px;min-height:44px;padding:0 14px;border-radius:14px;border:1.5px solid #FFD60A;font-weight:800;font-size:13px">{chevrons(16,"#FFD60A","#FFD60A")}Bu patlar</div></div></div>')


body = f'''<main class="phone">{STATUS}
<div style="display:flex;align-items:center;gap:4px;padding:0 6px;min-height:48px"><div class="iconbtn">{I['back']}</div><h1 style="font-size:20px">Düello</h1></div>
<div style="flex:1;min-height:0;display:flex;flex-direction:column;gap:8px;padding:4px 12px 26px">
<div style="display:flex;justify-content:space-between"><b style="font-size:15px">Hangisi önce patlar?</b><b style="font-size:13px;color:#FFD60A">Düello 1 / 7</b></div>
{side('bright-tr','Hauling Empire','Küçük başla, haritanı büyüt')}
{side('rocket','Dropolis','Tek bir kargo dükkanı. Bir gün, Mars.')}
<div class="muted" style="text-align:center">Ses için bir tanıtıma dokun</div></div></main>'''
page('bugun/duello.html', 'Bugün: düello (koddan çizildi)', body, css_t)
