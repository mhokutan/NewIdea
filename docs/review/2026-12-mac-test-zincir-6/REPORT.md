# Mac mini zincir testi, 6. tur: GEÇMEDİ

**Kısa özet:** klavye düzeltmesi iPhone'larda ve büyük Android'de çalışıyor, dal ağacı 4 cihazda geçti, test cihazı işareti (3b) geçti. Üç satır GEÇMEDİ:
1. **Android küçük, geri bildirim (K4):** "Send" klavyenin arkasında kalıyor (en, tr, de).
2. **Android küçük, profil kurulumu (K7):** doğum tarihi seçicisi kendiliğinden açılıyor, yazarken yeniden açılıyor, "Cancel" ve geri tuşu kapatmıyor, yalnız "OK" kapatıyor.
3. **iPhone Pro Max, giriş (K1):** 9 denemenin 1'inde "Send code" klavyenin altında kaldı (aralıklı).

Kural gereği build alınmaz, mağaza ekran görüntüsü çekilmedi.

## Kimlik

* **Uç:** `85e5830` (`test/zincir-renk-b`). Bu turun bütün sonuçları bu uçta alındı.
* **İlk uçtaki deneme:** tur önce `42490e3` ile başladı (iPhone SE K1 ile K8 ve dal ağacı en). Yeni uç gelince hepsi `85e5830` ile baştan yapıldı. Eski uçtaki sonuçlar tabloya girmedi; ikisi arasında fark görülmedi.
* **Tarih ve saat:** 11 Aralık 2026, New York saati. Kilit 17.09'da alındı.
* **Ortam:** Mac mini, Windows'tan SSH. Windows'ta emülatör ya da simülatör açılmadı.
* **Mac mini kuralı:** `~/hq/BUILD.lock` alındı. Başlamadan önce yük ortalaması 20'nin altına inene kadar beklendi.
* **Cihazlar:**
  * iPhone SE simülatörü (375 x 667);
  * Pro Max simülatörü (440 x 956);
  * Android küçük emülatör `z5small` (720 x 1280 piksel, 360 x 640 dp);
  * Android büyük emülatör `z5big`.
  * Hepsi Release derlemesi, `EXPO_PUBLIC_TEST_DEVICE=1` ile.
* **Araçlar:** AXe 2.2.0, adb 37.0.1, uiautomator.

## Kurulum ve canlıdan ayrılık

* **Derleme:** yalnız betikle (`~/mactest/z6-build.sh`, 5. turdakinin kopyası). Her derlemeden sonra paket kontrolü yapıldı:
  * iOS `main.jsbundle`: yerel adres 1, `api.promovote.com` **0**;
  * Android `index.android.bundle`: yerel adres 1, canlı **0**.
* **Yerel API kapısı 8788.** 8787'yi başka bir oturumun test sunucusu (`p259-qa-srv.mjs`, 16.28'de açılmış) kullanıyordu. Ona dokunulmadı.
  * İlk derlemede uygulama o sunucuya bağlandı, boş yanıt aldı ve çöktü (aşağıda bulgu 4).
  * Bu yüzden yerel API 8788'de açıldı ve derleme `localhost:8788` ile (Android `10.0.2.2:8788`) yapıldı.
  * Canlıya hiçbir istek gitmedi.
* **Önbellek:** ikinci derlemede iOS paketi eski adresi (8787) taşıdı; paket kontrolü bunu yakaladı. Betiğe derlemeye özel boş bir geçici klasör (`TMPDIR`) eklendi; sonraki derlemeler temiz.
* **Yerel veritabanı:** göç `0043_real_users.sql` yalnız `--local` ile uygulandı.
* **Hesaplar (hepsi yerel):**
  * Zincir sahibi: fatma.
  * Zinciri olmayan kaşif: ayse. K3'te açılan "Ayse Takimi" zinciri her seferden sonra yerel veritabanından silindi.
  * Kurulum için: k6.
  * Giriş kodları yalnız yerel API günlüğünden okundu. Kod görünen iki ekran görüntüsü hemen silindi; raporda kod yok.

## Ölçüm yöntemi

