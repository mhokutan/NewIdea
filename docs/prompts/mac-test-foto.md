**YALNIZ MAC MINI. Windows'ta emülatör ya da simülatör ASLA başlatma. Bu kutu Windows'taki bir masaüstü Claude oturumundan çalışır: Mac mini'ye terminalden (SSH) bağlanırsın ve her şeyi orada çalıştırırsın. Mac mini'ye bağlanamazsan DUR, hiçbir şey başlatma ve bunu rapora yaz.** (Kurucu kuralı, kalıcı.)

# Masaüstü kutusu: profil fotoğrafı yükleme, üç platform (iOS, Android, tarayıcı)

Hazırlandı 2026-12-13. Tek başına anlaşılır. Sadece sahip bunun sözünü verince başla (örneğin "foto testi").
Sadece yerel: mağazaya gönderim yok, dağıtım yok, canlı veritabanına yazma yok, hiçbir commit mesajında `[build ...]`
ya da `[play ...]` yok, raporda gizli anahtar, giriş kodu ya da e-posta yok. **Sahip kendi telefonunda test YAPMAZ.**
Hedef süre: 20 dakika (derleme hazırsa). Derleme yoksa 6. ve 8. turun betiğiyle derle, süreyi rapora yaz.

## Neden
Sahip iPhone'da hangi fotoğrafı seçerse seçsin "Use a JPEG, PNG or WebP image." görüyor. Canlıda profil fotoğrafı ve
kapak bir kez bile yüklenmemiş (0). Sunucu düzeltmesi dal `fix/profil-foto`: tür artık başlıktan değil dosyanın ilk
baytlarından anlaşılır; reddedilen her yükleme yerel günlüğe bir satır yazar (`"evt":"upload_rejected"`: başlık, boyut,
ilk 12 bayt). Bu test hem düzeltmeyi dener hem de hata sürerse sebebi bu satırdan kesinleştirir.

## 1. Kurulum (5 dakika)
1. Windows'ta terminal, Mac mini'ye SSH. Şifre yazdırma. `~/hq/BUILD.lock` al.
2. Uygulama: `cd ~/NewIdea && git fetch origin test/zincir-renk-b fix/profil-foto && git checkout -B test/zincir-renk-b origin/test/zincir-renk-b`
   (uygulama kodu bu daldan; 8. turdaki Release derlemesi duruyorsa onu kullan, yeniden derleme).
3. Sunucu ayrı klasörde düzeltme dalından:
   `git worktree add -f ~/NewIdea-foto origin/fix/profil-foto && cd ~/NewIdea-foto/services/api && npm ci`
   `npx wrangler dev --local --port 8788 --var DEV_LOG_OTP:1 --var API_URL:http://localhost:8788 2>&1 | tee ~/mactest/foto-api.log`
   (8787 başka oturumun olabilir; dokunma.)
4. `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8788/health` **200** olmalı. Değilse uygulamayı açma.
5. Android emülatörde: `adb reverse tcp:8788 tcp:8788` (fotoğraf adresi `localhost:8788` olduğu için gerekli).
   Android derlemesi `http://10.0.2.2:8788` ile yapıldıysa yine çalışır; yalnız fotoğrafın görünmesi için reverse şart.
6. Simülatör ve emülatörün galerisine 3 deneme resmi koy (CC0, kişi içermeyen):
   * JPEG: `xcrun simctl addmedia <UDID> ~/mactest/foto/kare.jpg`
   * PNG: `~/mactest/foto/ekran.png`
   * iPhone'un kendi HEIC fotoğrafı: simülatörün hazır Photos resimlerinden biri yeterli.
   Android: `adb push ... /sdcard/Pictures/` sonra galeriyi yenile. Resim yoksa `sips` ya da ImageMagick ile düz renk resim üret.

## 2. Denemeler (her platformda yerel hesap; kod yerel günlükten)

| Adım | Platform | Yap | Beklenen |
|---|---|---|---|
| F1 | iOS, iPhone Pro Max | `foto1@local.test` ile gir, Profil, Profili düzenle, fotoğraf: JPEG seç, kaydet | Hata yok, fotoğraf profilde görünür |
| F2 | iOS | Aynı hesap, PNG seç | Görünür |
| F3 | iOS | Aynı hesap, HEIC fotoğraf seç | Görünür (uygulama JPEG'e çevirir) |
| F4 | iOS | Aynı hesap, kapak görseli (banner) varsa onu da yükle | Görünür |
| F5 | Android, Pixel | `foto2@local.test`, F1, F2 ve galerideki bir telefon fotoğrafı | Üçü de görünür |
| F6 | Tarayıcı | `cd ~/NewIdea/apps/mobile && EXPO_PUBLIC_API_URL=http://localhost:8788 npx expo start --web --port 8082`, Chrome'da `foto3@local.test`, JPEG ve PNG | İkisi de görünür |
| F7 | Başka hesap | iOS'ta çıkış, `foto4@local.test` ile gir, `foto1`'in profilini aç (Keşfet arama ya da profil bağlantısı) | foto1'in yeni fotoğrafı görünür |
| F8 | Günlük | `grep upload_rejected ~/mactest/foto-api.log` | Hiç satır yok. Varsa her satırı rapora aynen kopyala (kişisel bilgi içermez) |

* Her adımda ekranda çıkan hata metnini aynen yaz. Hata çıkarsa F8'in satırı sebebi gösterir: `head` alanı
  `ff d8 ff` ile başlıyorsa gelen dosya JPEG'dir; `5b 6f 62 6a` ("[obj") ya da metin ise uygulama dosyayı değil başka
  bir şey gönderiyor; `bytes: 0` ise gövde boş geliyor.
* Ekran görüntüsü: her platformda başarılı profil ve varsa hata ekranı, `docs/review/2026-12-mac-test-foto/`.
  Kişisel bilgi, e-posta ya da kod görünmemeli.

## 3. Sonuç tablosu (rapora kopyala)

| Adım | Platform | Sonuç (GEÇTİ / GEÇMEDİ) | Hata metni ya da günlük satırı |
|---|---|---|---|
| F1 JPEG | iOS | | |
| F2 PNG | iOS | | |
| F3 HEIC | iOS | | |
| F4 Kapak | iOS | | |
| F5 Üç resim | Android | | |
| F6 JPEG, PNG | Tarayıcı | | |
| F7 Başka hesaptan görünüyor | iOS | | |
| F8 Ret günlüğü | Sunucu | | |

Rapor: `docs/review/2026-12-mac-test-foto/REPORT.md`, yalnız rapor ve ekran görüntüleri, dal `fix/profil-foto`'ya push.
Bitince `~/hq/BUILD.lock` bırak, `wrangler dev` sürecini kapat, `git worktree remove ~/NewIdea-foto`.
Kısa sonucu CEO'ya bir satır: kaç adım geçti, geçmeyenin günlük satırı.
