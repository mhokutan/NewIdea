# Zincir Yarışı: tasarım notu (PromoVote içinde)

## Sahibin altı kararı (2026-12-08, CEO sohbeti: "Altısı da önerin gibi")

1. İlk sezonun ödülü sadece rozet ve duvar. **Ömür boyu Pro yok.** (Aşağıdaki eski Pro notu artık geçerli değil.)
2. Sezon 90 gün, hedef ilk 1.000 canlı üyeye ulaşan zincir. 1 milyon efsane hedef olarak kalır.
3. İçerik üreticisi zincir kurabilir ve davet edebilir, kendisi sayılmaz (kodda böyle).
4. Yarış uygulamada. Web'de sadece davet sayfası (`/z/<kod>`) ve sıralama.
5. Başlangıç: 1.0.3 yayına girdikten sonraki ilk Pazartesi.
6. Renk geçişi bir sonraki build ile.
Tasarım yönü: Yön 1 "Skor Tabelası" (sahip: "zinciri begendim ben ilk resim"). Simge kararı açık (A, B, C önerileri).
7. Ülkeler (sahip 2026-12-08, "hepsi onerin gibi olsun"): uygulamanın olduğu bütün ülkelerde açık, "yasak olduğu yerde geçersiz". Bu kararı zorlaştıran somut bir ülke kuralı bulunmadı (ödülün parasal değeri yok, satın alma şartı yok); bu bir hukuk incelemesi değildir, avukat bakmalı.
Kısa yarış kuralları sayfası: `web/landing/public/zincir-kurallar.html` (taslak, avukat okumalı; hukuki tavsiye değildir).

## Kurucu kararı ve yayından önce gerekenler (2026-12-08, ilk not)

Kurucu, CEO'nun taslağını olduğu gibi onayladı: "tamam bunu promovote a yapalim". Bu not iki noktada farklı öneriyordu.
Kurucunun kararı geçerli, ama yayından önce şu ikisi gerekli:

* **(Kaldırıldı, karar 1) Kazanan zincire ömür boyu Pro:** Bu ödülün parası var (Pro yıllık 99,99 dolar). Bu yüzden yarışma Apple 5.3
  kapsamına girer: resmi kurallar metni uygulamada her zaman açık olmalı ve Apple'ın sponsor olmadığı yazmalı.
  Ödül hiçbir zaman tahminin doğru çıkmasına bağlanmamalı. Google tarafında da kişi başına davet ödülü olmamalı.
  Avukat bakmalı. Kodlamayı engellemez, ilk sürümde ödül verilmiyor ve özellik kapalı.
* **Davetsiz gelenin katılma isteği:** İlk sürüme eklendi. Hile riskine karşı istekleri sadece zincirin kurucusu
  kabul edebiliyor ve kabul ederken onun boş koltuğu kullanılıyor.

Engelleyici bir şey bulunmadı, ilk sürüm `feat/zincir` dalında yazılıyor.

Tarih: 2026-12-08. Kurucunun fikri (CEO sohbeti): "ilk kim bir milyon kişiye ulaşacak", herkesin en çok 5 davet hakkı
var, davet edilen kayıt olunca onun da hakkı başlar; karar "PromoVote'un içine yapalım". Bu not CEO taslağını
inceler, güçlendirir ve bugünkü yapıya oturtur. Kod yok, canlıya ve veritabanına dokunulmadı.
Hukuki kısımlar hukuki tavsiye değildir.

## Kısa sonuç

* Fikir PromoVote'a uyuyor, çünkü "sayılmak" için ürünü kullanmak (tahmin yapmak) gerekiyor. Ama **1 milyon ilk sezon
  için gerçekçi değil.** Bunun için her canlı üyenin ortalama 1,5'ten fazla yeni canlı üye getirmesi ve bunun aylarca
  sürmesi gerekir. Tüketici uygulamalarında bu oran nadiren 1'in üstüne çıkar.
* İlk sezon önerisi: 90 gün, hedef **ilk 1.000 canlı üyeye ulaşan zincir**, büyük duvar hedefi 10.000. 1 milyon
  "efsane" olarak kalsın.
