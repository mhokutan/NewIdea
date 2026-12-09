> **KAYMA (Çar 9 Ara 2026, NY): Mac mini testi 1. tur GEÇMEDİ** (`docs/review/2026-12-mac-test-zincir/REPORT.md`, 8 Ara akşamı). 10 hata ve küçük bulgular **düzeltildi**: commit `f26cf74` (iOS koyu açılışta siyah ekran), `129134d` (zincir ekranları: imza anı sayısı, ilk sayım, Türkçe büyük harf, 1.000 biçimi, şikâyet penceresi, kesik satırlar, çizimin yazıya binmesi, sekmeler, küçük bulgular), `f18ff35` (bağımsız inceleme bulguları). Kanıt: testler ve web derlemesinde 6 dil, iki ekran boyu, açık ve koyu ekran görüntüleri (`docs/review/2026-12-mac-test-zincir/fix/`).
> **Yüklenen build 7700190 mağazaya GÖNDERİLEMEZ** (bu hatalar içinde). Yeni build gerekir: sahip geliştirici oturumuna kendisi **"build al"** yazınca, `test/zincir-renk-b` build dalına birleştirilir ve işaretli commit atılır. Ondan önce: **Mac mini testi 2. tur** (`docs/prompts/mac-test-zincir-2.md`, sadece geçmeyen kontroller ve mağaza ekran görüntüleri) GEÇTİ olmalı.
> **Tarih etkisi:** en az bir gün kayma. En erken gerçekçi: 2. tur Per 10 Ara, build ve gönderim Per 10 ya da Cum 11 Ara, yayın Cmt 12 ile Sal 15 Ara arası (Apple ve Google hızına bağlı).
> **Sahibin dağıtım işi (canlı 404):** "Race rules" sayfası `promovote.com/zincir-kurallar` dalda var, canlıda 404. Apple incelemesinde bağlantı açılabilsin diye **gönderimden önce** sadece bu sayfa canlıya alınmalı (sahibin evet'iyle; bu oturum dağıtım yapmadı).
> **İçerik notu (uygulama kodu değil):** üretici sayfasında Hauling Empire tanıtım yazısı ve "Indie game" etiketi de, fr, pt dillerinde İngilizce. Bu, içerik verisi (`web/landing/content/promos.json` ve API tohum verisi); çevirisi ayrı bir iş, canlı veritabanı yazması gerektirir. **Hazır (9 Ara):** çeviriler `promos.json` içinde, canlı yazma dosyası `services/api/release/2026-12-hauling-de-fr-pt.sql`, metinler `docs/store/hauling-ceviri-de-fr-pt.md`; yayın günü 3.3 numaralı adımda uygulanır.

> **Sahip kararı (2026-12-08 akşam, CEO aracılığıyla):** "build yapilsin ve websitesi her sey hazir hale gelsin magazalarda yayinlaninca baslatiriz". Yani: build onaylı (şartlar: uzman ve bağımsız inceleme puanı her rolde 8+, Mac mini testi GEÇTİ, testler yeşil); **yarış, uygulamanın mağazalarda yayına girdiği gün açılır** (21 Aralık kararı yerine); kapalı ön deneme yok. Gönderim, canlı göç, canlı site dağıtımı ve `CHAINS_ON` için sahibin o anki tek kelimelik onayı alınır.
> **Build tetiği hakkında not:** bu geliştirici oturumunun kuralı gereği build işaretli commit (`[build ios]`, `[build android]`), sahibin **bu oturuma kendi yazdığı** sözle atılır; başka oturumdan aktarılan onay build ve dağıtım için yetmez. Şartlar sağlanınca burada "GÖNDERİME HAZIR" yazar; sahip bu oturuma "build al" yazınca dakikalar içinde başlar.

# SIKIŞTIRILMIŞ PLAN (yazıldı Sal 8 Ara 16:15 NY; sahip: "21 aralik bile cok niye simdi yapmiyorsun")

Kural aynı kalır: bağımsız inceleme ve uzman puanı her rolde 8 altındaysa gönderim yok; Mac mini testi GEÇMEDİ ise gönderim yok. Tampon günler ve "ilk Pazartesi" kaldırıldı: **yarış, uygulama mağazada yayına girdiği gün açılır** (sahibe sorulacak; plan buna göre).

| Ne | En erken (NY) | Gerçekçi (NY) | Not |
|---|---|---|---|
| Kalan kod | bitti (Sal 8 Ara) | bitti | Bağımsız inceleme bulguları düzeltildi, testler geçiyor |
| Mac mini kutusu | HAZIR şimdi | HAZIR | CEO bu akşam ya da Çar sabahı masaüstüne gönderir |
| Mac mini testi | Sal 8 Ara gece | Çar 9 Ara 09:00 ile 13:00 | 3 ile 5 saat (yerel API, iki platform, 6 dil, ekran görüntüleri) |
| Uzman ekibi puanı (her rol 8+) | Sal 8 Ara gece (bu akşam başlatıyorum) | Çar 9 Ara öğlen | Mac testiyle paralel |
| Testten çıkan düzeltmeler | Çar 9 Ara 14:00 | Çar 9 Ara 17:00 | Küçükse 1 ile 2 saat |
| Build (GitHub Actions) | Çar 9 Ara 15:00 | Çar 9 Ara 18:00 | iOS yaklaşık 40 ile 60 dk, Android 30 dk |
| Gönderim (App Store, Play) | Çar 9 Ara 16:30 | Çar 9 Ara 20:00, en geç Per 10 Ara öğlen | Metinler ve ekran görüntüleri hazır olmalı |
| Apple onayı | Per 10 Ara (hızlandırılmış istenirse ve kabul edilirse) | Cum 11 ile Cmt 12 Ara | Normal 24 ile 48 saat |
| Google onayı | Per 10 Ara | Cum 11 ile Pzt 14 Ara | 1 ile 3 gün, bazen 7 |
| Yayın günü: mağazalar, göç 0040, API ve site dağıtımı, **yarış açılır** | Per 10 Ara akşam | Cum 11 ile Pzt 14 Ara | Aynı gün, sırayla, kontrolle |

Dürüst özet: **en erken Perşembe 10 Aralık akşamı**, bu sadece Mac testi yarın öğlene kadar GEÇTİ ve Apple hızlandırılmış incelemeyi kabul ederse olur. **Gerçekçi: Cuma 11 ile Pazartesi 14 Aralık arası.** Kaydıracak şeyler: Mac testinin GEÇMEDİ çıkması (bir gün), Apple reddi (2 ile 4 gün), Google'ın uzun incelemesi (iki platformu birlikte açmak için bekleriz; ya da iPhone önce açılır, sahip kararı).

Kurallar sayfası: şimdi "yayın günü başlar, kesin tarih o gün buraya yazılır" diyor (`#season-dates` paragrafı). Yayın günü, site dağıtımından önce bu paragrafa kesin başlangıç ve bitiş (başlangıç + 90 gün) yazılır; tek satır.

## Sahibin "evet" demesi gereken anlar (saatler NY, en erken senaryo)
1. **Şimdi ya da Çar sabahı:** "zincir testi" (kutuyu masaüstüne gönderme izni).
2. **Çar öğlen:** test GEÇTİ ve puanlar 8+ ise "build al".
3. **Çar akşam:** App Store Connect: gizlilik beyanı (Device ID ekle, Purchase History kaldır), 18+ yaş ayarı, "gönder"; isterse hızlandırılmış inceleme talebi (taslak aşağıda). Aynı anda: sadece kurallar sayfasının canlıya alınması ve inceleme hesabıyla örnek zincir (canlı yazma).
4. **Onay gelince (en erken Per akşam):** tek "evet" ile sırayla: mağazalarda yayınla, göç 0040, API dağıtımı, site dağıtımı, `CHAINS_ON=1`.

## Apple hızlandırılmış inceleme talebi (taslak; karar sahibin)
Apple bu talebi "kritik hata düzeltmesi" ya da "zamana bağlı bir etkinlik" için kabul edebiliyor; kendi koyduğumuz bir yarış başlangıcı zayıf bir gerekçe sayılabilir ve sık kullanılırsa sonraki talepler reddedilir. Bir kez kullanmak makul. Önerim: **gönderimle birlikte iste, ama planı onaya güvenerek kurma.**
Metin (App Store Connect, Contact Us, App Review, Request an expedited app review):
"PromoVote 1.1.0 adds the Chain race, a free, time limited community event with published official rules (https://promovote.com/zincir-kurallar). We announced the start to our creators and users for this week and the event opens when this version is live. The build also contains fixes from 1.0.3 (app launch on iOS 27 scene support). The review account is in the App Review notes. Thank you for considering an expedited review."
Not: "duyurduk" cümlesi ancak gerçekten duyurulursa yazılır; duyurulmadıysa bu cümle çıkarılır. Yanlış bilgi verilmez.

## "Şimdi" için ara yol: KAPALI ÖN DENEME (değerlendirme ve önerim)
Fikir: mağaza onayını beklemeden canlıda göç 0040, API ve web zincir sayfaları; yarış sadece bir izin listesine açık (sahip ve davet ettiği birkaç kişi, "kurucu zinciri"); tahminler bugünkü mağaza sürümüyle, zincir ekranları web'den.
**Engel:** web sitesinde giriş yok. Uygulamanın oturumu telefon tarayıcısına geçmiyor, e-posta kodu kapalı (Cloudflare e-posta gönderimi ücretli planda). Yani telefon tarayıcısından "koltuk alma" ya da "davet" yapılamaz; kimin kim olduğunu bilemeyiz.
**Yapılabilecek hali:**
* API: izin listesi anahtarı (`CHAINS_ALLOW`: zincir kimlikleri), admin'den "kurucu zinciri kur" ve "kullanıcı adıyla üye ekle" (sadece onay veren kişiler, sahip ekler), herkese açık salt okunur zincir görünümü (`/v1/chains/:id/public`: çizim, sayılar, sıralama; isimler sadece üyelerin görünen adı).
* Web: `promovote.com/zincir?c=<kod>` sayfası bu görünümü çizer (Yön 1 ekranları hazır).
* Sayım: bugünkü uygulamadaki tahminler saatlik işle sayılır; hile önlemi olarak cihaz özeti olmadığı için sadece elle eklenen, sahibin tanıdığı kişiler (izin listesi zaten bu).
* Kurallar sayfası canlıda (ön deneme olduğu ve ödül olmadığı yazılır).
* Geri alma: `CHAINS_ALLOW` boşaltılır (anında), API ve site önceki sürüme döner, tablolar boş kalır.
**Süre:** API ve testler 3 ile 4 saat, web 1 ile 2 saat, dağıtım ve kontrol 1 saat. Toplam yaklaşık bir iş günü. **Bu, 1.1.0 build'iyle aynı günlere denk geliyor.**
**Riskler:** canlı veritabanına göç uygulamak (geri alma dosyası var, tablolar yeni ve boş); üyeleri sahibin elle eklemesi (kişilerin onayı gerekir, gizlilik); gerçek ürün akışını (davet, koltuk alma) denemez, sadece sayımı ve görünümü dener; dikkat 1.1.0'dan dağılır.
**Önerim: yapmayalım.** Gerçek değeri (davet akışı) ölçmüyor, bir günlük işi 1.1.0'ın gönderim günüyle çakışıyor ve en erken tarihi bir gün geri itebilir. Sahibe bugün elle tutulur bir şey için daha ucuz yol: yarın Mac mini testinin ekran görüntüleri ve videosu (gerçek uygulama, gerçek akış) ve bu akşam web önizlemesi (`docs/zincir-onizleme/app/`). Sahip yine de isterse yukarıdaki haliyle bir günde yaparım, canlı adımlar onun evet'iyle.

---

> **KUTU HAZIR (2026-12-08):** Mac mini test kutusu son halinde ve tek başına anlaşılır: `docs/prompts/mac-test-zincir-renk-b.md` (dal `test/zincir-renk-b`). Windows masaüstü oturumu Mac mini'ye SSH ile bağlanır; bağlanamazsa durur.
> **Eski karar (2026-12-08, sonra değişti):** Sezon 1, 21 Aralık 2026 Pazartesi başlayacaktı; yeni karar: yayın günü başlar. Yayın 17 Aralık'tan sonraya kayarsa 21 Aralık tehlikeye girer; kayma işareti görülen gün buraya yazılır.
> **Durum (Sal 8 Ara akşam, eski):** kod bitti, bağımsız inceleme ve uzman puanı GEÇTİ, testler yeşil. **GÖNDERİME HAZIR için kalan tek şart: Mac mini testi GEÇTİ.** (9 Ara: 1. tur GEÇMEDİ, yukarıya bak.) Gönderimden önce canlıya alınması gerekenler: kurallar sayfası ve güncellenen gizlilik sayfası (sahibin evet'i).
> **Kayma işareti:** VAR (9 Ara, en üstteki not): Mac mini 1. tur GEÇMEDİ, düzeltildi, 2. tur bekleniyor.

# Tek build planı: PromoVote 1.1.0 (yazıldı 2026-12-08, New York saati)

Sahip kararı (2026-12-08, "tek build yapalim"): 1.0.3 ayrı gönderilmez. 1.0.3 düzeltmeleri, renk B, simge B ve zincir yarışı **tek sürüm: 1.1.0** (yeni özellik ve yeni görünüm olduğu için ikinci hane). Dal: `test/zincir-renk-b` (1.0.3'ün dalı `claude/gracious-pasteur-nu8ssc` üstüne zincir ve renk B; tek dalda birleşik, testler geçiyor).

## Tarihli plan (en erken gerçekçi)

| Gün (NY) | İş | Kim |
|---|---|---|
| Sal 8 Ara | Sürüm 1.1.0, plan, kalan kod listesi | ben |
| Çar 9 Ara | Kalan kod: uygulamanın her ekranında renk B kontrolü ve düzeltmeler, zincir ekranlarında küçük ekran ve 6 dil kontrolü (web derlemesinde), App Privacy ve inceleme notu taslağı, 6 dilde sürüm notu | ben |
| Çar 9 ile Per 10 Ara | Bağımsız inceleme (kod ve Apple ret riski, aşağıdaki maddeler) ve uzman ekibi puanı (her rol 8 ve üstü); çıkan düzeltmeler | uzman ajanlar, ben |
| Per 10 Ara | Mac mini iç test (masaüstü kutusu `docs/prompts/mac-test-zincir-renk-b.md`, yerel API ile) | masaüstü Claude, **sahibin "zincir testi" sözüyle** |
| Cum 11 Ara | Testten çıkan düzeltmeler; Mac mini simülatöründen 6 dilde mağaza ekran görüntüleri (gerçek videolarla) | ben, masaüstü Claude |
| Cmt 12 ile Paz 13 Ara | Tampon (düzeltme ya da ikinci test turu). Pazar akşamı haftalık tanıtım işi aynı dalda çakışmasın diye ayrı daldan yürür | |
| Pzt 14 Ara | **Build** (`[build ios]`, `[build android]`), App Store Connect ve Play'e yükleme, mağaza metinleri, ekran görüntüleri, simge, App Privacy güncellemesi, inceleme notu; **gönderim**, yayın "elle" | **sahibin "build al" ve "gönder" sözü** |
| Sal 15 ile Per 17 Ara | Apple incelemesi (genelde 1 ile 2 gün), Google (1 ile 3 gün, bazen 7) | Apple, Google |
| En erken Per 17 Ara | **Yayın günü**: iki mağazada yayın, aynı sabah API göçü 0040 ve API dağıtımı (`CHAINS_ON` kapalı), site dağıtımı (renk B), 15 dakikalık kontrol | **sahibin o günkü evet'i** |
| Pzt 21 Ara | **Sezon 1 başlar**: `CHAINS_ON=1` (API ve site), 90 gün, bitiş 21 Mart 2027 | **sahibin o günkü evet'i** |

**Tarihi kaydırabilecekler:**
* Apple reddi: bir ret 2 ile 4 gün ekler (düzeltme ve yeniden inceleme). En olası ret konuları aşağıda; hepsine önceden önlem var ama sıfır değil.
* Apple'ın yıl sonu tatili: Apple her yıl Aralık sonunda (genelde 23 ile 27 Aralık arası) inceleme hızını düşürür. 14 Aralık gönderimi bunun önünde; gönderim 18 Aralık'tan sonraya kayarsa yayın Ocak başına kayabilir.
* Mac mini testinin geç yapılması ya da GEÇMEDİ çıkması: her gün kayma bir gün kaydırır.
* Google ilk 1.x güncellemesinde uzun inceleme (7 güne kadar). Plan: Apple ve Google'ı aynı gün yayınla; Google gecikirse ikisini birlikte bekletmek mi, iPhone'u önce açmak mı, o gün sahip karar verir (önerim: ikisini birlikte, site de o gün).
* Sezon başlangıcı Noel haftasına denk geliyor (21 Aralık). İstenirse 4 Ocak 2027 Pazartesi de seçilebilir; "yayından sonraki ilk Pazartesi" kuralıyla 21 Aralık doğru tarih.

## Build nasıl alınıyor (1.0.3 ve 1.1.0 için aynı yol)
* **1.0.3 build'leri (1 Aralık):** bulutta, GitHub Actions ile. Mac mini ya da masaüstü oturumu kullanılmadı.
  * iOS: `.github/workflows/ios-build.yml`, GitHub'ın macOS sanal makinesi (`macos-26`), `eas build --local` (EAS dakikası harcanmaz), sonra `xcrun altool` ile App Store Connect'e (TestFlight). Çalışma 46768243860.
  * Android: `.github/workflows/android-build.yml`, GitHub Linux sanal makinesi, `eas build --local`, sonra Play Developer API ile kapalı test (alpha). Çalışma 46772292078.
  * Tetik: `claude/gracious-pasteur-nu8ssc` dalına, mesajında `[build ios]` ya da `[build android]` geçen bir commit push'u (iş akışları **sadece bu dalda** çalışır). Gizli anahtarlar GitHub secret'larında (EXPO_TOKEN, ASC_*, GOOGLE_PLAY_SA_JSON); kimse elle bir şey girmez.
* **1.1.0 için aynı yol:** `test/zincir-renk-b` dalı `claude/gracious-pasteur-nu8ssc` dalına birleştirilir, sonra sahibin "build al" sözüyle işaretli commit atılır. Mac mini sadece **test** için (simülatör ve emülatör); build için gerekmez.
* **Mac mini'ye erişim (sahip, 2026-12-08):** Mac mini'de açık bir Claude oturumu yok. Windows'taki bir masaüstü Claude oturumu Mac mini'ye **terminalden (SSH)** bağlanır ve simülatörü orada çalıştırır. 16 Kasım testi de böyle yapıldı (`docs/review/2026-11-17-mac-test/REPORT.md`). Windows'un kendisinde emülatör ya da simülatör **asla** başlatılmaz.
* **Hangi masaüstü oturumu:** PromoVote'a özel bir masaüstü oturumunun adını bilmiyorum (kayıtlarda sadece "masaüstü Claude" yazıyor). Bu yüzden kutu tek başına anlaşılır yazıldı: depoyu kendisi klonlar. CEO uygun bir masaüstüne gönderir.

## Sahibin basması ya da "evet" demesi gereken günler
1. **Per 10 Ara:** "zincir testi" (Mac mini kutusu).
2. **Pzt 14 Ara:** "build al", sonra App Store Connect'te gönderim ve App Privacy değişikliği (aşağıda), Play'de gönderim.
   Aynı gün, gönderimden önce: **sadece kurallar sayfası** (`/zincir-kurallar`) canlıya (Apple bağlantıyı açabilsin) ve inceleme hesabıyla örnek zincir. İkisi de sahibin evet'iyle.
3. **Yayın günü (en erken Per 17 Ara):** mağazalarda "yayınla", API göçü ve API dağıtımı, site dağıtımı (tek "evet" ile sırayla).
4. **Pzt 21 Ara:** yarış anahtarını aç (`CHAINS_ON=1`).

## Bağımsız inceleme sonucu (2026-12-08)
* Kod (cto-architect): ilk puan 5/10. Düzeltildi: aynı anda kabul edilen davetle fazla üye, koltuk sınırının aşılması, cihaz kimliği olmadan katılma, katılma isteği yolunda hile kontrolleri, saatlik işin her satırı yeniden yazması (D1 yazma sınırı), zincir sahibi hesabını silince zincirin silinmesi, büyük zincirlerde dürüst toplu tahminlerin bayraklanması, zaman dizini, özyineleme sınırları, inceleme hesabının zincirinin sıralamada görünmesi. Testler: API 32.
* Apple ve Google riski (trust-safety-legal): ilk puan 5/10, 1, 2, 3 ve 5. maddeler düzelince 8/10 bekleniyor. Düzeltildi: kurallar uygulama içi tarayıcıda, "Apple ve Google sponsor değil" cümlesi uygulamada, kurallarda kesin tarih (21 Aralık 2026 ile 21 Mart 2027) ve 1.1.0, sayfadaki "Draft" yazısı kaldırıldı, küfür filtresi, sürüm notunda yarış tarihiyle, ekran görüntüsü sırası. Kalan: kurallar sayfasının gönderimden önce canlıya alınması (sahibin evet'i), App Privacy güncellemesi (sahip App Store Connect'te).
* **Uzman ekibi puanı: GEÇTİ (2026-12-08 akşam).** Altı rol, her başlıkta 8 ve üstü (ilk turda beşi kendi alanında 7 verdi; düzeltmeler 106e959, yeniden puan raporların sonunda: `docs/review/2026-12-08-1.1.0/`). İsteğe bağlı kalanlar (engel değil): davet sayfasında zincirin bayrağı, tasarım notuna "dürtme yok" kuralı.

## Bağımsız incelemenin bakacağı ret riskleri
* **2.1 ve takip izni (ATT):** reklam kimliği ya da takip SDK'sı yok; ATT penceresi gerekmez. App Privacy'de "tracking: no" kalmalı.
* **2.3.4 önizleme videosu:** varsa sadece uygulama ekranı, cihaz çerçevesi ve dış çekim yok.
* **5.3 yarışma:** ödül parasız (rozet ve duvar), satın alma yok, "Apple sponsor değil" kurallar sayfasında ve uygulamada kurallar bağlantısı var (zincir ekranının üstünde "Race rules"). Ödül tahminin doğruluğuna bağlı değil.
* **Hesap silme:** var (Profil, ayarlar).
* **App Privacy (gizlilik beyanı):** uygulama, sunucuya rastgele bir kurulum kimliği gönderiyor (olay sayımı ve şimdi zincirde hile önlemi; sunucu zincir için sadece tuzlu özetini saklar). Apple'ın tanımında "Device ID" başka cihaz düzeyi kimlikleri de kapsıyor. Önerim: **"Device ID" ekle, amaç App Functionality (hile önleme) ve Analytics, kimliğe bağlı değil, takip yok.** Ayrıca bekleyen eski iş: "Purchase History" kaldırılsın (satın alma yok). Hukuki tavsiye değildir.
* **3.2.2 (App Store'a benzeme):** zincir ekranlarında mağaza düğmesi yok.
* **Kullanıcı içeriği (1.2):** zincir adları kullanıcı yazıyor: rapor ve engelleme var mı kontrol edilecek; yoksa zincir adı için basit bir rapor yolu eklenecek (inceleme maddesi).

# Yayın günü: yeni görünüm ve zincir yarışı (hazırlık, 2026-12-08)

Sahip kararı (2026-12-08, CEO sohbeti: "b"): canlı promovote.com'a yeni görünüm (lacivert ve beyaz, simge B, yeni ana sayfa, zincir sayfaları) **uygulamanın yeni build'i mağazada yayına girdiği gün** dağıtılır. O güne kadar canlı siteye dağıtım yok. Her adım o günkü evet'le; bu belge sadece hazırlık.

## Aynı gün sırası

1. **Build** (önceden, sahibin "build al" demesiyle): dal `test/zincir-renk-b` ana dala birleşir, Mac mini kutusu (`docs/prompts/mac-test-zincir-renk-b.md`) GEÇTİ, uzman incelemesi 8 üstü; sonra `[build ios]` ve `[build android]`. Mağaza metinleri ve ekran görüntüleri B ile (`design/brand/b/magaza/`) aynı gönderimde.
2. **Mağaza onayı:** Apple ve Google onaylar; yayın "elle yayınla" seçeneğiyle bekletilir, böylece gün bizim elimizde.
3. **Yayın günü sabahı (New York):**
   1. Uygulamayı iki mağazada yayınla (sahip).
   2. API: `0040_chains.sql` göçünü uygula (`npx wrangler d1 migrations apply promovote-db --remote`), sonra API'yi dağıt. `CHAINS_ON` henüz **kapalı** kalır.
   3. Hauling Empire tanıtım yazısı ve etiketi de, fr, pt: sahibin onayı 9 Aralık ("evet uygulansın"); yayın günü diğer canlı adımlarla aynı sırada: `npx wrangler d1 execute promovote-db --remote --file services/api/release/2026-12-hauling-de-fr-pt.sql`, sonra kontrol sorgusu (dosyanın sonunda; tek satır döner, `kind_de` "Indie-Spiel", `kind_fr` "Jeu indé", `kind_pt` "Jogo indie", `en_kept` 1). Dosya tekrar çalışırsa zararı yok (sadece de, fr, pt alanlarını yazar). Metinler: `docs/store/hauling-ceviri-de-fr-pt.md`. Geri alma gerekmez; istenirse aynı alanlar `json_remove` ile silinir.
   4. Site: aşağıdaki kontrol listesiyle promovote-landing dağıtımı (`CHAINS_ON` kapalı).
   5. Kontrol (aşağıda, 15 dakika). Ek: uygulamada dil Almanca, Fransızca ya da Portekizce iken `@haulingempire` sayfasında yazı ve etiket o dilde.
   6. **Geri bildirim, 1.1.0'a girerse** (dal `feat/geri-bildirim`, ayrıntı `docs/geri-bildirim.md`; build bu dal birleştikten sonra alındıysa): (a) göç `0041_feedback.sql` (2. adımdaki aynı komut 0040 ile birlikte uygular), (b) API dağıtımı (2. adımla aynı dağıtım), (c) site dağıtımı (4. adımla aynı; admin sayfası `/admin/geri-bildirim` ve gizlilik sayfasının geri bildirim bölümü), (d) kontrol: test telefonundan bir mesaj, admin sayfasında cevap, telefonda nokta ve cevap, ofiste tek satır (sadece `FEEDBACK_OFFICE_ALERT=1` açıldıysa), (e) mağaza formları gönderimden önce: App Store App Privacy'ye User Content > Customer Support ve Diagnostics > Other Diagnostic Data (bağlı, izleme yok, App Functionality), Play Data safety'ye Other user-generated content ve Diagnostics. Build bu dal olmadan alındıysa bu adım atlanır, özellik sonraki sürüme kalır.
4. **Yarışın açılışı:** sahip kararı "yayından sonraki ilk Pazartesi". O gün ayrı bir evet ile API'de ve sitede `CHAINS_ON=1` (Worker değişkeni, dashboard'da; kod dağıtımı gerekmez). Açılışta `/z/*` iPhone bağlantıları da etkinleşir.

## Site dağıtımı kontrol listesi

**Neler değişir (promovote-landing):**
* Renk ve logo: ana sayfa ve akış (`index.html`), Explore, Duel, creator sayfaları (`/@handle`), hakkında sayfası, ortak stiller (`styles.css`, `feed.css`, `explore.css`, `profile.css`, `duel.css`). İçerik, metin, bağlantılar ve bekleme listesi formu değişmez.
* Favicon, paylaşım görseli (`og.png`), admin simgeleri: B.
* Yeni ama kapalı: `/zincir`, `/z/<kod>`, `/zincir-kurallar` (Worker `CHAINS_ON` yokken 404). Admin'de yeni sayfa `/admin/zincir` (sadece okuma).
* Değişmeyen: admin sayfalarının görünümü, ofis, X ve diğer zamanlanmış işler, ziyaret sayacı kodu.

**Dağıtımdan önce:**
1. `npx wrangler deployments list` ile canlı sürüm numarasını yaz (geri alma için).
2. Canlı commit'ten bir worktree aç, bizim dalı **üstüne birleştir** (başka oturumların haftalık tanıtımları ve diğer işleri kaybolmasın; CLAUDE.md kuralı).
3. `python3 web/landing/build.py` çalıştır (içerik son hali, renkler B).
4. `node --test web/landing/tests/zincir.test.mjs` ve diğer landing testleri geçsin.
5. Gizli anahtarlar: `CHAINS_ON` canlıda **yok** (ya da "0") olduğunu kontrol et.

**Dağıtım:** `cd web/landing && npx wrangler deploy`.

**Dağıtımdan sonra (15 dakika):**
1. Ana sayfa, `/explore`, `/duel`, `/@haulingempire`: açılıyor, lacivert, logo B. `/zincir` ve `/z/TEST1234` 404.
2. **Ziyaret sayacı:** sayfa kaynağında `<script src="/v.js" defer>` var; tarayıcıdan bir ziyarette `POST /api/v` 204 dönüyor; D1 `promovote-waitlist` `visits` tablosuna 10 dakika içinde bir satır geliyor (D1 aracıyla okuma, yazma yok). Gelmezse **hemen geri al** ve sahibe yaz.
3. `/.well-known/apple-app-site-association` eski hali (`/z/*` yok).
4. Admin girişi ve `/admin/zincir` açılıyor ("Yarış kapalı").

**Geri alma:** `npx wrangler rollback <dağıtımdan önceki sürüm>` (bir dakika). API için de aynı. Göç geri alma dosyası `services/api/rollback/0040_chains.down.sql` sadece sahibin evet'iyle ve tablolar boşken.

## 5 Aralık'taki "sayaç durdu" konusu

İnceleme (`docs/visitors-counters-2026-12-07.md`): kodda hata bulunmadı. Son satır 5 Aralık 15:43 UTC idi; bu sitede birkaç gün kayıtsız aralık normal (20 ile 25 Kasım arasında da hiç kayıt yoktu, en yoğun gün 6 ziyaretçi). Yerel denemede `/api/v` satır yazıyor, sayaç kodu o tarihten beri değişmedi. Bu yüzden "düzeltme" değil **kanıt** gerekiyor: Mac mini kutusunun 7. maddesi (Safari'den bir ziyaret, bir satır) ve yayın günündeki 2. kontrol bunu kanıtlar. Hâlâ satır gelmezse sebep aranır ve dağıtım geri alınır.
