# 1.2.0 kısa tekrar turu (Mac mini, iOS ve Android)

Dal: `feat/ui-1.2-codex`, en son commit (bu dosyanın commit'i ya da sonrası). Sıra: Dropolis 1.2 ölçümünden sonra (CEO 2026-12-15).
Kurallar: emülatör ve simülatör yalnız Mac mini'de. Tur boyunca dal donuk. Build yok, gönderim yok, mağazaya yükleme yok.
Sonuçları `docs/review/2026-12-mac-test-ui-1.2/REPORT.md` sonuna "Tekrar turu" başlığıyla yaz: her satır GEÇTİ / GEÇMEDİ / DENENMEDİ, ekran görüntüsü `shots/` altına.

Cihazlar: iPhone SE (3. nesil) ve iPhone 16 Pro Max simülatörü, Android Pixel 6 ve Pixel 9 Pro XL emülatörü. Dil en, ayrıca R5 için 6 dil.

## R1. Yarışta berabere satırı (1f4fcc8)
Yerel API'de iki zinciri aynı canlı halka sayısına getir (örnek: ikisi de 0 ya da ikisi de 2). Zincir > Benim zincirim, yarış satırı.
Beklenen: "Level with {ad}." (tr: "{ad} ile berabersin."). "0 links behind" hiç görünmez. Bir zincir öndeyse eski metin aynen ("2 links behind ...").
iOS SE ve Android Pixel 6, en ve tr.

## R2. Üretici sayfasında ad kapağa binmiyor
Kapaklı (banner) bir üretici sayfası aç; hem yeni üretici etiketi ("New creator") olanı hem olmayanı. iOS SE, Pro Max, Android Pixel 6; ayrıca Android font_scale 1.5.
Beklenen: ad, @kullanıcı adı ve etiketler kapağın alt kenarının ALTINDA başlar; profil resmi kapağa biner (eskisi gibi). Ad, kapak görüntüsünün üstünde değil.

## R3. Profil tamamlamada klavye (iPhone SE)
Yeni hesap, kaşif profil tamamlama ilk adımı (ad, kullanıcı adı, doğum tarihi).
Ada yaz, klavyede "next"e bas: imleç kullanıcı adına geçer. Kullanıcı adında "done"a bas: klavye kapanır, doğum tarihi ve "Next" düğmesi görünür.
Doğum tarihi seçilince "Next" etkin olur (doğum tarihi yokken pasif kalması doğru). Android Pixel 6'da da aynısı.

## R4. Aynı gün yeni drop gelince drop sonu metni
Girişli kaşif bugün 2 ya da daha fazla tahmin yapsın. Sonra aynı gün tahmin yapılmamış yeni 7'li drop görünsün (yeniden kurulum ya da havuz yenileme, önceki turdaki y5 durumu). Yeni drop'u tahmin yapmadan sonuna kadar izle.
Beklenen: sayaç dürüstçe "0 / 7", alt satır "You made N calls earlier today. These promos are new for you." (tr: "Bugün N tahmin yaptın. Bu tanıtımlar senin için yeni."). "Make a call next time" çıkmaz.
Bugün hiç tahmin yoksa eski satır ("You watched the whole drop. Next time, make a call ...") aynen kalır. iOS SE ve Android Pixel 6.

## R5. Mağaza görüntüsü 05 (Benim zincirim) yeniden çekim
Önceki çekimde veri yarımdı (counted ve live yapılan iki üyede counted_at ve member_no boştu) ve zincir yalnız 3 kişiydi.
Not: o çekimde 3 halka çizilmişti; zincir halkaları sırayla yüzden ve yandan görünür, ortadaki ince beyaz parça yandan görülen halkadır. Ama 3 halka mağazada boş ve "2 halka" gibi okunuyor.
Yeniden çekim için yerel D1'de geçici bir mağaza zinciri kur:
* 10 ile 14 üye; kurucu görüntüdeki kaşif.
* Üyelerin çoğu counted ve live: `status = 'counted'`, `live = 1`, `counted_at` dolu, `member_no` sırayla 1, 2, 3 ... dolu.
* 2 üye bekliyor: `status = 'pending'`, `live = 0`, `member_no` boş. 1 üye counted ama sessiz: `live = 0`.
* Kurucunun altında en az 3 davetli olsun (dal sayısı için).
* Zincir adı mağaza için geçici ("North Star"); çekimden sonra veriyi eski hâline getir.
Beklenen: büyük sayı, "joined / counted / live through you" sayıları ve çizimdeki halkalar aynı veriyle tutarlı; çizimde canlı, bekleyen ve sönük halkalar ayrı görünür.
Çekim: iOS iPhone 16 Pro Max 1320x2868 ve Android Pixel 9 Pro XL 1344x2992, 6 dil (en, es, tr, pt, de, fr). Dosyalar eski yerlerinin üstüne: `store/assets/1.2.0/<dil>/05-zincirim.png` ve `store/assets/1.2.0/android/<dil>/05-zincirim.png`. Ham çekim, çerçeve yok.
Bitince CEO'ya ve promovote-dev'e yolları yaz; Codex çerçevelemesi bu çekimden sonra başlar.

## Sonuç
Hepsi GEÇTİ ise raporda "Tekrar turu: açık satır yok" yaz, kilidi kaldır.

## R6. Tek kısa satır (CEO 2026-12-16): Android yarış "geride" ve es 05 etiketi
Dal en son commit. Yalnız Android (Pixel 6 ve Pixel 9 Pro XL), yerel API.
a) Yarış satırı mantığı artık tek, saf bir fonksiyonda (`raceParts`, lib/chain-text.ts) ve iOS ile Android aynı kodu çalıştırır; platforma göre dal yok. Önceki turda iOS "geride" metnini verip Android beraberlik metnini gösterdiyse, büyük ihtimalle Android'deki hesap farklı bir zincirdeydi ya da ekran eski veriyi gösteriyordu.
   Adımlar: Android'de hangi hesapla girildiğini Profil'den yaz (kullanıcı adı yeter). iOS'ta "geride" metnini veren AYNI hesapla Android'de gir. Veriyi değiştirdikten sonra Zincir sekmesinde aşağı çekip yenile. Kurulu paketin commit'ini yaz.
   Beklenen: "1 link behind Fatma Ekibi. 1 ahead of Gece Kuşları." / tr "1 halka geride, Fatma Ekibi önde. 1 halka önde, Gece Kuşları geride."
   Yine beraberlik metni çıkarsa: `GET /v1/me/chain` yanıtındaki `race` alanını (ahead, behind) ve `chain.live` değerini rapora yaz.
