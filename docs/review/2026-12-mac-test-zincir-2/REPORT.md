GEÇMEDİ

# PromoVote 1.1.0 Mac mini testi, ikinci tur (zincir yarışı düzeltmeleri)

Bulunan hatalar:

1. **TalkBack'te tanıtım penceresinin odağı başlıkta değil.** Pencere açılınca odak her seferinde alttaki cümleye ("Invite 5 friends, keep calling ...") gidiyor, başlığa ("THE CHAIN RACE IS ON") gitmiyor. 10, 20, 30 ve 40. saniyede aynı (ekran 28). Kod: `apps/mobile/src/ui/chain/ChainIntro.tsx` satır 46 ile 57, `setAccessibilityFocus` Android'de tutmuyor. Kutudaki "odak başlıkta" şartı bu yüzden geçmiyor.
2. **Zincir alt sekmelerinde yazı tipi karışık (Android).** Zincir ekranı bağlantıyla soğuk açılınca dokunulmamış sekmeler (SEATS, BRANCH) sistem yazı tipinde kalıyor, dokunulanlar (CHAIN, RACE, CLIMB) Big Shoulders. Altı dilde de aynı (ekran 20 ve 14). Uygulama zaten açıkken Profil kartından girince sorun yok (ekran 4). Büyük olasılıkla yazı tipi `chain.tsx` içindeki `useFonts` ile sonradan yükleniyor ve o sekmeler yeniden çizilmiyor.
3. **İnternetsiz açılışta giriş yapmış kişi misafir görünüyor.** Uygulama tamamen kapalıyken internet kesilip açılırsa Profil "You are watching as a guest" ve "Sign in" gösteriyor, zincir kartı yok (ekran 9). Uygulama açıkken internet kesilirse sorun yok (madde 2 GEÇTİ).
4. Küçük bulgular:
    * Profil kartında "1 live links" (tekilde "link" olmalı).
    * Geri bildirim ekranı kaydırılınca yazılar saat ve pil satırının altına giriyor (ekran 39, en üst).
    * İnceleme hesabının zinciri test zinciri olduğu için kendi Yarış listesinde görünmüyor, listede yalnız "Gece Kuşları" var. Tasarım kararıysa sorun değil.
    * Android'de tanıtım penceresi akış yüklenmeden (gri zemin üstünde) çıkabiliyor (ekran 28, ilk kare).

## Test edilen

