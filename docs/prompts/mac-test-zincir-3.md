**YALNIZ MAC MINI. Windows'ta emülatör ya da simülatör ASLA başlatma. Bu kutu Windows'taki bir masaüstü Claude oturumundan çalışır: Mac mini'ye terminalden (SSH) bağlanırsın ve her şeyi orada çalıştırırsın. Mac mini'ye bağlanamazsan DUR, hiçbir şey başlatma ve bunu rapora yaz.** (Kurucu kuralı, 2026-12-07 ve 2026-12-08, kalıcı.)

# Masaüstü kutusu: PromoVote 1.1.0 Mac mini testi, üçüncü tur

Hazırlandı 2026-12-11. Tek başına anlaşılır. Sadece sahip bunun sözünü verince başla (örneğin "zincir testi 3").
Sadece yerel: mağazaya gönderim yok, dağıtım yok, canlı veritabanına yazma yok, hiçbir commit mesajında `[build ...]`
ya da `[play ...]` yok, raporda gizli anahtar yok. **Sahip kendi telefonunda test YAPMAZ.**

İkinci tur (10 Aralık) GEÇMEDİ: `docs/review/2026-12-mac-test-zincir-2/REPORT.md`. Dört bulgu düzeltildi
(kanıt `docs/review/2026-12-mac-test-zincir-2/fix/`). Bu turda **yalnız bu dört kontrol**, mağaza ekran görüntüleri ve
(anahtar hazırsa) yarış haberleri var. Geçen kontroller tekrar edilmez.

## 0. Bağlan ve kod
1. Windows'ta terminal aç, Mac mini'ye SSH ile bağlan (2. turdaki gibi). Şifre yazdırma. Olmazsa dur ve yaz.
2. `cd ~/NewIdea && git fetch origin test/zincir-renk-b && git checkout -B test/zincir-renk-b origin/test/zincir-renk-b`,
   `git log --oneline -1` rapora.
3. Yerel API ve Release derleme 2. turla aynı (`docs/prompts/mac-test-zincir-2.md` bölüm 2 ve 6, yerel D1, `--var CHAINS_ON:1 --var CHAIN_INTRO_ON:1 --var CHAIN_PUSH_ON:1`).
   iOS: iPhone SE (3. nesil) ve Pro Max. Android: Pixel, Android 15.

## 1. Kontroller (GEÇTİ, GEÇMEDİ ya da "doğrulanamadı" ve nedeni)
1. **Tanıtım penceresinde odak (hata 1).** TalkBack açık, uygulamayı silip kur, aç: pencere açılınca odak **başlıkta**
   ("THE CHAIN RACE IS ON", dile göre); TalkBack önce başlığı okur. 5 kez dene (her seferinde yeniden kur). Sonra iki
   düğmeye kaydır: okunur, 2 saniye sonra odak geri başlığa zıplamaz. iOS VoiceOver: SSH'tan açılabiliyorsa aynısı,
   açılamıyorsa "doğrulanamadı".
2. **Zincir sekmelerinde yazı tipi (hata 2).** Uygulama tamamen kapalıyken `promovote://chain` ile soğuk aç: beş alt
   sekmenin (CHAIN, SEATS, BRANCH, RACE, CLIMB) **hepsi aynı** dar yazı tipinde, hiçbirine dokunmadan. 6 dil, Android
   ve iOS birer görüntü. `promovote://z/<kod>` soğuk açılışta başlık da aynı yazı tipinde.
3. **İnternetsiz açılış (hata 3).** Kaşifle giriş yap, Profil'e bir kez gir, uygulamayı tamamen kapat, interneti kes,
   aç: Profil **misafir göstermez**; kart: ad, @kullanıcı, "You are offline", "Try again" ve "Sign out"; üstte zincir
   kartı ve altında "You are offline". İnterneti aç: birkaç saniye içinde (ya da "Try again" ile) normal Profil gelir.
   Sonra: çıkış yap, interneti kes, kapatıp aç: misafir görünür (doğru).
4. **Küçük bulgular (hata 4).**
   * Profil kartı 1 halkayla: "1 live link" (es "1 enlace activo", pt "1 link ativo", de "1 aktives Glied",
     fr "1 lien actif", tr "1 canlı halka"). Zincir ekranında büyük sayının altı da tekil. Koltuklarda 2 tahmini olan
     arkadaş: "1 call to count". 6 dil birer görüntü.
   * Geri bildirim ekranı (6 cevaplı mesajla uzun liste): aşağı kaydır, yazılar saat ve pil satırının altına **girmez**,
     başlık çubuğunun altında kesilir. iOS SE ve Android birer görüntü.
5. **Yarış haberleri (2. tur kontrol 9), yalnız anahtar hazırsa.** Nasıl anlaşılır: Mac mini'de
   `ls apps/mobile/google-services.json` dosya var ya da derleme ortamında `GOOGLE_SERVICES_JSON` dolu ve emülatör
   görüntüsü "Google Play"li; iOS için sahip anahtar kurulumunu bitirdi (`docs/zincir/anahtar-kurulum-rehberi.md`).
   Android Ayarlar'da "Race news" satırı görünüyorsa anahtar hazırdır; görünmüyorsa "ANAHTAR BEKLİYOR" yaz ve geç.
   Hazırsa 2. tur kutusundaki kontrol 9 adımlarını aynen yap.
6. **Not edilir, hata sayılmaz:** iOS simülatöründe ilk kurulumdan sonra kısa siyah açılış (açık modda da var,
   simülatör geçişi); gerçek telefonda bakılamaz.

## 2. Mağaza ekran görüntüleri (yalnız 1 ile 4 GEÇERSE)
iPhone Pro Max simülatör, 6 dil, bu sırayla: Akış, Düello, Keşfet, bir üretici sayfası, Zincir, Yarış. Yalnız uygulama
ekranı, çerçeve yok: `store/assets/1.1.0/<lang>/`. Android için aynı altı ekran Pixel'den: `store/assets/1.1.0/android/<lang>/`.

## 3. Rapor
`docs/review/2026-12-mac-test-zincir-3/REPORT.md`, Türkçe, sade, tire yok: en üstte GEÇTİ ya da GEÇMEDİ, commit,
kontrol tablosu, ekran görüntüleri aynı klasörde. Commit ve push `test/zincir-renk-b` dalına (build işareti yok).
Sonunda yerel API'yi durdur. GEÇTİ ise sahibe tek satır: "Mac testi geçti, geliştirici oturumuna 'build al' yazabilirsin."
