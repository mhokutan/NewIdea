# Mac mini zincir testi, 3. tur: GEÇMEDİ

* Test edilen commit: `1e20fcf` (dal `test/zincir-renk-b`).
* Tarih: 10 Aralık 2026, 20:22 ile 22:20 arası (New York saati).
* Yer: Mac mini (M1), Windows'tan SSH ile. Windows'ta emülatör ya da simülatör açılmadı.
* Cihazlar: iOS iPhone SE (3. nesil) simülatörü, Release. Android Pixel emülatörü, Android 15, Release (arm64).
* API: yerel `wrangler dev --local`, yerel D1, `--var CHAINS_ON:1 --var CHAIN_INTRO_ON:1 --var CHAIN_PUSH_ON:1`.
  * Android'de kaşifle girmek için API bir süre `--var DEV_LOG_OTP:1` ile açıldı (kod yerel konsola yazılır).
  * iOS yazı tipi görüntüleri için API en sonda `CHAIN_INTRO_ON` olmadan açıldı (aşağıda neden).
* Canlı veritabanına hiçbir şey yazılmadı. Yerel D1'e test verisi eklendi:
  * hale adlı kaşif, Fatma Ekibi zincirinde, katıldıktan sonra 2 tahmin.
  * mert için 2 tahmin.
  * fatma için 6 cevaplı geri bildirim.
* Mac mini'de aynı saatlerde başka bir oturum da çalışıyordu (iPhone 17 simülatörü ve testler). Emülatör çok yavaştı; bir kez "Sistem Arayüzü yanıt vermiyor" çıktı, o seri sayılmadı ve yeniden yapıldı.

## Kontroller

| # | Kontrol | Sonuç | Ayrıntı |
|---|---|---|---|
| 1 | Tanıtım penceresinde odak | **GEÇMEDİ** | Ayrıntı tablonun altında. |
| 2 | Zincir sekmelerinde yazı tipi | GEÇTİ (Android), iOS'ta kısmen doğrulanamadı | Ayrıntı tablonun altında. |
| 3 | İnternetsiz açılış | **GEÇMEDİ (küçük)** | Asıl hata düzeldi, internet gelince zincir kartı eski kalıyor. Ayrıntı tablonun altında. |
| 4 | Küçük bulgular | GEÇTİ (Android), iOS doğrulanamadı | Ayrıntı tablonun altında. |
| 5 | Yarış haberleri | ANAHTAR BEKLİYOR | `apps/mobile/google-services.json` yok, derlemede "no google-services.json". 2. turda doğrulandığı gibi Android'de "Race news" satırı bu durumda gizli. |
| 6 | iOS kısa siyah açılış | not | Hata sayılmadı, bu turda bakılmadı. |

### 1. Tanıtım penceresinde odak: GEÇMEDİ

**Ne yapıldı:**
* Her denemede uygulama silinip kuruldu, TalkBack açıldı, uygulama açıldı.
* Uygulamanın bildirim izni önceden verildi.
* TalkBack'in kendi bildirim izni penceresi araya girdiği için o izin de önceden verildi.

**Sonuç:** 2. seride 5 açılışın 1'inde odak başlıkta ("THE CHAIN RACE IS ON"), 4'ünde alttaki cümlede (ekran 1 ve 2).
* Yeşil çerçeve TalkBack odağını gösterir.
* Ekran 1 açılıştan 40 saniye, ekran 2 açılıştan 60 saniye sonra çekildi.
* Odak 20 saniye boyunca yerinden oynamıyor.
* İlk seride 2 geçerli açılışın 1'i başlıkta, 1'i cümlede (ekran 3; diğer 3 açılışı izin penceresi ve geç açılma bozdu).
* Kaydırma denemesinde de odak cümlede (ekran 4).
* **Toplam: 8 geçerli açılışın 2'sinde başlıkta, 6'sında cümlede.**

**Olası sebep (kod okuması, doğrulanmadı):**
* `ChainIntro.tsx` odağı pencere açıldıktan 200 ms ve 1000 ms sonra başlığa taşıyor (`introFocusDelays`).
* TalkBack kendi ilk odağını bundan sonra koyunca odak cümlede kalıyor gibi görünüyor.
* Yavaş cihazda bu süre yetmiyor. Gerçek telefon daha hızlı olabilir, ama süreye bağlı bir çözüm her cihazda tutmayabilir.

**Doğrulanamayanlar:**
* "İki düğmeye kaydır, 2 saniye sonra başlığa zıplamaz" adımı: `adb input swipe` hareketi TalkBack'e ulaşmadı, odak hiç kımıldamadı (ekran 4).
* iOS VoiceOver: SSH'tan açılamıyor.

### 2. Zincir sekmelerinde yazı tipi: GEÇTİ (Android), iOS'ta kısmen doğrulanamadı

**Android:**
* Uygulama tamamen kapalıyken `promovote://chain` ile 6 dilde soğuk açıldı.
* Beş alt sekmenin hepsi aynı dar yazı tipinde, hiçbirine dokunulmadan: CHAIN, SEATS, BRANCH, RACE, CLIMB ve diğer 5 dildeki karşılıkları (ekran 5).
* `promovote://z/<kod>` ile soğuk açılışta başlık 6 dilde de dar yazı tipinde (ekran 6).

**iOS SE:**
* `promovote://z/<kod>` soğuk açılışta başlık 6 dilde dar yazı tipinde (ekran 7).
* Alt sekmeler: **doğrulanamadı**. Misafirde zincir ekranında sekme yok (ekran 8), girmek için dokunmak gerekiyor ve SSH'tan simülatöre dokunulamıyor.

### 3. İnternetsiz açılış: GEÇMEDİ (küçük)

