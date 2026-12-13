# 1.1.1 yükleme testi, ikinci tur (Y5 ve Y9 düzeltmeleri), 2026-12-13

Kutu: `docs/prompts/mac-test-foto-2.md`, dal `fix/profil-foto`, commit `13b4f2e`. Yalnız Mac mini, yalnız yerel API (wrangler dev --local, port 8788), mağaza ve canlı yok.

```
13b4f2e 1.1.1: iOS upload never hangs (foreground session plus stall timer), iOS poster waits for the player, upload errors visible
fa6e3d4 Mac upload test: 8 of 10 rows pass, Y5 iOS poster and Y9 iOS error text fail
72c0d0c 1.1.1: photos and banner upload from disk like videos, translated upload errors, owner chain preview, 4 upload Mac box
```

* Derleme (iOS Release simülatör ve Android Release APK, ilk turdaki betik, TEST_DEVICE=1): 12:13 ile 12:29 New York, yaklaşık 16 dakika. Paketlerde `localhost:8788` var, canlı API adresi yok.
* Deneme: 12:33 ile 12:54 New York (araya CEO site okuması girdi; deneme süresi yaklaşık 15 dakika).
* Hesaplar: iOS `y1` (üretici), `y2` (izleyici), Android `y3`. Simülatör iPhone (440x956 nokta), emülatör px7a35.

## Sonuç: 7 adımın 7si GEÇTİ, duman testleri GEÇTİ

| Adım | Platform | Sonuç | Süre | Metin ya da günlük satırı |
|---|---|---|---|---|
| R1 Poster | iOS | GEÇTİ | gönderim 7 sn | `POST /v1/me/promos 201`, `PUT .../video 201`, `PUT .../poster 201`, `submit 200`; uyarı metni yok; kendi sayfasında ve soğuk açılışta poster ilk kare; `y2` izleyici üretici sayfasında posteri görüyor |
| R2 Poster, ikinci video | iOS | GEÇTİ | gönderim 5 sn | Simülatörün kendi ekran kaydı (25 sn, avconvert ile 960x540, 14 MB). `PUT .../poster 201`; kendi sayfasında ve `y2`'den poster görünüyor |
| R3 Hata metni en | iOS | GEÇTİ | 8 sn | Ekranın en üstünde: "Could not reach PromoVote. Check your connection and try again." Simge durdu |
| R4 Hata metni tr | iOS | GEÇTİ | 2 sn | En üstte: "PromoVote'a ulaşılamadı. Bağlantını kontrol et ve tekrar dene." |
| R5 API açılınca yükleme | iOS | GEÇTİ | 3 sn | Aynı ekranda yeniden seçim: `POST /v1/me/media 201`, logo göründü, hata metni kalktı |
| R6 Video, API kapalı | iOS | GEÇTİ | 1 sn | Gönder düğmesinin üstünde: "Upload failed. Check your connection and try again." Uygulama donmadı. API açılınca aynı "Send for review" ile `POST 201`, `video 201`, `poster 201`, `submit 200`, "Sent for review" |
| R7 Hata yeri | Android | GEÇTİ | en 4 sn, tr 4 sn | Başlığın hemen altında, kaydırmadan: "Could not reach PromoVote. Check your connection and try again." ve "PromoVote'a ulaşılamadı. Bağlantını kontrol et ve tekrar dene." |

Duman testleri (ilk turda geçen yüklemeler bozulmadı mı):

| Ne | Platform | Sonuç | Günlük |
|---|---|---|---|
| Profil fotoğrafı | iOS | GEÇTİ | R5 ile aynı: `POST /v1/me/media 201` |
| Video ve poster | iOS | GEÇTİ | R1 ve R2 |
| Profil fotoğrafı | Android | GEÇTİ | `POST /v1/me/media 201`, logo değişti |
| Video ve poster | Android | GEÇTİ | `POST 201`, `PUT video 201`, `PUT poster 201`, `submit 200`, "Sent for review" |

* `grep upload_rejected ~/mactest/yukleme2-api.log`: 0 satır. `poster_make_failed` ya da `poster_upload_failed`: 0.

## Notlar
* API kapalıyken uygulama yeniden açılırsa Profil sekmesi "You are offline / Try again / Sign out" gösteriyor; bu yüzden R6 için yükleme formu API açıkken açıldı, API "Send for review"dan hemen önce durduruldu.
* R5'te seçilen logo, profil kaydedilmeden de üretici sayfasında görünür oldu (yükleme anında profile yazılıyor). İlk turda da böyleydi.
* Eski Y5 tanıtımı (ilk tur, poster yok) hâlâ gri; yeni build ile yüklenenler posterli.

## Ekran görüntüleri
`r1-ios-own-poster.jpg`, `r1-ios-viewer-y2.jpg`, `r2-ios-own-poster.jpg`, `r3-ios-en-error.jpg`, `r4-ios-tr-error.jpg`, `r6-ios-video-error.jpg`, `r7-android-en-error.jpg`, `r7-android-tr-error.jpg`.
