**YALNIZ MAC MINI. Windows'ta emülatör ya da simülatör ASLA başlatma. Bu kutu Windows'taki bir masaüstü Claude oturumundan çalışır: Mac mini'ye terminalden (SSH) bağlanırsın ve her şeyi orada çalıştırırsın. Mac mini'ye bağlanamazsan DUR, hiçbir şey başlatma ve bunu rapora yaz.** (Kurucu kuralı, 2026-12-07 ve 2026-12-08, kalıcı.)

# Masaüstü kutusu: PromoVote 1.1.0 Mac mini testi, yedinci tur: DÖRT KONU

Hazırlandı 2026-12-12. Tek başına anlaşılır. Sadece sahip bunun sözünü verince başla (örneğin "zincir testi 7").
Sadece yerel: mağazaya gönderim yok, dağıtım yok, canlı veritabanına yazma yok, hiçbir commit mesajında `[build ...]`
ya da `[play ...]` yok, raporda gizli anahtar ya da giriş kodu yok. **Sahip kendi telefonunda test YAPMAZ.** Süre: 1,5 ile 2 saat.

6. tur (11 Aralık) GEÇMEDİ: `docs/review/2026-12-mac-test-zincir-6/REPORT.md`. Dört bulgu düzeltildi:
1. **Android küçük, geri bildirim "Send" klavyenin arkasında.** Kök neden: alan, sayaç, bilgi kutusu ve "Send" birlikte
   klavyenin üstünde kalan yerden (255 dp) uzundu; kaydırma alanın üst kenarını görünür alanın dışına itmek zorunda
   kalıyordu ve Android'in kaydırma görünümü odaktaki alanı geri kaydırıyordu. Şimdi alanın üstü hiç dışarı itilmez,
   geri bildirimde bilgi kutusu "Send"in altına alındı, alan sabit 120 yükseklikte (yazı içinde kayar).
2. **Android küçük, doğum tarihi seçicisi.** Android'de seçici bir görünüm değil, her çizimde yeniden açılan bir
   pencereydi. Şimdi bir düğme var; pencere yalnız dokununca açılır, "Cancel", geri tuşu ve "OK" kapatır.
3. **Pro Max giriş, 9'da 1.** iOS'un kendi kaydırması bazen bizimkinden sonra geliyor ve onu eziyordu. Şimdi klavye
   oturduktan sonra konum yeniden denetlenip düzeltiliyor.
4. **Boş ya da bozuk API yanıtında çökme (Keşfet).** Her yanıt artık denetleniyor; boş, bozuk ya da HTML yanıtta
   uygulama boş liste ya da hata ekranı gösterir, kapanmaz.

**Test edilecek uç: `test/zincir-renk-b` 9981453** (düzeltmeler). Dalın ucu bu kutuyu ve `scripts/bad-api.mjs`'yi
ekleyen commit olabilir; uygulama kodu aynı. Bu tur başladıktan sonra dal donar; yeni iş birleşmez.
**Kural: herhangi bir satır GEÇMEDİ ise build alınmaz ve mağaza görüntüsü çekilmez.**

## 1. Kurulum (20 dakika), 6. turdaki gibi
1. Windows'ta terminal, Mac mini'ye SSH. Şifre yazdırma. Olmazsa dur ve yaz. `~/hq/BUILD.lock` al; yük ortalaması 20'nin altına inene kadar bekle.
2. `cd ~/NewIdea && git fetch origin test/zincir-renk-b && git checkout -B test/zincir-renk-b origin/test/zincir-renk-b && git log --oneline -3` (rapora; 9981453 listede olmalı).
3. **Yerel API, 8788 kapısında** (8787 başka oturumun olabilir; dokunma): `cd services/api && npx wrangler dev --local --port 8788 --var CHAINS_ON:1 --var CHAIN_INTRO_ON:1 --var CHAIN_PUSH_ON:1 --var DEV_LOG_OTP:1`.
4. **Uygulamayı açmadan önce zorunlu:** `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8788/health` **200** vermeli. Vermezse uygulamayı açma.
5. Derlemeler (Release, `EXPO_PUBLIC_TEST_DEVICE=1`), 6. turdaki betikle (`~/mactest/z6-build.sh`, derlemeye özel boş `TMPDIR`): iOS `EXPO_PUBLIC_API_URL=http://localhost:8788`, Android `http://10.0.2.2:8788`.
   **Paket kontrolü:** iOS `main.jsbundle` içinde `localhost:8788` 1 ya da fazla, `api.promovote.com` **0**; Android `unzip -p <apk> assets/index.android.bundle` içinde `10.0.2.2:8788` 1 ya da fazla, canlı **0**. Tutmazsa AÇMA.
6. Cihazlar: iPhone Pro Max simülatörü, Android küçük `z5small` (360 x 640 dp); 4. bölüm için iPhone SE de. AXe ve adb yardımcıları 5. ve 6. turdaki gibi. Her komutta UDID ya da seri; başka oturumun cihazına dokunma.

**Klavye ölçümü:** 6. turdaki yöntem. iOS: klavye grubunun `y` değeri, alan ve düğme `frame`. Android: `dumpsys window InputMethod` dokunulabilir bölgenin üstü, uiautomator `bounds`. Sayıları rapora yaz.

## 2. Dört konu

