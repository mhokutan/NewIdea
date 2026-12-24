# Masaüstü kutusu: PromoVote 1.3.0 son tur (promovote-dev, 2026-12-23)

Amaç: `docs/release/1.3.0/TAM-HAZIR.md` içindeki açık satırları kapatmak. **Mağaza derlemesi, yükleme, canlı sunucu, canlı veri YOK.** Commit mesajında derleme işareti yok.
**Uygulama: 410e1ce3** (feat/1.3.0, kapsam donduruldu). 5b9c2290 turunun satır dökümü bulunamadığı için bütün satırlar yeniden koşulur.
**Android turu 787cd71a'da geçti** (2026-12-24, Mac): güncelleme, e-posta girişi, yükleme, 6 dil. Android'de yalnız K3 yeniden koşulur; iOS'un tamamı DENENMEDİ.
**Ad:** PromoVote, değişmez. **Sıra:** önce Android, sonra iOS. Her platformda bölüm 2 ile 5 (sahip gerekmez), sonra 6 mağaza çekimi, en son 7 (sahip elle girer). Şifre, kod, e-posta ve anahtar rapora yazılmaz. Ücret isteyen adımda DUR.

## 1. Kurulum
```
git fetch origin && git checkout --detach 410e1ce3
cd services/api && npm ci
npx wrangler d1 migrations apply promovote-db --local
npx wrangler dev --local --port 8788 --var DEV_LOG_OTP:1 --var API_URL:http://localhost:8788 --var CHAINS_ON:1 --var CHAIN_SEASON_START:2026-12-14 --var BETTER_AUTH_SECRET:yerel-deneme-anahtari-0123456789abcdef --var ADMIN_API_TOKEN:yerel-deneme-yonetici-0123456789ab
```
`API_URL` ŞART: geçen turda profil resimleri bu yüzden boş göründü. Android'de `adb reverse tcp:8788 tcp:8788` yaz, adres iki telefonda da `http://localhost:8788` olur. E-posta kodu sunucu penceresinde "OTP for" satırında yazar.

Uygulama ortamı (iki telefon için aynı; Google kimlikleri `apps/mobile/eas.json` içindeki `production` bölümünden):
```
export EXPO_PUBLIC_TEST_DEVICE=1 EXPO_PUBLIC_EMAIL_LOGIN=1 EXPO_PUBLIC_API_URL=http://localhost:8788
export EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=... EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=... GOOGLE_IOS_URL_SCHEME=...
```

## 2. iOS derlemesi (Xcode 27.1)
1. `cd apps/mobile && npm ci && npx expo prebuild -p ios --clean`
2. Simülatör: `npx expo run:ios --configuration Release --device "iPhone 17e"`
3. Gerçek telefon kodu da derleniyor mu (imzasız, yükleme yok): `xcodebuild -workspace ios/*.xcworkspace -scheme PromoVote -configuration Release -sdk iphoneos -destination generic/platform=iOS CODE_SIGNING_ALLOWED=NO build`. Şema adı farklıysa `xcodebuild -list` ile bak.
4. Rapora: Xcode sürümü, uyarı değil yalnız hata satırları.

## 3. Giriş (sahip gerekmez, örnek e-posta)
| # | Ne | Beklenen | iOS | Android |
|---|---|---|---|---|
| G1 | E-posta ve sunucu penceresindeki kodla giriş, kaşif kaydı | Profil açılır | | |
| G2 | Uygulamayı kapat, aç | Giriş durur | | |
| G3 | Çıkış, başka e-postayla giriş | Önceki hesabın adı, tahmini görünmez | | |
| G4 | Google düğmesi, vazgeç | Hata yazısı kalmaz, düğme yeniden çalışır | | |

## 4. Resim ve tanıtım yükleme (üretici hesabıyla)
Örnek dosyalar: bir dik ve bir yatay fotoğraf (JPEG), bir HEIC, 12 saniyelik dik H.264 video. iOS: `xcrun simctl addmedia booted <dosya>`. Android: `adb push <dosya> /sdcard/Pictures/`.
| # | Ne | Beklenen |
|---|---|---|
| R1 | Logo: dik fotoğraf | Ezilmeden kare; Profil'de ve üretici sayfasında GÖRÜNÜR |
| R2 | Kapak: yatay fotoğraf | 3'e 1, ezilmeden; aynı iki yerde görünür |
| R3 | HEIC fotoğraf | Yüklenir |
| R4 | Fotoğraf seçici açılırken vazgeç, hemen yeniden aç; 10 kez | Düğme kilitlenmez |
| R5 | Yazı değiştir, fotoğraf yükle, Kaydet | Yazı da kalır |
| R6 | Sunucuyu durdur, fotoğraf yükle | En geç 20 saniyede anlaşılır yazı; sunucu açılınca yeniden olur |
| R7 | Tanıtım: 12 saniyelik video, başlık, haklar kutusu, Gönder | "İncelemeye gönderildi"; **"kapak resmi yapılamadı" yazısı ÇIKMAZ** |
| R8 | Onayla (aşağıdaki komut), üretici sayfasını aç | Tanıtım resmiyle görünür, video oynar |
| R9 | Tanıtımı olmayan üreticinin herkese açık sayfası | "Tanıtım yükle" düğmesini anlatır, e-posta adresi yazmaz |

