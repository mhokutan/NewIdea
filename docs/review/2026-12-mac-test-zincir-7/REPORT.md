# Mac mini zincir testi, 7. tur: GEÇMEDİ

**Kısa özet:** 6. turun Android küçük bulguları düzeldi. Geri bildirimde "Send" artık klavyenin üstünde (en, tr, de), doğum tarihi seçicisi kendiliğinden açılmıyor, "Cancel" ve geri tuşu kapatıyor. Bozuk API turunda (G5) 7 modun hiçbirinde çökme yok. Tek satır GEÇMEDİ:

1. **iPhone Pro Max, giriş (G4):** 30 denemede 25 geçti. 5 denemede (3, 6, 11, 13, 14) "Send code" klavyenin arkasında kaldı. Düğmenin alt kenarı 665, klavyenin üstü 609. Temiz kurulumda da soğuk açılışta da oluyor.

Kural gereği mağaza ekran görüntüsü çekilmedi, build alınmaz.

## Kimlik

* **Uç:** `61d06a7` (`test/zincir-renk-b`), düzeltmeler `9981453` dahil. Bütün sonuçlar bu uçta alındı.
* **Tarih ve saat:** 11 Aralık 2026, New York saati. Kilit 21.56'da alındı (Hauling paneli bitene kadar beklendi).
* **Ortam:** Mac mini, Windows'tan SSH. Windows'ta emülatör ya da simülatör açılmadı.
* **Mac mini kuralı:** `~/hq/BUILD.lock` alındı, başlarken yük 2'ydi. Tur boyunca başka derleme ya da test başlatılmadı.
* **Cihazlar:**
  * iPhone SE simülatörü (375 x 667);
  * iPhone Pro Max simülatörü (440 x 956);
  * Android küçük emülatör `z5small` (720 x 1280 piksel).
  * Hepsi Release derlemesi, `EXPO_PUBLIC_TEST_DEVICE=1` ile.

## Kurulum ve canlıdan ayrılık

* **Derleme:** `~/mactest/z6-build.sh` ile alındı. Paket kontrolü:
  * iOS `main.jsbundle`: `localhost:8788` 1, `api.promovote.com` **0**;
  * Android `index.android.bundle` (APK içinden `unzip -p`): `10.0.2.2:8788` 1, canlı **0**.
* **Yerel API kapısı 8788.** 8787'ye bağlanılmadı. `/health` 200 verdi.
* **Canlı veritabanına yazma yok.** Bütün hesaplar ve geri bildirimler yerel D1'de.
* **Hesaplar:** G1, G2 ve G3 için yeni yerel hesap `k7@local.test`. G4'te kod gönderilmedi, yalnız e-posta yazıldı. G5'te iPhone SE misafir, Android küçük `k7` ile girişli.

## Sonuç tablosu

| Adım | iOS SE en | Pro Max en | And. küçük en | And. küçük tr | And. küçük de |
|---|---|---|---|---|---|
| G1 Geri bildirim Send | yapılmadı (kutuda yok) | yapılmadı (kutuda yok) | GEÇTİ | GEÇTİ | GEÇTİ |
| G2 Seçici kendiliğinden açılmıyor | yapılmadı (kutuda yok) | yapılmadı (kutuda yok) | GEÇTİ | yapılmadı (kutuda yok) | yapılmadı (kutuda yok) |
| G3 Cancel, geri, OK | yapılmadı (kutuda yok) | yapılmadı (kutuda yok) | GEÇTİ | yapılmadı (kutuda yok) | yapılmadı (kutuda yok) |
| G4 Giriş Send code (N / 30) | yapılmadı (kutuda yok) | **GEÇMEDİ (25 / 30)** | yapılmadı (kutuda yok) | yapılmadı (kutuda yok) | yapılmadı (kutuda yok) |
| G5 Bozuk API, çökme yok (7 mod) | GEÇTİ | yapılmadı (kutuda yok) | GEÇTİ | yapılmadı (kutuda yok) | yapılmadı (kutuda yok) |
| Mağaza ekran görüntüleri | yapılmadı (G4 geçmedi) | yapılmadı (G4 geçmedi) | yapılmadı (G4 geçmedi) | yapılmadı (G4 geçmedi) | yapılmadı (G4 geçmedi) |

## GEÇMEDİ satırı

* **G4, iPhone Pro Max, en:** temiz kurulum ya da soğuk açılış, tanıtımda "Later", Profil, "Sign in", "Continue with email", e-posta alanına dokunup yazma.
  * **Ne oldu:** 30 denemenin 5'inde (3, 6, 11, 13, 14) form klavyeye göre yukarı kalkmadı. Alanın alt kenarı 608 (klavye üstü 609, alan ancak görünüyor), "Send code" düğmesinin alt kenarı 665, düğme klavyenin arkasında.
  * **Beklenen:** 30'un 30'unda düğme klavyenin üstünde. Geçen denemelerde alan 539, düğme 596.
  * **Görüntü:** `g4-pm-fail.jpg` (3, 6, 11, 13, 14. denemeler ve karşılaştırma için geçen 1. deneme).
  * **Not:** iki durum arasında ara değer yok. Ya tam kalkıyor (596) ya hiç kalkmıyor (665). Bu, klavye olayı ile ölçüm arasında bir yarış olduğunu düşündürüyor. 6. turda 9 denemede 1'di; bu turda 30'da 5.

