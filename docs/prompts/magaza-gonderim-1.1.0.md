# Masaüstü kutusu: PromoVote 1.1.0 mağaza gönderimi (App Store Connect ve Google Play)

Hazırlandı 12 Aralık 2026. Sahip kararı (12 Aralık ~15:12 NY, aynen): "promovote u magaza ya yuklesinler".
Tek başına anlaşılır. Tarayıcıda sahibin oturumu açık App Store Connect ve Play Console ile çalışılır.
**Şifre, kod ya da anahtar sohbete ve rapora yazılmaz. Fiyat, abonelik, uygulama içi satın alma, reklam bütçesi
YOK. CHAINS_ON ve diğer sunucu ayarlarına dokunulmaz.** Hukuki tavsiye değildir.

Malzeme (depo `mhokutan/NewIdea`, dal `test/zincir-renk-b`):
* Sürüm notları, inceleme notu, gizlilik ve 18+: `docs/store/1.1.0-gonderim.md` ve `docs/YAYIN-GUNU.md` içindeki
  "App Store Connect ve Play Console: gizlilik beyanı" ve "Uygulama incelemesi notu (bildirimler)" bölümleri.
* Ekran görüntüleri: `store/assets/1.1.0/<dil>/` (iPhone, 6 dil, 6 ekran) ve `store/assets/1.1.0/android/<dil>/`
  (5 ekran; düello yok, `NOT.md`).
* Kurallar sayfası canlı ve 6 dilde: https://promovote.com/zincir-kurallar (gizlilik sayfası güncel).

## A. App Store Connect (iOS, uygulama kimliği 6819894584)
1. **Build:** TestFlight'ta 1.1.0 build'i "Processing" bitip "Ready to Submit" olsun (GitHub Actions 12 Aralık,
   commit `6446f1f`). En yüksek build numaralı 1.1.0 build'i seç.
2. **Yeni sürüm:** "+ Version" 1.1.0. What's New: 6 dilde `docs/store/1.1.0-gonderim.md` "Sürüm notları".
3. **Ekran görüntüleri:** 6.9 inç (iPhone Pro Max) yerine `store/assets/1.1.0/<dil>/01` ile `06`. Diğer boyutlar
   Apple'ın ölçeklemesine kalabilir. Eski görüntüleri yalnız bu sürümde değiştir.
4. **App Privacy** (Publish edilmeden gönderilemez): YAYIN-GUNU listesindeki gibi: Device ID (Linked: Evet, Tracking:
   Hayır, App Functionality ve Analytics), Customer Support (User Content), Other Diagnostic Data; Purchase History
   kaldır. "Publish".
5. **Yaş derecelendirmesi:** 18+ (`docs/store/1.1.0-gonderim.md` "18+ yaş derecelendirmesi"; Age Suitability URL
   https://promovote.com/terms#age).
6. **App Review Information:** inceleme hesabı alanları zaten dolu (review@promovote.com; kod Apple'a önceden verildi,
   rapora yazma). Notes'a ekle: `docs/store/1.1.0-gonderim.md` "App Review notu" paragrafı ve YAYIN-GUNU'daki
   bildirim notu (İngilizce).
7. **Version Release: "Manually release this version"** seçili olsun. Onay gelince yayın için sahibe ayrıca sorulur.
8. "Add for Review", sonra "Submit to App Review". Hızlandırılmış inceleme isteme (sahip ayrıca isterse).

## B. Google Play Console (paket com.miapera.promovote)
Android build'i ikinci denemede çalışıyor (commit `28c2372`). Başarılı olunca AAB otomatik olarak **kapalı test
(alpha)** kanalına yüklenir. Başarısız olursa DUR ve rapora yaz.
1. **Data safety:** YAYIN-GUNU listesindeki gibi güncelle ve kaydet.
2. **İçerik derecelendirmesi / hedef kitle:** 18+ ile uyumlu olduğunu kontrol et.
3. **Ana mağaza sayfası:** 6 dilde ekran görüntüleri `store/assets/1.1.0/android/<dil>/` (düello olmadan 5 görüntü);
   sürüm notları 6 dilde.
4. **Üretime al:** alpha'daki 1.1.0 sürümünü **Production**'a "Promote release" ile taşı. **Kademeli yayın %20.**
5. **Managed publishing (Publishing overview):** AÇIK mı KAPALI mı, rapora yaz. AÇIKSA: onay geldikten sonra
   "Publish changes" düğmesine basılmadıkça sürüm yayınlanmaz (Hauling'de onaylı sürüm bu düğmede bekledi). Sahibin
   kararı için rapora açıkça yaz; kendin değiştirme.
6. "Send for review".

## C. Rapor (tek mesaj, CEO'ya ve `office_messages`)
* iOS: seçilen build numarası, App Privacy yayınlandı mı, yaş, manuel yayın seçili mi, gönderim saati, durum.
* Android: build sonucu, sürüm kodu, Data safety, kademeli yüzde, managed publishing açık mı, gönderim saati, durum.
* Yapılamayan her adım için neden. Ekran görüntüsü gerekiyorsa kişisel bilgi görünmeden.
