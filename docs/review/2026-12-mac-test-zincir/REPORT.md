GEÇMEDİ

# PromoVote 1.1.0 iç testi: zincir yarışı, renk B, ikon B (Mac mini)

Bulunan hatalar (önem sırasıyla):

1. **İmza anı sayıyı bir fazla gösteriyor.** Animasyon oynayınca büyük sayı ve "live through you" API değerine bir daha +1 ekliyor. Ekranda: 2 kişi sayılmışken 3, 3 kişi sayılmışken 4 göründü. Reduce Motion açıkken de aynı. Kod: `apps/mobile/src/ui/chain/ChainViews.tsx` satır 50 (`live = c.live + bump`), API değeri zaten yeni sayıyı içeriyor.
2. **İmza anı ilk sayımda hiç oynamıyor.** Koşul `if (last && now > last)` ve son görülen değer 0 olunca yanlış çıkıyor. Yani zincirdeki ilk arkadaş sayıldığında (0'dan 1'e) animasyon yok. Kod: `apps/mobile/src/app/chain.tsx` satır 64.
3. **Büyük başlıklarda harf üstü işaretler kırpılıyor.** iOS'ta tamamen yok: "HENUZ ZINCIR YOK", "AUN NO HAY CADENA", "PAS ENCORE DE CHAINE". Android'de işaretler yarıya kadar kesik ("FÜNF PLÄTZE", "HEPSİ"). Büyük olasılıkla neden: `st.h1` yazı boyutu 40, satır yüksekliği 38 (`ChainViews.tsx` satır 329); `st.big` için de aynı risk var. Türkçe "ZİNCİR" şartı bu yüzden geçmiyor.
4. **Sayı biçimi yanlış:** tr, de, fr metinlerinde "1,000" elle yazılmış (13 metin: `z_entry_p`, `z_race_t`, `z_inv_p`; es ve pt'de de `z_entry_p`, `z_inv_p`). Türkçe ve Almancada 1.000, Fransızcada 1 000 olmalı. Tırmanış ekranındaki sayılar (1.000.000) doğru.
5. **Android'de şikâyet penceresinde "İptal" yok.** Yarışta başka zincire dokununca açılan pencerede 4 düğme var; Android en çok 3 gösterdiği için "Cancel" düşüyor ve geri tuşu da kapatmıyor. Kullanıcı bir şikâyet seçmeden çıkamıyor. Kod: `ChainViews.tsx` satır 246.
6. **Tırmanış ekranının son satırı kesik** ("... links to 100"), kaydırınca da açılmıyor. Bütün dillerde aynı.
7. **de, fr, pt, es dillerinde zincir çizimi alt yazının üstüne biniyor** ("noch 97 bis zur Marke 100", "encore 97 pour atteindre 100").
8. **Kelime bölünmesi:** Profil sekmelerinde Türkçe "Kaydedilenle / r", İspanyolca "Prediccione / s". iOS'ta Fransızca ve Portekizce akış sekmeleri ("Choix de l'é...", "Escolhas do") ve Fransızca Keşfet düğmesi ("Classements et caté...") kesik.
9. **iOS koyu açılış:** ilk 4 saniye kadar düz siyah, sonra lacivert zemin ve logo geliyor. Açık temada ve Android'de sorun yok.
10. **Profil kartı başlığı `toUpperCase()` kullanıyor** (`apps/mobile/src/app/(tabs)/me.tsx` satır 100), dile göre büyütmüyor. Zincir adı yokken Türkçede "ZINCIR YARIŞI" çıkar. Zincir ekranı doğru olarak `toLocaleUpperCase(lang)` kullanıyor.
11. Küçük bulgular:
    * Zincir ekranı açıkken biri koltuğa oturursa ekran kendini yenilemiyor, çıkıp girince geliyor.
    * Ekran bağlantıyla (`promovote://chain`) açıldıysa sol üstteki geri oku bir şey yapmıyor.
    * İnternet yokken Profil'deki zincir kartı tamamen kayboluyor, çevrimdışı görünüme karttan girilemiyor.
    * Çevrimdışı başlıkta "Race rules" yazısı "Race" diye kesiliyor.
    * Kişi kendi davet bağlantısını açınca "TAKE THE SEAT" görüyor; basınca "You are already in a chain." çıkıyor (çalışıyor ama kafa karıştırıcı).
    * "Race rules" sayfası (`promovote.com/zincir-kurallar`) dalda var ama canlıda 404. Yayından önce siteye çıkmalı.
    * Üretici sayfasında Hauling Empire tanıtım yazısı ve "Indie game" etiketi de, fr, pt dillerinde İngilizce (tr ve es çevrilmiş). Bu uygulama metni değil, içerik verisi.

## Test edilen

* Depo `mhokutan/NewIdea`, dal `test/zincir-renk-b`, commit `32f3031` (Merge branch 'feat/zincir' ... into test/zincir-renk-b).
* Tarih: 8 Aralık 2026, 19:43 ile 21:30 arası (New York saati).
* Mac mini (M1, Xcode 27.1). iOS: iPhone SE (3. nesil) ve iPhone Pro Max simülatörleri, Release derlemesi. Android: Pixel emülatörü, Android 15, Release derlemesi (yalnız arm64).
* Yerel API: `wrangler dev --local --var CHAINS_ON:1`, yerel D1. Canlı veritabanına hiçbir şey yazılmadı. `.dev.vars` yalnız yerel sahte değerler.
* Yerel veritabanına test kaşifleri eklendi: zeynep, mert (rakip zincir "Gece Kuşları"), deniz, ece, can (inceleme hesabının zinciri "Review Rangers").

## Kontroller

| # | Kontrol | Sonuç | Not |
|---|---|---|---|
| 1 | İkon B ve açılış | KISMEN | Ana ekran ikonu iPhone SE, Pro Max ve Android'de doğru (lacivert daire, sarı ve beyaz ok). Açık açılış doğru, Android koyu açılış doğru (#0B1B3A). iOS koyu açılışta 4 sn siyah (hata 9). iOS Ayarlar ve Spotlight küçük boyutları: doğrulanamadı (simülatöre SSH'tan dokunulamıyor). Android themed ikon: tek renkli katman derlemede var ve doğru, cihazda açık hali doğrulanamadı (ayar menüsü gerekiyor). |
| 2 | Renkler B | GEÇTİ | Akış, Düello, Keşfet, Profil, üretici sayfası açık ve koyu temada okunur, eski siyah tema kalmamış (akışta video arkası siyah, bu video alanı). Sarı ayrıca şu yerlerde de var: akış sekme alt çizgisi, Düello sayacı ve VS rozeti, tahmin listesindeki "Will blow up" yazısı, zincir sekme işareti, "You are offline". Tasarım kararıysa sorun değil. |
| 3 | Zincir girişi | GEÇTİ | `CHAINS_ON:1` ile Profil'de lacivert kart var. API kapalı iken normal kaşif için `/v1/me/chain` 404 ve kart gizleniyor (kod `me.tsx` satır 94), inceleme hesabında kart kalıyor (ekran 12). Normal kaşifle uygulamada giriş yapılamadı (yalnız inceleme hesabının kodu var), bu yüzden normal kaşif tarafı API ve kodla doğrulandı. |
| 4 | Davet | GEÇTİ | Zincir kuruldu, "Send an invite" paylaşım ekranını açtı (bağlantı `promovote.com/z/<kod>`). `promovote://z/<kod>` iOS'ta (misafir) ve Android'de davet sayfasını açıyor. İkinci kaşif daveti yerel API ile kabul etti (uygulamada ikinci hesapla giriş yok); koltuk "WAITING" olarak göründü. |
| 5 | Beş ekran | GEÇMEDİ | Chain, Seats, Branch, Race, Climb açılıyor, kaydırma ve alt sekme çalışıyor. Yazı tipleri Big Shoulders Display ve Instrument Sans; çizimdeki isimler ("you", Deniz, Ece, Can) Instrument Sans, serif yok. Branch'te kişiye dokununca ad ve durum altta çıkıyor. Race rules uygulama içi tarayıcıda açılıyor. Hatalar: 5, 6 ve 11. iPhone SE'de giriş yapılmış zincir ekranları doğrulanamadı (iOS'ta yazı yazılamıyor); Android'de (1080x2400) bakıldı. |
| 6 | İmza anı | GEÇMEDİ | Saatlik iş sayımı yapıyor ("Deniz counts now"). 2'den sonraki sayımlarda bağlantı dönerek geliyor, sarı halka açılıyor; Reduce Motion açıkken animasyon yok. Ama sayı bir fazla çıkıyor (hata 1) ve ilk sayımda animasyon yok (hata 2). |
| 7 | Durumlar | GEÇTİ | API kapalı: "THE CHAIN DID NOT LOAD" ve "Try again", basınca geri geliyor. İnternet kapalı: "You are offline" ve son veriler. Zinciri olmayan kaşif: "NO CHAIN YET" ve başlatma kutusu. Küçük notlar madde 11'de. |
| 8 | Diller | GEÇMEDİ | de, fr, pt-BR, tr, es: zincir ekranlarında ve ana sekmelerde İngilizce metin kalmamış. Hatalar 3, 4, 7, 8, 10. |
| 9 | Mağaza görüntüleri | YAPILMADI | 1 ile 8 geçmediği için kutu kuralına göre çekilmedi. |

## Kelime notları (model çevirisi)

* EN: "live links, 100 to the 100 mark" (0 iken) garip duruyor; "100 to go" daha açık.
* TR: "canlı halka, 100 işaretine 97 kaldı" yerine "100'e 97 halka kaldı" daha doğal. "Senin sayende gelen herkes" anlaşılır ama "Senin üzerinden gelen herkes" daha doğru.
* FR: rozet çizgisi için "rayure" (çizik) yanlış anlam veriyor; "bande" ya da "galon" daha iyi. "estompé" (soldu) kabul edilebilir.
* DE, PT, ES: göze batan bir şey yok.

## Test sırasında yapılan yerel ayarlar (depoya girmedi)

* Android Release derlemesi http'ye izin vermediği için yalnız yerel derleme klasöründeki manifest'e `usesCleartextTraffic` eklendi (klasör git dışı). Gerçek uygulama https kullandığı için bu bir hata değil.
* Emülatörün ağı açılışta ana makineye ulaşamıyordu; Wi-Fi kapatıp açınca düzeldi.
* iOS simülatörlerinde `promovote://` bağlantısının "Open in PromoVote?" onayını atlamak için simülatörün kendi şema onay listesine kayıt eklendi.
* `expo prebuild` adımının `apps/mobile/package.json` içinde değiştirdiği iki betik satırı geri alındı.

## Ekran görüntüleri

Bu klasörde, numara sırasıyla: 01 ile 06 ikon ve açılış, 07 ile 10 renkler, 11 ile 12 zincir girişi, 13 davet, 14 ile 17 beş ekran, 18 ile 19 imza anı, 20 ile 21 durumlar, 22 ile 24 diller.