* Depo `mhokutan/NewIdea`, dal `test/zincir-renk-b`, commit `c8f9131` (Geri bildirim admin: connect Dropolis through the DROPOLIS service binding).
* Tarih: 10 Aralık 2026, 16:47 ile 18:45 arası (New York saati).
* Mac mini (M1), Windows'tan SSH ile. iOS: iPhone SE (3. nesil) ve iPhone Pro Max simülatörleri, Release. Android: Pixel emülatörü, Android 15, Release (yalnız arm64). Windows'ta emülatör ya da simülatör açılmadı.
* Yerel API: `wrangler dev --local`, `--var CHAINS_ON:1 --var CHAIN_INTRO_ON:1 --var CHAIN_PUSH_ON:1`, yerel D1 (göç 0041 ve 0042 uygulandı). `.dev.vars` içine yalnız yerel sahte `ADMIN_API_TOKEN` ve `FEEDBACK_DEVICE_SALT` eklendi. Zinciri olmayan kaşifle girmek için API bir süre `--var DEV_LOG_OTP:1` ile açıldı (kod yerel konsola yazılır). Canlı veritabanına hiçbir şey yazılmadı.
* Birinci turun yerel veritabanı kullanıldı. Ek yerel kaşifler: fatma (zinciri yok, sonra "Fatma Ekibi"ni kurdu), gul (fatma'nın davetiyle).
* Mac çok yüklüydü (yük ortalaması bir ara 700'ün üstü), emülatörde bir kez "Sistem Arayüzü yanıt vermiyor" çıktı; "Bekle" ile geçildi.

## Kontroller

| # | Kontrol | Sonuç | Not |
|---|---|---|---|
| 1 | İkon ve açılış | GEÇTİ (not) | Açılış ekranı koyu modda lacivert ve logo, açık modda beyaz ve logo; Android koyu açılış ilk kareden lacivert (ekran 2). Ana ekran ikonu değişmemiş (ekran 1b, ilk kare). Not: iOS simülatöründe uygulamayı silip kurup simülatörü yeniden başlattıktan sonra koyu modda ilk 2 saniye kadar siyah var (ekran 1), ama **açık modda da aynı süre siyah** (ekran 1b) ve sonraki açılışlarda iki modda da yaklaşık 1,2 saniye (ekran 1c, 1d). Siyah kısım uygulamanın açılış ekranından önceki simülatör geçişi; renk farkı artık yok. Gerçek telefonda: doğrulanamadı. |
| 2 | Beş ekran | GEÇTİ | Yarışta başka zincire dokununca alttan pencere: 3 sebep ve **Cancel**; Android geri tuşu kapatıyor (ekran 3). iOS'ta İptal ya da boşluğa dokunma: doğrulanamadı (SSH'tan simülatöre dokunulamıyor). Tırmanış son satırı ("97 links to 100.") tam (ekran 4). Ekran açıkken biri sayıldı, saatlik iş çalıştı: ekran 29 ile 33 saniye arasında kendini yeniledi (yoklama aralığı 30 sn), aşağı çekince hemen yeniledi (ekran 5). `promovote://chain` ile açılınca geri oku ana sayfaya götürüyor (ekran 6). İnternet kesilince Profil kartı kalıyor, altında "You are offline", karta dokununca çevrimdışı zincir açılıyor, "Race rules" tam (ekran 7, 8). Kendi davetinde "THIS IS YOUR INVITE" ve "SHARE THE INVITE", "TAKE THE SEAT" yok (ekran 10). Yeni bulgular: hata 2 ve 3. |
| 3 | İmza anı | GEÇTİ | Zincir 0'a indirildi, sonra bir kişi sayıldı: **ilk sayımda animasyon oynadı**, büyük sayı 0'da bekledi, halka takılınca 1 oldu (ekran 11, video kareleri). 1'den 2'ye: önce 1, halka gelip takılıyor, sonra **bir kez** artıp 2'de duruyor; "2 live through you"; gerçek değer 2 (Deniz ve Ece sayılı) (ekran 12). Reduce Motion (Android animasyon ölçeği 0): animasyon yok, sayı doğrudan 3, gerçek değer 3 (ekran 13). |
| 4 | Diller | GEÇTİ | Sayılar: en "1,000", tr ve de "1.000", fr "1 000", pt ve es "1.000" ya da "MIL" (Yarış başlığı, Yarış yan yazısı, davet sayfası, Profil kartı, tanıtım) (ekran 15, 16, 21). Zincir çizimi alt yazının üstüne binmiyor, altı dilde (ekran 14). Profil sekmeleri (Tahminler, Kayıtlı, Takip, Hediyeler; es "Pronósticos"), akış sekmeleri (fr "Sélection", pt "Seleção"), Keşfet düğmesi (fr "Tops et catégories"): bölünme ve kesilme yok (ekran 17, 18, 19). Türkçe Profil kartı zincir yokken "ZİNCİR YARIŞI" (noktalı İ) (ekran 21, son kare). Küçük not: "1 live links". |
| 5 | Harf üstü işaretler | GEÇTİ | iOS ve Android: "HENÜZ ZİNCİR YOK", "AÚN NO HAY CADENA", "PAS ENCORE DE CHAÎNE" tam (ekran 21, 22). "BEŞ KOLTUK. HEPSİ BU." ve "FÜNF PLÄTZE. MEHR NICHT." tam (ekran 23, 24). Tanıtımda "ZİNCİR YARIŞI BAŞLADI", "COMEÇOU", "EMPEZÓ", "CHAÎNES" iOS'ta tam (ekran 29, 30). |
| 6 | Yerel API ayarı | YAPILDI | Göç 0041 ve 0042 yerel D1'e uygulandı, bayraklar açık. |
| 7 | Tanıtım penceresi | GEÇMEDİ | Temiz kurulumda bir kez lacivert pencere: çizim, "THE CHAIN RACE IS ON", tek cümle, "START YOUR CHAIN", "Later" (ekran 25). "Later" sonra uygulamayı kapatıp açınca: çıkmadı. Yeniden kur, geri tuşuyla kapat, kapatıp aç: çıkmadı. "Start your chain": zincir ekranı açıldı, misafirde giriş istiyor (ekran 27). Başka kaşifin davetiyle ilk açılış: düğme "TAKE YOUR SEAT", Zeynep'in davetine götürüyor (ekran 26). `CHAIN_INTRO_ON` olmadan ve `CHAINS_ON` olmadan: pencere çıkmadı. Düğme yükseklikleri 54 dp ve 44 dp. 6 dil, iPhone SE ve Pro Max: bölünme ve kesilme yok (ekran 29, 30). **TalkBack odağı başlıkta değil (hata 1, ekran 28).** VoiceOver: doğrulanamadı (iOS'ta SSH'tan erişilebilirlik kontrolü yok). Reduce Motion: kodda var (`isReduceMotionEnabled`), ekranda denenmedi. |
| 8 | Akış şeridi ve Profil notu | GEÇTİ | Zinciri olmayan kaşifte (fatma) akışta şerit çıktı, "Hide" ile kapandı, sekme değişince ve uygulama yeniden açılınca tekrar çıkmadı (ekran 31). Zincir kurup bir arkadaş sayılınca Profil kartı altında sarı "A friend in your branch counts now." (ekran 32); zincir ekranını açıp dönünce kayboldu. Üretici hesabında hiç çıkmaması: uygulama kural testleriyle doğrulandı (`apps/mobile/tests/chain-intro.test.mjs` 13/13), ekranda üretici hesabıyla girilemedi. |
| 9 | Yarış haberleri izin ekranları | ANAHTAR BEKLİYOR / doğrulanamadı | Android: derlemede `google-services.json` yok ve emülatör görüntüsü Google Play'siz; bu yüzden Ayarlar'da "Race news" satırı **gizli**, bu doğru davranış (ekran 33, kod `push.ts` satır 29). Bildirim anahtarı gelince yeniden denenmeli. iOS: satır görünmeli ama SSH'tan simülatöre dokunulamadığı için açıklama kartı, izin sorusu, reddet yolu, kapatma ve `simctl push` bildirimine dokunma denenemedi. API tarafı: `node --test services/api/test/push.test.mjs` **11/11 geçti**; zincir API testleri 21/21. |
| 10 | Geri bildirim | GEÇTİ | Profil altında "Feedback" satırı (misafir). Tür seçmeden gönder: "Choose what it is about."; boş gönder: "Write a few words first." (ekran 35). Teknik satır: "PromoVote 1.1.0 · Android 15 · sdk_gphone64_arm64 · EN. No name, email or contacts." (ekran 34). Gönder: "Thank you!" ve "Your messages" listesinde. 30 saniye içinde ikinci mesaj: "Wait a moment before sending again.", yazı kalıyor (ekran 36). İnternetsiz: "You are offline. Your message is still here..." (ekran 37). Yerel admin API ile cevap yazıldı (anahtar yazdırılmadı): Profil satırında "new answer" noktası (ekran 38), ekranda "PromoVote team" ve "New answer" etiketi (ekran 39), geri dönünce nokta kalktı. 6 dil iPhone SE: bölünme yok, fr'de dördüncü seçenek alt satıra geçiyor (ekran 40). Admin sayfasından cevap: **yayından sonra**. Kaşif hesabında satır: ekranda bakılmadı, misafirde var. |
| 11 | Doğrulanamayanlar | not | Gerçek APNs ve FCM bildirimi, Expo push token, uçtan uca gönderim, sessiz saatler ve haftada bir sınırı bu ortamda yok; API testleri geçti (yukarıda). Uygulama tarafı testleri: `apps/mobile/tests` 43/43. |
| 12 | Mağaza ekran görüntüleri | YAPILMADI | 1 ile 10 hepsi geçmediği için kutu kuralına göre çekilmedi. |

## Birinci tur hatalarının durumu

* Hata 1 (sayı bir fazla): düzeldi. Hata 2 (ilk sayımda animasyon yok): düzeldi.
* Hata 3 (işaretler kırpılıyor): düzeldi, iOS ve Android.
* Hata 4 ("1,000"): düzeldi. Hata 5 (İptal yok): düzeldi. Hata 6 (Tırmanış son satır): düzeldi.
* Hata 7 (çizim yazının üstünde): düzeldi. Hata 8 (kelime bölünmesi): düzeldi.
* Hata 9 (iOS koyu açılış siyah): renk farkı kalmadı; kalan kısa siyah açık modda da var (kontrol 1).
* Hata 10 (`toUpperCase`): düzeldi ("ZİNCİR YARIŞI").
* Küçük bulgular (yenileme, geri oku, çevrimdışı kart, "Race rules" kesik, kendi davetin): düzeldi.

## Test sırasında yapılan yerel ayarlar (depoya girmedi)

* Android derleme klasöründeki manifest'e `usesCleartextTraffic` eklendi (git dışı klasör, yerel http API için).
* Emülatör Wi-Fi'si kapatılıp açıldı (ana makineye yol için). TalkBack ve animasyon ölçeği test sonunda eski haline getirildi.
* `expo prebuild` adımının `apps/mobile/package.json` içinde değiştirdiği satırlar geri alındı.

## Ekran görüntüleri

Bu klasörde: 01 ile 02 açılış, 03 ile 10 beş ekran, 11 ile 13 imza anı, 14 ile 20 diller, 21 ile 24 işaretler, 25 ile 30 tanıtım, 31 ile 32 şerit ve not, 33 yarış haberleri, 34 ile 40 geri bildirim.
