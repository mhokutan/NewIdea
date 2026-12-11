**YALNIZ MAC MINI. Windows'ta emülatör ya da simülatör ASLA başlatma. Bu kutu Windows'taki bir masaüstü Claude oturumundan çalışır: Mac mini'ye terminalden (SSH) bağlanırsın ve her şeyi orada çalıştırırsın. Mac mini'ye bağlanamazsan DUR, hiçbir şey başlatma ve bunu rapora yaz.** (Kurucu kuralı, 2026-12-07 ve 2026-12-08, kalıcı.)

# Masaüstü kutusu: PromoVote 1.1.0 Mac mini testi, altıncı tur: KLAVYE, DAL AĞACI, MAĞAZA GÖRÜNTÜLERİ

Hazırlandı 2026-12-11. Tek başına anlaşılır. Sadece sahip bunun sözünü verince başla (örneğin "zincir testi 6").
Sadece yerel: mağazaya gönderim yok, dağıtım yok, canlı veritabanına yazma yok, hiçbir commit mesajında `[build ...]`
ya da `[play ...]` yok, raporda gizli anahtar yok. **Sahip kendi telefonunda test YAPMAZ.** Süre: 2 ile 2,5 saat.

5. tur (11 Aralık, tam tarama) GEÇMEDİ: `docs/review/2026-12-mac-test-zincir-5/REPORT.md`. Geri kalan her şey geçti.
İki bulgu düzeltildi:
1. **Klavye:** küçük ekranda giriş "Send code", zincir adı alanı ve geri bildirim "Send" klavyenin arkasındaydı. Artık
   yazı alanı olan **her** ekran tek bir ortak kap kullanıyor (`apps/mobile/src/ui/KeyboardSafe.tsx`): klavye açılınca
   alan ve düğmesi klavyenin üstüne kayar, boşluğa dokunmak ya da sürüklemek klavyeyi kapatır, Return gönderir (giriş
   e-postası, giriş kodu 6 hane olunca, zincir adı).
2. **Dal ağacı:** boşluğa dokunmak artık seçimi "sen"e döndürür.

**Test edilecek uç: `test/zincir-renk-b` fc5ec7f** (42490e3 üstüne "gerçek kullanıcı" birleşmesi: uygulama test cihazı işareti ve olaylarda sürüm gönderir). 42490e3 ile başladıysan fc5ec7f'ye çek ve uygulamayı yeniden derle. Bu tur başladıktan sonra dal donar; yeni iş birleşmez.

**Bu tur yalnız bunları tarar:** yazı alanı olan her ekran (klavye), dal ağacı, sonra GEÇTİ ise mağaza ekran görüntüleri.
**Kural: herhangi bir satır GEÇMEDİ ise build alınmaz ve mağaza görüntüsü çekilmez.**

## 1. Kurulum (25 dakika), 5. turdaki gibi
1. Windows'ta terminal, Mac mini'ye SSH. Şifre yazdırma. Olmazsa dur ve yaz.
2. `cd ~/NewIdea && git fetch origin test/zincir-renk-b && git checkout -B test/zincir-renk-b origin/test/zincir-renk-b && git log --oneline -1` (rapora).
3. Yerel API (5. tur bölüm 2.1): `npx wrangler dev --local --port 8787 --var CHAINS_ON:1 --var CHAIN_INTRO_ON:1 --var CHAIN_PUSH_ON:1 --var DEV_LOG_OTP:1`.
   5. turun yerel verisi duruyorsa kullan (fatma: zinciri olan; ayse@local.test: zinciri olmayan).
4. **Yerel API açık mı, açmadan önce kontrol:** `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8787/health` 200
   vermeli. Vermezse uygulamayı açma, API'yi başlat.
5. Derlemeler (Release), 5. turdaki betikle: iOS `EXPO_PUBLIC_API_URL=http://localhost:8787`, Android `EXPO_PUBLIC_API_URL=http://10.0.2.2:8787`.
   **Açmadan önce zorunlu paket kontrolü:** iOS `main.jsbundle` içinde `localhost:8787` 1 ya da fazla, `api.promovote.com`
   **0**; Android `unzip -p <apk> assets/index.android.bundle` içinde `10.0.2.2:8787` 1 ya da fazla, `api.promovote.com` **0**.
   Biri tutmazsa uygulamayı AÇMA, yeniden derle.