* **iOS:** klavyenin üst kenarı erişilebilirlik ağacındaki klavye grubunun `y` değeri (SE 407, Pro Max 609, nokta). Alan ve düğmenin alt kenarı `frame` ile ölçüldü.
* **Android:** klavyenin üst kenarı `dumpsys window InputMethod` dokunulabilir bölgesinin üstü (küçük 682, büyük 1984, piksel). Alan ve düğme uiautomator `bounds` ile ölçüldü.
* Her ölçüm ekran görüntüsüyle karşılaştırıldı.

## Sonuç tablosu

| Bölüm | iOS SE en | es | tr | pt | de | fr | Pro Max en | de | And. küçük en | es | tr | pt | de | fr | And. büyük en | de |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| K1 K2 Giriş | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | **GEÇMEDİ** (aralıklı) | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı |
| K3 Zincir adı | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ |
| K4 Geri bildirim | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | **GEÇMEDİ** | yapılmadı | **GEÇMEDİ** | yapılmadı | **GEÇMEDİ** | yapılmadı | GEÇTİ | yapılmadı |
| K5 Profili düzenle | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı |
| K6 Keşfet arama | GEÇTİ | yapılmadı | yapılmadı | yapılmadı | yapılmadı | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | yapılmadı | yapılmadı | yapılmadı | yapılmadı | GEÇTİ | yapılmadı |
| K7 K8 Kurulum, üretici | K7 GEÇTİ, K8 yükleme GEÇTİ, hediye yapılmadı | yapılmadı | yapılmadı | yapılmadı | yapılmadı | yapılmadı | yapılmadı | yapılmadı | **K7 GEÇMEDİ** | yapılmadı | yapılmadı | yapılmadı | yapılmadı | yapılmadı | yapılmadı | yapılmadı |
| B Dal ağacı | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı |
| 3b Test işareti | T1 T2 T3 GEÇTİ | | | | | | | | T1 T2 GEÇTİ | | | | | | | |
| Mağaza görüntüleri | yapılmadı (GEÇMEDİ var) | | | | | | | | | | | | | | | |

"Yapılmadı" hücrelerinin hepsi kutunun o cihaz ve dil için istemediği hücreler; tek istisna K8 hediye ekranı (aşağıda).

### Ölçülen sayılar (GEÇTİ satırları, en)

**iPhone SE (klavye üstü 407; kod adımında 384):**

| Adım | Alan alt kenarı | Düğme alt kenarı |
|---|---|---|
| K1 | 338 | "Send code" 395 |
| K2 | 314 | "Sign in" 371 |
| K3 | 316 | "Start a chain" 394 |
| K4 | görünür | "Send" 395 |

* K5: ad 241, bio 377; "Save changes" kaydırınca 323 ile 367 arasında.
* K6: arama 77.
* K7: ad ve kullanıcı adı klavyenin üstünde; "Next" kaydırınca ulaşılıyor. Bio adımına geçilmedi, çünkü doğum tarihi değişmeden "Next" kapalı.
* K8 yükleme: başlık 272, açıklama 392.
* tr ve de aynı sayılar.

**Pro Max (klavye üstü 609):**
* K1: 539 ve 596 (8 denemede).
* K2: düğme 574 (klavye 587).
* K3: 519 ve 597.
* K4: alan 422, "Send" 597.
* K5: ad 282, bio 418.
* K6: arama alanı görünür, sonuçlar kayıyor.

**Android küçük (klavye üstü 682 px):**
* K1: 544 ve 657.
* K2: 544 ve 657 (klavye 770).
* K3: 472 ile 506 ve 624 ile 658.
* K5: ad 498, bio 658; "Save changes" kaydırınca görünür.
* K6: 167.

**Android büyük (klavye üstü 1984 px):**
* K1: "Send code" 1511. Öneri çubuğunun altında **değil**; 5. tur ekran 40'taki sorun yok.
* K3: 1618 ve 1846.
* K4: 1198 ve 1725 (gönderildi, 201).
* K5: 832 ve 1245.
* K6: 337.

### Davranışlar

