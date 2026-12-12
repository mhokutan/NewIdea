# Mac mini zincir testi, 4. tur: GEÇMEDİ

* **Sonuç:** kutudaki dört kontrol geçti (iOS'ta internet kesme adımı doğrulanamadı).
* **GEÇMEDİ nedeni:** iOS'ta yeni bir gezinme hatası bulundu. Zincir ekranında alt sekmeye dokununca istenen sekmenin bir sonrakisi açılıyor (SEATS yerine BRANCH, RACE yerine CLIMB). Bu yüzden mağaza ekran görüntüleri çekilmedi.

* Test edilen commit: `450fc41` (dal `test/zincir-renk-b`).
* Tarih: 11 Aralık 2026, 08:20 ile 09:40 arası (New York saati).
* Yer: Mac mini (M1), Windows'tan SSH ile. Windows'ta emülatör ya da simülatör açılmadı.
* Cihazlar: iOS iPhone SE (3. nesil) simülatörü, Release. Android Pixel emülatörü, Android 15, Release (arm64).
* Mac mini'de aynı saatlerde başka bir oturumun iPhone 17 simülatörü ve q34 emülatörü açıktı. İkisine de dokunulmadı.

## Kurulum

**Yerel API:**
* `wrangler dev --local`, yerel D1.
* `--var CHAINS_ON:1 --var CHAIN_INTRO_ON:1 --var CHAIN_PUSH_ON:1`.
* Kaşifle girmek için `--var DEV_LOG_OTP:1`: kod yalnız yerel konsola yazılır.

**iOS'ta dokunma yolu: AXe v2.2.0.**
* Resmi GitHub sürümü (`AXe-macOS-v2.2.0-universal.tar.gz`), Homebrew olmadığı için `~/.local/axe` içine açıldı.
* İmzası "Notarized Developer ID". Sahip kurulumu onayladı.
* `axe tap`, `axe swipe`, `axe type --layout us`, `axe settings set --voiceover on` kullanıldı.

**iOS derlemesi:**
* Yerel ad hoc imza (`CODE_SIGN_IDENTITY=-`). Böylece anahtar zinciri çalışıyor: tanıtım bir kez çıkıyor, oturum kalıyor.
* Tanıtımı her denemede yeniden görmek için bu simülatörün anahtar zinciri `simctl keychain reset` ile sıfırlandı. iOS'ta anahtar zinciri uygulama silinince temizlenmiyor.

**Yerel D1 verisi (3. turdan):**
* Fatma Ekibi: fatma, gul (sayıldı) ve hale (2 tahmin).
* fatma için 6 cevaplı geri bildirim.

## Kontroller

| # | Kontrol | Sonuç |
|---|---|---|
| 1 | Tanıtım penceresinde odak | GEÇTİ (Android ve iOS) |
| 2 | İnternet gelince Profil zincir kartı | GEÇTİ (Android); iOS doğrulanamadı |
| 3 | Zincir ekranında sayı yazıları, 6 dil | GEÇTİ (Android ve iOS) |
| 4 | iOS'ta 3. turda bakılamayanlar | GEÇTİ |
| 5 | Yarış haberleri | ANAHTAR BEKLİYOR |
| yeni | iOS zincir sekmelerine dokunma | **GEÇMEDİ** |

### 1. Tanıtım penceresinde odak: GEÇTİ (Android ve iOS)

**Android TalkBack:**
* 5 temiz kurulumun 5'inde de odak başlık ve cümleyi birlikte saran yeşil çerçevede. Açılıştan 40 ve 60 saniye sonra aynı (ekran 1, 2).
* Okunan metin (erişilebilirlik ağacından): "The chain race is on. Invite 5 friends, keep calling and race other chains to 1,000 live members." Önce başlık, sonra cümle.
* 6. kurulumda sekme tuşuyla (`input keyevent 61`, ikinci basışta) odak "START YOUR CHAIN" düğmesine geçti. 2 saniye sonra hâlâ düğmede, yukarı zıplamadı (ekran 3).
* Alt+Sağ ok kısayolu odağı taşımadı.

**iOS VoiceOver (AXe ile açıldı):**
* 5 temiz kurulumun 5'inde de VoiceOver çerçevesi başlık ve cümleyi birlikte sarıyor (ekran 4).
* Sağa kaydırma hareketiyle odak "START YOUR CHAIN" düğmesine geçti, 2 saniye sonra yerinde. Bir daha kaydırınca "Later"a geçti, yine yerinde (ekran 5).

### 2. İnternet gelince Profil zincir kartı: GEÇTİ (Android), iOS doğrulanamadı

**Android (ekran 6), kaşif fatma:**
* **Kapalıyken internetsiz açılış:** kartta "You are offline", hesap kartında "You are offline", "Try again" ve "Sign out". İnternet açıldı, sekme değiştirilmedi: **6 saniye içinde** iki "You are offline" da kalktı, Profil normale döndü.
* **Uygulama açıkken internet kesildi, Profil'de kalındı:** ekranda "You are offline" hiç çıkmadı; ekran yeniden veri istemediği için son iyi hali gösteriyor. İnternet açılınca ilk bakışta (5 saniye) normal.
* **İnternet kesildi, uygulama arka plana alındı, internet açıldı, öne getirildi:** 5 saniye içinde normal.

**iOS:** doğrulanamadı. Simülatör Mac'in ağını kullanıyor; Mac'in internetini kesmek SSH bağlantısını da keser.

### 3. Zincir ekranında sayı yazıları, 6 dil: GEÇTİ (Android ve iOS)

* Yerel zincirde 3 katılan ve 1 sayılan var (kutudaki örnekte 2 katılan; dil bilgisi aynı).
* Satırlar:
  * "3 joined, 1 counted, 1 live through you"
  * "3 se unieron, 1 contado, 1 activo gracias a ti"
  * "3 entraram, 1 contado, 1 ativo por você"
  * "3 beigetreten, 1 gezählt, 1 durch dich aktiv"
  * "3 ont rejoint, 1 compté, 1 actif grâce à toi"
  * "3 katıldı, 1 sayıldı, 1 senin sayende canlı"
* Ekranlar: Android ekran 7, iOS SE ekran 8. Sıra: en, es, pt, de, fr, tr.
* **Not, iOS SE:** es, de ve fr'de satır ikiye bölünüyor ve "SEND AN INVITE" düğmesinin alt yarısı alt sekme çubuğunun arkasında kalıyor (ekran 8). Sayfa kaydırılabiliyorsa sorun değil; denenmedi.

### 4. iOS'ta 3. turda bakılamayanlar: GEÇTİ

* **Soğuk açılış:** giriş yapmış kaşifle `promovote://chain`, 6 dil. Beş alt sekmenin hepsi aynı dar yazı tipinde (ekran 8).
* **Profil kartı tekil, 6 dil (ekran 9):** "1 live link", "1 enlace activo", "1 link ativo", "1 aktives Glied", "1 lien actif", "1 canlı halka".
* **Koltuklar (kaydırarak açıldı):** Hale satırında "1 call to count" (ekran 10).
* **Geri bildirim, 6 cevaplı liste, iPhone SE:** kaydırınca yazılar saat ve pil satırının altına girmiyor, "Feedback" başlık çubuğunun altında kesiliyor (ekran 11).

### 5. Yarış haberleri: ANAHTAR BEKLİYOR

`apps/mobile/google-services.json` yok; derleme günlüğünde "no google-services.json" yazıyor.

## Yeni bulgu: iOS'ta zincir sekmesine dokununca bir sonraki sekme açılıyor

**Ne oluyor (iPhone SE, giriş yapmış kaşif, CHAIN sekmesinden başlayarak):**
* SEATS'e dokununca **BRANCH** açılıyor. 6 dilde aynı (ekran 12).
* RACE'e dokununca **CLIMB** açılıyor.
* CLIMB'den SEATS'e dokununca CHAIN açılıyor.
* CHAIN'e dokunmak doğru çalışıyor (ekran 13, 14).
* Kaydırarak geçiş doğru çalışıyor (ekran 10).

**Aracın hatası değil:**
* AXe'nin dokunduğu nokta SEATS düğmesinin tam ortası (erişilebilirlik ağacındaki çerçeve: x 75 ile 150, y 615 ile 667).
* Ayrı basma ve bırakma ile denendi (`axe touch`), sonuç aynı (ekran 14).
* Aynı yöntemle Profil'de "Saved" sekmesine dokunmak doğru sekmeyi açıyor (ekran 10).
* 3. turda Android'de SEATS'e dokunmak doğru sekmeyi açmıştı.

**Olası sebep (kod okuması, doğrulanmadı):**
* `apps/mobile/src/app/chain.tsx` içinde `go(i)` hem `setCur(i)` hem `scrollTo({ x: i * width, animated: true })` yapıyor.
* Aynı ScrollView'a `contentOffset={{ x: cur * width }}` da veriliyor.
* iOS'ta `cur` değişince `contentOffset` de uygulanıyor ve kaydırmayla birleşip bir sayfa fazla gidiyor olabilir.
* Geriye, ilk sekmeye dönüş sınırda olduğu için doğru görünüyor.

## Olay: iOS derlemesi bir süre canlı API'ye bağlandı

* İlk imzalı iOS derlemesinde `EXPO_PUBLIC_API_URL` verilmedi. Paket canlı adresi (`api.promovote.com`) içeriyordu.
* 09:05 ile 09:08 arası (New York) simülatördeki uygulama canlı API'ye misafir olarak bağlandı. Fark edilince uygulama kapatıldı ve silindi.
* Paket yerel adresle yeniden derlendi; doğrulama: pakette `localhost:8787` var, `api.promovote.com` yok.
* **O 3 dakikada canlıya gitmiş olabilecekler:**
  * Okuma istekleri: akış, flags, me.
  * Anonim sayım satırları: `app_events`, `view_events`; gün ve tarayıcı anahtarı, kişisel bilgi yok.
  * Bir giriş kodu isteği (`fatma@local.test`): canlı API "Email sign in is not open yet" diyerek reddetti, e-posta gitmedi.
* Canlı veritabanına bakılmadı ve hiçbir şey silinmedi. Temizlik gerekiyorsa sahip karar verir.

## Mağaza ekran görüntüleri

Çekilmedi: yeni iOS sekme hatası yüzünden sonuç GEÇMEDİ.

## Ekranlar

1. `01-android-talkback-5-kurulum-40sn.jpg`: 5 temiz kurulum, açılıştan 40 sn sonra TalkBack çerçevesi (başlık ve cümle).
2. `02-android-talkback-5-kurulum-60sn.jpg`: aynı kurulumlar, 60 sn.
3. `03-android-talkback-sekme-tusu-dugme.jpg`: 6. kurulum; başlıkta, sekme tuşu sonrası düğmede, 2 sn sonra yine düğmede.
4. `04-ios-voiceover-5-kurulum.jpg`: iOS VoiceOver, 5 temiz kurulum.
5. `05-ios-voiceover-dugme-later.jpg`: VoiceOver; başlık, düğme, 2 sn sonra düğme, Later.
6. `06-android-internet-gelince-kart.jpg`: internetsiz açılış, internet gelince 6 sn, uygulama içinde kesip açma, arka plan.
7. `07-android-zincir-sayi-yazilari-6-dil.jpg`: Android zincir ekranı, sayı satırı, 6 dil.
8. `08-ios-se-zincir-soguk-sekmeler-6-dil.jpg`: iOS SE zincir soğuk açılış, sayı satırı ve sekmeler, 6 dil.
9. `09-ios-se-profil-kart-6-dil.jpg`: iOS SE Profil kartı, 6 dil.
10. `10-ios-se-saved-dogru-ve-kaydirarak-koltuklar.jpg`: Profil "Saved" dokunuşu doğru; kaydırarak Koltuklar, "1 call to count".
11. `11-ios-se-geri-bildirim-kaydirma.jpg`: iOS SE geri bildirim kaydırma.
12. `12-ios-se-seats-dokununca-branch-6-dil.jpg`: SEATS'e dokununca BRANCH, 6 dil.
13. `13-ios-se-sekme-dokunma-sirasi.jpg`: soldan sağa CHAIN, RACE dokunuşu (CLIMB açıldı), CLIMB, CLIMB'den SEATS dokunuşu (CHAIN açıldı).
14. `14-ios-se-touch-seats-branch.jpg`: ayrı basma ve bırakma ile SEATS (BRANCH açıldı), BRANCH, CHAIN.

## Kapanış

* Yerel API durduruldu, Android emülatörü ve iPhone SE simülatörü kapatıldı.
* AXe `~/.local/axe` içinde kaldı (sonraki turlar için).