**Android, ekran 10, soldan sağa:**
* Kaşif (fatma) girişte Profil'i bir kez açtı, sonra uygulama kapatıldı ve internet kesildi. Açılınca **misafir görünmüyor**: ad, @fatma, "You are offline", "Try again", "Sign out"; üstte zincir kartı ("1 live link") ve altında "You are offline".
* İnternet açıldı: Profil birkaç saniye içinde normale döndü.
* **Ama üstteki zincir kartında "You are offline" kaldı.** 25 saniye ve 70 saniye sonra hâlâ yazıyordu. Ancak başka sekmeye gidip dönünce kalktı.
* Çıkış yapıldı, internet kesildi, kapatılıp açıldı: misafir görünüyor (doğru).

**Olası sebep (kod okuması):** `me.tsx` içindeki `ChainEntry` zincir bilgisini yalnız sekmeye girince (`useFocusEffect`) yeniden istiyor. Hesap internet gelince yenileniyor, kart yenilenmiyor.

**iOS:** doğrulanamadı (giriş için dokunmak gerekiyor).

### 4. Küçük bulgular: GEÇTİ (Android), iOS doğrulanamadı

**Android:**
* **Profil kartı, 1 halka, 6 dilde tekil (ekran 11):** "1 aktives Glied", "1 live link", "1 enlace activo", "1 lien actif", "1 link ativo", "1 canlı halka".
* **Zincir ekranı:** büyük sayının altı da tekil (ekran 5): "live link", "enlace activo", "link ativo", "aktives Glied", "lien actif", "canlı halka".
* **Koltuklar, 2 tahmini olan arkadaş, 6 dilde (ekran 12):** "1 Einschätzung bis zur Zählung", "1 call to count", "1 pronóstico para contar", "1 avis pour compter", "1 palpite para contar", "Sayılması için 1 tahmin".
* **Geri bildirim, 6 cevaplı mesaj (ekran 13):** aşağı kaydırıldı. Yazılar saat ve pil satırının altına girmiyor; "Feedback" başlık çubuğu sabit ve yazılar onun altında kesiliyor.

Ekran 11 ve 12'de dillerin sırası: de, en, es, fr, pt, tr.

**iOS SE:** doğrulanamadı. Profil kartı için giriş, geri bildirim için kaydırma gerekiyor; SSH'tan iOS simülatörüne dokunma ve kaydırma yok.

## Test ortamı notu (iOS)

iOS simülatöründe tanıtım penceresi her soğuk açılışta yeniden çıktı (ekran 9).
* **Sebep:** derleme imzasız (`CODE_SIGNING_ALLOWED=NO`), bu yüzden anahtar zincirine yazılamıyor. Simülatör kaydında `-34018 Client has neither application-identifier nor keychain-access-groups entitlements` görülüyor.
* "Görüldü" bilgisi `SecureStore` ile anahtar zincirinde tutuluyor ve yazılamadığı için kayboluyor. Bu test ortamından gelir; imzalı derlemede beklenmez.
* Yerelde ad hoc imzalı kopya simülatörde açılmadı, bu yüzden iOS yazı tipi görüntüleri tanıtım bayrağı kapalıyken çekildi.
* Not: `store.ts` anahtar zincirine yazılamazsa sessizce geçiyor. Gerçek telefonda anahtar zinciri bozuksa pencere her açılışta çıkar. Düşük olasılık, bilgi için.

## Yeni bulgular

1. **Profil zincir kartı internet gelince "You are offline" yazmaya devam ediyor**, sekme değişene kadar (kontrol 3, ekran 10).

## Mağaza ekran görüntüleri

Çekilmedi: kutunun kuralına göre yalnız 1 ile 4 hepsi geçerse çekilir.

## Ekranlar

1. `01-android-talkback-5-acilis-40sn.jpg`: 2. seri, 5 temiz kurulum, açılıştan 40 sn sonra TalkBack odağı (yalnız 4. açılışta başlıkta).
2. `02-android-talkback-5-acilis-60sn.jpg`: aynı açılışlar, 60 sn sonra.
3. `03-android-talkback-ilk-seri.jpg`: ilk seri (2. ve 4. kare TalkBack'in izin penceresi, 1. kare geç açılış; 3. başlıkta, 5. cümlede).
4. `04-android-talkback-kaydirma-ulasmadi.jpg`: kaydırma hareketi sonrası odak yerinde.
5. `05-android-zincir-soguk-6-dil.jpg`: `promovote://chain` soğuk açılış, 6 dil, alt sekmeler.
6. `06-android-davet-soguk-6-dil.jpg`: `promovote://z/<kod>` soğuk açılış, 6 dil (es karesi 35 sn beklenerek yeniden çekildi).
7. `07-ios-se-davet-soguk-6-dil.jpg`: iOS SE, davet soğuk açılış, 6 dil.
8. `08-ios-se-zincir-misafir.jpg`: iOS SE, zincir ekranı misafir (sekme yok).
9. `09-ios-se-tanitim-her-acilista-imzasiz.jpg`: iOS imzasız derlemede tanıtımın her açılışta çıkması.
10. `10-android-internetsiz-acilis.jpg`: internetsiz açılış, internet gelince 25 sn, 70 sn, sekme değişimi, çıkış sonrası internetsiz.
11. `11-android-profil-kart-6-dil.jpg`: Profil kartı tekil, 6 dil.
12. `12-android-koltuklar-6-dil.jpg`: Koltuklar "1 call to count", 6 dil.
13. `13-android-geri-bildirim-kaydirma.jpg`: geri bildirim, 6 cevaplı liste, kaydırma.

## Kapanış

* Yerel API durduruldu, Android emülatörü kapatıldı, iPhone SE simülatörü kapatıldı.
* Diğer oturumun simülatörüne dokunulmadı.
