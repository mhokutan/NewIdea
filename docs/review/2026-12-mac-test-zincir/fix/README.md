# Mac mini testi 1. tur: düzeltmelerin kanıtı (9 Aralık 2026)

Web derlemesi (Expo web, Chromium), örnek verilerle (API cevapları tarayıcıda taklit edildi, gerçek API'ye bir şey
gitmedi). 6 dil (en, es, tr, pt, de, fr), iki ekran (375x667 ve 430x932), açık ve koyu. Dosya adı: `<dil>-<genişlik>-<tema>.jpg`.
Her dosyada soldan sağa: zincir yok, Zincir, Koltuklar, Dal, Yarış, Yarışta şikâyet penceresi, Tırmanış,
Tırmanış en alt, davet, kendi davetin, Profil, Keşfet, Akış. `son-kontrol-es-tr-375-koyu.jpg`: inceleme düzeltmelerinden
sonraki son derleme.

| Hata | Durum | Kanıt |
|---|---|---|
| 1 imza anı sayıyı bir fazla gösteriyor | düzeltildi | `apps/mobile/tests/chain-text.test.mjs` (shownCounts) |
| 2 ilk sayımda (0'dan 1'e) oynamıyor | düzeltildi | aynı test (readSeen, signatureDelta) |
| 3 büyük başlıklarda harf üstü işaretler | düzeltildi | "HENÜZ ZİNCİR YOK", "AÚN NO HAY CADENA", "FÜNF PLÄTZE" ekranları |
| 4 1,000 elle yazılmış | düzeltildi | test (groupNum, i18n taraması); Yarış başlığı ve davet ekranları |
| 5 Android şikâyet penceresinde İptal yok | düzeltildi | alttan açılan pencere, İptal görünür; geri tuşu kapatır (Modal) |
| 6 Tırmanış son satır kesik | düzeltildi | Tırmanış ekranları, 375x667 dahil |
| 7 çizim alt yazının üstüne biniyor | düzeltildi | Zincir ekranları de, fr, pt, es; `chain-draw.test.mjs` |
| 8 sekmeler kelime bölüyor | düzeltildi | Profil, Keşfet, Akış ekranları |
| 9 iOS koyu açılışta siyah | düzeltildi, cihazda doğrulanmadı | `window-background.test.mjs`, yerel prebuild çıktısı; Mac mini 2. turda bakılacak |
| 10 Profil kartında toUpperCase | düzeltildi | test (upper) |

Not: web, `adjustsFontSizeToFit` desteklemez; telefonda yazılar gerekirse küçülür, web görüntüsünde sığmayan "..." olur.
Yarıştaki dikey "bis 1.000" bitiş yazısı web'de kesik görünüyor (eski davranış, telefonda tam); 2. turda bakılır.