## Ayrıntılar

### G1. Android küçük, geri bildirim, "Idea" (k7 hesabı)

Klavyenin üstü her durumda 682 piksel.

| Dil | Satır | Alan üst | Alan alt | Send üst | Send alt | Sonuç | Gönderim |
|---|---|---|---|---|---|---|---|
| en | 4 | 258 | 498 | 570 | 658 | GEÇTİ | |
| en | 8 | 258 | 498 | 570 | 658 | GEÇTİ | 201, "Thank you!" kartı |
| tr | 4 | 258 | 498 | 570 | 658 | GEÇTİ | |
| tr | 8 | 258 | 498 | 570 | 658 | GEÇTİ | 201, "Teşekkürler!" kartı |
| de | 4 | 258 | 498 | 570 | 658 | GEÇTİ | |
| de | 8 | 258 | 498 | 570 | 658 | GEÇTİ | 201, "Danke!" kartı |

Alan 8 satırda büyümüyor, içinde kayıyor. "Send" her an tam görünür. Görüntü: `g1-android.jpg`.

### G2. Android küçük, yeni hesap `k7@local.test`, kurulum, "Scout"

* Giriş kodu yerel günlükten alındı, doğrulama 200.
* 2. adımda ("About you") seçici açılmadı. 9 saniye beklendi, yine açılmadı.
* Tarih düğmesi: "Date of birth: Choose a date".
* Görüntü: `g2g3-android.jpg` (ilk kare).

### G3. Android küçük, tarih penceresi

| Hareket | Sonuç |
|---|---|
| Düğmeye dokun, "CANCEL" | pencere kapandı, düğme "Choose a date" |
| Düğmeye dokun, geri tuşu | pencere kapandı, düğme "Choose a date" |
| Düğmeye dokun, "OK" | pencere kapandı, düğme "12/11/2008" |
| Ad alanına "Kemal" yaz | pencere açılmadı, klavye üstü 682 |
| Kullanıcı adı alanına yaz | pencere açılmadı |
| Klavyeyi geri tuşuyla kapat | pencere açılmadı, tarih korunuyor |

Sonra 18 yaş kutusu işaretlenip profil oluşturuldu. Görüntü: `g2g3-android.jpg`.

Not: pencerenin düğmeleri büyük harfli ("CANCEL", "OK"). Test aracının ilk denemesi küçük harfli adı aradığı için boşa gitti. Doğru adla tekrarlandı, yukarıdaki tablo o tekrarın sonucu.

### G4. iPhone Pro Max, 30 deneme

* 1 ile 10 arası temiz kurulum: uygulama silinip yeniden kuruldu, simülatörün anahtar zinciri sıfırlandı. Anahtar zinciri silinmezse eski oturum geri geliyor.
* 11 ile 30 arası soğuk açılış: uygulama kapatılıp yeniden açıldı.
* Her denemede ölçüm, e-posta yazıldıktan 2 saniye sonra.

| Deneme | Açılış | Alan alt | Send code alt | Klavye üstü | Sonuç |
|---|---|---|---|---|---|
| 1 | temiz kurulum | 539 | 596 | 609 | GEÇTİ |
| 2 | temiz kurulum | 539 | 596 | 609 | GEÇTİ |
| 3 | temiz kurulum | 608 | 665 | 609 | GEÇMEDİ |
| 4 | temiz kurulum | 539 | 596 | 609 | GEÇTİ |
| 5 | temiz kurulum | 539 | 596 | 609 | GEÇTİ |
| 6 | temiz kurulum | 608 | 665 | 609 | GEÇMEDİ |
| 7 | temiz kurulum | 539 | 596 | 609 | GEÇTİ |
| 8 | temiz kurulum | 539 | 597 | 609 | GEÇTİ |
| 9 | temiz kurulum | 539 | 596 | 609 | GEÇTİ |
| 10 | temiz kurulum | 539 | 596 | 609 | GEÇTİ |
| 11 | soğuk açılış | 608 | 665 | 609 | GEÇMEDİ |
| 12 | soğuk açılış | 539 | 596 | 609 | GEÇTİ |
| 13 | soğuk açılış | 608 | 665 | 609 | GEÇMEDİ |
| 14 | soğuk açılış | 608 | 665 | 609 | GEÇMEDİ |
| 15 | soğuk açılış | 539 | 596 | 609 | GEÇTİ |
| 16 | soğuk açılış | 539 | 596 | 609 | GEÇTİ |
| 17 | soğuk açılış | 539 | 596 | 609 | GEÇTİ |
| 18 | soğuk açılış | 539 | 596 | 609 | GEÇTİ |
| 19 | soğuk açılış | 539 | 597 | 609 | GEÇTİ |
| 20 | soğuk açılış | 539 | 596 | 609 | GEÇTİ |
| 21 | soğuk açılış | 539 | 596 | 609 | GEÇTİ |
| 22 | soğuk açılış | 539 | 596 | 609 | GEÇTİ |
| 23 | soğuk açılış | 539 | 596 | 609 | GEÇTİ |
| 24 | soğuk açılış | 539 | 596 | 609 | GEÇTİ |
| 25 | soğuk açılış | 539 | 596 | 609 | GEÇTİ |
| 26 | soğuk açılış | 539 | 596 | 609 | GEÇTİ |
| 27 | soğuk açılış | 539 | 597 | 609 | GEÇTİ |
| 28 | soğuk açılış | 539 | 596 | 609 | GEÇTİ |
| 29 | soğuk açılış | 539 | 596 | 609 | GEÇTİ |
| 30 | soğuk açılış | 539 | 596 | 609 | GEÇTİ |