* En büyük riskler: (1) ödülün değeri. "Ömür boyu Pro" gibi parası olan bir ödül yarışmayı Apple 5.3 ve Google'ın
  teşvikli kurulum kuralları altına sokar. (2) Zincir üyelerinin aynı tanıtımlara topluca tahmin yapıp listeleri ve
  Kaşif Puanı'nı bozması.
* İlk sürüm iki haftada çıkabilir: yaklaşık 9 iş günü, ardından uygulama build'i ve mağaza incelemesi.

## Taslağa yorumlar (çürüt, güçlendir)

1. **5 koltuk, 48 saatte geri alma:** İyi, kıtlık davet etmeyi değerli kılar. Güçlendirme: kullanılmayan davet
   48 saat sonra kendiliğinden geri gelsin (elle geri alma gerekmesin). Koltuk ancak davet edilen kişi **sayılır**
   olunca kalıcı dolsun. Sadece kayıt olup bırakan kişi koltuğu 7 gün sonra boşaltsın. Böylece ölü koltuk kalmaz.
2. **Davetsiz gelenin bir zincire "katılma isteği":** İlk sürümde çıkarılsın. Zincir sahiplerine onay işi çıkarır
   ve hileye kapı açar: birinin toplu hesapları kendi zincirine alması gibi. Davetsiz gelen kişi kendi zincirini kurar
   ya da hiç zincire girmez. Yarışma zaten davetle büyümek.
3. **Sayılma kuralı (iki ayrı günde 3 tahmin, canlı olmak için son 7 günde tahmin):** Doğru ve güçlü. Bugünkü yapıyla
   uyumlu: `calls` tablosunda `scout_profile_id`, `created_at` var. Ekleme: sayılmak için hesabın en az 3 günlük
   olması gerekir. Bugünkü çağrı çözücüdeki "3 günlük hesap" kuralıyla aynı mantık, hızlı sahte hesap dalgasını keser.
4. **Creator'lar:** Kurallara göre creator tahmin yapamaz, yani asla "canlı üye" olamaz. Öneri: creator bir zincir
   **kurabilir ve davet gönderebilir** (bayrak taşıyıcı), ama kendisi sayılmaz, sadece getirdiği kaşifler sayılır.
   Asıl büyüme motoru da bu: creator kendi kitlesini getirir.
5. **Ödüller:** Rozet, numaralı kurucu rozeti ve "İlk Milyon" duvarı iyi. Bunların parası yok. "Ömür boyu Pro"
   ise parası olan bir ödül (Pro yıllık 99,99 dolar) ve sorun çıkarır, bölüm (b)'ye bakın. İlk sezonda Pro verilmesin.
   Bayrak promonun öne çıkması da sorunlu: kural "Boost hiçbir zaman listeleri etkilemez" ve "sıralama satın
   alınamaz" diyor. Öneri: bayrak promo sadece zincir sayfasında ve zincir üyelerinin profilinde görünsün. Today's
   Drop'ta, listelerde ve Hit Score'da öne çıkmasın.
6. **Her gün dönme sebebi:** Dalının canlı ağacı ve "arkadaşın sönmek üzere" hatırlatması güçlü. Ama bugün uygulamada
   **sunucu bildirimi (push) yok**, sadece telefonda kurulan yerel hatırlatma var. "Rakip sizi geçti" gibi anlık
   bildirimler push ister. Bu ayrı bir iş (Apple izin anahtarı, sunucu tarafı, gizlilik beyanı). İlk sürümde
   uygulama açılınca gösterilen bir kart yeter, push sonraki sürüme kalsın.
7. **Hile:** Tek cihazdan tek hesap için cihaz kimliği gerekir. PromoVote uygulaması bugün böyle bir kimlik
   göndermiyor (Dropolis gönderiyor). Eklenmeli: sadece günlük tuzlu bir özet saklanır, ham kimlik saklanmaz.
   "Doğrulanmış" ve "bekleyen" ayrımı ve "kimse silinmez, sadece sayımdan düşer" kuralı doğru.
   **Yeni risk:** aynı zincirin üyeleri aynı tanıtımlara topluca "Patlayacak" derse kalabalık çubuğunu ve
   listeleri bozabilir. Önlem: bir tahminin sonucu hesaplanırken, aynı zincirden gelen sonraki tahminler en çok
   1 kişi sayılsın. Ayrıca zincir sayımı yalnız tahmin yapılıp yapılmadığına baksın, tahminin yönüne bakmasın.

