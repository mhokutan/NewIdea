# Yapılacaklar listesi

Kurucu ile konuşulan, zamanı gelince yapılacak işler. Bitince [x] yapılır ve tarih yazılır.

## Güvenlik (taramadan kalanlar, 2026-10-09, rapor: docs/review/security-2026-10-09.md)
- [ ] Bir sonraki build'den ÖNCE: Apple ve Google girişine nonce ekle (expo-crypto), TestFlight'ta gerçek telefonda dene.
- [ ] Mağaza incelemeleri bitince (kurucu): REVIEW_CODE'u değiştir veya kaldır; uzun ve rastgele olsun.
- [ ] Admin panelini Cloudflare Access arkasına al (ücretsiz, 5 dakika; adımları Claude yazar).
- [ ] Bir sonraki Expo SDK güncellemesinde mobil paket açıklarını toplu düzelt (npm audit fix --force KULLANMA).

## Uygulama mağazada onaylanınca

### Web sitesinden uygulama reklamı testi (kurucu fikri 2026-10-07)
Fikir: reklam parasını doğrudan uygulama indirme reklamına değil promovote.com'a harcamak. Ziyaretçi sitede videoları izler (kurucunun ürünleri de reklam olmuş olur), sonra App Store veya Google Play'e gider.
- [x] Sitede App Store ve Google Play butonları (2026-11-07, Düello bitiş kartı). Cihaza göre doğru olan gösterilir; iPhone'da Google Play butonu ve linki asla görünmez.
- [x] (2026-11-07) iPhone Safari için Smart App Banner (`<meta name="apple-itunes-app" content="app-id=6819894584">`).
- [ ] Kampanya linkleri: App Store `pt` ve `ct` (örnek `ct=web-test`), Google Play `referrer=utm_source%3Dpromovote_web%26utm_campaign%3D...`. Hangi indirme siteden geldi, App Store Connect ve Play Console raporlarında görünür.
- [ ] Mağaza butonu tıklama sayacı (kendi visit counter'ımız gibi, çerezsiz), admin panelinde günlük sayı.
- [ ] Reklamdan gelenler için sade sayfa (`/get` gibi): otomatik oynayan video akışı ve sabit "Uygulamayı indir" butonu. Video izlemek ZORUNLU değil, buton baştan görünür.
- [ ] Bekleme listesi bölümü "Uygulamayı indir" olarak değişir; bekleme listesindekilere duyuru emaili (Email Sending açılınca).
- [ ] Test: 50 dolar ikiye bölünür. 25 dolar siteye trafik reklamı (hedef: mağaza butonu tıklaması), 25 dolar doğrudan PromoVote indirme reklamı. 1 hafta sonra karşılaştır: indirme başına maliyet, artı sitedeki ürün tıklamaları (Etsy, Google Play). Ucuz olan kazanır.
- [ ] Reklam hedefleme 18+ (uygulama 18+).

### Diğer
- [ ] Workers Paid (5 dolar) aç: Email Sending ve email ile giriş (kurucu kararı: bir mağaza onaylayınca).
- [ ] Apple App Information: Secondary category "Social Networking", Content Rights "Yes" (inceleme sırasında kilitliyse onaydan sonra, yayından önce).
- [ ] Apple ürün sayfası header ve arama görseli (store/assets/header), alan açıksa.
- [ ] App Privacy: v1'de olmayan "Photos or Videos" ve "Purchase History" beyanlarını gözden geçir (yükleme ve satın alma gelince geri eklenir).
- [ ] Mağaza ASO (kurucu isteği 2026-10-14, ücretli ASO servisi yok, kendimiz yapıyoruz). Google Play aramada en çok başlık (30), kısa açıklama (80) ve uzun açıklama (4000) okunur; puan, indirme ve silinmeme de sıralamayı etkiler. Öneri PromoVote (sadece oyun değil, kurucu 2026-10-14): başlık `PromoVote: New Games & Apps` (27), kısa açıklama `Short promos from new games, apps and small shops. Call the next big hit early.` (79); uzun açıklama oyun, uygulama, küçük mağaza ve creator kelimelerini dengeli kullanır (new games, new apps, indie games, app discovery, small shops, promo videos). Sonra Hauling Empire (truck, tycoon, trucking simulator) ve Poleris için aynısı. Apple'da başlık, alt başlık ve 100 karakterlik keyword alanı. Build gerekmez; kurucu veya masaüstü Claude Play Console'a yapıştırır.

- [ ] Creator video yükleme (2026-10-16): sunucu ve admin onay kuyruğu canlı; uygulama ekranı kodda hazır. Kurucu "build al" deyince Android 1.0.2 + iOS build, mağaza incelemesi. Sonra: Android'de cihazda sıkıştırma (native modül), yükleme ilerleme çubuğu, otomatik içerik taraması.

## Beklemede
- [ ] Sanal karakterler Maya ve Kai (`characters/`): kurucu 2026-10-08 iptal etti, ChatGPT video üretemedi. Dosyalar repoda duruyor; video aracı bulunursa (Sora, Veo, Kling, HeyGen) aynı komutla devam edilir. Uygulamadaki "Made with AI" etiketi kalıyor.

## 1.2.1 listesi (CEO 2026-12-21; ayrıntı depoda değil)
* Günlük hatırlatma: uygulama zorla durdurulunca Android alarmı siliyor, ayar açık görünüyor. Açılışta izin ve ayar varsa yeniden kur, testli (`lib/reminder.ts`). İLK madde (CEO 2026-12-22).
* Uygulama: başka giriş yöntemi bağlama (CEO onayladı, 2026-12-21), yaş kontrolünde yerel gün, girişten önce bekleyen işlem.
* Sunucu denetiminin kalan küçük maddeleri (CEO listesinde).
* Komşu taramasından kalan küçükler (2026-12-22): tahmin sıra numarası hesap silinince yinelenebiliyor (puan formülüyle birlikte bakılacak), zincir ağacında ayrılan kişilerin adı, bayrak kararının zamanı (`decided_at` sütunu), bekleyen işlemin penceresi açık bir formun üstüne gelmesin, "Tekrar dene" sırasında bekleme işareti, taslak oluşturma cevabı kaybolunca ikinci taslak, davet alma cevabı kaybolunca zincire götürme.
* Tanıtım penceresi yeniden açılmadan ÖNCE: pencere, sonuç kartı, menü ve hediye penceresi aynı anda açılmasın (iPhone ikinciyi göstermez).
* Sunucu, yarış bildirimi (CEO 2026-12-22, düşük, gözlem): bir çalışmadaki sorgu ve istek sayısı testle sınırlansın; yarıda kalma ve tekrar gönderim testi genişletilsin.
* Hediye metninde koşul süzgeci 6 dilde çalışsın (CEO 2026-12-22; şimdi yalnız İngilizce).
* Yükleme ekranı: video hatası (kısa, uzun, büyük) sayfanın en altında çıkıyor, küçük ekranda görünmüyor; "Video seç" düğmesinin altında göster ve ekran oraya kaysın (CEO). Stüdyo başlığında uzun ad 360 genişlikte erken kısalıyor.
* Masaüstü 4. okumasının düşükleri: yarış bildiriminde hesap başına en yeni 10 telefon kaydı; ilk turun da istek hakkına bakması; düzeltmede aynı düğme geri gelirse adrese dokunulmaması; başarısız takip ya da kaydetmenin geri alınması; üretici sayfasında geç cevapta başka ekranın kapanmaması.
* Testler Windows'ta çalışsın (`fileURLToPath`).
* Dropolis kutuları: `docs/ops/dropolis-google-iade-bildirimi.md` (sahip adımı), `docs/ops/dropolis-sandbox-testers-kutusu.md` (1.2 incelemesi bitince).
* 1.2.0 iki mağazada yayılınca tanıtım penceresini yeniden aç (`CHAIN_INTRO_ON` 1, sahip onayıyla): `docs/ops/davet-penceresi-1.1.1-kutusu.md`.
* 4 Ocak 2027 dolayında: her dilde aynı 7 tanıtım kararına sayılarla yeniden bak (beta için onaylı, CEO 2026-12-21). Bakılacak: dile göre drop gören cihaz, tahmin sayısı, 7 tanıtımı bitiren.
* Steam, itch ve canlı yayın düğmeleri kendi adıyla saklansın (şimdi en yakın türle saklanıyor; tablo göçü ister).

* Robotları ayırma (CEO onayladı, 2026-12-22; ayrıntı `docs/release/1.2.0/DAVRANIS.md`): Android uygulaması Google Test Lab işaretini (`firebase.test.lab`) okuyup kendini test cihazı diye bildirir. Yedek, sunucuda: yalnız son Play yüklemesinden sonraki 24 saat VE Google ağı birlikte tutarsa test sayılır; tek koşul yetmez. Test: VPN kullanan gerçek kişi sayılmaya devam eder.
* 1.2.0'dan sonraki iki öncelik (CEO): iOS'ta kayıt ve ilk tahmin; Android'de görünürlük (ASO oturumunda, 26 Aralık).
* Zincir penceresi, başka bir pencere kapandıktan hemen sonra (1 saniye içinde) açılmaya çalışmasın.
* Hediyeler: "Tekrar dene"ye basınca kısa süre yükleniyor işareti çıksın.
* Kaydetme başarısız olursa geri alma, daha önce kayıtlı olanı silmesin.
* Sonuç penceresi: uygulama günlerce açık kalınca da yeni sonuç gelsin (şimdi yeniden açılışta geliyor).
* Geliştirme derlemesinde telefona yazma ya da okuma hatası sessiz kalmasın (uyarı yazsın).
* Uygulama kapalıyken Dal ya da Tırmanış bağlantısı (`/chain?v=branch`, `?v=climb`) Zincirim'i açıyor, ayrıntıyı açmıyor. Düzeltme hazır: `feat/ui-modern` 82c5c06, `app/(tabs)/chain.tsx` (hesap ilk okunduğunda ayrıntı kapanmasın). CEO 2026-12-22.

## 1.3.0 sonrası (okuma 2026-12-22, düşük)
* Kapak ve logo seçiminde büyük fotoğrafların belleği hemen bırakılsın (`edit-profile.tsx`: iki bağlam ve iki resim `release()`, yüklemede `maxWidth` / `maxHeight`).
* `fix/1.3.0-hazir` dalı: iCloud fotoğrafı inmezse hata yazısı, Android'de izin sorusu cevapsız kalınca hatırlatmanın kapatılabilmesi. 1.3.0'a yalnız başka bir düzeltme gerekirse girer (CEO).

## Sonraki sürümler
* **Bilet arayüzü** (sahip yönü beğendi, 2026-12-21; 1.2.0'dan sonraki sürüm): önce kayıt ekranı ve tahmin bileti. Plan `docs/release/bilet/PLAN.md`.
* (CEO 2026-12-21) Mağaza görseli çekim betiğinde tahmin bileti ve drop sonu tarihini örnek veriyle gönderim gününden sonraya al (1.2.0 kareleri "December 22/23" ile gitti).
* (1.2.0 sonrası, davet denetimi 2026-12-21) "Profilimi bitir" sonrası eski ekran: 1.2.0 içinde düzeltildi (toProfileTab). Android intentFilters'a `/?v=` ve `/@handle`, masaüstü davet sayfasına QR.

* Düello alt menüde ayrı sekme (Feed ile Keşfet arası), kart ve başlat düğmesi yok. Kod hazır, build kurucunun onayını bekliyor (build 15'te Keşfet kartı olarak vardı).
- [ ] Yükleme formunda zorunlu soru: "Bu video yapay zeka ile mi yapıldı veya değiştirildi?" Evet ise "Made with AI" etiketi (API hazır: `PATCH /v1/me/promos/:id {aiGenerated}`, migration 0014). Yapay zeka karakteri hesaplarında (`ai_persona`) bütün promolar otomatik etiketli.
- [ ] developer.promovote.com (kurucu fikri 2026-10-09, API anahtarı fikrinin genişlemesi): creator'lar ve araçlar (video editörleri, yapay zeka ajanları, zamanlayıcılar) API ile otomatik promo yükler, istatistik çeker, ileride X gibi diğer ağlara da paylaşır (bizim social_posts motoru temel olabilir). Ödeme (kurucu kararı 2026-10-09): önce Pro aboneliğinin içinde (App Store / Google Play), talep büyürse Stripe ile web'den kullandıkça öde. Pro'nun öne çıkan özelliği: otomatik yükleme. Plan: docs/08-developer-api.md. Geliştirici sayfası, dokümantasyon, anahtar yönetimi.
- [ ] Creator API anahtarı (kurucu fikri 2026-10-08): creator Studio'dan API anahtarı üretir; kendi sitesi, video aracı veya yapay zeka ajanı promoyu doğrudan PromoVote'a yükler, istatistik çeker. Şartlar: yüklemeler açıldıktan sonra; her yükleme normal inceleme kuyruğundan geçer; anahtar başına limit (günde birkaç promo), kapsam (sadece yükleme ve okuma), iptal düğmesi; AI sorusu API'de de zorunlu; ücretli plan (Pro) içinde olabilir. Önce talep ölçülür: Studio'da "API erişimi istiyorum" butonu ve bekleme listesi.
- [ ] Creator mini siteleri (kurucu fikri 2026-10-09): her creator'a ücretsiz `handle.promovote.page` sayfası (oyun, uygulama veya mağaza tanıtımı, gizlilik ve destek sayfası dahil, mağaza başvurusu için yeterli). promovote.com'dan ayrı alan adı: kullanıcı içeriği ana domainin itibarını ve e-postasını riske atmaz. Şartlar: sadece hazır şablon, özel HTML/JS yok; ayrılmış isimler (admin, api, support, login, www, apple, google...); kötüye kullanım bildirme linki; Cloudflare wildcard DNS ve Worker. Domain adayı `promovote.page` (2026-10-09 RDAP ile boştu, henüz alınmadı). Kurucu "al" demeden satın alma yok.
- [ ] Bağlı hesap istatistikleri (kurucu fikri 2026-10-12): creator kendi platformlarını bağlar (önce YouTube, Twitch, Kick; OAuth ile, sadece okuma izni), PromoVote her sabah özet sayıları çeker ve sade Türkçe/İngilizce bir "Bu hafta" kartı gösterir (takipçi, izlenme, en iyi video, PromoVote'tan gelen tıklama). Pro özelliği olabilir. Mağazalar (App Store Connect, Google Play) sonra: anahtar yükleme gerektirir, güvenlik yükü büyük. Kurallar: sadece toplam sayılar saklanır, token'lar şifreli, bağlantı tek tıkla kaldırılır, veri satılmaz ve başkasına gösterilmez, her platformun API şartları okunur. Önce talep ölçülür (Studio'da "hesabını bağla, istatistiklerini gör" bekleme listesi).
- [ ] Oylama kapanış tarihi (örnek 7 gün), sonra herkese açık sonuç ("%71 Will blow up dedi") ve creator sayfasında Hits sekmesi.
- [ ] Sunucu push bildirimleri (takip edilen üreticinin yeni tanıtımı, tahmin sonucu).
- [ ] v1.1: PromoVote Pro, Story'ler (sadece takipçilere, yeşil halka), creator koleksiyonları.
- [ ] Yorum yerine oylama bitince görünen "neden böyle tahmin ettim" notu.
- [ ] "Calm" promosunun adı (kurucu), Apple token revoke key (kurucu).

## Next PromoVote release (2026-11-17)
* Contents: calls without sign in, pt/de/fr, Android install source, finished view fix; API deploy with it (guest and install events, 6 languages).
* Before the build: Mac test (`docs/prompts/mac-test-next-build.md`, report in `docs/review/2026-11-17-mac-test/`), then the founder's own "build".
* Store: new English screenshots checked by the CEO on branch `store/aso-2026-11` (563f448),
  `store/screenshots/aso-2026-11/iphone-6.9-1320x2868/` and `play-phone-1080x1920/` (01-call, 02-duel, 03-drop) go in as the
  first 3 images, the rest stay. No iPad. Store texts in en + new languages from `mhokutan/nakliye-patronu` branch
  `claude/aso-yeni-metinler`, `docs/aso/promovote/<lang>.md`. Staged release on both stores.
* Store text check before submitting (CEO 2026-11-17, after Apple stopped Poleris): PromoVote v1 sells nothing (no
  subscription, no in-app purchase), so the EULA rule for auto-renewing subscriptions does not apply to this release.
  Still put a Privacy Policy link (https://promovote.com/privacy) and a Terms of Use link (https://promovote.com/terms)
  at the end of the description in every language. When PromoVote Pro ships: add the Apple standard EULA link
  (https://www.apple.com/legal/internet-services/itunes/dev/stdeula/) or our own Terms of Use to every language first.
