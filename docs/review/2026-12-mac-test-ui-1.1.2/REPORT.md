# 1.1.2 arayüz testi, Mac mini: GEÇTİ, 2026-12-14

Özet: son uç `0611110` ile U1 ile U11 arasındaki tüm satırlar iki platformda (U7 Android dahil) ve yükleme işleri GEÇTİ; açık GEÇMEDİ satırı yok. İlk turdaki U2 ve U6 hataları `cfdc153` ile, U7 çift noktası ve açık pencere notu `0611110` ile düzeldi ve yeniden denendi.

Kutu `docs/prompts/mac-test-ui-1.1.2.md`, dal `feat/ui-1.1.2`. Yalnız Mac mini, yalnız yerel API (wrangler dev --local, port 8788, CHAINS_ON, CHAIN_INTRO_ON, sezon 2026-12-13). Mağaza, dağıtım, canlı veri yok.

* Derlemeler: `cae43cd` (20:36 ile 21:13 NY), `cfdc153` (21:51 ile 22:10), `0611110` (22:59 ile 23:27). Hepsi iOS Release simülatör ve Android Release APK, TEST_DEVICE=1; paketlerde `localhost:8788` var, canlı API adresi yok.
* Cihazlar: iPhone 18 Pro Max (440x956), iPhone SE 3, Android emülatör Pixel 6 (API 34).
* Hesaplar: yerel test hesapları `y1`, `y3` (üretici), `y2` (kaşif); temiz kurulumlarda misafir.