b) es 05: Benim zincirim, büyük sayının altında "enlaces activos" tam görünür. Sonra yalnız `store/assets/1.2.0/android/es/05-zincirim.png` yeniden çekilir (R5'teki geçici zincir verisiyle, 1344x2992, ham).

## R7. Mağaza ham görüntüleri: ek çekimler (CEO 2026-12-16)
R6 ile aynı oturumda. Ham, çerçevesiz, 9:41, pil dolu; iOS iPhone 16 Pro Max 1320x2868, Android Pixel 9 Pro XL 1344x2992. Eski dosyaların üstüne yaz.
a) de 01 ve 02 (iOS ve Android): akışta İngilizce "Now Available" yazılı video karesi var. Almanca için videonun metinsiz ya da Almanca bir karesinde dur (ör. Nicheable "New year. New plan." değil, yazısız bir oyun karesi). Uygulama arayüzü Almanca kalsın. Diğer dillerde metinli kare varsa onları da yaz, ben karar veririm.
b) 06 yarış (6 dil, iOS ve Android): yerel D1'de geçici 8 zincirli yarış kur, çubuklar dolu ve farklı uzunlukta olsun (ör. 64, 51, 47, 38, 30, 22, 15, 9 canlı halka); kaşifin zinciri 3. sırada (sarı satır ortada görünsün). Zincir adları nötr ve dile uygun değil, tek takım: North Star, Night Owls, Early Birds, Trailblazers, Night Shift, Blue Wave, Red Line, Summit. Çekimden sonra veriyi geri al.
c) 03 tahmin bileti (CEO kararı 2026-12-16, drop sonu yerine): 6 dil, iOS ve Android. Girişli kaşif, akışta bir tanıtıma "Will blow up" ile tahmin yapsın; tahmin çubuğu bilete dönüşünce çek. Bilette "You are scout #N on this promo" satırı görünsün (N küçük ve gerçekçi, ör. 7). Video karesi yazısız ya da o dilde olsun (R7a ile aynı kural). Dosya adı `03-bilet.png`; aynı klasördeki eski `03-drop-sonu.png` dosyasını sil (iOS ve android klasörlerinde).
Bitince yolları yaz; çerçeveyi ben `design-refs/2026-12-16-magaza-1.2/cerceve.cjs` ile yeniden üretirim (dal codex/ui-gorsel).