6. Cihazlar: iPhone SE (3. nesil), en büyük iPhone (Pro Max), Android küçük `small_phone` (360 x 640 dp), Android büyük
   (Pixel 9 Pro XL). AXe (`~/.local/axe`) ve adb yardımcıları 5. tur kutusu bölüm 2.3 ve 2.4'teki gibi (`tapl`, `see`,
   `shot`, `lang`, `tapa`, `seea`, `shota`, `langa`, `darka`). Her komutta UDID ya da seri; başka oturumun cihazına dokunma.

**Klavye ölçümü (her K satırında):** klavye açıkken ekran görüntüsü al ve alanın ve düğmenin alt kenarı klavyenin üst
kenarından yukarıda mı bak. iOS: `ui | jq` ile alan ve düğmenin `frame` değerleri, klavye `AXLabel` "Keyboard" ya da
tuş öğeleri (en üst tuş satırının `y` değeri). Android: `uiautomator dump`, düğmenin `bounds` alt değeri ile
`adb shell dumpsys input_method | grep -i "mInputShown\|touchableRegion"` ya da ekran görüntüsü. Rapora sayıları yaz.
Klavyeyi kapatmak için boşluğa dokun (iOS) ya da geri tuşu (Android, yalnız klavye açıkken bir kez).

## 2. Klavye: yazı alanı olan her ekran

| Adım | Ekran | Yap | Beklenen |
|---|---|---|---|
| K1 | Giriş penceresi (misafir, Profil, "Sign in", "Continue with email") | E-posta alanına dokun, yaz | Alan ve "Send code" klavyenin üstünde, ikisi de tam görünür; Return kodu gönderir (yerel konsolda kod) |
| K2 | Giriş, kod adımı | Kodu yaz | Kod alanı ve "Sign in" düğmesi klavyenin üstünde; 6 hane yazılınca Return ya da düğme giriş yapar; boşluğa dokununca klavye kapanır |
| K3 | Zincir başlat (ayse, Profil, zincir kartı) | Ad alanına dokun, ad yaz | Alan, yazılan ad ve "START A CHAIN" klavyenin üstünde; Return zinciri başlatır (yalnız bir dilde bitir, diğerlerinde başlatma: yerel veri) |
| K4 | Geri bildirim (Profil, geri bildirim satırı) | Kategori seç, mesaj alanına dokun, 4 satır yaz | Mesajın alt kısmı ve "Send" klavyenin üstünde; satır ekledikçe "Send" yine görünür kalır; gönder, teşekkür |
| K5 | Profili düzenle (Ayarlar, Edit profile) | Ad, sonra bio alanı | Odaktaki alan klavyenin üstünde; aşağı kaydırınca "Save changes" ulaşılır; kaydetmeden çık |
| K6 | Keşfet arama | Arama alanına dokun, yaz | Alan görünür, sonuçlar kaydırılabilir |
| K7 | Profil kurulumu (yalnız iOS SE ve Android küçük, en) | Yeni yerel hesap (ör. `k6@local.test`), Kaşif, ad ve kullanıcı adı alanları, sonra bio | Odaktaki alan klavyenin üstünde, "Next" kaydırınca ulaşılır. Hesabı bitirmek gerekmez |
| K8 | Üretici ekranları (yalnız iOS SE en, yerel bir üretici hesabı varsa) | Upload: başlık ve açıklama; Gift (perk): alanlar | Odaktaki alan klavyenin üstünde. Hesap yoksa "yapılmadı" yaz |

**Diller ve cihazlar:**
* **K3 zincir adı: 6 dil** (en, es, tr, pt, de, fr) iPhone SE ve Android küçükte; Pro Max ve Android büyükte en ve de.
* **K1, K2, K4, K5: en, tr, de** iPhone SE ve Android küçükte; Pro Max ve Android büyükte yalnız en.
* K6: her cihazda en. K7, K8: yukarıdaki gibi.
* Ek (Android büyük, en): K1'de "Send code" öneri çubuğunun altında **kalmamalı** (5. tur ekran 40).

## 3. Dal ağacı (Z8)

fatma girişli, zincir ekranı, BRANCH sekmesi. **iPhone SE: 6 dil. Android küçük: en, tr, de. Pro Max ve Android büyük: en.**