| Adım | Cihaz, dil | Yap | Beklenen |
|---|---|---|---|
| G1 | Android küçük, **en, tr, de** | Profil, geri bildirim, "Idea", mesaj alanına dokun, 4 satır yaz, sonra 8 satıra çıkar | Her an alanın üst kısmı ve **"Send" klavyenin üstünde**, tam görünür; "Send"e dokununca gönderilir (201), teşekkür kartı |
| G2 | Android küçük, en | Yeni yerel hesap (`k7@local.test`), kurulum, "Scout" | 2. adımda **seçici kendiliğinden açılmaz**; tarih düğmesinde "Choose a date" |
| G3 | Android küçük, en | Tarih düğmesine dokun: önce "Cancel", sonra yine dokun ve geri tuşu, sonra yine dokun ve "OK" | Cancel ve geri tuşu pencereyi **kapatır** (tarih boş kalır); OK tarihi yazar; sonra ad alanına yazmak pencereyi **açmaz** |
| G4 | iPhone Pro Max, en | Temiz kurulum, tanıtım "Later", Profil, "Sign in", "Continue with email", e-posta alanına dokun, yaz. **30 deneme** (en az 10'u soğuk açılış) | 30'un 30'unda "Send code" klavyenin üstünde. Rapora sayıyı yaz: "30 denemede N geçti" ve her denemenin alan ve düğme alt kenarı |
| G5 | iPhone SE ve Android küçük, en | Bozuk API ile gez (aşağıda) | **Hiç çökme yok**; boş liste ya da hata ekranı |

### G5. Bozuk API (her mod için aynı tur)
1. Yerel API'yi (8788) durdur. Aynı kapıda bozuk sunucuyu başlat: `cd ~/NewIdea && node scripts/bad-api.mjs 8788 empty`.
2. `curl -s http://localhost:8788/health` "ok" vermeli (uygulama açılmadan önce).
3. Uygulamayı aç ve şunları gez: Akış (Today's Drop, Following, New, Team picks), Keşfet (arama yaz, bir kategori, bir etiket), Düello, Profil (misafir ve, varsa, giriş yapılmış hali), Zincir ekranı (Profil'deki zincir kartı ya da `promovote://chain`), geri bildirim ekranı, bir üretici sayfası (`promovote://creator/haulingempire`).
4. Modu değiştir ve 3. adımı tekrarla: `curl -s http://localhost:8788/__mode/null`, sonra `obj`, `wrong`, `html`, `html500`, `garbage`.
5. Her modda: uygulama **kapanmamalı**, kırmızı hata ekranı olmamalı. Boş liste, "bir şey ters gitti" ya da çevrimdışı yazısı GEÇER.
   iOS: `xcrun simctl spawn <udid> log show --last 5m --predicate 'process == "PromoVote"' | grep -i "TypeError\|fatal"` boş olmalı.
   Android: `adb -s <seri> logcat -d | grep -i "TypeError\|FATAL EXCEPTION\|ReactNativeJS.*Error"` boş olmalı.
6. Bitince bozuk sunucuyu durdur, gerçek yerel API'yi yeniden başlat (8788) ve uygulamanın yine normal açıldığını gör.

## 3. Mağaza ekran görüntüleri (yalnız 2. bölümün hepsi GEÇERSE)
6. turdaki kutunun 4. bölümü aynen: iPhone Pro Max, 6 dil, Akış, Düello, Keşfet, bir üretici sayfası, Zincir, Yarış:
`store/assets/1.1.0/<lang>/01-akis.png` ile `06-yaris.png`; Android Pixel 9 Pro XL'den aynı altı ekran:
`store/assets/1.1.0/android/<lang>/`. Açık mod, çerçeve yok; kişisel bilgi, e-posta ya da kod görünmemeli.

## 4. Sonuç tablosu (rapora kopyala; her hücre GEÇTİ, GEÇMEDİ, "doğrulanamadı" ya da "yapılmadı")

| Adım | iOS SE en | Pro Max en | And. küçük en | tr | de |
|---|---|---|---|---|---|
| G1 Geri bildirim Send | | | | | |
| G2 Seçici kendiliğinden açılmıyor | | | | | |
| G3 Cancel, geri, OK | | | | | |
| G4 Giriş Send code (N / 30) | | | | | |
| G5 Bozuk API, çökme yok (7 mod) | | | | | |
| Mağaza görüntüleri | | | | | |

Her GEÇMEDİ için bir satır: adım, cihaz, dil, ne oldu, beklenen, ekran görüntüsü adı, koordinatlar (alan, düğme, klavye üstü); G5 için mod, ekran ve günlükteki hata satırı.

## 5. Rapor ve kapanış
* `docs/review/2026-12-mac-test-zincir-7/REPORT.md`, Türkçe, sade, tire yok: en üstte **GEÇTİ** ya da **GEÇMEDİ**, test edilen commit, cihazlar, araç sürümleri, tablo, GEÇMEDİ satırları. Ekranlar aynı klasörde. Kod görünen ekranları hemen sil.
* Commit ve push `test/zincir-renk-b` dalına (build işareti yok, gizli değer yok).
* Yerel API'yi ve bozuk sunucuyu durdur, kendi açtığın simülatör ve emülatörleri kapat, `~/hq/BUILD.lock` sil.
* **GEÇTİ ise** sahibe tek satır: "Mac 7. tur geçti, mağaza görüntüleri hazır, geliştirici oturumuna 'build al' yazabilirsin."
* **GEÇMEDİ ise** build yok; rapor geliştirici oturumuna gider.