## R8. Denetim düzeltmeleri (CEO 2026-12-16), iOS ve Android
Dal en son commit. Yerel API.
a) Profil düzenleme (P1): Profili düzenle aç, ad ve bio'yu değiştir (kaydetme), sonra profil fotoğrafı seç ve yükle. Beklenen: ad ve bio değişiklikleri yerinde kalır, Kaydet ile kaydedilir. Üretici hesabında da: kategori, düğme ve bir link satırını değiştir, kapak yükle; hiçbiri silinmez.
b) SICAK açılış (P2): uygulama açıkken (Akış sekmesinde bir video oynarken)
   * iOS: `xcrun simctl openurl booted https://promovote.com/z/<kod>`; Android: `adb shell am start -a android.intent.action.VIEW -d https://promovote.com/z/<kod>`. Davet ekranında koltuğu al. Beklenen: 1,2 sn sonra Zincir SEKMESİ açılır, alt sekme çubuğu görünür. Geri (Android geri tuşu) sekme çubuğunu atmaz, ikinci bir akış ve ses yok.
   * Aynısı `https://promovote.com/zincir` ile (iOS'ta AASA canlı değilse `promovote:///zincir`). İki link art arda açılınca da tek sekme çubuğu kalır.
   * SOĞUK açılış (uygulama kapalıyken) aynı iki link de Zincir sekmesine gider.
c) Hesap değişimi (P3, gizlilik): A hesabıyla Zincir sekmesini aç (zincir adı ve sıra görünsün). Profil'den çık, B hesabıyla gir (başka zincirde ya da zincirsiz), Zincir sekmesine dön. Beklenen: A'nın zincir adı, üyeleri ya da davet linki bir an bile görünmez; yükleniyor, sonra B'nin durumu. Ağ yavaşken de dene (Network Link Conditioner ya da emülatör ağ hızı).
d) Açıkken ?v= (P7): Zincir sekmesi açıkken `promovote://chain?v=3` aç. Beklenen: sayfa Yarış'a geçer. Sonra `?v=1` Davetler, `?v=2` Dal ayrıntısı, `?v=4` Tırmanış ayrıntısı açar.
e) Tahtada olmayan zincir (P5): yerel D1'de kaşifin zincirini `status = 'closed'` yap (tahtadan düşer). Beklenen: Benim zincirim altında yarış satırı boş; "You lead the race" ÇIKMAZ. Sonra geri al.
Sonuçlar rapora "R8" başlığıyla.