| Adım | Yap | Beklenen |
|---|---|---|
| B1 | Gul'a dokun | Alt satır "GUL" ve durumu |
| B2 | Hale'ye dokun | Alt satır "HALE" ve durumu |
| B3 | Boşluğa dokun: 5. turdaki üç nokta (SE'de (60,420), (300,420), (187,200); diğer cihazlarda ağaç alanında düğüm olmayan üç yer) | Her birinde alt satır "YOU" ve "3 of your five seats are filled" (dildeki karşılığı) |
| B4 | Hale'ye dokun, sonra "You" düğümüne | "YOU" satırı |
| B5 | Hale seçiliyken sola ve sağa kaydır (RACE'e git, BRANCH'e dön) | Sekmeler doğru; seçim kalabilir ya da "YOU" olabilir, ikisi de geçer. Düğüm dokunuşları bozulmamış (B1 tekrar) |

## 3b. Test cihazı işareti ve sürüm (10 dakika, yalnız iOS SE ve Android küçük, en)
Yerel API'de: önce yerel veritabanına yeni göçü uygula: `cd services/api && npx wrangler d1 migrations apply promovote-db --local` (YALNIZ `--local`; `--remote` ASLA).
| Adım | Ne yap | Beklenen |
|---|---|---|
| T1 | Uygulamayı geliştirme derlemesiyle (ya da `EXPO_PUBLIC_TEST_DEVICE=1` ile) aç, akışta bir tanıtım izle | `npx wrangler d1 execute promovote-db --local --command "select name, is_test, app_version from app_events order by rowid desc limit 5"`: satırlarda `is_test = 1` ve `app_version = 1.1.0` |
| T2 | Yerel test hesabıyla giriş yap, bir sekme aç | `... --command "select is_test from \"user\" where email like '%test%' or email like '%local%' limit 3"`: giriş yapan hesapta `is_test = 1` (e-postayı rapora yazma) |
| T3 | Uygulamayı `EXPO_PUBLIC_TEST_DEVICE` OLMADAN Release yapılandırmasıyla derleyip aç (yalnız iOS SE) | Yeni olay satırlarında `is_test = 0`, `app_version = 1.1.0` (mağaza derlemesi işaret göndermez) |

## 4. Mağaza ekran görüntüleri (yalnız bölüm 2 ve 3 GEÇERSE)
iPhone Pro Max simülatör, 6 dil, bu sırayla: Akış, Düello, Keşfet, bir üretici sayfası, Zincir, Yarış. Yalnız uygulama
ekranı, çerçeve yok, açık mod: `store/assets/1.1.0/<lang>/` (ad: `01-akis.png` ile `06-yaris.png`). Android için aynı
altı ekran Pixel 9 Pro XL'den: `store/assets/1.1.0/android/<lang>/`. Ekranda yerel test adları görünür (fatma, Gul);
kişisel bilgi, e-posta ya da kod görünmemeli.

## 5. Sonuç tablosu (rapora kopyala; her hücre GEÇTİ, GEÇMEDİ, "doğrulanamadı" ya da "yapılmadı")

| Bölüm | iOS SE en | es | tr | pt | de | fr | Pro Max en | de | And. küçük en | es | tr | pt | de | fr | And. büyük en | de |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| K1 K2 Giriş | | | | | | | | | | | | | | | | |
| K3 Zincir adı | | | | | | | | | | | | | | | | |
| K4 Geri bildirim | | | | | | | | | | | | | | | | |
| K5 Profili düzenle | | | | | | | | | | | | | | | | |
| K6 Keşfet arama | | | | | | | | | | | | | | | | |
| K7 K8 Kurulum, üretici | | | | | | | | | | | | | | | | |
| T Test işareti ve sürüm (yalnız SE en ve And. küçük en) | | | | | | | | | | | | | | | | |
| B Dal ağacı | | | | | | | | | | | | | | | | |
| Mağaza görüntüleri | | | | | | | | | | | | | | | | |

Her GEÇMEDİ için bir satır: adım, cihaz, dil, ne oldu, beklenen, ekran görüntüsü adı, ilgili koordinatlar (alanın,
düğmenin ve klavyenin üst kenarı).

## 6. Rapor ve kapanış
* `docs/review/2026-12-mac-test-zincir-6/REPORT.md`, Türkçe, sade, tire yok: en üstte **GEÇTİ** ya da **GEÇMEDİ**,
  commit, cihazlar (model adı), araç sürümleri (AXe, adb), sonuç tablosu, GEÇMEDİ satırları. Ekran görüntüleri aynı
  klasörde; çok kareyi bir araya getirirken her dil ya da adım için bir kare yeter.
* Commit ve push `test/zincir-renk-b` dalına (build işareti yok, gizli değer yok).
* Yerel API'yi durdur, kendi açtığın simülatör ve emülatörleri kapat (başka oturumunkilere dokunma).
* **GEÇTİ ise** sahibe tek satır: "Mac 6. tur geçti, mağaza görüntüleri hazır, geliştirici oturumuna 'build al' yazabilirsin."
* **GEÇMEDİ ise** build yok; rapor geliştirici oturumuna gider.
