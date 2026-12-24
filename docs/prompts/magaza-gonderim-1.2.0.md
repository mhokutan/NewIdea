> **KULLANMA. Tek sürüm 1.3.0** (sahip kararı, 2026-12-22: iki sürüm aynı anda yürümez). 1.2.0 ayrı çıkmıyor; bu kutu yalnız kayıt olarak duruyor, çalıştırma. 1.3.0'ın kutusu ekranlar donunca yazılacak.

# Masaüstü kutusu: PromoVote 1.2.0 mağaza gönderimi (TASLAK, 2026-12-22)

> **DUR: `docs/release/1.2.0/TAM-HAZIR.md` tam dolu olmadan VE sahip aynı gün "gönder" demeden bu kutudaki HİÇBİR adım yapılmaz.** Önceki günlerin sözü yetmez.

**Tek mağaza kaynağı (CEO 2026-12-22):** `mhokutan/nakliye-patronu`, dal `claude/pazarlama-birimi-1207`, metinler commit `07000bf6` ile son hâlinde, klasör `docs/pazarlama/PROMOVOTE-1.2.0-SON-PAKET/<dil>/`. Başka görsel ya da metin seti kullanılmaz.

> **02 ve 03 BEKLİYOR, YÜKLEME YAPILMASIN (2026-12-22):** iki resim 6 dilde yeniden çekiliyor (tarih ve puan örneği yanlıştı). Son commit buraya yazılmadan paketten hiçbir görsel yüklenmez: **SON GÖRSEL COMMIT: (bekleniyor)**.

**Bu bir taslaktır. Build ve gönderim YOK.** Kutu, sahip "build al" ve "gönder" dediğinde CEO tarafından masaüstüne verilir.
Tarayıcıda sahibin oturumu açık App Store Connect ve Play Console ile çalışılır. **Şifre, kod ya da anahtar sohbete ve
rapora yazılmaz. Fiyat, abonelik, uygulama içi satın alma, reklam bütçesi YOK. CHAINS_ON ve diğer sunucu ayarlarına
dokunulmaz.** Hukuki tavsiye değildir.

## 0. Önce (geliştirici oturumu, gönderim gününden önce)
| Adım | Durum |
|---|---|
| Cihaz testi | Sahip simülatör turlarını iptal etti (CEO 2026-12-21); R14 yerine davet akışı için ana modelde çürütme denetimi yapıldı (sonuç ve düzeltmeler aşağıda F öncesi notta) |
| API | YAYINDA: 76fdfcb, sürüm e7aa90e8 (2026-12-22), 1.2.0'ın istediği her şey içinde |
| Build ve gerçek Google girişi | Ayrı kutu: `docs/prompts/derleme-1.2.0.md`. Oradaki gönderme kapısı dolmadan bu kutu başlamaz |
| Mağaza görselleri ve metinleri | Yukarıdaki tek paket. Google Play: 4 resim ve özellik grafiği, 6 dil. iOS görselleri DEĞİŞMİYOR |
| Davet sayfası (landing) | feat/davet-web yayın paketi `docs/urun/DAVET-WEB-YAYIN-PAKETI.md` (dal feat/davet-web), sahip evet'iyle, uygulamadan bağımsız |

## A. App Store Connect (iOS, uygulama kimliği 6819894584)
1. **Build:** TestFlight'ta 1.2.0 build'i "Ready to Submit" olsun. En yüksek build numaralı 1.2.0 build'ini seç.
2. **Yeni sürüm:** "+ Version" 1.2.0. What's New: paketteki `metin.md` "Sürüm notu", 6 dil.
3. **Ekran görüntüleri: DOKUNMA.** App Store'da canlıdaki set kalır (CEO 2026-12-22). iPhone çekimi yapılırsa CEO ayrıca yazar.
   **Açıklama (6 dil):** paketteki `metin.md` "Tam açıklama". **Ad:** ayrı soru; sahip "evet" demediyse `PromoVote` kalır. Alt başlık ve anahtar kelimeler değişmez.