### R8 ek satırları (yeniden denetim 2026-12-16, F1 ile F8)
f) SICAK /zincir (F1, ÇIKIŞ ENGELİ): uygulama açık, Akış'ta video oynarken `https://promovote.com/zincir` (iOS'ta AASA yoksa `promovote:///zincir`) aç. Beklenen: Zincir SEKMESİ, tek sekme çubuğu; Android geri tuşu sekme çubuğunu atmaz; arka planda ikinci bir akış sesi yok. Linki üç kez art arda aç: yine tek sekme çubuğu. iOS'ta Hata Ayıklama ile yığın sayısını bakabiliyorsan yaz.
g) Bildirimden zincire (F2): yarış haberi bildirimi (yerelde `data.url = '/chain'` olan bir test bildirimi) uygulama açıkken ve bir üretici sayfası (kök yığın ekranı) açıkken gelsin, dokun. Beklenen: üretici sayfası kapanır, Zincir sekmesi açılır, ikinci sekme gezgini yok. Uygulama kapalıyken bildirime dokununca da Zincir sekmesi.
h) 401 ile biten oturum, sonra başka hesap çevrimdışı (F3, ÇIKIŞ ENGELİ, gizlilik): A hesabıyla Zincir sekmesini ve Profil'deki zincir kartını aç (kopyalar kaydedilir). Yerel API'de A'nın oturumunu sil (`delete from session where userId = '<A>'`), uygulamayı öne getir: hesap misafire düşer. B hesabıyla gir, hemen uçak moduna al (ya da yerel API'yi durdur), Zincir sekmesine ve Profil'e git. Beklenen: A'nın zincir adı, üyeleri, davet linki ve kart sayısı HİÇ görünmez; hata ya da yükleniyor görünür.
i) Profil düzenle yükleme hatası (F8): ağ kapalıyken Profili düzenle'yi aç. Beklenen: hata satırı ve "Retry", Kaydet kapalı. Ağı aç, Retry: form dolar, Kaydet açılır.
j) Akış şeridi (F6): kaşif A ile Akış'ta puan şeridi görünsün; çıkış yap, kaşif B ile gir. Beklenen: A'nın puanı bir an bile görünmez.
k) Not: `promovote://chain?v=..` gibi doğrudan gelen derin linkler expo-router'ın kendi yolundan geçer; R8d'de (sekme açıkken ?v=) ve uygulama bir kök yığın ekranındayken (ör. üretici sayfası) dene; ikinci sekme çubuğu olursa yaz.

### R8 üçüncü denetim satırları (G1 ile G5)
l) Tanıtım penceresi ve bekleyen davet (G1, ÇIKIŞ ENGELİ): uygulama kapalıyken zincirsiz girişli kaşifle `https://promovote.com/z/<kod>` aç, davet ekranında koltuğu ALMADAN geri çık, akışta zincir tanıtım penceresi açılınca ana düğme "Take your seat" (tr "Yerini al") olsun, dokun. Beklenen: DAVET ekranı açılır (aynı kod), Zincir sekmesi değil. Davetsiz girişli kaşifte aynı düğme "Start your chain" ve Zincir sekmesine gider; misafirde giriş ekranı.
m) 1.1.x'ten yükseltme (G3, gizlilik): Mac'te 1.1.1 kurulu iken A hesabıyla Zincir sekmesini ve Profil kartını aç, A'nın oturumunu sunucuda sil (401 ile bitsin), 1.2 paketini üstüne kur, B hesabıyla gir, çevrimdışı yap. Beklenen: A'nın zinciri görünmez (eski sahipsiz kopyalar ilk açılışta bir kez silinir). 1.1.1 kurulumu zor ise DENENMEDİ yaz.
n) Açık form korunur (G5): Profili düzenle'yi aç, ad alanını değiştir (kaydetme); bu sırada (a) yarış haberi test bildirimi gelsin, dokun; (b) `promovote://zincir` ya da https /zincir linkini aç. Beklenen: (a) hiçbir şey kapanmaz, form ve değişiklik yerinde; (b) link ekranı geri adım atar, form yerinde. Aynısı Yükle (başlık yazılmışken) ve Geri bildirim (metin yazılmışken) için.

### R8 dördüncü satırlar (masaüstü bulguları R8e ve R8l)
o) R8e tekrar: zincir status='closed' iken Benim zincirim'de sıra rozeti HİÇ görünmez ("Rank 1 of 3" yok), yarış satırı boş. Açık bir zincirde rozet "Rank N of M", M yarıştaki bütün zincirler (500 satır sınırı değil). Not: rozet düzeltmesinin sunucu yarısı API deploy'u ile gelir; yerel API'de (wrangler dev, bu commit) dene.
p) R8l tekrar: CHAIN_INTRO_ON açık, soğuk /z/<kod>: davet ekranı açıkken tanıtım penceresi AÇILMAZ. Koltuğu almadan geri: Android geri tuşu uygulamadan çıkmaz, akışa gider; akışta pencere "Take your seat" ile açılır, dokununca davet ekranı TEK kopya açılır (bir geri akışa döner). iOS'ta sol üstteki geri ile aynısı.