## (a) Büyüme matematiği

Tanım: bir üyenin getirdiği **yeni sayılır üye** sayısı R = 5 koltuk × dönüşüm oranı. R 1'in altındaysa zincir söner,
1 ise yerinde sayar, 1'in üstündeyse büyür. Bir nesil (davet, kayıt, iki günde 3 tahmin) yaklaşık 7 gün sürer.
Başlangıç: 100 kurucu üye (bütün zincirlerin toplamı). Hesap iyimser: sönmeyi ve doymayı hesaba katmıyor.

| Koltuk başına dönüşüm | R | 30 gün | 90 gün | 180 gün |
|---|---|---|---|---|
| %10 | 0,5 | 194 | 200 | 200 (durur) |
| %20 | 1,0 | 500 | 1.300 | 2.600 (yavaş, düz büyür) |
| %30 | 1,5 | 1.319 | 38.724 | 7,5 milyon (kağıt üstünde) |

* R = 1,5 ile 1 milyona 21 nesilde, yaklaşık **147 günde** varılır. R = 2 ile 91 gün, R = 1,2 ile 287 gün sürer.
* Gerçekte: insanlar 5 koltuğun hepsini kullanmaz, çoğu 1 ile 2 davet gönderir. Tüketici uygulamalarında davetten
  sayılır kullanıcıya dönüşüm genelde yüzde birkaç ile yüzde 20 arasındadır (yayımlanmış sektör ortalamaları; bu
  ürün için doğrulanamadı). Üstelik canlı kalmak için 7 günde bir tahmin gerekiyor, bu yüzden canlı sayı birikimli
  sayının altında kalır (7. gün canlı kalma oranı kadar).
* Bugünkü durum: açılıştan beri toplam 17 tahmin, 4 takip (bkz. `docs/visitors-check-2026-12-05.md`). Başlangıç
  100 üye değil, büyük ihtimalle 20 ile 50 arası.
* **Sonuç:** Gerçekçi beklenti R = 0,3 ile 0,8 arası, yani zincirler kendi kendine büyümez. Büyümeyi creator'ların
  kendi kitlesi ve X paylaşımları besler. Önerilen ilk sezon: **90 gün**. Kazanan **ilk 1.000 canlı üyeye ulaşan
  zincir**. Duvar hedefi bütün zincirlerin toplamında 10.000 canlı üye.

## (b) Mağaza ve hukuk (hukuki tavsiye değildir)

