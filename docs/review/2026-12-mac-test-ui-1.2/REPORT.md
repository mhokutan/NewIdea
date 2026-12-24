# PromoVote 1.2.0 Mac mini testi (feat/ui-1.2-codex)

Tarih 2026-12-15, New York saatiyle 06:52 ile 13:35 arası. Yalnız Mac mini, yalnız yerel API (wrangler dev --local, port 8788). Mağaza, dağıtım, canlı veritabanı, sır yok.

Kurulum adımı 2, `git log --oneline -3` (son derleme):
```
eaa6819 Largest accessibility text: guest and closed chain views scroll (iOS son derleme)
0f9a554 1.2.0 Mac test report: 1 open row (T3 iOS largest accessibility text, chain guest view), 72 raw store shots
bbf974e Largest accessibility text: chain display titles and big numbers capped
```

Uçlar sırayla: cbe6ce7 (başlangıç), cb58c4d (Y1), f1cb580 (SE drop sonu), 638feed (üst boşluk, Keşfet arama, Android simgeleri), 879a57a (iç kaydırma ivmesi), 4dd2dd6 (ilk kaydırma, kırpma), 8903a77, bbf974e ve eaa6819 (iOS erişilebilir en büyük yazı). Android APK son olarak 8903a77, iOS son olarak eaa6819 ile derlendi. Her derlemede paket kontrolü: `localhost:8788` 1, `api.promovote.com` 0.

Cihazlar: iOS iPhone SE 3 (375 pt), iPhone 17 (402 pt), iPhone 18 Pro Max (440 pt, 1320x2868). Android küçük 720x1280 (z5small), orta Pixel 6 boyu 1080x2400 (p34), büyük Pixel 9 Pro XL boyu 1344x2992 (z5big). Hepsi emülatör ya da simülatör, yazılım çizimi.

Test hesapları yerel. Bu turda yerel veride yapılanlar: y5 açıldı ve Test Zincir'e katıldı; y4 "Kuzey Ekibi" zincirini başlattı; y3 bir video tanıtım yükledi, yerel yöneticiyle onaylandı; X2 için 4 örnek hesap adına yerel tahmin eklendi ve y5'in tahmini 25 saat geri alındı. Mağaza görüntüleri için yerel zincir adları nötr adlara çevrildi (North Star, Night Owls, Early Birds, Trailblazers), test tanıtımları yerelde durduruldu, örnek üyeler yerelde canlı işaretlendi, örnek kaşifin yerel tahminleri her dilde silinip yeniden yapıldı. Hepsi yerel D1, canlıya dokunulmadı.

Yük: Mac mini tur boyunca çoğunlukla yük altındaydı (yük ortalaması 20 ile 440 arası; Spotlight dizinleme ve derlemeler). Zamana bağlı satırlar yük altında tekrar denendi. Akıcılık ve bellek sayıları bu yüzden "yük altında" notludur.

## Özet
GEÇMEDİ kalmadı. Turda bulunan 6 GEÇMEDİ geliştiriciye anında gitti, düzeltildi ve tekrar testte geçti (son düzeltme eaa6819). Ana iş (Y1 ile Y5) geçti. Birkaç satır DENENMEDİ (aşağıda, sebepleriyle). Mağaza ham görüntüleri 72 adet hazır.

## GEÇTİ

Yükleme ve profil fotoğrafı (ana iş)
* Y1 Kaşif profil fotoğrafı (Android JPEG 10 MB; iOS SE HEIC, sunucuda JPEG): Profil sekmesinde hemen görünür, Kaydet gerekmeden yenilenir, kapatıp açınca kalır, ikinci hesaptan görünür. İlk turda GEÇMEDİ idi (`me.tsx:283` `avatar={null}`), cb58c4d ile düzeldi.
* Y2 Üretici avatar ve kapak: y1 yükledi, y4'ten üretici sayfasında ikisi de görünür.
* Y3 Video tanıtım ve poster: poster gerçek ilk kare, gri değil; yerel yöneticiyle onaylandı; y4'te oynuyor.
* Y4 API kapalıyken: ekranın üstünde "Could not reach PromoVote..." 6 sn içinde, döner simge durur; API açılınca tekrar deneme 201.
* Y5 upload_rejected sayısı 0.