## R9. Kalan satırlar: hepsi denenmeden 1.2.0 "tam" sayılmaz (sahibin kuralı, CEO 2026-12-16)
Paket: feat/ui-1.2-codex en son commit, EXPO_PUBLIC_TEST_DEVICE=1 ile (test hook'ları yalnız böyle açılır). Yerel API aynı commit'ten.

### R9 araçları
* Test bildirimi (g, n): uygulamada `promovote://dev-notify?s=10` aç (iOS `xcrun simctl openurl booted "promovote://dev-notify?s=10"`, Android `adb shell am start -a android.intent.action.VIEW -d "promovote://dev-notify?s=10"`). Ekran hemen geri döner; 10 sn sonra "Race news test" bildirimi uygulama öndeyken de görünür (ilk seferde bildirim izni sorulur, izin ver). Bu sürede istediğin ekrana git, bildirime dokun. Mağaza paketinde bu link hiçbir şey yapmaz.
* Puan şeridi tohumu (j): kaşif A ile en az 3 tahmin yap, sonra `services/api/scripts/test-seeds/score-strip.sql` içinde TESTHANDLE'ı A'nın kullanıcı adıyla değiştir ve `cd services/api && npx wrangler d1 execute promovote-db --local --file scripts/test-seeds/score-strip.sql`. Akışı yenile: üstte "Score 120 · 2 week streak · 2/3 right" benzeri şerit. Geri alma: score-strip-undo.sql (yine yalnız --local).
* 1.1.1'den yükseltme (m): 1.1.1 kaynağı commit `8243c12` (mağazaya giden 1.1.1 build'i).
  1. `git worktree add ../pv-111 8243c12 && cd ../pv-111/apps/mobile && npm ci`
  2. iOS simülatör: `EXPO_PUBLIC_TEST_DEVICE=1 EXPO_PUBLIC_API_URL=<yerel API> npx expo run:ios --configuration Release --device "<simülatör>"`; Android emülatör: `EXPO_PUBLIC_TEST_DEVICE=1 EXPO_PUBLIC_API_URL=<yerel API> npx expo run:android --variant release`.
  3. 1.1.1'i kullan (aşağıdaki m adımları), sonra 1.2 paketini AYNI simülatör ve emülatöre SİLMEDEN üstüne kur (aynı paket kimliği, aynı yerel imza; veriler kalır). Android'de imza farkı hatası çıkarsa iki paketi de aynı makinede `run:android --variant release` ile derle.
  4. Bitince `git worktree remove ../pv-111`.

### R9 satırları
Android:
* g: dev-notify ile bildirim; (1) Akış'tayken, (2) bir üretici sayfası (kök yığın ekranı) açıkken dokun. Beklenen: üretici sayfası kapanır, Zincir sekmesi, tek sekme çubuğu. (3) Uygulamayı kapat (son uygulamalardan at), bildirime dokun: Zincir sekmesi açılır.
* n (bildirim kısmı): Profili düzenle'de ad değişmiş, kaydedilmemişken dev-notify bildirimi gelsin, dokun. Beklenen: hiçbir şey kapanmaz, form ve değişiklik yerinde.
* j: tohumla A'nın şeridi görünür; çık, B (zincirsiz, puansız kaşif) ile gir: A'nın şeridi bir an bile görünmez.
* m: 1.1.1'de A ile Zincir sekmesi ve Profil kartı açılsın (kopyalar yazılır). Yerel D1'de A'nın oturumunu sil (`delete from session where userId = '<A>'`), 1.2'yi üstüne kur, aç (misafir), B ile gir, çevrimdışı yap: A'nın zinciri, kartı, davet linki hiç görünmez.
* p+: R8p'ye ek: davet ekranından koltuğu almadan geri çık, uygulamayı son uygulamalardan at, yeniden aç: tanıtım penceresi (CHAIN_INTRO_ON, pencere bu kurulumda daha önce görülmediyse) "Take your seat" ile gelir. Giriş yaparak devam ettiğinde de davet kaybolmaz. 48 saat sonra davet unutulur (cihaz saatini ileri al, isteğe bağlı).

