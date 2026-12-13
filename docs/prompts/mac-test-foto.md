**YALNIZ MAC MINI. Windows'ta emülatör ya da simülatör ASLA başlatma. Bu kutu Windows'taki bir masaüstü Claude oturumundan çalışır: Mac mini'ye terminalden (SSH) bağlanırsın ve her şeyi orada çalıştırırsın. Mac mini'ye bağlanamazsan DUR, hiçbir şey başlatma ve bunu rapora yaz.** (Kurucu kuralı, kalıcı.)

# Masaüstü kutusu: 1.1.1 yükleme testi, dört yükleme, iOS ve Android

Hazırlandı 2026-12-13. Tek başına anlaşılır. Sadece sahip bunun sözünü verince başla (örneğin "yükleme testi").
Sadece yerel: mağazaya gönderim yok, dağıtım yok, canlı veritabanına yazma yok, hiçbir commit mesajında `[build ...]`
ya da `[play ...]` yok, raporda gizli anahtar, giriş kodu ya da e-posta yok. **Sahip kendi telefonunda test YAPMAZ.**
Hedef süre: 30 dakika deneme. Derleme bunun dışında (iOS ve Android Release, yaklaşık 25 dakika; süreyi rapora yaz).
**Kural: bir satır bile GEÇMEDİ ise 1.1.1 build'i alınmaz.**

## Neden
Canlıda kullanıcı yüklemelerinin hiçbiri bir kez bile başarılı olmadı: profil fotoğrafı 0, kapak 0, tanıtım videosu 0,
tanıtım posteri 0. Sahip iPhone'da her fotoğrafta "Use a JPEG, PNG or WebP image." görüyor. Dal `fix/profil-foto`
(1.1.1) iki düzeltmeyi birlikte taşır:
* Uygulama: profil fotoğrafı ve kapak artık video gibi dosyadan doğrudan gönderilir (FileSystem.uploadAsync); dosya
  okunamazsa istek hiç gitmez; hata metinleri 6 dilde.
* Sunucu: tür ilk baytlardan anlaşılır; her ret yerel günlüğe bir satır yazar (`"evt":"upload_rejected"`: tür, sebep,
  başlık, boyut, ilk 12 bayt; kişisel bilgi yok).
Video ve poster yolu canlıda hiç denenmedi; PromoVote'un ana işi bu, bu turda kanıtlanır.

## 1. Kurulum
1. Windows'ta terminal, Mac mini'ye SSH. Şifre yazdırma. `~/hq/BUILD.lock` al; yük ortalaması 20'nin altına inene kadar bekle.
2. `cd ~/NewIdea && git fetch origin fix/profil-foto && git checkout -B fix/profil-foto origin/fix/profil-foto && git log --oneline -3` (rapora).
3. **Yerel API, 8788 kapısında** (8787 başka oturumun olabilir; dokunma). Yönetici anahtarını o an üret, yazdırma:
   ```bash
   cd services/api && npm ci
   export LOCAL_ADMIN=$(openssl rand -hex 24)
   npx wrangler dev --local --port 8788 --var DEV_LOG_OTP:1 --var API_URL:http://localhost:8788 --var ADMIN_API_TOKEN:$LOCAL_ADMIN 2>&1 | tee ~/mactest/yukleme-api.log
   ```