## GEÇTİ
| Adım | Platform | Derleme | Kanıt |
|---|---|---|---|
| Profil fotoğrafı (ana iş) | iOS, Android | cae43cd | `POST /v1/me/media 201`. `y-ios-foto.jpg`, `y-android-foto.jpg` |
| Video yükleme (ana iş) | iOS, Android | cae43cd | `POST promos 201`, `PUT video 201`, `PUT poster 201`, `submit 200`, "Sent for review". `y-ios-video.jpg`, `y-android-video.jpg` |
| U1 Temiz kurulum, misafir | iOS SE, Android | cae43cd | 10 dakikadan uzun akış, pencere çıkmadı. `u1-ios-se.jpg`, `u1-android.jpg` |
| U2 3 tahmin | iOS Pro Max | cfdc153 | Temiz kurulum, 3. tahminden ~8 sn sonra yalnız "See your results"; yarış penceresi binmedi. "Not now" sonrası pencere 23 sn sonra, akış oynarken geldi. `u2-ios-keep-2.jpg`, `u2-ios-popup-after.jpg` |
| U2 3 tahmin | Android | cfdc153 | 3. tahminden sonra yalnız "See your results". "Not now" sonrası pencere akışın üstünde geldi (süre ölçülemedi, Notlar). `u2-android-keep-2.jpg`, `u2-android-popup-after.jpg` |
| U3 2. oturum | iOS SE | cfdc153 | 21:20'de kapatılan misafir uygulaması 22:11'de açıldı; pencere 9 sn sonra akış üstünde. `u3-ios-se.jpg` |
| U4 Temiz kurulum, davet bağlantısı | iOS SE, Android | cfdc153, 0611110 | `promovote://z/<kod>` ile "Viewer Y2 saved you a seat" ekranı ve "Take your seat" penceresi hemen; misafir "Take the seat" giriş ekranını açıyor. `u4-ios-invite.jpg`, `u4-ios-take-seat.jpg`, `u4-ios-seat-signin.jpg`, `z-android-popup-before.jpg` |
| U5 "Start your chain" | iOS SE, Android | cfdc153, cae43cd | Giriş ekranı doğrudan açıldı. `u5-ios-se.jpg`, `u5-android-start.jpg` |
| U6 Misafir, Zincir ekranı | iOS Pro Max, Android | cfdc153 | Ortalanmış, boş lacivert alan yok, düğme güvenli alanın üstünde; "Sign in" tek dokunuşla ortak giriş sayfasını açıyor. `u6-ios-guest-chain-2.jpg`, `u6-ios-signin-tap.jpg`, `u6-android-guest-chain-2.jpg`, `u6-android-signin-tap.jpg` |
| U7 Drop sonu, girişli kaşif, 6 dil | iOS Pro Max | cfdc153, 0611110 | "Today you made 4 calls. First result Dec 21. New drop tomorrow at 7:00 PM." 4 sayısı yerel veritabanıyla tutuyor (3 misafir tahmini girişle taşındı, 1 yeni). Tek zincir satırı, üstte şerit yok. en, tr, es temiz; pt, de, fr çift noktası `0611110` ile tek noktaya indi. `u7-ios-en-2.jpg`, `u7-ios-tr.jpg`, `u7-ios-es.jpg`, `u7-ios-pt-2.jpg`, `u7-ios-de-2.jpg`, `u7-ios-fr-2.jpg` |
| U8 Apple girişi iptal | iOS SE | cfdc153 | "Sign in with Apple did not work. Try again." ve TR "Apple ile giriş olmadı. Tekrar dene."; teknik yazı yok. `u8-ios-apple-cancel.jpg`, `u8-ios-apple-cancel-tr.jpg` |
| U9 bad-api | iOS Pro Max | cfdc153 | html500, empty, garbage, wrong modlarında akış, Düello, Keşfet ve zincir "We could not connect" ve "Try again"; çökme yok. Gerçek API geri gelince dört ekranda "Try again" çalıştı. `u9-ios-feed.jpg`, `u9-ios-duel.jpg`, `u9-ios-explore.jpg`, `u9-ios-chain.jpg`, `u9-ios-explore-recovered.jpg` |
| U10 Android alt sekmeler | Android | cae43cd | 4 etiket hep görünür. `u10-android-tabs.jpg`, `u10-android-explore.jpg`, `u10-android-profile.jpg` |
| U11 Duman | iOS Pro Max | cfdc153 | Tahmin, kaydet (`POST /v1/saves 200`), takip (`POST /v1/follows 200`), Düello seçimi (`POST /v1/duel 200`), profil fotoğrafı (`POST /v1/me/media 201`, `PATCH /v1/me 200`). `u11-ios-duel.jpg`, `u11-ios-profile-photo.jpg` |
| Açık pencerede zincir bağlantısı | iOS SE, Android | 0611110 | Yarış penceresi açıkken `promovote://chain`: pencere kapandı, zincir ekranı göründü. `z-ios-popup-before.jpg`, `z-ios-chain-after.jpg`, `z-android-popup-before.jpg`, `z-android-chain-after.jpg` |