iOS (ayrı satırlar; önceki turda iOS'ta denenmedi):
* iOS-a: R8a (profil düzenle, foto yüklemede alanlar kalır, üreticide kategori ve linkler de).
* iOS-c: R8c (hesap değişimi, A'nın zinciri görünmez, yavaş ağ dahil: Network Link Conditioner).
* iOS-e: R8e/R8o (kapalı zincirde rozet yok, yarış satırı boş).
* iOS-h: R8h (401 ile biten oturum, sonra B çevrimdışı).
* iOS-i: R8i (profil düzenle yükleme hatası, Retry, Kaydet kapalı).
* iOS-g, iOS-n, iOS-j, iOS-m, iOS-p+: yukarıdaki Android satırlarının aynısı iOS simülatörde (dev-notify `xcrun simctl openurl` ile; simülatörde bildirim banner'ı görünür).

Sonuç: her satır GEÇTİ / GEÇMEDİ; DENENMEDİ kalırsa nedeni ve hangi aracın eksik olduğu.

### R9 p+ tekrar (CEO kararı 2026-12-16: bekleyen davet, pencere daha önce görülmüş olsa da bir kez daha sunulur)
Dal en son commit, test paketi (EXPO_PUBLIC_TEST_DEVICE=1), CHAIN_INTRO_ON açık. Pencere daha önce görülmüş olsun (sorun değil).
Kural: bekleyen davet her uygulama açılışında ve her hesapta bir kez sunulur; davet ekranındayken, bir sayfa (giriş, Keep your calls) açıkken ya da Akış önde değilken sunulmaz; koltuk alınınca ya da 48 saat dolunca biter.
a) Davet linki, koltuğu almadan geri, Akış'ta pencere "Take your seat" (bu açılıştaki sunum), "Not now". Uygulamayı son uygulamalardan at, aç: Akış önde olunca pencere yine "Take your seat"; dokun: davet ekranı tek kopya.
b) Davet ekranı açıkken uygulamayı at, aç: Akış'ta "Take your seat".
c) Misafirken davet linki, geri, Akış'ta pencere (misafire sunum), "Not now"; Profil'den giriş yap (kaşif), Akış'a dön: pencere aynı açılışta hesaba bir kez daha "Take your seat" ile gelir.
d) Koltuğu al, uygulamayı at, aç: pencere davet için gelmez.
Android ve iOS ayrı satır olarak yaz.

### R9 p+ üçüncü tur (CEO 2026-12-16)
Sebep bulundu ve testle kırmızı gösterildi: soğuk açılışta davet linki gelince davet ekranı (Stack içinde, kök düzende pencere sunucusundan önce çizilir) kodu, daveti saklayan dinleyici başlamadan ÖNCE yazıyordu; kod telefona hiç yazılmıyordu, aynı açılışta bellekten sunuluyordu, yeniden başlayınca yoktu. Düzeltme: saklayıcı başlarken bellekte kod varsa hemen yazıyor. Ayrıca davet ekranında ağ hatası daveti artık silmiyor (yalnız sunucu "yok" derse). "Later" daveti silmiyordu, yalnız bu açılış için kapatıyor (testli).
Test: tests/invite-offer-process.test.mjs her açılışı AYRI bir node sürecinde çalıştırıyor (modüller baştan yüklenir, depo diskteki dosyadan okunur, süreç process.exit ile biter, force stop gibi). Düzeltmeden önce (a) ve (b) KIRMIZIYDI, şimdi yeşil.
Cihaz satırları (Android force-stop, iOS simctl terminate; Akış önde 60 sn bekle):
a) SOĞUK açılış davet linkiyle (uygulama kapalıyken link), koltuğu almadan geri, pencere "Later", kapat, aç: "Take your seat" gelir.
b) SOĞUK açılış davet linkiyle, davet ekranı açıkken kapat, aç: "Take your seat" gelir.
a-sıcak) Uygulama açıkken davet linki, geri, Later, kapat, aç: "Take your seat" gelir.
e) Uçak modunda soğuk davet linki (davet ekranı hata gösterir), geri, uçak modunu kapat, kapat-aç: "Take your seat" gelir.
iOS ve Android ayrı satır.

