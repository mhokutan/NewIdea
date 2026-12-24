# 1.2.0 kapısı, belge 2: DAVRANIŞ (2026-12-21, düzeltme 2026-12-22, promovote-dev)

Kaynak: canlı `promovote-db`, yalnız SELECT, yalnız toplu sayılar (kişi, e-posta, cihaz kimliği yok). Okuma 2026-12-21 22:10 UTC.
Pencereler: 7 gün = 15 ile 21 Aralık, 30 gün = 22 Kasım ile 21 Aralık (UTC, bugün dahil).
**Hariç:** `is_test` işaretli hesap ve cihazlar, test satırı gönderen her cihaz, @promovote.com hesapları (kurucu üreticiler, inceleme hesabı, ofis), Google Play robotları (@cloudtestlabaccounts.com).
Canlı uygulama 1.1.0 ve 1.1.1; 1.2'nin yeni olayları (platform, sekme, kayıt adımları) henüz canlıda yok, bu yüzden platform ayrımı dolaylı: Android = Play kurulum kaynağı olayı (`install_*`) gönderen cihaz, geri kalanı iOS (ya da kaynağı okunmayan eski Android).

## DÜZELTME (2026-12-22): Android sayıları robotlardı
Aşağıdaki ilk hal Android'i yanlış okudu. Doğrusu (yalnız toplu sayılar):
* **Google Play'in kendi raporu:** 20 Kasım ile 16 Aralık arası toplam **1 kurulum** (21 Kasım), günde 1 ya da 2 aktif cihaz. Bizim saydığımız 32 Android cihazı mağazadan gelmedi.
* **32 cihazın 24'ü** bir Android derlemesi Play'e yüklendikten sonraki 24 saat içinde ilk kez göründü (Play'in otomatik ön denemesi). Kalan 8'i (18 ve 21 Aralık) ikişer üçer, dakikalar içinde geldi ve 12 saniyeden kısa kaldı; kişi olduklarına dair iz yok, robot oldukları da kanıtlı değil.
* **10 Google hesabının 9'u** aynı yüklemelerden 29 ile 96 dakika sonra açıldı. Kalan 1 hesap, Play'deki tek kurulumla aynı gün (21 Kasım): büyük olasılıkla tek gerçek Android kullanıcısı. Profil açmamış.

| Adım (30 gün) | Eski Android | Yükleme penceresi dışı Android (8) | iOS (değişmedi) |
|---|---|---|---|
| Uygulamayı açtı | 30 | 8 | 15 |
| Günün seçkisini gördü | 29 | 6 | 15 |
| İlk tahmin (misafir) | 1 | 0 | 2 |
| Giriş ekranı | 6 | 0 | 12 |
| Girişi bitirdi | 3 | 0 | 4 |
| Profili bitirdi | 0 | 0 | 2 |

**Hangi sonuç değişti:**
1. "Android'de giriş yapanların 0'ı profil açıyor": **GEÇERSİZ.** Üç girişin üçü de robot penceresinde.
2. "Android'de seçkiyi gören 29 kişiden 1'i tahmin yaptı": **GEÇERSİZ.** O tek tahmin de robot penceresinde.
3. "Yarış penceresi Android'de 12 kişiyi durdurdu": **GEÇERSİZ** (kişi sayısı bilinmiyor). Düzeltmenin kendisi yine doğru.
4. "Android cihazı ikinci gün dönmüyor": **GEÇERSİZ.**
5. Android'in gerçek sorunu huni değil, **indirme yok**: bilinen gerçek kurulum 1.
**Değişmeyen:** iOS sütunu, "hiçbir tahmin puanlanmadı" bulgusu, gerçek zincir daveti 0. iOS'ta da Apple inceleme cihazları olabilir; ayırt edilemiyor, sayılar küçük.
**Başarı ölçütü:** "Android'de giriş yapanların en az yarısı" ölçütü ancak en az 10 gerçek girişten sonra okunur. Yayın günlerinin ilk 24 saati Android'de sayılmaz.

### Robotları ayırma kuralı (1.2.1 önerisi, dar)
* Tercih edilen: uygulama, Android'in Google Test Lab işaretini (`firebase.test.lab` sistem ayarı) okuyup kendini test cihazı diye bildirir. Gerçek kullanıcıda bu işaret yoktur, VPN etkilemez. Küçük yerel kod ister, telefonda denenmeli.
* Yedek: sunucu yalnız iki koşul BİRLİKTE tutunca işaretler: son Play yüklemesinden sonraki 24 saat VE Google ağı. Tek koşul yetmez; yalnız biri tutuyorsa sayılır.

## 1. Kayıt (hesap açma)
| | Toplam | 30 gün | 7 gün | Profilini bitiren (toplam / 30 g / 7 g) |
|---|---|---|---|---|
| Apple ile giriş (iOS) | 7 | 3 | 1 | 5 / 2 / 0 |
| Google ile giriş (çoğu Android) | 10 | 3 | 0 | **0 / 0 / 0** |
Gerçek profil toplamı 5. Son profil 1 Aralık'ta açılmış: 20 gündür yeni gerçek profil yok.

## 2. Aktif (uygulamayı açan cihaz ve hesap)
| | 30 gün | 7 gün | 2+ farklı günde gelen (30 g / 7 g) |
|---|---|---|---|
| Android cihaz | 32 | 8 | **0 / 0** |
| iOS cihaz (ve eski Android) | 13 | 3 | 1 / 0 |
| Girişli hesap | 3 | 1 | 1 / 1 |
Not: Android'deki 32 cihazın bir kısmı büyük olasılıkla Google Play ön lansman robotu (mağaza paketini gerçek cihazda çalıştırır; uygulama ayıramaz). İkinci gün dönen Android cihazı yok.

## 3. Oy (çağrı, "Will blow up / Not for me")
* Gerçek kaşiflerin çağrısı: toplam **4** (3 kişi), 30 günde 3 (2 kişi), **7 günde 0**. Son gerçek çağrı 1 Aralık.
* Misafir çağrısı (telefonda tutulan, girişsiz): ilk misafir çağrısı 30 günde 3 cihaz (Android 1, iOS 2), 7 günde 1.
* Tüm veritabanında çağrı 22 (gerçek + iç + test): 14 bekliyor, 8 boşa düştü (void).

### "Hiç çağrı puanlanmadı" bulgusu: HÂLÂ ÖYLE. 1.2.0 ÇÖZMÜYOR.
* Puanlanan çağrı **0** (score_delta hiç 0'dan farklı değil). Sonuçlanan 8 çağrının hepsi `void`.
* Neden (kod, `services/api/src/index.js` resolveCalls): bir çağrı ancak aynı tanıtıma **sonradan en az 5 çağrı** (son 7 günde 50'den az kaşif varken; sonra 10) gelirse doğru/yanlış olur; 21 gün içinde gelmezse `void`. Canlıda bir tanıtımın aldığı en fazla çağrı **3**. Bu hacimde hiçbir çağrı puan alamaz.
* 1.2.0'daki PV-3 ("senden sonra N kaşif") yalnız sayıyı gösterir; eşiği değiştirmez. Puan, seviye, seri ve "Called it" bu yüzden gerçek kullanıcıda hiç çalışmadı.
* **Karar gerekiyor (ürün, CEO ve sahip):** (a) beta eşiğini 5'ten 2 ya da 3'e indirmek (küçük kalabalıkta sonuç gürültülü olur), (b) Today's Drop'u herkese aynı 7 tanıtımla vererek çağrıları aynı tanıtımlarda toplamak (kod: drop zaten 21'lik havuzdan seçiyor, kişi başı farklı olabilir), (c) sonucu kalabalık yerine gerçek bir ölçüye bağlamak (mağaza sıralaması gibi, daha büyük iş). Öneri: (a) + (b) birlikte, yalnız API değişikliği, uygulama derlemesi gerekmez. Ayrı iş, 1.2.0 derlemesini bekletmez.

## 4. Zincir daveti
* Gerçek kişilerin gönderdiği davet **0**, kabul **0**. Gerçek zincir 1 (tek üyeli). Tüm veritabanında davet 1 (iç hesap), kullanılmamış.
* Tanıtım penceresi ("zincir yarışı") 30 günde 17 cihazda görüldü (Android 12, iOS 5), "başla"ya basan 3 (hepsi iOS), zincir kuran 1.
* Android'de pencereyi gören 12 cihazın hiçbiri çağrı yapmamıştı: 1.1.1'de pencere ilk açılışta çıkıyor (1.1.2/1.2.0'da düzeltildi: 3. çağrı ya da 2. oturumdan sonra).

## 5. En çok nerede bırakılıyor (30 gün, cihaz sayısı)
| Adım | Android | iOS (ve eski) |
|---|---|---|
| Uygulamayı açtı | 30 | 15 |
| Today's Drop'u gördü | 29 | 15 |
| İlk çağrısını yaptı (misafir) | **1** | 2 |
| Drop'u bitirdi (7/7) | 0 | 2 |
| Giriş ekranını gördü | 6 | 12 |
| Girişi bitirdi | 3 | 4 |
| Profili bitirdi | **0** | 2 |
| Girişli ilk çağrı | 0 | 2 |
(iOS sütununda bir kişi hem cihaz hem hesap olarak sayılabilir; sayılar küçük, yön için okunmalı.)

**En büyük iki kopuş:**
1. **Drop'u gördü → ilk çağrı** (Android 29'dan 1, iOS 15'ten 2). Kişiler videoyu görüyor ama çağrı çubuğuna basmıyor. 1.2.0'daki yeni akış görünümü ve tahmin bileti bunu hedefliyor; etkisi 1.2 yayınından sonra `call`/`guest_first_call` ile ölçülür.
2. **Android'de giriş → profil** (3 girişin 0'ı). 2026-12-16 bulgusu sürüyor. 1.2.0'daki kullanıcı adı kontrolü düzeltmesi, ağ hatasında "Tekrar dene" ve yeni kayıt adımı olayları (`onb_step_*`, `onb_fail`) bunun için; hangi adımda durdukları 1.2 ile ilk kez görünecek.

## 6. 1.2.0 sonrası ölçüm planı (yayından 7 gün sonra aynı sorgular)
* Platform ayrımı artık doğrudan (`platform_ios`, `platform_android`).
* Kayıt adımları: onb_view → onb_step_basics → onb_step_interests → onb_submit → onboarding_done, onb_fail.
* Davet: invite_view, chain_invite_share, invite_accept.
* Başarı ölçütü önerisi: Android'de giriş yapanların en az yarısı profili bitirir; Drop'u görenlerin en az %20'si ilk çağrıyı yapar.
