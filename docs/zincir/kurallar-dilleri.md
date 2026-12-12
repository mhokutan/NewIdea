# Zincir yarışı kuralları: 6 dil (2026-12-12)

Taslak, avukat okuması bekliyor. Hukuki tavsiye değildir.

## Ne yapıldı
* İngilizce sayfa (`web/landing/public/zincir-kurallar.html`) asıl metin olarak kaldı. Çeviriler:
  `zincir-kurallar-es.html`, `-tr`, `-pt` (Brezilya), `-de`, `-fr`. Aynı bölümler, aynı `#season-dates` çapası,
  aynı bilgiler, yeni söz yok. Her çeviride "Çeviriler farklıysa İngilizce sürüm geçerlidir" satırı var.
* Terimler uygulamayla aynı: Türkçede Zincir, halka, Kaşif, Üretici, tanıtım, tahmin; Almancada Scout, Creator,
  Einschätzung; Portekizcede corrente, vaga, palpite; İspanyolcada cadena, asiento, predicción, Explorador;
  Fransızcada chaîne, place, avis.
* Her sayfada küçük dil seçici ve `hreflang` bağlantıları var.
* Değişiklik gerekirse 6 dil birlikte değişir.

## Dil nasıl seçiliyor
`promovote.com/zincir-kurallar` adresini Worker (`web/landing/src/index.js`, `rulesLang`) karşılar:
1. `?lang=es|tr|pt|de|fr|en` varsa o dil.
2. Yoksa tarayıcının `Accept-Language` başlığı (q değerlerine göre, `pt-BR` gibi bölge ekleri `pt` sayılır).
3. Hiçbiri uymazsa İngilizce.
Sayfa `CHAINS_ON` kapalıyken de açık (App Review için). Cevapta `Content-Language` ve `Vary: Accept-Language` var.

## Uygulamadaki bağlantı
`apps/mobile/src/app/chain.tsx` kuralları `WebBrowser.openBrowserAsync('https://promovote.com/zincir-kurallar')`
ile açıyor, `?lang=` göndermiyor. Uygulama kodu değişmedi (build donmuş daldan çıkıyor). iOS'ta
SFSafariViewController ve Android'de Chrome Custom Tabs, telefonun dil ayarına göre `Accept-Language`
gönderir; bu yüzden Worker telefonun dilini seçer. İstisna: kullanıcı uygulama dilini telefondan farklı seçtiyse
(iOS uygulama başına dil) tarayıcı telefonun genel dilini gönderebilir; sayfadaki dil seçici bunu çözer.
Sonraki sürüm için öneri: bağlantıya `?lang=${lang}` eklemek (`apps/mobile/src/lib/i18n.ts` içindeki `lang`).

## Yayına alma
Kurallar dosyaları (6 html) ve `web/landing/src/index.js` içindeki değişiklik, canlı promovote-landing tabanına
(önce `wrangler deployments list`, uzak dalı birleştir) yarış açılmadan önce, kurucu onayıyla deploy edilir.
Testler: `node --test web/landing/tests/zincir.test.mjs`.