1.1.2 satırları
* E1 ilk açılışta 2 dakikadan uzun pencere yok (Android, iOS SE).
* E2 3 tahminden sonra yalnız "See your results"; "Not now" sonrası pencere 20 ile 29 sn arası; aynı anda tek pencere (Android, iOS SE).
* E3 küçük Android: 1 tahmin, 30 dakikadan uzun kapalı, 2. oturumda pencere.
* E4 davetle gelende pencere ve koltuk hemen; misafirde "Take the seat" giriş açar; kullanılmış kod "THIS SEAT ... IS GONE" der (Android, iOS SE).
* E5 zinciri olan y5, temiz kurulum, 3 tahmin (201 x3), 2 dakika pencere yok (Android).
* E6 pencere açıkken zincir bağlantısı pencereyi kapatıp Zincir sekmesini açar (Android, iOS SE).
* E7 misafir Zincir sekmesi ortalı, ad kutusu yok; "Sign in" ortak "Sign in as a Scout" sayfası (Android, iOS SE).
* E8 misafir drop sonu 6 dilde çevrili, tek "/" ayırıcı, yerel saat 19:00; pt zincir üyesinde "0 elos ativos", "15 de dezembro", ilk sonuç "22 de dezembro".
* E9 iOS: Apple iptalinde "Sign in with Apple did not work. Try again."
* E10 `https://promovote.com/zincir` Android'de Zincir sekmesini açar (yerel imza doğrulanamadığı için bağlantı emülatörde elle onaylandı).

Gezinme
* N1 alt menü Feed, Explore, Chain, Profile; Android'de 4 etiket hep görünür; Düello alt menüde yok. Altı cihazın hepsinde ekran görüntüsünden doğrulandı.
* N2 Düello bağlantısı dokunma alanı 160x115 px (yaklaşık 44 dp), Düello açılır, geri akışa döner.
* N3 soğuk açılış Android: duel, chain, chain?v=3, `https://promovote.com/z/<kod>` doğru ekran, çökme yok; y5 ile `?v=1` Davetler, `?v=2` Kol ayrıntısı, `?v=3` Yarış. iOS SE: `promovote://duel`, `chain`, `chain?v=3`, `chain?v=1` doğru ekran, çökme yok.
* N4 Android geri tuşu önce Kol ayrıntısını kapatır, sonra sekmeden, sonra uygulamadan çıkar.
* N5 yarış penceresi zamanı E1 ile E4 satırlarıyla aynı kural, geçti.

Zincir ekranı
* Z1 misafir: çizim, cümle, düğme ortalı.
* Z2 girişli zincirsiz y4 "Kuzey Ekibi" başlattı, `POST /v1/chains 201`, Zincirim açıldı.
* Z3 canlı halka, "Season goal 0 / 1,000" çubuğu, rozet ayrı cümlede; Kol ve Tırmanış satırları açılır.
* Z4 5 koltuk; Davet et `POST /v1/chains/invites 201`, paylaşma sayfası bağlantıyla açılır, Kopyala çalışır, koltuk "Invite out 48h" olur.
* Z5 çubuklar lidere ölçekli, kendi satırın sarı "· You", yalnız gerçek yerel zincirler.

Akış, tahmin, drop sonu, Keşfet
* A1 akış üst katmanında sekme ve sayaç dışında tek satır (Düello); üretici, Takip, Kaydet, Paylaş yerinde.
* A2/X1 bilet: "Call saved. You said Will blow up. Result on December 22. You are scout #N on this promo."; misafirde "Call kept on this phone" ve "Next promo".
* A3 API kapalıyken "Your call was not saved." ve "Try again"; API açılınca tekrar 201.
* A4 drop sonu N/7, Yeni seçki, İlk sonuç, Keşfet düğmesi, İzlemeye devam. iOS SE'de kartın sekmelere binmesi GEÇMEDİ olarak bulundu, 879a57a ve 4dd2dd6 ile düzeldi (aşağıda). Son durum: SE misafir ve girişli, iPhone 17, Pro Max, Android'de tarih satırı ve sayaç sekmelerin altında.
* A5 Keşfet iki sütun, başlık ve üretici resmin altında.
* A6 bozuk API (html500, empty, wrong): Akış, Keşfet, Zincir, Düello "We could not connect" ve "Try again"; çökme yok.