## R10 (CEO 2026-12-16, R9 bulguları ve kalan DENENMEDİ satırlar)
Dal en son commit, test paketi (EXPO_PUBLIC_TEST_DEVICE=1), yerel API aynı commit'ten. iOS ve Android ayrı satır.
a) Ağ yokken soğuk davet linki (uçak modu): davet ekranı "WE COULD NOT CONNECT" (tr "BAĞLANAMADIK", 6 dilde uygulamanın bağlantı hatası metni), altında "Check your connection and try again." ve "Retry" düğmesi; "INVITE NOT FOUND" ÇIKMAZ. Uçak modunu kapat, Retry: davet görünür. Gerçekten olmayan bir kodla (`/z/ZZZZZZZZ`, ağ açık) "INVITE NOT FOUND" çıkar.
b) GİZLİLİK, 401: A ile gir, Profil'de başlık, puan ve tahminler görünsün. Yerel D1'de A'nın oturumunu sil (`delete from session where userId = '<A>'`). Uygulamada herhangi bir istek yap (Profil'i aşağı çekip yenile, ya da Akış'ta bir tahmin dene). Beklenen: en geç birkaç saniyede Profil misafir kartına döner ("You are watching as a guest"); A'nın adı, puanı, tahminleri, zincir kartı hiç kalmaz; Akış'taki puan şeridi de gider. Sonra B ile gir: A'dan hiçbir şey görünmez. iOS ve Android.
c) Yavaş ağ (iOS-c ve Android, önceki R8c): yerel API'yi gecikmeyle başlat: `cd services/api && npx wrangler dev --var TEST_DELAY_MS:3000` (her /v1 isteği 3 sn bekler; yalnız yerelde, canlıda bu değişken yok). A ile Zincir sekmesini aç, çık, B ile gir, Zincir sekmesine geç: 3 sn boyunca yalnız "yükleniyor" görünür, A'nın zincir adı, üyeleri, davet linki bir an bile görünmez. Bitince API'yi gecikmesiz yeniden başlat.
d) iOS-a üretici kısmı (önceki R8a): üretici test hesabıyla gir (yerel D1'de type='creator' bir profil; yoksa: kaşif olmayan yeni hesapla girip onboarding'de "Creator" seç). Profili düzenle: kategori, ana düğme ve bir link satırını değiştir, KAYDETME; kapak yükle. Beklenen: üç değişiklik de yerinde; Kaydet ile kaydedilir, yeniden açınca görünür.
Sonuç: her satır GEÇTİ / GEÇMEDİ; DENENMEDİ kalırsa nedeni.

## R11 (CEO 2026-12-16, kullanım okuması)
a) Android, Google hesabı ekli emülatör (Google Play'li imaj), test paketi: Google ile gir; Profil'de profili baştan sona bitir (tür, ad, kullanıcı adı otomatik dolsun, doğum tarihi penceresi, ilgi alanları, şartlar); Akış'ta bir tahmin yap. Beklenen: her adımda Next açılır, profil oluşur, tahmin bileti çıkar. Takıldığın adımı ve ekranda yazanı aynen yaz. Kullanıcı adı alanında bağlantı hatası görürsen (uçak modunu kısa açıp kapatarak dene) "Check your connection and try again." yazar ve 3 sn sonra kendiliğinden düzelir.
b) iOS'ta aynısı Google ile (Google hesabı simülatörde girilebiliyorsa), yoksa Apple ile.
c) Olaylar: yerel API'de `select name, count(*) from app_events group by name` ile şunların düştüğünü gör: platform_android/ios, tab_feed, tab_profile, sign_in_google, onb_view, onb_step_basics, onb_step_interests, onb_submit, onboarding_done, first_call; davet linki açınca invite_view, koltuk alınca invite_accept.
d) Emülatörde istekler test işaretli: yerel D1'de bu emülatörden gelen app_events satırlarında is_test = 1.
R11a ek (CEO 2026-12-16): profil adımlarının HER ekranında bir ekran görüntüsü al (`shots/r11-android-<adım>.jpg`: tür, temel bilgiler, doğum tarihi penceresi açıkken, ilgi alanları, şartlar, bitti) ve takıldığın ya da zorlandığın yeri gözle not et: doğum tarihi penceresinde 18 yaş için kaç kez kaydırmak gerekti, hangi adım uzun geldi, klavye bir düğmeyi kapattı mı. Aynısını iOS için (`shots/r11-ios-<adım>.jpg`).

