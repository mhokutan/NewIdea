# PromoVote 1.2.0 Mac mini testi (feat/ui-1.2-codex)

Tarih 2026-12-15, New York saatiyle 06:52 ile 13:15 arası. Yalnız Mac mini, yalnız yerel API (wrangler dev --local, port 8788). Mağaza, dağıtım, canlı veritabanı, sır yok.

Kurulum adımı 2, `git log --oneline -3` (son derleme):
```
bbf974e Largest accessibility text: chain display titles and big numbers capped
8903a77 Largest accessibility text: chain header, guest profile title and Explore story names capped
4dd2dd6 Drop end card: scroll turns on once the card settles, scroll area clipped below the tabs
```

Uçlar sırayla: cbe6ce7 (başlangıç), cb58c4d (Y1), f1cb580 (SE drop sonu), 638feed (üst boşluk, Keşfet arama, Android simgeleri), 879a57a (iç kaydırma ivmesi), 4dd2dd6 (ilk kaydırma, kırpma), 8903a77 ve bbf974e (iOS erişilebilir en büyük yazı). Android APK son olarak 8903a77, iOS son olarak bbf974e ile derlendi. Her derlemede paket kontrolü: `localhost:8788` 1, `api.promovote.com` 0.

Cihazlar: iOS iPhone SE 3 (375 pt), iPhone 17 (402 pt), iPhone 18 Pro Max (440 pt, 1320x2868). Android küçük 720x1280 (z5small), orta Pixel 6 boyu 1080x2400 (p34), büyük Pixel 9 Pro XL boyu 1344x2992 (z5big). Hepsi emülatör ya da simülatör, yazılım çizimi.

Test hesapları yerel. Bu turda yerel veride yapılanlar: y5 açıldı ve Test Zincir'e katıldı; y4 "Kuzey Ekibi" zincirini başlattı; y3 bir video tanıtım yükledi, yerel yöneticiyle onaylandı; X2 için 4 örnek hesap adına yerel tahmin eklendi ve y5'in tahmini 25 saat geri alındı. Mağaza görüntüleri için yerel zincir adları nötr adlara çevrildi (North Star, Night Owls, Early Birds, Trailblazers), test tanıtımları yerelde durduruldu, örnek üyeler yerelde canlı işaretlendi, örnek kaşifin yerel tahminleri her dilde silinip yeniden yapıldı. Hepsi yerel D1, canlıya dokunulmadı.

Yük: Mac mini tur boyunca çoğunlukla yük altındaydı (yük ortalaması 20 ile 440 arası; Spotlight dizinleme ve derlemeler). Zamana bağlı satırlar yük altında tekrar denendi. Akıcılık ve bellek sayıları bu yüzden "yük altında" notludur.

## Özet
bbf974e ile 1 satır GEÇMEDİ (T3 iOS erişilebilir en büyük yazıda Zincir sekmesinin misafir görünümü ortalanıp taşıyor, düğmeye ulaşılamıyor); kutu kuralına göre 1.2 derlemesi bu hâliyle alınmaz. Turda bulunan diğer 5 GEÇMEDİ geliştiriciye anında gitti ve tekrar testte geçti. Ana iş (Y1 ile Y5) geçti. Mağaza ham görüntüleri 72 adet hazır.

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
* T3 Android font_scale 2.0 (Pixel 6 boyu, 4dd2dd6): drop sonu doğru, ilk parmak hareketi kartı kaydırır, kayan içerik sekmelerin altında kırpılır, aşağı kaydırma önceki tanıtıma döner; Keşfet arama tek satır "Search"; simgeler tam. iOS SE "extra-extra-extra-large": 5 ana ekran temiz. iOS erişilebilir en büyük boyut: 8903a77 ile Zincir sekme başlığı tek satır, Race rules yanında; Profil misafir başlığı kelime ortasından kırılmıyor; Keşfet üretici adları okunaklı. Kalan sorun GEÇMEDİ bölümünde.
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
* Drop sonu kartı içinde iOS'ta parmakla kaydırma: AXe kaydırması son noktada dokunma sayıp düğmeye bastı, güvenilir ölçülemedi. Android'de geçti.

## GEÇMEDİ
1. T3 iOS, iPhone SE, Metin Boyutu erişilebilir en büyük (accessibility-extra-extra-extra-large), bbf974e, en. Zincir sekmesinin misafir (ve profili tamamlanmamış) görünümünde içerik dikey ortalanıyor ve ekrana sığmayınca iki yana taşıyor: başlık bloğu y=43 pt, sekme başlığı "Chain" y=24 ile 82 arasında; çizim ve "BUILD A CHAIN" satırı başlığın altında kalıyor, alttaki "Sign in" / "Finish profile" düğmesi ekran dışında. AX "Vertical scroll bar, 1 page, 0%": alan kaydırılamıyor, düğmeye ulaşılamıyor. Normal boyutta aynı ekran doğru (başlık y=188).
   Görüntü: `shots/t3z-guest-axxxl.jpg`, karşılaştırma `shots/t3z-guest-large.jpg`.
   Adımlar: `xcrun simctl ui <SE> content_size accessibility-extra-extra-extra-large`, uygulamayı bu boyutta yeniden aç, misafir kal, Zincir sekmesine dokun.
   Geliştiriciye 13:13'te gönderildi.
   Bu satırda denenmeyen: zinciri olan kaşifte (Zincirim, Tırmanış) erişilebilir en büyük boyut, giriş tutmadı. Zincirsiz girişli kaşifte "NO CHAIN YET" kırılmadan görünür, ad kutusu alt kenarda yarım (kaydırma bakılmadı).

## Bulunup düzeltilen GEÇMEDİ'ler (geliştiriciye anında gitti, tekrar testte geçti)
1. Y1 kaşif profil fotoğrafı Profil sekmesinde yoktu (`me.tsx:283` `avatar={null}`). cb58c4d ile düzeldi.
2. A4/T4 iOS SE drop sonu kartı: "DECEMBER 15 / TODAY'S DROP" ve büyük "0 / 7" sekme satırının altında kalıyordu. Kök neden: akışın hızlı kaydırma ivmesi kartın iç kaydırmasına geçip onu sona itiyordu. 879a57a ve 4dd2dd6 ile düzeldi.
3. T3 Android font_scale 2.0: drop sonu aynı sorun; Keşfet arama yer tutucusu iki satıra taşıp kesiliyordu; zil, "...", Düello, Google Play ve Race rules simgeleri yarımdı. 638feed, 879a57a, 4dd2dd6 ile düzeldi.
4. Android büyük yazıda kart içi ilk parmak hareketi kaymıyordu ve kayan içerik sekmelerin altına giriyordu. 4dd2dd6 ile düzeldi.
5. T3 iOS erişilebilir en büyük boyut: Zincir başlığı harf harf bölünüyordu, Profil misafir başlığı kelime ortasından kırılıyordu. 8903a77 ile ikisi de düzeldi. Ardından Zincir kahraman başlığı ""CHAI / N"" diye kırıldı, bbf974e ile kırılma düzeldi; taşma sorunu açık (GEÇMEDİ).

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