* **Apple, Guideline 5.3 (yarışma ve çekilişler):** Yarışmayı uygulama geliştiricisi düzenlemeli. Resmi kurallar
  uygulamanın içinde her zaman açık olmalı ve Apple'ın sponsor olmadığı açıkça yazmalı. Bir ret örneğinde yaş
  derecesi de istenmiş. ([Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/),
  [Apple forum: ödüllü yarışma reddi](https://developer.apple.com/forums/thread/660501),
  [ödüllü tahmin uygulaması 5.3.4 kumar sayıldı](https://developer.apple.com/forums/thread/825845)).
  Kuralların güncel tam metnini bu oturumda okuyamadım, sadece forum ve özet kaynaklardan doğrulandı.
  **Sonuç:** Ödül varsa yarışmadır ve resmi kurallar metni gerekir. Ödül sadece rozet ve duvar olursa risk düşük,
  ama kural metni yine yazılmalı. Ödül tahminin doğru çıkmasına bağlanırsa kumar tartışması açılır (5.3.4). Öneri:
  ödüller sadece zincirin büyüklüğüne bağlı olsun, hiçbir zaman tahminin doğruluğuna bağlanmasın.
* **Apple, PromoVote'un geçmişi:** Uygulama 3.2.2(i) ile bir kez reddedildi ("App Store'a benziyor"). Zincir ekranı
  mağaza ya da uygulama tanıtımı gibi görünmemeli. Bayrak promo için indirme düğmesi gösterilmesin.
* **Google Play:** Google, para ya da eşdeğer değer karşılığı yapılan kurulum, puan ve yorumu "teşvikli" sayar.
  Puan ve yorum teşviki yasak. Kurulum teşviki her zaman yasak değil, ama sıralamayı oynatmak için yapılırsa
  uygulama kaldırılabilir. ([Google Play: incentivized ratings, reviews and installs](https://android-developers.googleblog.com/2017/06/google-plays-policy-on-incentivized.html)).
  Güncel Developer Program Policy metnini bu oturumda okuyamadım, doğrulanamadı.
  **Sonuç:** Kişi başına davet ödülü verilmesin (bu teşvikli kuruluma en çok benzeyen şey). Ödül zincir kademelerine
  bağlı olsun ve parası olmasın. Mağaza puanı ya da yorumu asla isteme.
* **Saadet zinciri (piramit):** FTC'nin kullandığı Koscot testi şunu arar: katılımcılar şirkete para öder ve karşılığında
  satıştan bağımsız olarak adam getirme ödülü alır. ([FTC: business guidance on MLM](https://www.ftc.gov/business-guidance/resources/business-guidance-concerning-multi-level-marketing),
  [Cornell LII: pyramid scheme](https://www.law.cornell.edu/wex/pyramid_scheme)). Bu tasarımda para ödenmiyor,
  satın alma şartı yok ve parası olan bir ödül yok. Bu yüzden testin ilk şartı (ödeme) karşılanmıyor ve CEO'nun
  görüşü bu kaynaklarla **destekleniyor**. Ama ücretsiz davet yarışmaları özel olarak bu kaynaklarda ele alınmamış,
  bu kısım doğrulanamadı. Parası olan bir ödül (örneğin ömür boyu Pro) eklenirse durum değişebilir, avukata
  sorulmalı.
* **Resmi kurallar metni:** Gerekli. Kim katılabilir (18 yaş üstü, desteklenen ülkeler), nasıl sayılır, sezon
  tarihleri, ödüller ve değeri, hile durumunda ne olacağı, düzenleyenin MIA PERA TRANSPORTATION LLC (dba PromoVote)
  olduğu ve Apple ile Google'ın sponsor olmadığı yazılmalı. Avukat kontrol etmeli.
* **18 yaş:** Bugünkü kayıt zaten doğum tarihini soruyor ve 18 yaş altını reddediyor. Davet sayfası "18 yaş ve
  üstü" demeli. Davet bağlantısı çocuklara yönelik yerlerde paylaşılmamalı.
* **Gizlilik:** Rehber (kişiler listesi) yüklenmesin. Davet sadece sistemin paylaşma penceresiyle gönderilsin.
  Böylece Apple 5.1.1 ve gizlilik beyanı değişmez. Cihaz kimliği eklenirse App Privacy ve Play veri güvenliği
  beyanına "Device ID" eklenmeli.

## (c) Ürüne oturtma

**Tablolar (promovote-db, yeni bir migration):**

* `chains`: id, ad, kuran profil, bayrak creator ya da promo (isteğe bağlı), sezon, oluşturma zamanı, durum.
* `chain_members`: profil id (tekil), zincir id, davet eden profil, koltuk numarası, katılma zamanı, sayılma zamanı,
  son tahmin günü, durum (bekleyen, sayılır, sönmüş, inceleme).
* `chain_invites`: kod (tekil, tahmin edilemez), davet eden, zincir, oluşturma, bitiş (48 saat), kullanan, kullanma
  zamanı, geri alınma.
* `chain_daily`: zincir, gün, canlı üye, sayılır üye, yeni üye. Listeler ve grafikler için günlük özet.
* `chain_flags`: şüpheli dal kayıtları (sebep, tarih, karar). Kimse silinmez.

**Sayım:** Saatlik bir sunucu işi `calls` tablosuna bakar: iki ayrı UTC gününde 3 tahmin ve hesabın en az 3 günlük
olması sayılmayı verir, son 7 günde tahmin olması canlı kalmayı. Bugünkü çağrı çözücünün kilitli ve tekrar
çalışmaya dayanıklı yapısı örnek alınmalı. Tahminin kendisine, sonuca ve Kaşif Puanı'na dokunulmaz.

**Ekranlar:**

* Uygulama, Profil sekmesi: "Zincirim" kartı. Zincirin adı, canlı üye sayısı, senin dalın, 5 koltuk (boş, davet
  gönderildi, katıldı, sayılır), "Davet gönder" düğmesi (paylaşma penceresi).
* Uygulama: zincir sıralaması ekranı. Keşfet'teki Listeler segmentine ayrı bir sekme olarak konabilir. Tanıtım
  listelerinden ayrı tutulmalı.
* Web: davet sayfası `promovote.com/z/<kod>`. Zinciri ve davet edeni gösterir, App Store ya da Google Play'e
  yönlendirir, kod uygulamaya bağlantıyla geçer. Dropolis'in `dropolis.promovote.com/i/<kod>` davet sayfası örnek.
* Web: herkese açık "İlk Milyon" duvarı ve sezon sıralaması (sadece isteyen üyelerin adı görünür).
* Admin: zincirler, şüpheli dallar, günlük sayılar.

**Web mi önce, uygulama mı:** Sayılmak tahmin gerektiriyor ve tahmin sadece uygulamada var. Web sitesinde hesap
yok, sadece bekleme listesi var. Bu yüzden **uygulama önce**, web sadece davet ve duvar sayfası.

## (d) En küçük ilk sürüm (2 hafta) ve sonrası

İlk sürüm, yaklaşık 9 iş günü:

1. Migration ve API: zincir kurma, davet oluşturma (5 koltuk, 48 saat), daveti kullanma, zincirim, sıralama.
   Testler bugünkü bellek içi D1 düzeneğiyle yazılır. (2,5 gün)
2. Saatlik sayım işi ve günlük özet. (1 gün)
3. Web davet sayfası ve uygulamaya geçiş bağlantısı. (1 gün)
4. Uygulama: Zincirim kartı, paylaşma, davet kodunu yakalama, sıralama ekranı, 6 dil. (3 gün)
5. Temel hile önlemleri: hesap yaşı, aynı ağdan dakikalar içinde dolan dalların işaretlenmesi, admin görünümü.
   (1 gün)
6. Resmi kurallar sayfası (avukata gider) ve uzman incelemesi. (0,5 gün)

Sonra: uygulama build'i ve mağaza incelemesi. Apple genelde 1 ile 3 gün sürüyor.

Sonraki sürümler: sunucu bildirimi ("rakip sizi geçti", "arkadaşın sönmek üzere"), cihaz kimliği ile tek cihaz
kuralı, bayrak creator'lar, kademe rozetleri, sezon kapanışı ve duvar.

## (e) Ölçümler

Bugünkü `app_events` tablosuna eklenecek olaylar (kişisel veri yok):

* `chain_create`, `invite_create`, `invite_share` (paylaşma penceresi açıldı), `invite_open` (web sayfası açıldı),
  `invite_install` (Android'de kurulum kaynağı, iOS'ta kampanya), `invite_accept` (kod kullanıldı), `chain_counted`
  (iki günde 3 tahmin), `chain_live_d7` (katıldıktan 7 gün sonra hâlâ canlı), `seat_expired` (48 saatte kullanılmadı).
* Haftalık rapor: davet başına açılma, açılıştan kayda, kayıttan sayılmaya, 7. gün canlı kalma ve bunlardan
  hesaplanan R (üye başına yeni sayılır üye). Karar kuralı: ilk iki haftada R 0,5'in altındaysa ödül ve akış
  değiştirilmeli, 1'in üstündeyse sezon hedefi büyütülebilir.

## (f) Kurucuya sorular (en çok 3, önerileriyle)

1. **Ödül:** İlk sezonda sadece rozet, numaralı kurucu rozeti ve duvar mı? **Önerim: evet.** Ömür boyu Pro'yu ilk
   sezonda vermeyelim. Parası olan bir ödül Apple ve Google kurallarını ve saadet zinciri tartışmasını zorlaştırır.
2. **Sezon hedefi:** İlk sezon 90 gün, kazanan "ilk 1.000 canlı üyeye ulaşan zincir", 1 milyon efsane hedef olsun mu?
   **Önerim: evet.**
3. **Creator'lar:** Creator zincir kurup davet gönderebilsin ama kendisi sayılmasın, sadece getirdiği kaşifler
   sayılsın mı? **Önerim: evet.** Asıl büyümeyi creator'ların kendi kitlesi getirir.

## İlerleme

### 2026-12-08 gün sonu

**Ne bitti** (dal `feat/zincir`, özellik `CHAINS_ON` anahtarının arkasında, varsayılan KAPALI):

* Göç dosyası `services/api/migrations/0040_chains.sql` (6 tablo) ve geri alma dosyası
  `services/api/rollback/0040_chains.down.sql`. Canlı veritabanına uygulanmadı.
* Sunucu: `services/api/src/chains.js`. Zincir kurma, davet oluşturma (5 koltuk, 48 saat), daveti geri alma,
  herkese açık davet bilgisi, daveti kabul etme, katılma isteği ve onaylama, zincirim (koltuklar, dal, sıra,
  kademe), sıralama. Bir de saatlik sayım işi: sayılma, canlılık, numaralı kurucu rozeti, günlük özet.
  Hile kuralı: 10 dakikada 5 koltuğun hepsi dolarsa dal incelemeye alınıyor, kimse silinmiyor.
* Testler: `services/api/test/chains.test.mjs`, 7/7 geçti. API'nin bütün testleri 21/21 geçti.
* Web önizleme: `web/landing/public/zincir.html` ve `zincir.js`. Beş ekran var: zincirim, dalım, kademeler, yarış
  ve davet sayfası. `?demo=1` ile sahte veri gösteriyor. Telefon boyutunda ekran görüntüleri `docs/zincir-onizleme/`
  klasöründe.

**Ne kaldı:**

* Dal ağacını döndüren bir sunucu ucu (önizlemedeki ağaç şimdilik sahte veri), web'de `/z/<kod>` adresi ve
  uygulamaya geçiş bağlantısı.
* Resmi kurallar sayfası (avukata gidecek).
* Uygulama ekranları (Profil'deki Zincirim kartı, paylaşma, davet kodunu yakalama, 6 dil).
* Ölçüm olayları (`app_events`) ve admin görünümü.
* Göç numarası: Pazar günkü haftalık tanıtım işi de `0029` numarasını kullanabilir. Dal birleştirilmeden önce
  numara bir sonraki boş numaraya alınacak.

**Kurucuya sorular:**

1. Yarış ekranları önce web'de mi açılsın, uygulamada mı? **Önerim: uygulamada.** Sayılmak için tahmin gerekiyor ve
   tahmin sadece uygulamada var. Web'de sadece davet sayfası ve sıralama olsun.
2. İlk sezon ne zaman başlasın? **Önerim:** 1.0.3 mağazada yayına girdikten sonraki ilk pazartesi, 90 gün.
3. Resmi kurallar metnini avukata göndermek için onay veriyor musun? **Önerim: evet.** Ömür boyu Pro ödülü bunu
   gerekli kılıyor.

### 2026-12-08 akşam
* Bitti: zincir ekranları renk B ile (açık ve koyu), ekran görüntüleri yenilendi, kademe notuna ömür boyu Pro eklendi. Renk belgesi `docs/RENKLER.md`.
* Kalan: dal ağacı uç noktası, `/z/<kod>` sayfası, resmi kurallar sayfası, uygulama ekranları (6 dil), metrikler, migration numarası.

### 2026-12-08 gece (CEO: ekran cilası bekler, sunucu ve mantık devam)
* Bitti:
  * `GET /v1/me/chain/tree`: dal ağacı düğüm ve bağ olarak (kök ben, en çok 500 düğüm, yakından uzağa, `truncated`). Çizim için hazır.
  * Hile önlemleri: cihaz özeti (uygulamanın cihaz kimliği tuzlu SHA-256 ile, kimliğin kendisi saklanmaz; aynı cihaz bir zincirde ikinci kez gelirse yeni gelen incelemeye) ve toplu tahmin sınırı (bir zincirden 10'dan fazla üye aynı promoya aynı UTC saatinde tahmin yaparsa bu tahminler sayılmaya yaramaz, zincire bir kez bayrak). Hızlı dal kuralı yerinde.
  * Ölçümler: sunucu `app_events` içine chain_start, chain_invite, chain_join, chain_request yazar; uygulama için chain_open, chain_invite_share, chain_tree_view izinli.
  * Admin verisi: `GET /v1/admin/chains` (ADMIN_API_TOKEN): toplamlar, ilk 20 zincir, açık bayraklar, 14 günlük huni. Admin sayfası henüz yok.
  * `/z/<kod>` davet sayfası (`web/landing/public/z.html`, `z.js`, Worker yolu). Görünüm sade, tasarım yönü gelince değişecek. Ekranlar `docs/zincir-onizleme/z-*.png`.
  * Resmi kurallar taslağı: `docs/zincir/resmi-kurallar-taslak.md` (avukat okumadan yayın yok, köşeli parantezler sahibin kararı). `/zincir-kurallar` sayfası henüz yok, bağlantı şimdilik boşa çıkar.
  * Göç dosyası 0029 güncellendi (device_hash, bayrak tekilliği); geri alma dosyası aynı. Canlıya uygulanmadı.
  * Testler: zincir 11 test, API toplam 25 test geçiyor.
* Kalan: uygulama ekranları (tasarım yönü seçilince, 6 dil), uygulamanın cihaz kimliğini katılımda göndermesi, iOS evrensel bağlantı `/z/*` (uygulama bu yolu açabilince), admin sayfası, kurallar sayfası, migration numarası.
* Sahibe sorular: (1) Sezon ödülü ömür boyu Pro mu, sadece rozet mi? Önerim: ilk sezon sadece rozet ve duvar. (2) Sezon hedefi 1.000 canlı üye ve 90 gün mü? Önerim evet. (3) Hangi ülkeler? Önerim: sadece ABD ile başla.

### 2026-12-08 gece, ikinci blok (sahip Yön 1 "Skor Tabelası"nı seçti)
* Bitti:
  * Uç noktaları çizime göre: `/v1/me/chain` artık `links` (sıralı halka listesi, durum live, waiting, faded, review; 60 halkadan fazlasında her halka bir grup, `per` ve kendi halkan `me`), `lately` (dalında son 10 olay), `race` (öndeki ve arkadaki zincir, fark) ve koltuktaki kişilerin tahmin sayısı döndürüyor. Liderlik tablosu kulvar verisi veriyor (`finish`, `lane`, `gapAhead`). Dal ağacı düğümlerinde son tahmin zamanı var.
  * Ekranlar Yön 1'e göre yeniden yazıldı (`zincir.html`, `zincir.js`): zincir çizimi gerçek veriden, bilet koltuklar, ağaç, kulvarlı yarış, kademe merdiveni, alt çubuk ve kaydırarak geçiş, imza anı (dalında biri sayılınca bir kez; hareket azaltmada animasyonsuz), boş, giriş yok, yükleniyor ve hata durumları. Küçük ekranda isimler sığmıyorsa yazılmıyor, dokununca altta çıkıyor.
  * Davet sayfası `z.html` Yön 1 biçiminde (bilet).
  * Yazı tipleri OFL 1.1, kendi sunucumuzda, lisans dosyalarıyla; `docs/GORSEL-KAYNAKLARI.md` kaydı.
  * Simge önerisi C (zincir halkası ve çift ok), mağaza taslağı Yön 1 ile yenilendi. `docs/RENKLER.md`: sarıya "sen işareti" eklendi.
  * Testler: API 27 test geçiyor. Ekranlar 390x844 ve 320x568, açık ve koyu temada yatay taşma ve konsol hatası olmadan denendi (Chromium).
* Kalan: Tasarım Stüdyosu teslim notu gelince ölçü ve hareket ayarları, uygulama ekranları (React Native, 6 dil), cihaz kimliğinin katılımda gönderilmesi, `/z/*` evrensel bağlantı, admin sayfası, kurallar sayfası, migration numarası.

### 2026-12-08 akşam, üçüncü blok (sahibin 6 kararı ve Tasarım Stüdyosu teslim notu)
* Bitti:
  * API zincir verisi teslim notundaki biçimde (`drawing`): 40 üyeye kadar her halka bir üye; üstünde ben ve dalım (en çok 22) bire bir, geri kalanı `body` toplamı (canlı, bekleyen, sönen sayılarıyla). Ekran gövdeyi küçük halkalarla çiziyor, her biri `unit` üye (1, 2, 5, 10, 25 ... listesinden sığan ilk değer). 1, 64, 1.000 ve 1.000.000 üyeyle denendi.
  * Sezon: `SEASON = { 90 gün, hedef 1.000 }`; yarış ekranı "First to one thousand", kulvarlar sezon başında lidere göre yakınlaşıyor, bitiş sütunu "to 1,000" diyor.
  * Yeni zincir (tek halka ve 5 boş koltuk halkası), yükleniyor (parlayan iskelet halkalar), hata (ortadan kopuk zincir, "Try again") çizildi. Büyük sayaç uzunluğa göre küçülüyor; küçük sayı satırı 100.000 üstünde 640K, 1M diye kısalıyor. 320x568'de zincir sağdan inen ikinci yoldan gidiyor (teslim notundaki bilinen kusur).
  * Kısa yarış kuralları sayfası (`zincir-kurallar.html`): para ödülü yok, satın alma yok, Apple ve Google sponsor değil, yaş sınırı, sayılma kuralı, hile halinde sayımdan düşme. Uzun taslak da kararlara göre güncellendi (Pro çıkarıldı).
  * Renk belgesine `dim` (#3A527F) ve sarı "sen işareti" (halka, you, dal kökü) eklendi.
  * Testler: API 27 geçiyor; ekranlar 390 ve 320, açık ve koyu, taşma ve konsol hatası yok.
* Kalan: uygulama ekranları (React Native, react-native-svg, 6 dil), cihaz kimliğinin katılımda gönderilmesi, `/z/*` evrensel bağlantı, admin sayfası, çevrimdışı durumu (uygulamada), migration numarası, iç test build'i için Mac mini kutusu.
* Sahibe soru: simge A, B ya da C (önerim A). Kurallar için ülke listesi: önerim önce sadece ABD.

### 2026-12-08 akşam, dördüncü blok
* Bitti:
  * Uygulama ekranları (React Native, react-native-svg, Yön 1): `src/app/chain.tsx` (5 ekran, alt çubuk, kaydırarak geçiş), `src/ui/chain/ChainArt.tsx` ve `ChainViews.tsx`, hesap `src/lib/chain-draw.ts` (8 test). Yükleniyor, hata, çevrimdışı (bu oturumdaki son veri, soluk), zincir yok (zincir kurma kutusu), giriş yok ve yarış kapalı durumları. İmza anı (hareketi azalt açıksa yalnız sayı). 6 dilde metin (es, tr, pt, de, fr çevirileri ucuz modelle yapıldı, sahibin göz atması iyi olur). Yazı tipleri `@expo-google-fonts` (OFL 1.1). Web derlemesinde Playwright ile denendi: `docs/zincir-onizleme/app/`.
  * Davet ekranı `src/app/z/[code].tsx`: koltuğu al (sadece kaşif, giriş gerekli), cihaz kimliği gönderiliyor. Profil sekmesinde zincir kartı, yarış kapalıyken görünmez.
  * iPhone evrensel bağlantı: `/z/*` AASA listesine sadece `CHAINS_ON` açıkken giriyor. Web davet sayfasında "Open in the app" (`promovote://z/<kod>`), Android'de de çalışır. Android doğrulanmış bağlantı (App Links) Play imza anahtarı parmak izi ister; sonraya.
  * Admin sayfası `promovote.com/admin/zincir` (PromoVote grubunda): toplamlar, ilk 20 zincir, açık bayraklar Türkçe, 14 günlük huni. Test var.
  * Göç dosyası **0029'dan 0040'a** taşındı (`0040_chains.sql`, geri alma `rollback/0040_chains.down.sql`): haftalık tanıtım göçleri 0029'dan devam etsin, çakışmasın. Canlıya uygulanmadı.
* Önemli not: zincir ekranları 1.0.3 build'inde yok. Yarışın açılması için bir sonraki build gerekiyor (renk geçişiyle aynı build olabilir). Sahibin "1.0.3'ten sonraki ilk Pazartesi" kararı buna göre "yeni build mağazaya çıktıktan sonraki ilk Pazartesi" olarak okunmalı. Sahibe sorulacak.
