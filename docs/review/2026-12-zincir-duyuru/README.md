# Zincir yarışı duyurusu: ekran görüntüleri (web derlemesi, örnek veri)

Alındı 2026-12-09, dal `feat/zincir-duyuru`. Expo web derlemesi Playwright (Chromium) ile açıldı; API cevapları
tarayıcıda taklit edildi (örnek veri, gerçek API'ye istek yok). Ad biçimi `<ekran>-<dil>-<genişlik>-<açık|koyu>.jpg`.

* `1-popup-*`: tek seferlik tanıtım penceresi, 6 dil, 375x667 açık ve koyu; ayrıca 320x568 ve 430x932 (kelime bölünmesi
  ve çizim kontrolü).
* `1-popup-guest-*`: oturumsuz kullanıcı (en, tr, de); aynı pencere, ana düğme zincir ekranına gider, orada giriş istenir.
* `2-popup-invite-*`: uygulama davet bağlantısıyla açıldığında düğme "Koltuğunu al" (en, tr, de).
* `3-feed-strip-*`: zinciri olmayan kaşifte akışın üstündeki haftalık şerit (en, tr, de).
* `4-profile-note-*`: zinciri olan kaşifte Profil kartının altındaki not ("dalındaki 2 arkadaşın artık sayılıyor").

Not: web derlemesinde uygulama menüsü ekranın üstünde yüzer (telefonda alttadır); Profil görüntülerinde bu menü
gizlendi. Yarış haberleri ayarı ve açıklama kartı web'de yoktur (sadece telefon), Mac mini testinde görülür.
