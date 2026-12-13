# Mac mini zincir testi, 5. tur (tam tarama): GEÇMEDİ

* **Sonuç:** zincir ekranı, sekmeler, tanıtım, davet ve uygulamanın geri kalanı 4 cihazda büyük ölçüde geçti. 4. turun iki bulgusu düzeldi.
* **GEÇMEDİ nedenleri:**
  * Küçük ekranlarda klavye açılınca giriş alanı ya da gönder düğmesi klavyenin arkasında kalıyor. Bu iPhone SE ve Android küçük emülatörde oluyor, üç ekranda: giriş, zincir adı ve geri bildirim.
  * Dal ağacında boşluğa dokununca seçim "sen"e dönmüyor.
* Kural gereği build alınmaz. Mağaza ekran görüntüleri çekilmedi.

* Test edilen commit: `643b2eb` (dal `test/zincir-renk-b`).
* Tarih: 11 Aralık 2026, 10:25 ile 14:10 arası (New York saati).
* Yer: Mac mini (M1), Windows'tan SSH ile. Windows'ta emülatör ya da simülatör açılmadı. Başka oturumun açık iPhone 17, iPhone 17e ve q34 cihazlarına dokunulmadı.

**Cihazlar:**
* iPhone SE (3. nesil) simülatörü.
* iPhone 18 Pro Max simülatörü (Mac'teki en büyük iPhone).
* Android küçük emülatör `small_phone` (360 x 640 dp, Android 15).
* Android büyük emülatör Pixel 9 Pro XL (Android 15).
* Hepsi Release derlemesi.

**Araçlar:** AXe v2.2.0 (4. turdan, `~/.local/axe`), adb 37.0.1, uiautomator.

## Kurulum ve canlıya bağlanmama kontrolü

* **Derleme yalnız betikle yapıldı.** 4. turun betiğine iOS yerel ad hoc imza ayarı eklendi. Betiğin sonunda paket kontrolü var:
  * iOS `main.jsbundle`: `localhost:8787` 1, `api.promovote.com` **0**.
  * Android `index.android.bundle`: `10.0.2.2:8787` 1, `api.promovote.com` **0**.
* Uygulama ancak bu kontrolden sonra açıldı. Canlı API'ye hiçbir istek gitmedi.
* **Yerel API:** `wrangler dev --local`, yerel D1. `CHAINS_ON`, `CHAIN_INTRO_ON`, `CHAIN_PUSH_ON` ve `DEV_LOG_OTP` açık; giriş kodu yalnız yerel konsoldan okundu.
* **Hesaplar (hepsi yerel):**
  * Kaşif fatma: Fatma Ekibi, 3 katılan.
  * Zinciri olmayan kaşif için yeni yerel hesap açıldı: ayse@local.test (@aysefive).
  * Misafir: uygulama silinip temiz kurularak.
* **Dil yolu:** iOS'ta `simctl launch -AppleLanguages (xx)`; soğuk bağlantı açılışında uygulamanın `AppleLanguages` ayarı. Android'de `cmd locale set-app-locales`. Arayüz her dilde doğru dile geçti.
* **Açık sayfa ölçümü:**
  * iOS'ta takım adının yatay konumundan (her sayfa bir ekran genişliği).
  * Android'de sayfa başlığından ve sekmenin `selected` durumundan. İkisinin aynı olması aranıyor.
* **Bağlantılar:** "Race rules" ve "Terms of Use" genel web sitesinde (`promovote.com`) yalnız okuma için açıldı. Veri yazılmadı.

## Sonuç tablosu

| Bölüm | iOS SE en | es | tr | pt | de | fr | iOS Pro Max en | de | And. küçük en | tr | de | And. büyük en | de |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Z1 Zincir açılış | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ |
| Z2 Davet düğmesi tam | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ |
| Z3 Dokunma matrisi (10 dokunuş) | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ |
| Z4 Hızlı çift dokunuş | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ |
| Z5 Z6 Kaydırma | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ (not 1) | GEÇTİ | GEÇTİ (not 1) | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ |
| Z7 ile Z13 Sekme içi | GEÇMEDİ (Z8) | GEÇMEDİ (Z8) | GEÇMEDİ (Z8) | GEÇMEDİ (Z8) | GEÇMEDİ (Z8) | GEÇMEDİ (Z8) | yapılmadı | yapılmadı | GEÇTİ (Z7, Z9, geri) | GEÇTİ (Z7, Z9) | GEÇTİ (Z7, Z9) | GEÇTİ (Z7, Z9) | yapılmadı |
| D Zincir başlat ve davet | GEÇMEDİ (D2) | GEÇMEDİ (D2) | GEÇMEDİ (D2) | GEÇMEDİ (D2) | GEÇMEDİ (D2) | GEÇMEDİ (D2) | yapılmadı | yapılmadı | GEÇMEDİ (D2) | GEÇMEDİ (D2) | GEÇMEDİ (D2) | D4 GEÇTİ | D4 GEÇTİ |
| T Tanıtım | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | GEÇTİ | yapılmadı | yapılmadı | GEÇTİ | GEÇTİ | GEÇTİ | yapılmadı | yapılmadı |
| A1 ile A17 (dilde yapıldıysa) | GEÇMEDİ (A14, A15) | yapılmadı | GEÇTİ (*) | yapılmadı | GEÇTİ (*) | yapılmadı | GEÇTİ | GEÇTİ | GEÇMEDİ (A14, A15) | GEÇTİ (*) | GEÇTİ (*) | GEÇMEDİ (A15, yarım) | GEÇTİ (*) |
| K Koyu mod | GEÇTİ | yapılmadı | yapılmadı | yapılmadı | yapılmadı | yapılmadı | GEÇTİ | yapılmadı | GEÇTİ | yapılmadı | yapılmadı | yapılmadı | yapılmadı |

**(\*) Klavye adımları:** klavye ile ilgili A13, A14 ve A15 her cihazda yalnız en dilinde denendi. Klavyenin düğmeyi örtmesi dilden bağımsız bir yerleşim sorunu, bu yüzden tr ve de sütunları onlarsız. Diğer dillerde A1, A2, A3, A5, A7, A8, A9, A11 ve A17 yapıldı.

**Not 1:** Pro Max en ve Android küçük en'de 24 kaydırmanın 1'i sayfayı değiştirmedi. Sayfa ile sekme çubuğu yine aynıydı, yanlış sekme açılmadı. Tekrar denemede (3 tur, 24 kaydırma) bir kez daha oldu. Araç kaynaklı olabilir; elle denemek gerekirse geliştirici oturumu karar verir.

**Yalnız cihazda görülebilenler (kutu bölüm 1):**
* (a) dokunulan sekme: GEÇTİ.
* (b) kaydırmada sekme çubuğu: GEÇTİ.
* (c) en alttaki düğme: zincirde GEÇTİ.
* (d) üst yazılar saat satırının altında: GEÇTİ.
* (e) klavye: **GEÇMEDİ** (küçük ekranlar).
* (f) paylaşım penceresi: GEÇTİ.
* (g) bağlantıyla soğuk açılış: GEÇTİ.
* (h) açık ve koyu: GEÇTİ.
* (i) Android geri tuşu ve iOS geri: GEÇTİ (notlar aşağıda).
* (j) ekran okuyucu: bu turda tekrar edilmedi, 4. turda iki platformda geçti.

## GEÇMEDİ satırları

### 1. Küçük ekranda klavye giriş alanını ya da gönder düğmesini örtüyor

**Giriş penceresi, e-posta ile giriş (A15):**
* **iPhone SE, en:** e-posta alanı görünüyor, "Send code" yalnız üst kenarıyla görünüyor; kod adımında "Sign in" de öyle. Klavyedeki Return kodu göndermiyor, pencere kaydırılamıyor, boşluğa dokunmak klavyeyi kapatmıyor. Giriş ancak düğmenin görünen ince kenarına (y 394) dokunarak yapılabildi. Ekran 12.
* **Android küçük, en:** klavye açılınca e-posta alanı ve "Send code" tamamen klavyenin arkasında. Klavyedeki onay tuşu göndermiyor; ancak geri tuşuyla klavye kapatılınca düğmeye ulaşılıyor. Ekran 35.
* **Android büyük, en:** alan görünüyor, "Send code" yarısı klavyenin öneri çubuğunun altında. Ekran 40.
* **Pro Max:** alan ve düğme klavyenin üstünde, sorun yok. Ekran 27.

**Zincir adı, zinciri olmayan kaşif (D2):**
* **iPhone SE, 6 dilde de:** ada dokununca klavye açılıyor; "Zincir adı" alanı ve "Start a chain" düğmesi tamamen klavyenin arkasında kalıyor, yazılan ad görünmüyor. Ekran 7.
* **Android küçük (en, tr, de):** aynı. Ekran 32.
* Kod: `apps/mobile/src/app/chain.tsx` zincir başlatma görünümünde klavyeden kaçınma yok; `sign-in.tsx` iOS'ta `KeyboardAvoidingView` kullanıyor ama küçük ekranda yetmiyor, Android'de `behavior` tanımsız.

**Geri bildirim (A14):**
* **iPhone SE ve Android küçük, en:** mesaj alanı görünüyor, "Send" klavyenin arkasında. Return yeni satır ekliyor.
* SE'de "Send"e dokunmaya çalışmak klavyede "G" harfine bastı.
* Klavye boşluğa dokunarak ya da geri tuşuyla kapatılınca gönderiliyor (yerel API'de `POST /v1/feedback 201`). Ekran 20 ve 35.

**Beklenen:** klavye açıkken alan ve düğme görünür kalır ya da sayfa kaydırılınca görünür olur.

### 2. Dal ağacında boşluğa dokunmak "sen"e dönmüyor (Z8)

* **Cihaz ve diller:** iPhone SE, 6 dil.
* **Doğru çalışanlar:**
  * Gul'a (25,172) dokununca alt satır "GUL, last call today" oluyor.
  * Hale'ye (304,172) dokununca "HALE, joined, counts after 3 calls on 2 days" oluyor.
* **Hata:** boşluğa dokununca (60,420), (300,420) ya da (187,200) alt satır Hale'de kalıyor.
* **Bugünkü tek yol:** alttaki "You" düğümüne (166,498) dokununca "YOU" satırına dönülüyor. Ekran 4.
* **Kod:** `apps/mobile/src/ui/chain/ChainArt.tsx` içinde yalnız düğümlerde `onPress` var; `ChainViews.tsx` seçimi yalnız kök düğümde sıfırlıyor.
* **Beklenen (kutu):** boşluğa dokununca "sen"e döner.

## Geçen bölümlerden notlar (karar geliştirici oturumunda)

* **Apple ile giriş hatası:** simülatörde Apple hesabı olmadığı için başarısız oluyor ve pencerede ham teknik hata çıkıyor: "RequestUnknownException ... AppleAuthenticationExceptions.swift:61". Kullanıcıya sade bir metin gösterilmeli. Ekran 12.
* **Google düğmesi:** yerel derlemede Google istemci kimliği olmadığı için gizli. Görünüm doğrulanamadı.
* **Misafir tahmin sınırı:** "Keep your calls" penceresi 3. tahminden hemen sonra çıkıyor ("You made 3 calls"). Kutu 4. tahminde bekliyordu; metin 3 diyor, tutarlı. Ekran 13 ve 34.
* **T3:** misafir "Start your chain" deyince giriş penceresi yerine "NO CHAIN YET" ve "SIGN IN" düğmeli zincir ekranı açılıyor; bir dokunuş daha gerekiyor. Ekran 11 ve 33.
* **Android geri tuşu:** bağlantıyla soğuk açılan zincir ya da davet ekranında sistem geri tuşu uygulamadan çıkıyor. Ekrandaki geri oku ana akışa götürüyor. Profil'den açılan zincirde geri tuşu Profil'e dönüyor.
* **iOS geri oku:** bağlantıyla açılan zincirde ana akışa, Profil'den açılanda Profil'e dönüyor. `promovote://chain?v=3` soğuk açılışta RACE sekmesinde açıldı.
* **Android ayarlar:** "Race news" satırı yok. `google-services.json` olmadığı için bekleniyor (ANAHTAR BEKLİYOR).
* **Üretici sayfası:** sola kaydırınca açılan üretici sayfasında alt sekme çubuğu yok. Benim sekme sanıp dokunduğum yer tahmin çubuğuydu; yerel bir "Not for me" tahmini yapıldı (yalnız yerel veri).
* **Bir bağlantı açılmadı:** pt dilinde bir kez, uygulama açıldıktan 8 saniye sonra gönderilen `promovote://chain` bağlantısı zincir ekranını açmadı. 10 saniye ile tekrarda açıldı. Bir daha görülmedi.
* **Kurulum ekranı:** sarı "This is your link: promovote.com/@..." yazısı beyaz zeminde zor okunuyor.
* **Saat yazımı:** davet biletinde en dilinde "48h", diğer dillerde "47 h" (boşluklu).
* **Uzun adla davet ekranı (D3):** yerelde uzun adlı zincir olmadığı için yapılmadı.

## Doğrulanamayanlar

* **iOS'ta internet kesilince zincir kartı:** simülatör Mac'in ağını kullanıyor, kesmek SSH bağlantısını da keser. Android'de 4. turda geçti.
* **Yarış haberleri:** `apps/mobile/google-services.json` yok. **ANAHTAR BEKLİYOR.**

## Yerelde değişen veri (yalnız yerel D1)

* fatma için yeni bir davet: 3. koltuk, kod FU53NTNWTU.
* Bir şikâyet ("Something else").
* İki geri bildirim.
* Yeni yerel hesap ayse@local.test (@aysefive).
* Misafir ve fatma için birkaç yerel tahmin.

## Ekranlar

1. `01-ios-se-zincir-acilis-6-dil.jpg`: SE, Z1, sıra en, es, tr, pt, de, fr.
2. `02-ios-se-sekme-dokunma-kaydirma.jpg`: SEATS (en, de), son dokunuş, hızlı çift dokunuş (RACE), kaydırma, yarım kaydırma.
3. `03-ios-se-Z7-paylasim-6-dil.jpg`: "share, 48h" sonrası paylaşım penceresi.
4. `04-ios-se-Z8-dal-bosluk-dokunusu.jpg`: Gul, Hale, boşluk (Hale kalıyor), You.
5. `05-ios-se-Z9-Z12-race-climb-kurallar-baglanti.jpg`: şikâyet penceresi, CLIMB sonu, kurallar sayfası, `?v=3` soğuk açılış.
6. `06-ios-se-D1-zincir-yok-6-dil.jpg`
7. `07-ios-se-D2-klavye-alani-ortuyor-6-dil.jpg`
8. `08-ios-se-D3-davet-soguk-6-dil.jpg`
9. `09-ios-se-D4-kendi-davetin-6-dil.jpg`
10. `10-ios-se-T1-tanitim-6-dil.jpg`
11. `11-ios-se-T2-T3-tanitim-sonra-ve-baslat.jpg`: Later sonrası akış; en ve de'de misafir "Start your chain".
12. `12-ios-se-giris-klavye-ve-apple-hatasi.jpg`
13. `13-ios-se-A4-misafir-3-tahmin.jpg`
14. `14-ios-se-A5-sikayet.jpg`
15. `15-ios-se-A3-akis-ust-sekmeler.jpg`
16. `16-ios-se-A7-duello.jpg`
17. `17-ios-se-A8-kesfet.jpg`
18. `18-ios-se-A12-gorunum.jpg`
19. `19-ios-se-A13-profil-duzenle-klavye.jpg`
20. `20-ios-se-A14-geri-bildirim-send-klavye-arkasinda.jpg`
21. `21-ios-se-A-tr.jpg`: tr hızlı geçiş.
22. `22-ios-se-A-de.jpg`: de hızlı geçiş.
23. `23-ios-se-koyu-mod.jpg`: Z1, BRANCH, Profil, ayarlar.
24. `24-ios-promax-zincir-6-dil.jpg`
25. `25-ios-promax-A-en-de.jpg`
26. `26-ios-promax-koyu-mod.jpg`
27. `27-ios-promax-giris-klavye.jpg`
28. `28-android-kucuk-zincir-6-dil.jpg`: Z1 6 dil; de BRANCH, en paylaşım, fr şikâyet.
29. `29-android-kucuk-A-en.jpg`
30. `30-android-kucuk-A-tr.jpg`
31. `31-android-kucuk-A-de.jpg`
32. `32-android-kucuk-D-klavye-ve-davet.jpg`: en, tr ve de; D1, D2 (klavye) ve D3.
33. `33-android-kucuk-tanitim.jpg`
34. `34-android-kucuk-misafir-ve-giris.jpg`
35. `35-android-kucuk-klavye-giris-ve-geri-bildirim.jpg`
36. `36-android-kucuk-koyu-mod.jpg`
37. `37-android-buyuk-zincir-en-de.jpg`
38. `38-android-buyuk-A-en.jpg`
39. `39-android-buyuk-A-de.jpg`
40. `40-android-buyuk-giris-klavye.jpg`

## Kapanış

* Yerel API durduruldu.
* Kendi açtığım iPhone SE ve Pro Max simülatörleri ile iki Android emülatörü kapatıldı. Başka oturumun cihazları açık bırakıldı.
* Build yok, mağaza ekran görüntüsü yok. Düzeltmeden sonra yeniden taranacak bölümler:
  * giriş penceresi;
  * zincir başlatma;
  * geri bildirim;
  * dal ağacı;
  * bunların bağlı olduğu ekranlar (Profil, zincir).
