# Mac yükleme testi: profil fotoğrafı, kapak, tanıtım videosu, poster

Tarih: 13 Aralık 2026, New York saati. Yer: Mac mini (SSH ile, Windows'ta emülatör ya da simülatör açılmadı).
Dal: `fix/profil-foto`, uç `72c0d0c` (1.1.1: photos and banner upload from disk like videos, translated upload errors, owner chain preview, 4 upload Mac box).
Yalnız yerel test: API `wrangler dev --local` port 8788, yerel D1 ve yerel R2. Mağaza, dağıtım ya da canlı veritabanı yok.

## Sonuç kısaca

**8 satır GEÇTİ, 2 satır GEÇMEDİ (Y5, Y9).** Kutu kuralına göre 1.1.1 build'i alınmamalı.

1. **Y5 iOS poster yok.** Video yüklendi ve oynuyor ama poster hiç gönderilmedi; üretici sayfasında kutu gri.
   Sunucu günlüğünde iOS için `PUT /v1/me/promos/<id>/poster` satırı yok, yönetici listesinde `poster_url: null`.
   Android'de aynı akış posteri gönderdi (`PUT .../poster 201`) ve poster videonun ilk saniyesi (720x1280).
   Kod: `apps/mobile/src/app/upload.tsx` içindeki `makePoster` hata yutuyor (`catch { return null; }`); iOS simülatöründe
   `generateThumbnailsAsync([1])` boş dönüyor ya da hata veriyor, kullanıcıya bir şey söylenmiyor. Gerçek iPhone'da denenmedi.
2. **Y9 iOS hata metni çıkmıyor.** API kapalıyken fotoğraf seçilince yükleme simgesi sonsuza kadar dönüyor:
   İngilizce 2,5 dakika, Türkçe 75 saniye beklendi, hiçbir hata metni çıkmadı, uygulama çökmedi.
   API yeniden açılınca bekleyen yükleme sunucuya hiç ulaşmadı (günlükte istek yok). Vazgeç, yeniden aç, tekrar seç: `201`, geçti.
   Olası neden: `sendFile` içinde `FileSystem.uploadAsync` iOS'ta bağlantı yokken bekliyor (zaman aşımı yok).
   Android'de aynı durumda hata metni çıkıyor (aşağıda).

## Sonuç tablosu

| Adım | Platform | Seç | Yükle | Kendi profili | İkinci hesap | Kapat aç | Sonuç | Not |
|---|---|---|---|---|---|---|---|---|
| Y1 JPEG | iOS | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | **GEÇTİ** | `POST /v1/me/media 201`; sunucu 512x512 JPEG, 11.418 bayt |
| Y2 HEIC | iOS | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | **GEÇTİ** | HEIC JPEG'e çevrildi (`ffd8ffe0`), 512x512, 11.437 bayt |
| Y3 10 MB+ | iOS | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | **GEÇTİ** | `buyuk.jpg` 11.279.632 bayt, 3200x3200; sunucuda 512x512, 95.842 bayt |
| Y4 Kapak | iOS | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | **GEÇTİ** | `ekran.png` 1500x600 PNG; sunucuda 1500x500 JPEG, 22.811 bayt |
| Y5 Video + poster | iOS | GEÇTİ | Video GEÇTİ, poster GEÇMEDİ | Video oynar, poster gri | Poster gri | Poster gri | **GEÇMEDİ** | Poster isteği hiç gitmedi, yukarıda madde 1 |
| Y6 Fotoğraf | Android | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | **GEÇTİ** | `kare.jpg` (6.431 bayt) ve galeriden `buyuk.jpg` (105.338 bayt), ikisi de 512x512 JPEG |
| Y7 Kapak | Android | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | **GEÇTİ** | 1500x500 JPEG, 12.662 bayt |
| Y8 Video + poster | Android | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | **GEÇTİ** | `PUT .../video 201`, `PUT .../poster 201`; poster ilk kare, 720x1280, 62.946 bayt |
| Y9 Hata metni | iOS | GEÇTİ | Hata metni yok | | | | **GEÇMEDİ** | Simge sonsuz dönüyor; yukarıda madde 2 |
| Y10 Ret günlüğü | Sunucu | | | | | | **GEÇTİ** | `grep upload_rejected` sonucu 0 satır |

## Nasıl kontrol edildi

* **Seç**: iOS fotoğraf seçici ve kırpma, Android fotoğraf seçici ve CROP.
* **Yükle**: API günlüğünde `POST /v1/me/media 201` (fotoğraf, kapak) ya da `POST /v1/me/promos`, `PUT .../video`, `PUT .../poster`, `POST .../submit`; hata satırı yok.
* **Kendi profili**: Profil sekmesi ve "View public page" ekran görüntüsü.
* **İkinci hesap**: her adımda oturumsuz `GET /v1/profiles/<handle>` ile sunucunun verdiği dosya indirildi (http 200, ilk baytlar, piksel boyutu).
  Ayrıca arayüzde ikinci bir izleyici hesabıyla (Scout) Keşfet üzerinden üretici sayfası açıldı:
  iOS üreticisi (Y1 ile Y5'in son hali) ve Android üreticisi (Y6 ile Y8) bu hesaptan görüldü. Y1 ile Y3 arasında logo her adımda değiştiği için
  arayüzden ikinci hesap görünümü yalnız son logo için var; ara adımlar sunucu kontrolüyle doğrulandı.
* **Kapat aç**: `simctl terminate` + `launch` (iOS), `am force-stop` + yeniden açma (Android), sonra yeniden bakıldı.
* Video tanıtımlar yerel yönetici ucu ile onaylandı (`/v1/admin/review/<id>` `approve`, 200).

## Y9 ayrıntı (hata metinleri aynen)

| Platform | Dil | Ekrandaki metin | Not |
|---|---|---|---|
| iOS | İngilizce | (metin yok, yükleme simgesi dönüyor) | 2,5 dakika beklendi; API açılınca da ilerlemedi |
| iOS | Türkçe | (metin yok, yükleme simgesi dönüyor) | 75 saniye beklendi |
| Android | İngilizce | `Could not upload the photo. Try again.` | Metin formun en altında, Kaydet düğmesinin üstünde; görmek için aşağı kaydırmak gerekiyor |
| Android | Türkçe | `Fotoğraf yüklenemedi. Tekrar dene.` | Aynı yer |

API yeniden açıldıktan sonra iOS'ta Vazgeç, yeniden aç, tekrar seç: `POST /v1/me/media 201`.

## Ek gözlemler (bloklamıyor)

* API kapalıyken Android'de Profili düzenle ekranı boş açılıyor (bio ve kategori boş, logo baş harf). Bu haldeyken
  kaydetmek profili boş verilerle ezebilir; denenmedi.
* Android'de yükleme hata metni ekranın altında kalıyor; kullanıcı fotoğrafa bakarken görmüyor.
* Keşfet aramasında yeni üretici handle'ı (`teststudioy1`) "Nothing matches yet." verdi; üretici şeridinde görünüyor.
* `promovote://@handle` derin bağlantısı iOS'ta "Unmatched Route" açtı (üretici sayfası yerine).
* Android test hesabında handle `teststudioy3teststudioy3` oldu: uygulama handle alanını addan önceden dolduruyor, test betiği üstüne yazdı. Uygulama hatası değil.

## Ortam

* iOS: iPhone 18 Pro Max simülatörü, iOS 27.0, Release yapı.
* Android: `px7a35` emülatörü (API 35), Release APK, `adb reverse tcp:8788 tcp:8788`.
* Yapı süresi: iOS ve Android Release, 10:38 ile 11:01 arası, yaklaşık 23 dakika (`** BUILD SUCCEEDED **`, `GRADLE_EXIT=0`). Paketlerde `localhost:8788` var, canlı API adresi yok.
* Test süresi: 11:02 ile 12:05 arası, yaklaşık 63 dakika (Android emülatörünün açılması yaklaşık 9 dakika sürdü).
* Test dosyaları: `kare.jpg` 800x800 (22,5 KB), `kare.heic` (6,3 KB), `ekran.png` 1500x600 (28 KB), `buyuk.jpg` 3200x3200 (11.279.632 bayt), `video.mp4` 15,4 s 720x1280 (327 KB).

## Ekran görüntüleri

`y1-*` ile `y4-*`: iOS fotoğraf ve kapak adımları (`-sec` seçim sonrası, `-own` kendi profili, `-cold` kapat aç sonrası).
`y5-*`: iOS video (`y5-cold-own` gri poster, `y5-play` video oynuyor).
`y-ios-viewer`: iOS ikinci hesaptan iOS üreticisi. `y8-viewer-ios`: iOS ikinci hesaptan Android üreticisi.
`y6-*`, `y7-*`, `y8-*`: Android. `y8-poster-server.jpg`: sunucudaki Android posteri.
`y9-ios-en`, `y9-ios-tr`, `y9-ios-after`: iOS hata yok, simge dönüyor. `y9-ios-recover`: yeniden deneme geçti.
`y9-and-en`, `y9-and-tr`: Android hata metinleri.
Ekranlarda giriş kodu ya da kişisel e-posta yok.
