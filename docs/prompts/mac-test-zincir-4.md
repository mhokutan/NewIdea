**YALNIZ MAC MINI. Windows'ta emülatör ya da simülatör ASLA başlatma. Bu kutu Windows'taki bir masaüstü Claude oturumundan çalışır: Mac mini'ye terminalden (SSH) bağlanırsın ve her şeyi orada çalıştırırsın. Mac mini'ye bağlanamazsan DUR, hiçbir şey başlatma ve bunu rapora yaz.** (Kurucu kuralı, 2026-12-07 ve 2026-12-08, kalıcı.)

# Masaüstü kutusu: PromoVote 1.1.0 Mac mini testi, dördüncü tur

Hazırlandı 2026-12-11. Tek başına anlaşılır. Sadece sahip bunun sözünü verince başla (örneğin "zincir testi 4").
Sadece yerel: mağazaya gönderim yok, dağıtım yok, canlı veritabanına yazma yok, hiçbir commit mesajında `[build ...]`
ya da `[play ...]` yok, raporda gizli anahtar yok. **Sahip kendi telefonunda test YAPMAZ.**

Üçüncü tur (10 Aralık) GEÇMEDİ: `docs/review/2026-12-mac-test-zincir-3/REPORT.md`. Bulgular düzeltildi
(kanıt `docs/review/2026-12-mac-test-zincir-3/fix/`). Bu turda **yalnız aşağıdakiler** var. 3. turda geçenler
(Android yazı tipi, Android küçük bulgular) tekrar edilmez.

## 0. Bağlan ve kod
1. Windows'ta terminal aç, Mac mini'ye SSH ile bağlan (önceki turlardaki gibi). Şifre yazdırma. Olmazsa dur ve yaz.
2. `cd ~/NewIdea && git fetch origin test/zincir-renk-b && git checkout -B test/zincir-renk-b origin/test/zincir-renk-b`,
   `git log --oneline -1` rapora.
3. Yerel API ve Release derleme 2. turla aynı (`docs/prompts/mac-test-zincir-2.md` bölüm 2 ve 6, yerel D1, `--var CHAINS_ON:1 --var CHAIN_INTRO_ON:1 --var CHAIN_PUSH_ON:1`).
   iOS: iPhone SE (3. nesil) ve Pro Max. Android: Pixel, Android 15.
4. **iOS'ta dokunma ve kaydırma lazım.** 3. turda SSH'tan simülatöre dokunulamadığı için iOS kontrolleri yapılamadı.
   Bu turda bir yol kur ve rapora yaz, örneğin: `xcrun simctl io booted` yerine Xcode'un UI test çalıştırıcısı,
   `idb` (`idb ui tap`, `idb ui swipe`) ya da Mac mini'de açık bir ekran paylaşımı. Hiçbiri olmazsa iOS satırlarına
   "doğrulanamadı" ve nedenini yaz.
5. iOS imzasız derlemede tanıtım her açılışta çıkar (3. tur notu, anahtar zinciri). Kontrol 3 ve 4 için önce
   tanıtımı "Later" ile kapat ya da API'yi `CHAIN_INTRO_ON` olmadan aç.

## 1. Kontroller (GEÇTİ, GEÇMEDİ ya da "doğrulanamadı" ve nedeni)
1. **Tanıtım penceresinde odak (3. turda GEÇMEDİ).** TalkBack açık, uygulamayı silip kur, aç. Pencere açılınca
   TalkBack **önce başlığı** okur ("The chain race is on", dile göre), hemen ardından cümleyi; başlık ve cümle artık tek
   parça, yeşil çerçeve ikisini birden sarar. 5 kez dene (her seferinde yeniden kur). Sonra düğmeye geç: düğme okunur,
   2 saniye sonra odak geri yukarı zıplamaz. Kaydırma için `adb shell input swipe` TalkBack'e ulaşmadı; bunun yerine
   `adb shell input keyevent KEYCODE_TAB` ya da TalkBack'in klavye kısayolu (Alt+Sağ ok) dene; olmazsa "doğrulanamadı".
   iOS VoiceOver: açılabiliyorsa aynısı, açılamıyorsa "doğrulanamadı".
2. **İnternet gelince Profil zincir kartı (3. turda GEÇMEDİ).** Android: kaşifle giriş yap, Profil'e bir kez gir,
   uygulamayı kapat, interneti kes, aç: üstte zincir kartı ve altında "You are offline". İnterneti aç ve **sekme
   değiştirmeden** bekle: en geç 15 saniyede kartın altındaki "You are offline" kalkar, hesap kartı da normale döner.
   Bir de: uygulama açıkken interneti kes, Profil'de kal, interneti aç: yine 15 saniye içinde düzelir. Bir de: interneti
   kes, uygulamayı arka plana al, interneti aç, uygulamayı öne getir: birkaç saniyede düzelir. iOS'ta aynısı (dokunma
   yolu varsa).
3. **Zincir ekranında sayı yazıları, 6 dil (3. turda ekran 05'te görüldü).** Büyük sayının altındaki satır, 2 katılan
   ve 1 sayılanla: "2 se unieron, 1 contado" (es), "2 entraram, 1 contado" (pt), "2 ont rejoint, 1 compté" (fr),
   "2 joined", "2 beigetreten", "2 katıldı". 6 dil, Android ve iOS birer görüntü.
4. **iOS'ta 3. turda bakılamayanlar.**
   * `promovote://chain` soğuk açılış, giriş yapmış kaşifle: beş alt sekmenin hepsi aynı dar yazı tipinde (6 dil).
   * Profil kartı 1 halkayla tekil ("1 live link" ve diğer 5 dil), Koltuklarda "1 call to count".
   * Geri bildirim ekranı uzun listeyle: kaydırınca yazılar saat ve pil satırının altına girmez (iPhone SE).
5. **Yarış haberleri, yalnız anahtar hazırsa.** `ls apps/mobile/google-services.json` dosya yoksa ve Android Ayarlar'da
   "Race news" satırı görünmüyorsa "ANAHTAR BEKLİYOR" yaz ve geç. Hazırsa 2. tur kutusundaki kontrol 9 adımlarını yap.

## 2. Mağaza ekran görüntüleri (yalnız 1 ile 4 GEÇERSE)
iPhone Pro Max simülatör, 6 dil, bu sırayla: Akış, Düello, Keşfet, bir üretici sayfası, Zincir, Yarış. Yalnız uygulama
ekranı, çerçeve yok: `store/assets/1.1.0/<lang>/`. Android için aynı altı ekran Pixel'den: `store/assets/1.1.0/android/<lang>/`.

## 3. Rapor
`docs/review/2026-12-mac-test-zincir-4/REPORT.md`, Türkçe, sade, tire yok: en üstte GEÇTİ ya da GEÇMEDİ, commit,
kontrol tablosu, ekran görüntüleri aynı klasörde. Commit ve push `test/zincir-renk-b` dalına (build işareti yok).
Sonunda yerel API'yi durdur, simülatör ve emülatörü kapat. GEÇTİ ise sahibe tek satır: "Mac testi geçti, geliştirici
oturumuna 'build al' yazabilirsin."