Tema ve yazı
* T1 koyu tema lacivert ve okunaklı, 4 sekme x 6 dil; açık tema en.
* T2 Instrument Sans her yerde; tr, es, pt, de, fr özel harflerinde kutu ya da eksik karakter yok (72 mağaza görüntüsü ve 6 dil sekme turunda bakıldı).
* T3 Android font_scale 2.0 (Pixel 6 boyu, 4dd2dd6): drop sonu doğru, ilk parmak hareketi kartı kaydırır, kayan içerik sekmelerin altında kırpılır, aşağı kaydırma önceki tanıtıma döner; Keşfet arama tek satır "Search"; simgeler tam. iOS SE "extra-extra-extra-large": 5 ana ekran temiz. iOS erişilebilir en büyük boyut (eaa6819): Zincir sekme başlığı tek satır, Race rules yanında; Profil misafir başlığı kelime ortasından kırılmıyor; Keşfet üretici adları okunaklı; Zincir misafir görünümü üstten başlıyor, kayıyor, "Sign in" kaydırınca görünür; zincirsiz girişli "NO CHAIN YET" kırılmıyor, ad kutusu ve "Start a chain" kaydırınca tam; normal boyutta misafir görünümü yerinde.
* T4 iPhone SE: drop sonu düğmeleri yaklaşık 48 ile 50 pt; başlıklar kesilmiyor; uzun test adları bilinçli olarak üç noktayla kısalıyor.

Yenilikler
* X2 geri alınmış tahminde "2 scouts called after you", oran yok; 5 tahminde "100% say blow up", sayı satırı kalkar.
* X3 zinciri olmayan girişli kaşif, Zincir sekmesi: Android Pixel 6 boyu ad kutusu (alt 807 px) ve düğme (alt 975 px) klavyenin (üst yaklaşık 1515 px) üstünde; iOS SE ad kutusu (alt 276 pt) ve düğme (alt 354 pt) klavyenin (üst yaklaşık 408 pt) üstünde.
* X4 `promovote:///?v=<slug>` ve `promovote://?v=<slug>` o tanıtımı başa alır.
* X5 Android bellek: başta 250 MB, t+219 sn 329 MB, 10. dakikada 332 MB; düzlük, sürekli artış yok (yük altında).
* X6 iOS UIScene: Xcode derleme günlüğünde "UIScene lifecycle" uyarısı yok; çalışma anı günlüğünde 130 satır UIScene geçiyor, hepsi FrontBoard "Realizing settings extension" bilgi satırı, "lifecycle" uyarısı yok. Derlemede yalnız kullanımdan kalkma uyarıları var: `keyWindow` (iOS 13), `statusBarFrame` (iOS 13), `windows` (iOS 15), `isStatusBarHidden` (iOS 13); bağımlılık kodunda, Xcode 27 öncesi göz atılmalı.
* X7 ham anahtar yok: Android 4 sekme x 6 dil koyu ve açık; iOS 6 ana ekran x 6 dil (mağaza görüntüleri).
* X8 mağaza ham görüntüleri: 72 adet. iOS iPhone 18 Pro Max 1320x2868, `store/assets/1.2.0/<dil>/`; Android Pixel 9 Pro XL boyu 1344x2992, `store/assets/1.2.0/android/<dil>/`; en, es, tr, pt, de, fr x 01-akis, 02-tahmin, 03-drop-sonu, 04-kesfet, 05-zincirim, 06-yaris. Koyu tema, saat 9:41, pil dolu, ses açık simgesi (kapalı simgesi yok), girişli nötr örnek kaşif, nötr zincir adları, kişisel veri ve test adı yok. Çerçeve ve başlık Codex işi. 07 ve 08 isteğe bağlı, çekilmedi.

Akıcılık (yük altında, emülatör yazılım çizimi; gerçek cihaz değerini göstermez)
* P1 akış küçük Android: janky %32,24, p50 30 ms, p90 57 ms, p99 129 ms (5 dk yük ortalaması yaklaşık 30).
* P2 Keşfet: janky %23,70, p50 32 ms, p90 57 ms; yerelde 60 değil yaklaşık 35 tanıtım vardı.

## DENENMEDİ
* E9 Android: yerel derlemede Google istemcisi yok, düğme gizli.
* E5 iOS tam: y5'in çağrılmamış 2 tanıtımı kalmıştı; 2 tahmin ve 4 dakikadan uzun pencere yok görüldü, tam 3 tahmin denenemedi.
* N3 iOS `https://promovote.com/z/<kod>` evrensel bağlantı: yerel imzasız simülatör derlemesi alan adını doğrulayamıyor, Safari açıldı. İmzalı derlemede denenmeli. `/zincir` iOS'ta tarayıcıda açılır, kutuya göre doğru.
* P3 ve 1.1.1 karşılaştırmaları (P1, P2, X5): Mac'te 1.1.1 derlemesi yoktu.
* X3 iOS Pro Max: SE'de geçti; Pro Max'te zincirsiz hesapla ayrıca bakılmadı.
* T3 iOS erişilebilir en büyük boyutta zinciri olan kaşif (Zincirim, Tırmanış): test hesabıyla giriş bu turda tutmadı.
* Drop sonu kartı içinde iOS'ta parmakla kaydırma: AXe kaydırması son noktada dokunma sayıp düğmeye bastı, güvenilir ölçülemedi. Android'de geçti.