4. **App Privacy** (aşağıdaki C bölümü). Değişiklik varsa "Publish".
5. **Yaş:** 18+ kalır (değişiklik yok; Age Suitability URL https://promovote.com/terms#age).
6. **App Review Information:** inceleme hesabı aynı (review@promovote.com; kod Apple'da, rapora yazma). Notes: aşağıdaki
   "App Review notu" (İngilizce).
7. **Version Release:** sahibin kararı (1.1.1'de otomatik). Karar yoksa "Manually release this version".
8. "Add for Review", sonra "Submit to App Review".

## B. Google Play Console (paket com.miapera.promovote)
1. Build iş akışı AAB'yi kapalı teste (alpha) yükler. Başarısızsa DUR, rapora yaz.
2. **Data safety:** C bölümü.
3. **Ana mağaza sayfası, 6 dil** (en-US, tr-TR, es-419, de-DE, fr-FR, pt-BR): paketteki `metin.md` içinden kısa ve tam açıklama; `01.jpg` ile `04.jpg` (1080x1920) bu sırayla, eski resimler kaldırılır; `ozellik-grafigi.png` (1024x500). `onizleme.jpg` yüklenmez. **Ad:** yalnız sahip yeni ada "evet" dediyse paketteki ad, demediyse bugünkü ad.
4. **Sürüm notları:** paketteki `metin.md` "Sürüm notu", 6 dil (Play sınırı 500 karakter; hepsi altında).
5. **Üretime al:** alpha'daki 1.2.0 "Promote release" ile Production. Yüzde sahibin kararı (1.1.1'de %100).
6. **Managed publishing:** açık mı kapalı mı, rapora yaz; kendin değiştirme.
7. **App content (değişmez, yalnız bak):** reklam beyanı "Evet", hedef yaş "18 ve üstü".
8. "Send for review".

## C. Gizlilik formları (1.1.0 listesine göre değişiklik)
Kaynak liste: `docs/YAYIN-GUNU.md` "App Store Connect ve Play Console: gizlilik beyanı". Hukuki tavsiye değildir.
* **Değişmeyen:** Device ID (bağlı, takip yok, App Functionality ve Analytics), Customer Support, Other Diagnostic Data,
  e-posta ve ad (hesap), kullanıcı kimliği, tahminler (ürün etkileşimi). Purchase History yok.
* **Kontrol edilecek (1.2'de yeni olay sayımları):** kayıt adımları (profil adı kontrolü, profil bitti), davet olayları
  (davet açıldı, paylaşıldı, koltuk alındı) ve Android'de kurulum kaynağı (Play install referrer: kurulum Hauling
  Empire kartından mı). Hepsi Analytics amaçlı uygulama etkileşimi, takip değil, reklam kimliği yok.
  * iOS: "Usage Data > Product Interaction" satırında **Analytics** amacı işaretli olmalı (yoksa ekle; Linked: Evet, Tracking: Hayır).
  * Play: "App activity > App interactions" satırında **Analytics** amacı işaretli olmalı.
* **Zincir davetleri:** davet eden adı ve zincir adı başkalarına görünür (uygulama içi kurallar sayfasında yazılı);
  yeni veri türü değil (profil adı zaten beyanlı).
* **Hesap silme:** uygulama içinde; 30 gün içinde geri girişle iptal edilir, sonra kalıcı silinir (Play "Data deletion"
  sorusu: Evet, uygulamada ve web adresi https://promovote.com/delete-account; adres değişmedi).

## D. App Review notu (İngilizce, Notes alanı)
PromoVote is a social video app built around a call game: viewers watch short promos and call which ones will blow up.
Version 1.2.0 changes: the bottom menu is now Feed, Explore, Chain and Profile; Duel moved to a link at the top of the
feed. The Chain tab holds the chain race (Your chain, Invites, Race) with its rules in the app (Race rules link) and at
https://promovote.com/zincir-kurallar. Apple and Google are not sponsors of the race. Invites are shared as a
promovote.com/z/<code> link; a code from that page can also be typed in the Chain tab. Deleting the account (Profile >
Settings > Delete account) signs out at once; signing in again within 30 days cancels the deletion, after that all data
is deleted. The review account is the same as before.

## E. Sürüm notları ve açıklama
Metinler bu belgede tutulmaz: ikisi de paketteki `<dil>/metin.md` dosyasından kopyalanır (iki mağaza aynı metin). "7 gün" cümlesi, hediye ve ücret cümleleri pakette düzeltilmiş durumda; elle ek düzeltme yapma. Kopyaladıktan sonra her dilde karakter sayısını ve satır başlarını kontrol et.
Sekme adları, tahmin düğmeleri, "Günün seçkisi" ve "Ekip seçimi" uygulamanın 1.2.0 metinleriyle karşılaştırıldı, aynı (promovote-dev, 2026-12-22).

## Not: davet akışı çürütme denetimi (2026-12-21, ana model, ayrı ajan; cihaz turu yerine)
Düzeltilen 7 bulgu: (1) koltuk yalnız bu uygulama açılışında "Koltuğunu al"a basılmışsa ve 30 dakika içindeyse kendiliğinden alınır; telefonda bekleyen davet ya da kod yazmak tek başına koltuk almaz; çıkışta bekleyen davet ve istek silinir (başka hesaba geçmez). (2) Profil sonrası dönüşte hesap okunmadan davet ekranı açılmaz; kısa süre "eksik" görünse de beklenir. (3) Kapanmış davet "koltuk gitti" ekranını, zaten zincirde ve kendi davetin kendi cümlesini gösterir; ölü davet pencerede tekrar önerilmez. (4) Arkada kalan davet ekranı koltuk almaz (yalnız öndeyken). (5) Pencereden kod açarken kapanma bitince geçilir. (6) Üretici hesabı düğme yerine "Yalnızca Kaşif" notunu görür. (8) Çevrimdışı kopya hesapla istek gönderilmez.
(7) "Profilimi bitir" artık Profil sekmesine zincir sekmesiyle aynı yoldan gidiyor (nav.ts toProfileTab), eski davet ekranı yığında kalmaz.

## F. Rapor (tek mesaj, CEO'ya ve `office_messages`)
* iOS: build numarası, App Privacy değişti mi, manuel ya da otomatik yayın, gönderim saati, durum.
* Android: build sonucu, sürüm kodu, Data safety, yüzde, managed publishing, gönderim saati, durum.
* Yapılamayan her adım için neden. Kişisel bilgi görünen ekran görüntüsü yok.

## G. Yayından sonra
* Site AASA'ya `/zincir` (CLAUDE.md site kuralıyla, ayrı landing deploy).
* Davet sayfasındaki "Mağazadaki Aç düğmesi daveti taşımaz" adımı kalır; kod alanı artık uygulamada olduğundan sayfaya "Kodu Zincir sekmesine yaz" satırı eklenir (landing, ayrı iş).