* **Return ve Enter:**
  * Return e-postada kodu gönderiyor (iOS ve Android).
  * Return zincir adında zinciri başlatıyor (iOS fr ve Android fr'de denendi, 201).
  * Kod adımında iOS sayı klavyesinde Return yok ve 6 hane yazınca kendiliğinden giriş olmuyor; "Sign in" düğmesi klavyenin üstünde ve çalışıyor.
  * Android'de 6 haneden sonra Enter giriş yapıyor.
* **Boşluğa dokunma** klavyeyi kapatıyor: giriş, zincir adı, geri bildirim, iOS ve Android.
* **Dal ağacı:**
  * Gul ve Hale'ye dokunmak doğru adı ve durumu gösteriyor.
  * Hale seçiliyken üç ayrı boş noktaya dokunmak her dilde "sen" satırına dönüyor. Örnek: "YOU, 3 of your five seats are filled"; tr "SEN, Beş koltuğundan 3 tanesi dolu".
  * "You" düğümü de "sen" satırına dönüyor.
  * RACE'e kaydırıp geri gelince seçim duruyor, düğümler yine çalışıyor.
* **3b test işareti:**
  * T1: son olaylar `app_open`, `chain_intro_view`, `drop_view`, `sign_in_view`, hepsi `is_test = 1`, `app_version = 1.1.0` (iOS ve Android).
  * T2: giriş yapan iki yerel hesapta (aysefive, fatma) `is_test = 1`.
  * T3: işaretsiz iOS SE Release derlemesi (betikle, `TD=0`; paket kontrolü yerel 1, canlı 0, işaret 0). Yeni olaylar `app_open`, `chain_intro_view`, `drop_view`: hepsi `is_test = 0`, `app_version = 1.1.0` (20.08).

## GEÇMEDİ satırları

### 1. Android küçük, K4 geri bildirim: "Send" klavyenin arkasında

* **Diller:** en, tr ve de, üçünde aynı.
* **Adımlar:** Profil, geri bildirim, "Idea", mesaj alanı, 4 satır.
* **Ölçüm:**
  * Klavye üstü 682 px.
  * Mesaj alanının alt kenarı 454 (görünür).
  * "Send" düğmesi 748 ile 836 arasında, yani **klavyenin arkasında**.
  * 6 saniye bekleyince ve yeni satır ekleyince de değişmiyor; sayfa kaymıyor.
* **Sonuç:** düğmeye dokunma klavyede bir harfe basıyor. Geri tuşuyla klavye kapanınca "Send" görünüyor ve çalışıyor.
* **Diğer cihazlar:** iPhone SE ve Pro Max'te aynı ekran geçti; büyük Android'de de geçti (1725, klavye üstü 1984).
* **Ekran:** `as-en-K4.png` (sol: "Send" yok, sağ: dokunuş "Y" yazdı), `as-en-K4w.png`.
* **Kod notu:** `apps/mobile/src/app/feedback.tsx` alan ve düğme tek `KeyboardGroup` içinde (97 ile 112. satır). Android'de gruba göre kaydırma olmuyor; aynı kap giriş ve zincir adında çalışıyor. Grubun içinde alanla düğme arasında uzun bir bilgi kutusu ("Sent with your message") var.

### 2. Android küçük, K7 profil kurulumu: tarih seçicisi kapanmıyor

* **Adımlar:** yeni yerel hesap, kurulum 1. adım "Scout" seçilir.
* **Ne oluyor:**
  * 2. adım açılır açılmaz doğum tarihi seçicisi kendiliğinden açılıyor.
  * "Cancel" ve geri tuşu kapatmıyor, seçici yerinde kalıyor; yalnız "OK" kapatıyor.
  * "OK" sonrası ad alanına yazınca seçici **yeniden açılıyor**.
* **Tekrar:** temiz kurulumla iki kez.
* **Klavye ölçümü:** ad alanı 386 ile 479 arasında, klavye üstü 682; alan seçici kapalıyken görünür.
* **Ekran:** `as-en-K7s2.png` (Scout'tan hemen sonra), `as-en-K7b.png` (ad yazarken yeniden açılmış).
* **iPhone SE:** aynı adım geçti.

### 3. Pro Max, K1 giriş: aralıklı olarak "Send code" klavyenin altında

* **Ne oldu:** temiz kurulum, tanıtım "Later", Profil, "Sign in", "Continue with email", e-posta yazıldı. Sayfa kaymadı:
  * alanın alt kenarı 608;
  * "Send code" alt kenarı 665;
  * klavye üstü 609, yani düğme klavyenin altında.
* **Ekran:** `pm-en-K1.png`.
* **Tekrar denemeler:** 8 kez, aynı yol, soğuk açılış ve temiz kurulum dahil. Hepsinde sayfa kaydı (alan alt kenarı 539, düğme 596) ve geçti.
* **Sonuç:** 9 denemede 1.

## Diğer bulgular ve notlar (karar geliştirici oturumunda)

4. **Boş API yanıtında uygulama çöküyor.** 8787'deki başka sunucu her isteğe gövdesiz 200 döndü; uygulama açıldıktan 5 saniye sonra kapandı. Günlükte:
   * "TypeError: Cannot read property 'map' of undefined";
   * yer: `Explore` (`apps/mobile/src/app/(tabs)/explore.tsx`, `r.hashtags.map`).

   Canlıda API bozuk bir yanıt verirse bütün uygulama kapanır. Yanıt boşsa boş liste gibi davranmalı.
5. **Sürüklemek klavyeyi kapatmıyor (iOS).** Profili düzenle ve Keşfet'te sayfa sürüklenince sayfa kayıyor ama klavye açık kalıyor. Kutu "sürüklemek klavyeyi kapatır" diyor; boşluğa dokunmak kapatıyor.
6. **Geri bildirim günlük sınırı:** ayse günde 5 mesajı aşınca sınır yazısı çıktı (iOS de: "Du hast heute 5 Nachrichten gesendet"; Android en, tr, de: API 429). Bu beklenen davranış; düğme görünür ve çalışıyor.
7. **"Not now" başlığın üstüne biniyor.** Giriş sayfası klavye için kayınca "Join PromoVote" başlığı sağ üstteki "Not now" düğmesinin altından geçiyor (iOS ve Android). Görsel bir ayrıntı.
8. **K8 hediye ekranı yapılmadı:** `promovote://perk` kurulumu bitmemiş hesapta açılmadı. Yerel üretici hesaplarının e-postaları gerçek kurucu adresleri olduğu için onlarla giriş yapılmadı. Yükleme ekranı ölçüldü ve geçti.
9. **K5 Pro Max:** ad ve bio klavyenin üstünde; "Save changes" klavyenin arkasında, kaydırma bu cihazda denenmedi (SE ve iki Android'de kaydırınca ulaşıldı).
10. **Araç notları:** AXe, Türkçe ve Almanca simülatör klavyesinde "@", "." ve "y" harflerini yanlış yazdı. `--layout German` ve ekrandaki "@" ve "." tuşlarına dokunarak çözüldü. Bu yüzden bazı denemeler yeniden yapıldı; sonuçlar düzgün yazılmış metinle.

## Yerelde değişen veri (yalnız yerel D1)

* ayse için iki kez "Ayse Takimi" zinciri açıldı, ikisi de silindi.
* ayse adına birkaç geri bildirim.
* k6@local.test kurulumu yarım bırakıldı.
* Profil düzenlemeleri kaydedilmedi.
* Göç 0043 yerelde uygulandı.

## Ekranlar

Aynı klasörde, her biri birkaç karenin yan yana hali:
* `01-ios-se-K1-K6-en.jpg`
* `02-ios-se-K3-6-dil.jpg`
* `03-ios-se-K7-K8.jpg`
* `04-ios-se-dal-agaci-6-dil.jpg`
* `05-promax-K1-aralikli-hata.jpg`
* `06-promax-K-ve-dal.jpg`
* `07-android-kucuk-K1-K3-K5-K6.jpg`
* `08-android-kucuk-K4-GECMEDI.jpg`
* `09-android-kucuk-K7-tarih-secici-GECMEDI.jpg`
* `10-android-kucuk-dal-agaci.jpg`
* `11-android-buyuk-K-ve-dal.jpg`

## Kapanış

* Yerel API durduruldu. Kendi açtığım simülatörler ve emülatörler kapatıldı. `~/hq/BUILD.lock` silindi.
* Build yok, mağaza görüntüsü yok.
* **Düzeltmeden sonra yeniden taranacaklar:**
  * Android küçükte geri bildirim;
  * Android küçükte profil kurulumu;
  * Pro Max'te giriş (en az 10 deneme).