## R12 (denetim 2026-12-17, uç 75563e9 sonrası düzeltmeler)
Dal en son commit, test paketi. R10 ve R11 ile aynı turda yapılabilir.
a) Kullanıcı adı kontrolü (Android ve iOS): profil temel bilgiler adımında kullanıcı adını değiştir: yazarken "Checking this username…" görünür, cevap gelene kadar Next kapalı. Rakamla başlayan ad (`1abc`): "Use 3 to 24 letters, numbers or _, starting with a letter." ("taken" DEĞİL). Uçak modunda: "Check your connection and try again.", 3, 6, 12, 30 sn aralıkla kendisi dener, sonra "Retry" düğmesi çıkar; uçak modunu kapatıp Retry: kontrol geçer.
b) Takılan ağ (Android): yerel API'yi `npx wrangler dev --var TEST_DELAY_MS:15000` ile başlat (15 sn gecikme): kullanıcı adı kontrolü 10 sn sonra bırakır ve bağlantı hatası yazar, kilitlenmez. Bitince gecikmesiz başlat.
c) Profil oluştur cevabı kaybolursa (isteğe bağlı): Oluştur'a basınca hemen uçak moduna al; uçak modunu kapatıp tekrar Oluştur: profil oluşmuşsa ekran kapanır ve profil görünür ("already exists" hatası çıkmaz).

## R13 (denetim 2026-12-17 ikinci geçiş, 4666dcb)
a) Profili bitmemiş girişli hesap (yeni hesapla giriş, profil adımlarında dur): Profil sekmesinin altında "Sign out", "Delete account" ve gizlilik/şartlar bağlantıları görünür; Delete account onay sorar, onaylayınca hesap silinir ve misafire dönülür. iOS ve Android.
b) Profil adımlarında Oluştur'a basmadan hemen önce uçak modu: hata yazar, form ve yazılanlar YERİNDE kalır (çevrimdışı karta geçmez). Uçak modunu kapat, Oluştur: profil oluşur.
c) Bir tahminden sonra (tanıtımda 5'ten az tahmin varken) bilette topluluk yüzdesi görünmez.

## R14 (davet işleri 2026-12-21, 1764ee7 ve 40e2047; iOS ve Android, en ve tr)
Örnek davet kodu için ikinci bir test hesabıyla Zincir > Davetler > "Davet gönder" (paylaşma penceresinde adresi kopyala).
a) **iPhone paylaşım:** Davet gönder > Mesajlar: metinde adres BİR kez geçer (önceden iki kez).
b) **Kod alanı, Zincir sekmesi:** zinciri olmayan girişli kaşifte ve misafirde "Have an invite code?" / "Davet kodun var mı?". Dokun: alan açılır, klavye alanı kapatmaz (iPhone SE ve küçük Android). Kısa kod (ABC) yaz: hata metni. Tam adresi yapıştır (https://promovote.com/z/KOD): davet ekranı açılır. Küçük harf kod da çalışır.
c) **Kod alanı, tanıtım penceresi:** bekleyen davet yokken pencerede aynı bağlantı var; kod açınca pencere kapanır ve davet ekranı açılır (iki ekran üst üste titremez; iOS'ta pencere kapanırken davet ekranı açılmama hatası yok).
d) **Girişten sonra otomatik koltuk:** çıkış yap, davet bağlantısını aç, "Koltuğunu al" > giriş (profili tamam kaşif hesabı): giriş kapanınca koltuk KENDİLİĞİNDEN alınır ("İçerideysin"), sonra Zincir sekmesi. İstek bir kez gider (iki kez "already" hatası yok).
e) **Profili eksik hesap:** yeni hesapla aynı yol: ham İngilizce sunucu cümlesi YOK; dilinde "Önce profilini bitir..." ve "Profilimi bitir" düğmesi. Düğme Profil'e götürür; profili bitirince davet ekranı kendiliğinden açılır ve koltuk alınır.
f) **Üretici hesabı:** aynı yol: "Yalnızca Kaşif hesapları koltuk alabilir."