R8 (kimlik: `npx wrangler d1 execute promovote-db --local --command "select id from promos where status = 'in_review'"`):
`curl -X POST localhost:8788/v1/admin/review/<KIMLIK> -H 'X-Admin-Token: yerel-deneme-yonetici-0123456789ab' -H 'content-type: application/json' -d '{"action":"approve"}'`

## 5. Kalan satırlar
| # | Ne | Beklenen |
|---|---|---|
| K1 | iPhone Duo: 4. tanıtımdayken üst başlığa dokun | 4. tanıtımda kalır |
| K2 | iPhone Duo açık: "..." menüsü; kapalı ekran yan | Kesik ve üst üste yazı yok |
| K3 | Bildirim izni telefon ayarından kapalı: Ayarlar, "Günlük hatırlatmayı aç"; aynı şey drop sonu kartındaki "hatırlat" düğmesinde | "Bildirimler kapalı" yazısı ve "Telefon ayarlarını aç" düğmesi; düğme uygulamanın ayar sayfasını açar. İzin açılıp yeniden denenince "Tamam. Saat 18:00..." yazısı çıkar. İki platform, 6 dil |
| K4 | Saati 17:59 yap, bekle | 18:00 bildirimi bir kez gelir, dokununca akış açılır |
| K5 | Akış ve düelloda ses düğmesi | Ses gelir, öteki ekrana geçince susar |
| K6 | Önce 1.1.1 (commit 8243c12, aynı ortam) kur, giriş yap, 2 tahmin, 1 kayıt; üstüne yeni ucu kur | Giriş, tahmin, kayıt durur. 1.1.1 Xcode 27 ile derlenmezse iOS "DENENMEDİ" |
| K7 | Android'de 6 dil, yazı boyu 1.0 ve 1.15: akış, düello, Keşfet, Zincir, Profil, ayarlar | Kesik kelime yok |
| K10 | Sonuç kartı (Profil, sonuç penceresi) ve akışta tahminden sonra çıkan kart, 6 dil | Düz, yuvarlak köşeli; çentik, yırtık kenar, eğiklik yok; yazı kesilmez. Giriş ve hesap türünde yıldız simgesi |
| K12 | Yalnız Google Play'den kurulumla, Android: davet sayfasındaki mağaza bağlantısından kur (site güncellemesi yayına girdikten sonra), aç | Davet ekranı ilk açılışta kendiliğinden gelir; uygulama kapanıp açılınca tekrar gelmez |
| K11 | Portekizce ve Almanca, 320 genişlik ve yazı 1.15: Profil, akış, Zincir, üretici profili | "Previsões" ve "Vorhersagen" kesilmez, ikiye bölünmez; "palpite" ve "Tipp" hiçbir yerde yok |

## 6. Mağaza çekimi: önce Android, iOS simülatör açılınca
1. Kaşif hesabı aç, adı "Nova". `services/api/scripts/test-seeds/store-shots.sql` içinde TESTHANDLE yerine kullanıcı adını yaz, sonra `npx wrangler d1 execute promovote-db --local --file scripts/test-seeds/store-shots.sql`. Verdiği: 180 puan, 11 doğru, 16 sonuç, %69, 4 bekleyen; Dovelet gizli.
2. Beş ekran, bu sırayla: `01-akis`, `02-bilet` (Profil'de sarı "+30" sonuç kartı), `03-duello` ("Bu patlar" düğmeleri görünür), `04-profil` (puan, seviye; "Nakit değeri yok" satırı görünür), `05-zincir` (Zincir, Davetler: zinciri uygulamada kur, adı nötr olsun).
3. Altı dil (en, tr, es, de, fr, pt), iPhone 6,9 inç simülatörü 1320x2868 ve Android 1344x2992. Saat 9:41, pil dolu, klavye ve hata yok.
4. Yer: newidea, yeni dal `store/1.3.0-ekran`, `store/assets/1.3.0/<ios ya da android>/<dil>/<ad>.png`. Birleştirme ve sonradan boyama yok. **Dovelet hiçbir resimde görünmez**; gerçek kişi, e-posta ve kod da.
5. Bölüm 5'te görünüşü etkileyen bir hata çıkarsa çekime başlama, önce yaz.

## 7. En son: gerçek Google ve Apple girişi (sahip elle girer)
| # | Ne | Beklenen | iOS | Android |
|---|---|---|---|---|
| G5 | Google ile giriş. **Hesabı cihaza sahip kendisi ekler** | Kayıt adımları açılır | | |
| G6 | Apple ile giriş (yalnız iOS). **Hesabı sahip kendisi girer** | Kayıt adımları açılır, ad önceden dolu | | yok |

G5 ve G6 yerel sunucuya gider, canlıda hesap açılmaz. Sahip yanında değilse "DENENMEDİ" yaz, başka hesap kullanma. Android'de "DEVELOPER_ERROR" ya da kod 10 çıkarsa bu bilgisayarın imzası Google'da kayıtlı değildir: "DENENMEDİ (imza)" yaz. Mağaza imzasıyla kesin sonuç kapalı testte alınır.

## 8. Rapor
Her satır için **geçti, kaldı ya da DENENMEDİ**, iOS ve Android ayrı. Kalan için ekran görüntüsü ve adımlar. Kodu masaüstü değiştirmez. Tek mesaj CEO'ya.