## GEÇMEDİ
Yok.

## Bulunup düzeltilen GEÇMEDİ'ler (geliştiriciye anında gitti, tekrar testte geçti)
1. Y1 kaşif profil fotoğrafı Profil sekmesinde yoktu (`me.tsx:283` `avatar={null}`). cb58c4d ile düzeldi.
2. A4/T4 iOS SE drop sonu kartı: "DECEMBER 15 / TODAY'S DROP" ve büyük "0 / 7" sekme satırının altında kalıyordu. Kök neden: akışın hızlı kaydırma ivmesi kartın iç kaydırmasına geçip onu sona itiyordu. 879a57a ve 4dd2dd6 ile düzeldi.
3. T3 Android font_scale 2.0: drop sonu aynı sorun; Keşfet arama yer tutucusu iki satıra taşıp kesiliyordu; zil, "...", Düello, Google Play ve Race rules simgeleri yarımdı. 638feed, 879a57a, 4dd2dd6 ile düzeldi.
4. Android büyük yazıda kart içi ilk parmak hareketi kaymıyordu ve kayan içerik sekmelerin altına giriyordu. 4dd2dd6 ile düzeldi.
5. T3 iOS erişilebilir en büyük boyut: Zincir başlığı harf harf bölünüyordu, Profil misafir başlığı kelime ortasından kırılıyordu. 8903a77 ile ikisi de düzeldi.

6. T3 iOS erişilebilir en büyük boyut: Zincir kahraman başlığı "CHAI / N" diye kırılıyordu (bbf974e ile düzeldi), sonra misafir görünümü ortalanıp taşıyor ve kaydırılamıyordu, düğmeye ulaşılamıyordu (eaa6819 ile düzeldi). Görüntü: `shots/t3z-guest-axxxl.jpg` önce, `shots/e-guest-ax.jpg` ve `shots/e-guest-ax-down.jpg` sonra.

## Gözlemler (satırı düşürmüyor)
* Android emülatörde test düzeneğinin dil değiştirmesi sırasında bir kez `ConfigurationController.updateLocaleListFromAppContext` içinde NPE ile açılışta çökme; uygulama kodu değil, düzenek kaynaklı.
* Yük altında "System UI isn't responding" pencereleri.
* Yeniden kurulumdan sonra aynı gün y5'e yeni 7'li drop geldi; drop sonu "0/7, bir dahaki sefere tahmin yap" dedi, oysa y5 bugün tahmin yapmıştı.
* Yarışta 0 ile berabereyken "0 links behind Gece Kuşları" satırı.
* Üretici sayfasında ad, kapağın alt kenarına biniyor.
* Eski bir y1 tanıtımının küçük resmi boş.
* SE profil başlığı uzun test adlarını üç noktayla kısaltıyor.
* API bozukken Keşfet etiket çiplerini gösteriyor.
* Android'de yazı ölçeği değişince akış başa dönüyor (normal Android davranışı).
* iOS XXXL'de akış üst sekmelerinde "Team picks" kırpılıyor; sekme satırı yatay kayıyor.
* Zincirim çiziminde 3 canlı halka varken 2 halka görünüyor (mağaza görüntüsü 05).
* Android büyük Pixel'de yük altında bir tahmin isteği API'ye hiç ulaşmadı, uygulama "Tahminin kaydedilmedi" ve "Tekrar dene" gösterdi (A3 davranışı doğru); API günlüğünde hata yok.
* Yeni hesabın profil tamamlama adımında klavye açıkken Next klavyenin altında kalıyor (SE); doğum tarihi seçilmeden Next pasif.

## Ekran görüntüleri
`shots/` klasöründe ilk hata ve tekrar test görüntüleri. Mağaza ham görüntüleri: `store/assets/1.2.0/<dil>/` (iOS, 1320x2868, 879a57a) ve `store/assets/1.2.0/android/<dil>/` (Android, 1344x2992, 4dd2dd6), 6 dil x 6 ekran. Drop sonu kartının duruş hâli 879a57a ile 4dd2dd6 arasında aynı.