| U7 Drop sonu, girişli kaşif, 6 dil | Android | 0611110 (15 Ara 00:00 sonrası) | NY gece yarısını geçtiği için bugünkü tahmin 0: "You watched the whole drop. Make a call next time... First result Dec 21. New drop today at 7:00 PM." 6 dilde doğru, tarihlerde tek nokta, tek zincir satırı, üstte şerit yok. `u7-android-en.jpg`, `u7-android-tr.jpg`, `u7-android-es.jpg`, `u7-android-pt.jpg`, `u7-android-de.jpg`, `u7-android-fr.jpg` |
| U9 bad-api | Android | 0611110 | html500, empty, garbage modlarında akış, Düello, Keşfet, zincir "We could not connect" ve "Try again"; çökme yok. API geri gelince dört ekranda "Try again" çalıştı. `u9-android-chain-html500.jpg`, `u9-android-chain-recovered.jpg`, `u9-android-explore-recovered.jpg`, `u9-android-duel-recovered.jpg`, `u9-android-feed-recovered.jpg` |
| U11 Duman: kaydet, takip, Düello | Android | 0611110 | `POST /v1/saves 200`, `POST /v1/follows 200`, `POST /v1/duel 200` (Düello 2/7'ye geçti). `u11-android-save-follow.jpg`, `u11-android-duel.jpg` |

## GEÇMEDİ
Yok. İlk turdaki GEÇMEDİ satırları (U2 iOS ve Android, U6 iOS ve Android, `cae43cd`) yukarıda yeni derlemeyle GEÇTİ; eski görüntüler `u2-ios-keep.jpg`, `u2-ios-after-later.jpg`, `u2-android-keep.jpg`, `u6-ios-guest-chain.jpg`, `u6-android-guest-chain.jpg`.

## DENENMEDİ
* U7 iPhone SE (Pro Max ve Android'de denendi).
* U7 Android'de "Bugün N tahmin" satırı: Android turu NY gece yarısından sonra yapıldı, bugünkü tahmin 0 olduğu için sıfır satırı görüldü (iOS'ta 4 tahmin satırı denendi).

## Notlar
* Android temiz kurulumun ilk açılışında bir kez "We could not connect" çıktı, "Try again" ile akış geldi; tekrar etmedi, adb yönlendirme zamanlaması sayıldı. `u2-android-start-2.jpg`
* Android emülatörde `adb shell input swipe 540 1600 540 400 150` bazen ilerliyor bazen ilerlemiyor (3 denemede 2); son tanıtımdan drop sonuna hiç geçmedi. Hızlı ve uzun kaydırma `input swipe 540 2000 540 200 80` her seferinde çalıştı. iOS'ta kaydırma her seferinde çalıştı.
* Android'de `promovote:///?v=<slug>` bağlantısı akışı 1 / 7'de açtı, istenen tanıtıma gitmedi (bu turda; ilk turda çalışmıştı).
* Zinciri olan kaşife (y2) Android'de girişten sonra yarış penceresi "Start your chain" düğmesiyle çıktı; kullanıcının zaten zinciri var.
* Android U7, U9, U11 ek turu `0611110` ile 23:43 ile 00:25 NY arasında yapıldı.
* U2 Android'de pencere süresi ölçülemedi: pencere açıkken `uiautomator dump` takılıyor. Pencere yalnız sayfa kapandıktan sonra, akışın üstünde geldi; iOS'ta aynı kodla 23 sn ölçüldü.
* Küçük gözlem: girişli kaşifin "No chain yet" ekranında üst yarı boş lacivert (U6 yalnız misafir ekranını kapsıyor). Zincir satırında sıfır için pt "0 elo ativo" ve fr "0 maillon actif" tekil; de "0 aktive Glieder" çoğul.
* iOS'ta uygulamayı silmek anahtar zincirini silmiyor; temiz kurulum için `simctl keychain reset` gerekiyor.
* Derleme sırasında Mac yükü çok yükseldi (Spotlight); zamana bağlı adımlar yük 20'nin altına inince yapıldı.

## 2669ec9 kontrolü (Android, 2026-12-15 00:27 ile 01:04 NY)
Yarış penceresi dört senaryoda GEÇTİ: zincirli hesap (y2) 3 tahminde pencere yok; misafir 3 tahminde önce "See your results", kapatınca 12 ile 20 sn sonra pencere; zincirsiz yeni kaşif (y4) 3. tahminde pencere var; davet bağlantısında koltuk ve pencere hemen. Profil fotoğrafı `POST /v1/me/media 201`. iOS ve ikinci oturum DENENMEDİ.
* y4 akışı: temiz kurulum, misafirken 0 tahmin; e-postayla giriş; profil yokken 1/7'deki (Hauling Empire) "Will blow up" düğmesine 3 kez dokunuldu, her seferinde "Finish your profile" açıldı; profil tamamlandı (`POST /v1/onboarding 201`); sonra 3/7 ve 4/7'de 2 tahmin (`POST /v1/calls 201` iki kez; bu iki isteği izlemeye profil sonrasında başladım). Profilde 3 açık tahmin göründü; üçüncüsü büyük ihtimalle profil bitince yapılan saklı Hauling Empire dokunuşu, onun isteği izleme başlamadan gitmiş olabilir. Pencere 3. tahminden sonra görüldü.