**30 denemede 25 geçti.**

Not: ilk G4 koşusu test aracındaki bir hata yüzünden geçersizdi. Sayaç bozuldu ve eski oturum açık kaldı. O koşu durduruldu, sonuçları sayılmadı. Yukarıdaki tablo düzeltilmiş betikle baştan alınan 30 denemedir.

### G5. Bozuk API (iPhone SE misafir, Android küçük girişli)

* Yerel API durduruldu, aynı kapıda `node scripts/bad-api.mjs 8788 empty` açıldı. `/health` "ok" verdi.
* Her modda iki cihazda aynı tur yapıldı:
  * Akış sekmeleri: Today's Drop, Following, New, Team picks;
  * Keşfet: "truck" araması, "Charts and categories", bir kategori;
  * Düello, Profil, Zincir (`promovote://chain`), geri bildirim, `promovote://creator/haulingempire`.
* Her adımdan sonra uygulamanın açık olduğu kontrol edildi: Android'de `pidof`, iOS'ta `launchctl`.

| Mod | iOS SE | Android küçük | iOS günlük | Android günlük |
|---|---|---|---|---|
| empty | çökme yok | çökme yok | boş | boş |
| null | çökme yok | çökme yok | boş | boş |
| obj | çökme yok | çökme yok | boş | boş |
| wrong | çökme yok | çökme yok | boş | boş |
| html | çökme yok | çökme yok | boş | boş |
| html500 | çökme yok | çökme yok | boş | boş |
| garbage | çökme yok | çökme yok | boş | boş |

* **Ekranlar:**
  * Akış: "That's today's drop" kartı;
  * Keşfet ve Düello: "Nothing matches yet.";
  * Profil (girişli): "Something went wrong. Try again." ile "Try again" ve "Sign out";
  * Zincir: "No chain yet";
  * Üretici sayfası: "Something went wrong. Try again".
  * Kırmızı hata ekranı yok.
* **Etiket:** bozuk API'de Keşfet'te etiket listesi boş geldiği için etikete dokunulamadı. Gerçek API ile yapılan deneme turunda etikete dokunuldu, çökme olmadı.
* **iOS günlük kontrolü:** `--last 5m` yerine her modun başlangıç saatinden itibaren (`--start`) okundu. Kapsam aynı, `grep -i "TypeError\|fatal"` boş.
* **Android günlük kontrolü:** her modun başında `logcat -c`, sonunda `grep -i "TypeError\|FATAL EXCEPTION\|ReactNativeJS.*Error"` boş.
* **Bitiş:** bozuk sunucu durduruldu, gerçek API 8788'de yeniden açıldı (`/health` 200). İki uygulama da akışı normal gösterdi, Android'de Profil "Kemal" hesabını hatasız gösterdi.
* **Görüntüler:** `g5-wrong-ios.jpg`, `g5-html500-ios.jpg`, `g5-garbage-android.jpg`.

## Ekler

* `g1-android.jpg`: G1, en, tr ve de, 8 satır ve teşekkür kartları.
* `g2g3-android.jpg`: G2 ve G3.
* `g4-pm-fail.jpg`: G4 başarısız 5 deneme ve geçen bir deneme.
* `g5-wrong-ios.jpg`, `g5-html500-ios.jpg`, `g5-garbage-android.jpg`: G5.

## Temizlik

* Bozuk sunucu ve yerel API durduruldu.
* Pro Max, SE simülatörleri ve `z5small` emülatörü kapatıldı.
* Derleme çıktıları silindi, `apps/mobile/package.json` geri alındı.
* Başka oturumların cihazlarına ve 8787 kapısına dokunulmadı.
* `~/hq/BUILD.lock` silindi.