## Tekrar turu (15 Aralık, 6cfb3ea, Masaüstü Claude)
Yerel API (wrangler dev, yerel D1), canlıya dokunulmadı. Cihazlar: iPhone SE (3. nesil), iPhone 16 Pro Max simülatörü, Android Pixel 6 ve Pixel 9 Pro XL emülatörü. R2 ile R4 36b3b19 derlemesiyle denendi (6cfb3ea yalnız yarış satırını değiştiriyor), R1 ve R5 6cfb3ea ile.

| Satır | Sonuç | Not |
|---|---|---|
| R1 yarış satırı | GEÇTİ (iOS en/tr, Android en/tr beraberlik); Android "geride" DENENMEDİ | 36b3b19'da "0 ahead of Kuzey Ekibi." hatası vardı (GEÇMEDİ, geliştiriciye gitti). 6cfb3ea: çift beraberlikte "Level with Gece Kuşları and Kuzey Ekibi." / "Gece Kuşları ve Kuzey Ekibi ile berabersin." iOS'ta "geride" durumu: "1 link behind Fatma Ekibi. 1 ahead of Gece Kuşları." / "1 halka geride, Fatma Ekibi önde. 1 halka önde, Gece Kuşları geride." Android'de aynı veriyle iki denemede de ekran beraberlik metnini gösterdi; "geride" durumu Android'de kurulamadı. |
| R2 üretici sayfası | GEÇTİ | SE, Pro Max, Pixel 6 (yazı 1.0 ve 1.5): ad, @kullanıcı adı ve "New creator" kapağın altında başlıyor, profil resmi kapağa biniyor. |
| R3 profil klavyesi | GEÇTİ | SE ve Pixel 6: next kullanıcı adına geçiyor, done klavyeyi kapatıyor, doğum tarihi ve Next görünüyor; tarih yokken Next pasif, seçilince etkin. |
| R4 aynı gün yeni drop | GEÇTİ | iOS ve Android, en ve tr: "0 / 7", "You made 2 calls earlier today. These promos are new for you." / "Bugün 2 tahmin yaptın. Bu tanıtımlar senin için yeni." |
| R5 mağaza 05 | GEÇTİ (bir not) | Geçici "North Star" zinciri: 13 üye, 10 canlı, 1 sessiz, 2 bekleyen, member_no 1 ile 11. Görüntüde 10 live links, 13 joined, 11 counted, 9 live through you; çizimde sen + 1 sönük + 9 canlı + 2 bekleyen halka. 6 dil iOS 1320x2868 ve Android 1344x2992, eski yerlerin üstüne yazıldı. Not: Android es'te büyük sayının altında yalnız "enlaces" yazıyor, iOS es'te "enlaces activos". Yerel veri çekimden sonra eski hâline getirildi. |

Görüntüler: `shots/tekrar-*.jpg`.

## R6 ve R7 (15 Aralık akşam, Masaüstü Claude)
Yerel API, canlıya dokunulmadı. R6a paket 8183e26, R6b ve R7b paket d86422b.

