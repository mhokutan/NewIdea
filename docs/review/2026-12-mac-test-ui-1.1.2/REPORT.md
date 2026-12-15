# 1.1.2 arayüz testi, Mac mini: YARIDA DURDURULDU (sahip kararı), 2026-12-14

Özet: yükleme ve profil fotoğrafı iki platformda GEÇTİ; U2 (iOS ve Android) ve U6 (iOS ve Android) GEÇMEDİ, kutu kuralına göre 1.1.2 build alınmaz. Kalan adımlar sahip kararıyla 21:42 NY'de durduruldu.

Kutu `docs/prompts/mac-test-ui-1.1.2.md`, dal `feat/ui-1.1.2`, commit `cae43cd`. Yalnız Mac mini, yalnız yerel API (wrangler dev --local, port 8788, CHAINS_ON, CHAIN_INTRO_ON, sezon 2026-12-13). Mağaza, dağıtım, canlı veri yok.

* Derleme: iOS Release simülatör ve Android Release APK, TEST_DEVICE=1, 20:36 ile 21:13 NY. Paketlerde `localhost:8788` var, canlı API adresi yok.
* Cihazlar: iPhone 18 Pro Max (440x956), iPhone SE 3, Android emülatör Pixel 6 (API 34).
* Hesaplar: iOS `y2` (kaşif) ve `y1` (üretici), Android `y3` (üretici); temiz kurulumlarda misafir.

## GEÇTİ
| Adım | Platform | Kanıt |
|---|---|---|
| Profil fotoğrafı (ana iş) | iOS | `POST /v1/me/media 201`, logo değişti. `y-ios-foto.jpg` |
| Video yükleme (ana iş) | iOS | `POST /v1/me/promos 201`, `PUT .../video 201`, `PUT .../poster 201`, `submit 200`, "Sent for review". `y-ios-video.jpg` |
| Profil fotoğrafı (ana iş) | Android | `POST /v1/me/media 201`. `y-android-foto.jpg` |
| Video yükleme (ana iş) | Android | `POST 201`, `PUT video 201`, `PUT poster 201`, `submit 200`, "Sent for review". `y-android-video.jpg` |
| U1 Temiz kurulum, misafir | iOS SE | 10 dakikadan uzun akış oynadı, pencere çıkmadı. `u1-ios-se.jpg` |
| U1 Temiz kurulum, misafir | Android | Pencere çıkmadı. `u1-android.jpg` |
| U5 Misafir, pencerede "Start your chain" | Android | Giriş ekranı ("Join PromoVote") doğrudan açıldı. `u5-android-start.jpg` |
| U10 Android alt sekmeler | Android | Akış, Keşfet ve Profil seçiliyken 4 etiket de görünür. `u10-android-tabs.jpg`, `u10-android-explore.jpg`, `u10-android-profile.jpg` |

## GEÇMEDİ
| Adım | Platform | Ne oldu | Ekran |
|---|---|---|---|
| U2 3 tahmin | Android | 3. tahminden hemen sonra yarış penceresi, açık duran "See your results" (tahminleri sakla) penceresinin ÜSTÜNDE açıldı. Beklenen: o pencere kapanınca en az 20 sn yarış penceresi yok. Not: emülatörde akış kaydırması adb ile ilerlemedi (Notlar), 2. ve 3. tahmin `promovote:///?v=<slug>` bağlantısıyla açılan tanıtımlarda yapıldı. | `u2-android-keep.jpg` |
| U2 3 tahmin | iOS Pro Max | Gerçek kaydırmayla 3 tahmin; 3. tahminden hemen sonra yarış penceresi açıldı, "See your results" penceresi hiç çıkmadı (Later'dan sonra ve 4. tahmin denemesinde de yok). | `u2-ios-keep.jpg`, `u2-ios-after-later.jpg` |
| U6 Misafir, Zincir ekranı | Android | Küçük çizim, tek cümle, giriş düğmesi var, ad kutusu yok; ama ekranın üst üçte ikisi boş lacivert. Giriş düğmesi alttaki hareket çubuğuna değiyor. | `u6-android-guest-chain.jpg` |
| U6 Misafir, Zincir ekranı | iOS Pro Max | Aynı: üstte büyük boş lacivert alan. | `u6-ios-guest-chain.jpg` |

## DENENMEDİ (durduruldu)
* U3 (SE'de başlatıldı: temiz kurulum, 1 tahmin, 21:20 NY'de kapatıldı; 30 dk sonraki açılış yapılmadı)
* U4 davet bağlantısı, temiz kurulum
* U5 iOS
* U7 drop sonu, girişli kaşif, 6 dil
* U8 iOS Apple girişi iptal ya da hata
* U9 bad-api ile Keşfet, Düello, akış, zincir
* U11 duman (tahmin, kaydet, takip, Düello seçimi; profil fotoğrafı yukarıda GEÇTİ)
* U1, U2 ve U6'nın SE ile Pro Max'te ikisinde birden tekrarı; U10 iOS karşılaştırması

## Notlar
* Android emülatörde (Pixel 6, API 34) akışta `adb input swipe` ile sonraki tanıtıma geçilemedi (yavaş, hızlı ve motionevent denendi; sayaç 1 / 7'de kaldı). iOS'ta aynı commit ile kaydırma çalıştı. Akış kodu 1.1.2'de değişmedi; emülatör girdisi olabilir, gerçek telefonda doğrulanmalı.
* iOS misafir zincir ekranındaki "Sign in" düğmesine bir kez dokunuldu, ekran değişmedi; tek deneme, durdurulmadan önce tekrar edilemedi.
* iOS'ta uygulamayı silmek anahtar zincirini silmiyor; temiz kurulum için `simctl keychain reset` gerekiyor (ilk Pro Max açılışı önceki `y2` oturumuyla geldi, U1 için sayılmadı).
* Derleme sırasında Mac yükü çok yükseldi (Spotlight derleme dosyalarını taradı); SE simülatöründe AXe bir kez simülatörün yeniden başlatılmasını istedi.
* Derleme çıktısı aynı commit için yeniden kullanılabilir, silinmedi: `~/mactest/u12` 7,2 GB (iOS `dd` 7,1 GB, APK kopyası `pv.apk`), ayrıca `apps/mobile/android/app/build` 0,9 GB.