4. `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8788/health` **200** olmalı. Değilse uygulamayı açma.
5. Derlemeler (Release, `EXPO_PUBLIC_TEST_DEVICE=1`), `~/mactest/z6-build.sh` ile: iOS `EXPO_PUBLIC_API_URL=http://localhost:8788`,
   Android `EXPO_PUBLIC_API_URL=http://localhost:8788` ve emülatörde `adb reverse tcp:8788 tcp:8788` (dosya adresleri
   `localhost:8788` olduğu için Android'de reverse şart). **Paket kontrolü:** pakette `localhost:8788` var, `api.promovote.com` **0**.
6. Cihazlar: iPhone Pro Max simülatörü ve Pixel emülatörü. Her komutta UDID / seri no; başka oturumun cihazına dokunma.
7. Deneme dosyaları (CC0 ya da kendin üret, kişi içermesin), `~/mactest/yukleme/`:
   * `kare.jpg` (küçük JPEG), `ekran.png` (PNG)
   * `buyuk.jpg`: 10 MB üstü JPEG (`sips -z 6000 6000 kare.jpg --out buyuk.jpg` ya da ImageMagick `-quality 100`; boyutu rapora yaz)
   * HEIC: `sips -s format heic kare.jpg --out kare.heic`
   * `video.mp4`: 15 saniye dikey H.264 (`ffmpeg -f lavfi -i testsrc=size=720x1280:rate=30 -t 15 -pix_fmt yuv420p video.mp4`)
   * iOS: `xcrun simctl addmedia <UDID> kare.jpg ekran.png buyuk.jpg kare.heic video.mp4`
   * Android: `adb push` ile `/sdcard/Pictures/` ve `/sdcard/Movies/`, sonra galeriyi yenile (HEIC Android'de zorunlu değil).

## 2. Hesaplar (yerel, kod yerel günlükten `grep -i otp ~/mactest/yukleme-api.log`)
* iOS: üretici `y1@local.test` (kurulumda Üretici seç), izleyici `y2@local.test`.
* Android: üretici `y3@local.test`, izleyici `y4@local.test`.
* Tanıtım onayı (yerel yönetici, canlı değil):
  `curl -s -H "X-Admin-Token: $LOCAL_ADMIN" http://localhost:8788/v1/admin/review` listesinden id al, sonra
  `curl -s -X POST -H "X-Admin-Token: $LOCAL_ADMIN" -H "Content-Type: application/json" -d '{"action":"approve"}' http://localhost:8788/v1/admin/review/<id>`.

## 3. Denemeler
Her satırda beş kontrol: **seç**, **yükle** (hata yok), **kendi profilinde gör**, **ikinci hesaptan gör**,
**uygulamayı tamamen kapat ve aç, yine gör**. Beşi de tutarsa GEÇTİ.

| Adım | Platform | Yap | Beklenen |
|---|---|---|---|
| Y1 | iOS | Profili düzenle, fotoğraf: `kare.jpg` | Beş kontrol |
| Y2 | iOS | Fotoğraf: `kare.heic` | Beş kontrol (uygulama JPEG'e çevirir) |
| Y3 | iOS | Fotoğraf: `buyuk.jpg` (10 MB+) | Beş kontrol (uygulama 512 px'e küçültür) |
| Y4 | iOS | Kapak görseli: `ekran.png` | Beş kontrol (üretici sayfasında) |
| Y5 | iOS | Tanıtım yükle: `video.mp4`, başlık, dil, yapay zeka sorusu, hak kutusu, gönder; yerel yönetici onayla | Beş kontrol: video oynar, poster (ilk kare) görünür, ikinci hesapta akışta ya da üretici sayfasında |
| Y6 | Android | Fotoğraf: `kare.jpg` ve galeriden bir telefon fotoğrafı | Beş kontrol |
| Y7 | Android | Kapak görseli: `ekran.png` | Beş kontrol |
| Y8 | Android | Tanıtım: `video.mp4`, Y5 gibi | Beş kontrol |
| Y9 | iOS | Hata metni: uçak modu benzeri, API'yi durdur (`Ctrl+C`), fotoğraf seç, sonra API'yi aynı komutla aç | Telefon dilinde anlaşılır hata, uygulama çökmez; API açılınca yeniden dene, geçer |
| Y10 | Günlük | `grep upload_rejected ~/mactest/yukleme-api.log` | Hiç satır yok. Varsa her satırı rapora aynen kopyala |

* Poster ayrı bir uyarı vermez; Y5 ve Y8'de posteri mutlaka gözle kontrol et (gri kutu değil, videonun ilk karesi).
* Hata çıkarsa ekrandaki metni aynen yaz. Y10 satırındaki `head` alanı: `ff d8 ff` = JPEG geldi, `89 50 4e 47` = PNG,
  metin ya da `5b 6f 62 6a` ("[obj") = uygulama dosyayı değil başka şey gönderiyor, `bytes: 0` = gövde boş.
* Bir dil kontrolü: Y9'u bir kez de Türkçe (`-AppleLanguages "(tr)"`) dene; metin Türkçe olmalı.
* Ekran görüntüleri `docs/review/2026-12-mac-test-yukleme/`: her adımda ikinci hesaptan görünüm, varsa hata ekranı.
  Kişisel bilgi, e-posta ya da kod görünmemeli.

## 4. Sonuç tablosu (rapora kopyala)

| Adım | Platform | Seç | Yükle | Kendi profili | İkinci hesap | Kapat aç | Sonuç | Not |
|---|---|---|---|---|---|---|---|---|
| Y1 JPEG | iOS | | | | | | | |
| Y2 HEIC | iOS | | | | | | | |
| Y3 10 MB+ | iOS | | | | | | | |
| Y4 Kapak | iOS | | | | | | | |
| Y5 Video + poster | iOS | | | | | | | |
| Y6 Fotoğraf | Android | | | | | | | |
| Y7 Kapak | Android | | | | | | | |
| Y8 Video + poster | Android | | | | | | | |
| Y9 Hata metni | iOS | | | | | | | |
| Y10 Ret günlüğü | Sunucu | | | | | | | |

Rapor: `docs/review/2026-12-mac-test-yukleme/REPORT.md`, yalnız rapor ve ekran görüntüleri, dal `fix/profil-foto`'ya push.
Bitince `wrangler dev` ve Metro süreçlerini kapat, `~/hq/BUILD.lock` bırak. Kısa sonucu CEO'ya bir satır: kaç adım
geçti, geçmeyenin hata metni ve günlük satırı.