| Satır | Sonuç | Not |
|---|---|---|
| R6a Android "geride" | GEÇTİ | Pixel 6, hesap @viewery2 (iOS'taki ile aynı), paket 8183e26. "1 link behind Fatma Ekibi. 1 ahead of Gece Kuşları." / "1 halka geride, Fatma Ekibi önde. 1 halka önde, Gece Kuşları geride." Önceki turdaki beraberlik benim test verimdendi: Android denemesinde viewery2 Test Zincir'de canlı yapılmamıştı, ekran o veriye göre doğruydu. |
| R6b es 05 etiketi | GEÇTİ (d86422b) | bf1ccc9'da hâlâ "enlaces" kesikti (alan 302 px). d86422b ile Pixel 9 Pro XL es "enlaces activos" tam; en ve tr'de etiket ve çizim yerinde, halkalar skor kutusuna girmiyor. `android/es/05-zincirim.png` yeniden çekildi. |
| R7a de 01 ve 02 | DENENMEDİ, karar gerekli | Bugünkü akıştaki 7 tanıtımın karelerinde (iOS, de) hep İngilizce yazı ya da İngilizce uygulama arayüzü var; tamamen yazısız bir kare bulunamadı. Kareler: `shots/r7a-kareler-ios-de.jpg` (satır başına bir tanıtım, 1,3 sn arayla 6 kare). Android emülatöründe Poleris videoları siyah görünüyor (yazılımla çizim). Hangi kare seçilsin? |
| R7b 06 yarış | GEÇTİ | Geçici 8 zincir: North Star 64, Night Owls 51, Early Birds 47 (kaşif fatma, 3. sıra, sarı), Trailblazers 38, Night Shift 30, Blue Wave 22, Red Line 15, Summit 9. 6 dil iOS 1320x2868 ve Android 1344x2992, `06-yaris.png` üstüne yazıldı. Veri geri alındı. |
| R7c 03 bilet | DENENMEDİ | R7a ile aynı video karesi kuralına bağlı; karar gelince çekilecek. |

## R7 çekimleri ve R8 (16 Aralık gece, Masaüstü Claude)
Paket 7d1c5b3 (658c17b dahil), yerel API, canlıya dokunulmadı. iOS: iPhone 18 Pro Max, iOS 27.0 (yeniden indirilen çalışma ortamı). Android: Pixel 9 Pro XL emülatörü. Test verisi işten sonra geri alındı.

### R7 mağaza görselleri
| Satır | Sonuç | Not |
|---|---|---|
| iOS de 01, 02, 03 | GEÇTİ | 1320x2868. 01: "One Map, Four Regions" harita karesi. 02 ve 03: aynı harita karesi, alt şeritte "Tipp gespeichert ... Du bist Scout Nr. 7 bei dieser Promo." |
| iOS 03 bilet en, es, tr, fr, pt | GEÇTİ | Her dilde akıştaki ilk tanıtım: en ve pt "Truck Tycoon" (scout #8), es "tráiler en español" (n.º 8), tr Sarp Sınır Kapısı (7. kaşif), fr iPad tanıtımı (scout n° 8). |
| Android en ve es 03 yeniden çekim | GEÇTİ | Başlığın daha net olduğu kare seçildi (en "You run the business", es "Elige cargas y rutas"). Videodaki başlık yazısı tasarım gereği yarı saydam. |
| Eski 03-drop-sonu.png | Silindi | iOS ve Android, 6 dil. |

### R8
| Satır | iOS | Android | Not |
|---|---|---|---|
| a profil düzenle + foto | DENENMEDİ | GEÇTİ | Kaşif: ad ve bio değişti, foto seçilip kırpıldı ve yüklendi, ad ve bio yerinde kaldı, Kaydet ile yazıldı. Üretici (k8creator): kategori Apps, ana düğme App Store, link etiketi değişti, kapak yüklendi; hiçbiri silinmedi (kaydetmeden çıkıldı). |
| b sıcak /z ve /zincir, soğuk | GEÇTİ (`promovote:///z/<kod>`, `promovote:///zincir`) | GEÇTİ | Koltuk alınınca yaklaşık 1,2 sn sonra Zincir sekmesi, tek sekme çubuğu. Android geri tuşu Akış'a döner, sekme çubuğu kalır, tek etkinlik. Soğuk /zincir Zincir sekmesi; soğuk /z davet ekranı, koltuk alınınca Zincir sekmesi. Zaten zincirdeki hesapta "You are already in a chain." Not: soğuk /z ekranından geri tuşu uygulamadan çıkar (davet ekranı kök). |
| c hesap değişimi, yavaş ağ | DENENMEDİ | GEÇTİ | A fatma (Fatma Ekibi), B kkemal (zincirsiz), emülatör ağı GSM hızı ve GPRS gecikmesi. B'nin Zincir sekmesindeki ilk karede yalnız boş üye iskeleti ve "COUNTING LINKS" başlığı var; A'nın adı, üyeleri, davet linki hiç görünmedi, sonra "No chain yet". |
| d açıkken ?v= | GEÇTİ | GEÇTİ | v=1 Davetler, v=2 Dal ayrıntısı, v=3 Yarış, v=4 Tırmanış. |
| e kapalı zincir | DENENMEDİ | KISMEN | `status='closed'`: tablo yanıtı 60 sn önbellekte; süre dolunca Yarış'ta Fatma Ekibi ve "You lead the race." yok. AMA Benim zincirim'de "Rank 1 of 3" rozeti kalıyor (açıkken "1 of 4"). Sunucudaki sıra sorgusu (chains.js, My chain rank) zincir durumuna bakmıyor, sonuç yoksa 1 dönüyor. Geri alındı. |
| f sıcak /zincir 3 kez | GEÇTİ | GEÇTİ | Her seferinde Zincir sekmesi, tek sekme çubuğu; Android'de tek görev, tek etkinlik. |
| g bildirimden zincire | DENENMEDİ | DENENMEDİ | Yerelde `data.url='/chain'` test bildirimi gönderecek yol yok (uzak bildirim FCM/APNs ister). |
| h 401 sonrası B çevrimdışı | DENENMEDİ | GEÇTİ | A'nın oturumu silindi, /v1/me 401. B girdi, API bağlantısı kesildi: Zincir'de "We could not connect / Try again", Profil'de B'nin kendi kartı ve genel "Chain race" kartı; A'nın zincir adı, üyeleri, davet linki, kart sayısı hiç görünmedi. |
| i çevrimdışı Profili düzenle | DENENMEDİ | GEÇTİ | Hata satırı ve "Try again" (metin "Retry" değil), Kaydet gri. Ağ açılıp Try again: form doldu, Kaydet açık. |
| j akış puan şeridi | DENENMEDİ | DENENMEDİ | A hesabında (fatma) akışta puan şeridi görünmüyor; karşılaştırma yapılamadı. |
| k kök ekranda ?v= | GEÇTİ | GEÇTİ | Üretici sayfası açıkken v=3 Yarış, v=1 Davetler; üretici sayfası kapanıyor, tek sekme çubuğu, geri Akış. |
| l tanıtım penceresi + bekleyen davet | Gözlendi | GEÇTİ | Yerel API'de `CHAIN_INTRO_ON:1` açıldı. Soğuk /z sonrası pencere 2 sn içinde DAVET EKRANININ ÜSTÜNDE açılıyor (akışa dönmeyi beklemiyor), düğme "Take your seat", dokununca aynı davet ekranı (iki davet ekranı üst üste, bir geri ilkine döner). Davetsiz zincirsiz kaşif (3 tahminden sonra): "Start your chain", Zincir sekmesi. Misafir: önce "tahminlerini sakla" sayfası, kapatınca pencere, düğme giriş ekranına götürür. iOS'ta da pencere davet ekranının üstünde açıldı. Not: bekleyen davet yalnız bellekte; soğuk davet ekranından geri tuşu uygulamadan çıkınca davet unutulur. |
| m 1.1.x'ten yükseltme | DENENMEDİ | DENENMEDİ | Mac'te 1.1.x paketi yok. |
| n açık form + link | GEÇTİ (link; Profili düzenle, Geri bildirim) | GEÇTİ (link; Profili düzenle, Yükle, Geri bildirim) | https ve promovote /zincir linki gelince form ve yazılan metin yerinde, ekran değişmedi. Bildirim kısmı DENENMEDİ (g ile aynı neden). iOS'ta AASA canlı değil, https linki Safari'ye gidiyor; promovote:/// kullanıldı. |

Test sırasındaki bir hatam: dil döngüsünde zsh değişkeni bölmediği için fatma'nın yerel tahminleri bir kez toplu silindi. 15 Aralık'taki 5 tahmin bilinen alanlarla geri eklendi (promo, sıra numarası, zaman); seçim alanı "will_blow_up" varsayıldı, daha eski tahmin varsa geri gelmedi. Yalnız yerel test veritabanı.

## R8o, R8p ve R9 (16 Aralık, Masaüstü Claude)

Paketler test paketi (EXPO_PUBLIC_TEST_DEVICE=1), yerel API (wrangler dev, CHAINS_ON, CHAIN_INTRO_ON). Mağaza yok, gönderim yok.
Android: Pixel emülatör API 35. iOS: iPhone SE (3. nesil) simülatör. Hesaplar: fatma (Fatma Ekibi), aysefive ve kkemal7emal (zincirsiz).
Commit: Android R8o, R8p, g, n, j, m 9415f34; p+ tekrar 37953a9; p+ üçüncü tur ve iOS satırları d6d25f8 (iOS-e 37953a9).
Ekran görüntüleri `shots/r9-*.jpg`.

### Android
| Satır | Sonuç | Not |
|---|---|---|
| R8o | GEÇTİ | Açık zincirde "Rank 1 of 4" (4 = test dışı aktif zincir). status='closed' iken rozet yok, yarış satırı yok, "You lead" yok. |
| R8p | GEÇTİ | Davet ekranında 25 sn pencere açılmadı; geri tuşu akışa; "Take your seat" davet ekranını tek kopya açtı; bir geri akışa. |
| g | GEÇTİ | (1) Akış, (2) üretici sayfası, (3) son uygulamalardan atılmış: üçünde de Zincir sekmesi, tek sekme çubuğu. |
| n | GEÇTİ | Profili düzenle'de "FatmaX9" kaydedilmeden bildirime dokunuldu: form ve değişiklik yerinde. |
| j | GEÇTİ | Tohumla fatma'da "Score 120 · 2 wk streak · 2 of 3 right". Çıkış, kkemal7emal: 12 bakışta A'nın şeridi 0 kez. |
| m | GEÇTİ | 1.1.1 (8243c12) kuruldu, A ile kart ve zincir açıldı, A'nın oturumu silindi, 1.2 üstüne kuruldu (imza sorunu yok), misafir; B ile giriş, çevrimdışı: "We could not connect" / "You are offline", A hiç görünmedi. |
| p+ (9415f34) | GEÇMEDİ | Kapat-aç ve giriş sonrası pencere gelmedi (üç deneme). |
| p+ tekrar a, b (37953a9) | GEÇMEDİ | Aynı açılışta sunum var, yeniden başlayınca yok. |
| p+ tekrar c, d (37953a9) | GEÇTİ | Misafir, Later, giriş: pencere yine geldi. Koltuk alındı, kapat-aç: pencere yok. |
| p+ üçüncü tur a soğuk, b soğuk, a sıcak, e uçak modu (d6d25f8) | GEÇTİ | Dördünde de kapat-aç sonrası "Take your seat"; e temiz kurulumla tekrarlandı, dokununca davet ekranı açıldı. |

### iOS
| Satır | Sonuç | Not |
|---|---|---|
| iOS-e (R8e/R8o) | GEÇTİ | Açıkta "Rank" rozeti; closed iken rozet ve yarış satırı yok. |
| iOS-p+ tekrar a, b (37953a9) | GEÇMEDİ | Android ile aynı. |
| iOS-p+ tekrar c, d (37953a9) | GEÇTİ | |
| iOS-p+ üçüncü tur a soğuk, b soğuk, a sıcak, e (d6d25f8) | GEÇTİ | e: simülatörde uçak modu yok, yerel API durdurularak ağ hatası verildi. |
| iOS-R8p | GEÇTİ | p+ turlarında: davet ekranında pencere açılmıyor, sol üst geri akışa, "Take your seat" davet ekranını tek kopya açıyor. |
| iOS-g | GEÇTİ | Banner "Race news test (dev-notify)". Akış, üretici sayfası, uygulama kapalı: üçünde Zincir sekmesi, tek sekme çubuğu. |
| iOS-n | GEÇTİ | "FatmaX9" ve form yerinde. |
| iOS-j | GEÇTİ | Şerit "Score 120 ·"; kkemal7emal ile 12 bakışta 0 kez. |
| iOS-c | GEÇTİ (kısmen) | A çıkış, B giriş, Zincir: Fatma 0 kez. Yavaş ağ DENENMEDİ: simülatörde Network Link Conditioner yok. |
| iOS-h | GEÇTİ | Oturum silinince Zincir sekmesi misafire düştü; B ile giriş, API durdu: Zincir "Could not connect", A'nın zinciri, kartı, linki 0 kez. |
| iOS-i | GEÇTİ | API kapalı: "Check your connection and try again." ve "Try again", Kaydet gri. API açık, Try again: hata gitti, Kaydet açık. |
| iOS-a | GEÇTİ (kaşif) | Ad "KemalQ" ve bio "bio test" yazıldı, kaydetmeden fotoğraf seçildi ve yüklendi (POST /v1/me/media 201): iki alan yerinde. Üretici hesabı kısmı DENENMEDİ (süre). |
| iOS-m | GEÇTİ | 1.1.1 kuruldu, A ile kart ve zincir (promovote://chain) açıldı, oturum silindi, 1.2 üstüne kuruldu (1.2.0), misafir; B, API durdu: A 0 kez. |

### Bulgular (satırı düşürmüyor)
1. Ağ yokken soğuk davet linki: davet ekranı "INVITE NOT FOUND" diyor (iOS ve Android). Davet silinmiyor, ama metin yanıltıcı; ağ hatası metni beklenirdi.
2. iOS-h: 401 sonrası Zincir sekmesi misafire düştü, Profil sekmesi ise B girişine kadar Fatma'nın başlığını, puanını ve tahmin listesini göstermeye devam etti (zincir kartı yoktu).
3. iOS 1.1.1 simülatörde sekme çubuğuna ve profil kartına dokunuşlar çalışmadı (Mac yükü 40-60); derin linklerle ilerlendi. 1.2'de sorun yok.
4. Uygulama açıkken bir kez "Later" denince aynı açılışta davetten geri dönüşte pencere yeniden gelmiyor; kurala uygun (açılışta bir kez).

### Yerel veri
Fatma Ekibi geri active. Puan tohumu geri alındı (score-strip-undo). Geçici davet R9INVABCDE silindi, aysefive koltuğu geri alındı. Fatma'nın yerel oturumları silindi (test gereği). kkemal7emal'in yerel profil fotoğrafı iOS-a yüklemesiyle değişti (yalnız yerel D1).
