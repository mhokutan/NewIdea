# 1.1.1 davet girişi: tanıtım penceresini kapatma kutusu (promovote-dev, 2026-12-21)

**UYGULANDI** 2026-12-21 23:56 UTC, sahibin onayıyla. Yeni sürüm 887be840 (kod aynı). Canlı kontrol: `chainIntro` false, `chainRace` true.

Sorun: 1.1.1'de davet linkiyle gelen kişi "Take the seat" deyince tek seferlik yarış penceresi giriş ekranının üstüne açılıyor. 1.2.0'da düzeldi.

Deneme (1.1.1 kodu, tarayıcı, yerel API): anahtar `1` iken pencere giriş alanını kapatıyor; `0` iken giriş ekranı açılıyor ve alana dokunuluyor. Telefonda denenmedi.

Bedeli: pencere herkese kapanır, yarışı henüz görmemiş kişiye duyuru çıkmaz. Yarışın kendisi, davetler ve bildirimler aynı kalır. Yalnız 1.1.1'e kapatılamaz, uygulama bu istekte sürümünü göndermiyor.

## Uygulama (`services/api` içinde)
`printf 0 | npx wrangler secret put CHAIN_INTRO_ON`

Kod dağıtımı yok; ayar yeni bir sürüm numarası oluşturur. API yayın kutusu aynı gün uygulanacaksa bu adım ondan sonra yapılsın ya da kutudaki "en üst sürüm" yeniden okunsun.

## Kontrol
`curl -s https://api.promovote.com/v1/app/flags` cevabında `"chainIntro":false` ve `"chainRace":true`.

## Yeniden açma
1.2.0 iki mağazada yayınlanıp kullanıcıların çoğu geçince: `printf 1 | npx wrangler secret put CHAIN_INTRO_ON`
