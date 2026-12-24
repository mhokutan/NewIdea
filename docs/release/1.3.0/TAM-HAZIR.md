# PromoVote 1.3.0: tam hazır listesi

Kural (sahip): tam hazır olmadan derleme ve mağaza yok. Bütün satırlar "geçti" olunca CEO sahibe götürür; derleme için sahibin aynı günkü sözü gerekir. Denenmeyen şeye "DENENMEDİ" yazılır.

| # | Madde | Durum (2026-12-23 gece) |
|---|---|---|
| 1 | Kapsam donduruldu (`KAPSAM.md`) | Geçti |
| 2 | Otomatik testler, tip ve kural kontrolü | Geçti (53bd9379): uygulama 392, tip temiz, kural 0 hata; sunucu 160 |
| 3 | Bağımsız kod okuması, yüksek ve orta bulgu kalmadı | Dört okuma yapıldı (son: b6f01e3 ve sunucu), uygulamada yüksek ve orta yok, bulgular kapandı. Cihaz turunda değişen kod yeniden okunacak |
| 4 | iOS gerçek derleme (Xcode 27.1), simülatör turu | Sürüyor (iOS 27.0, iPhone 17e simülatörü, 90cc9e3). GEÇTİ: açılış, üst boşluk, saat rengi, kaydırma, sola çekme, misafir tahmini, düello ve bileti, davet bağlantısı, klavye açıkken kapatma (19 kez, çökme 0), sonuç penceresi bir kez, geri alma, hediye hatası, bildirim izni, uygulama açıkken bant yok, büyük yazıda menü. Etkinlik ekranı, video değiştirme, üretici kaydı 4 adım. Kapak ve logo ezilmeden kaydediliyor (8 dosya ölçüldü). KISMEN: 6. satıra bak. DENENMEDİ: Keşfet'in altı, yüklenen resmin uygulamada görünmesi, Apple ve Google ile giriş, 18:00 hatırlatması, ses |
| 5 | Android gerçek derleme, emülatör turu | Geçti (787cd71a, Mac 2026-12-24): e-posta girişi, resim ve tanıtım yükleme, 1.1.1 üstüne güncelleme, 6 dil. K3 (kapalı bildirim izni sessizdi) 53bd9379 ile düzeltildi, yeniden bakılacak. Gerçek Google girişi DENENMEDİ |
| 6 | iPhone Duo: katlama, yan tutuş | GEÇTİ (885fa62): katlayınca tanıtım yerinde, video baştan başlamıyor, bilet duruyor, açık ekran dik ve yatay. DÜZELTİLDİ, yeniden bakılacak: başlığa dokununca akış 1. tanıtıma dönüyordu. DENENMEDİ: "..." menüsü, kapalı ekran yan |
| 7 | Mağazadaki 1.1.1'in üstüne güncelleme (Android ve iOS) | Android geçti (787cd71a). iOS DENENMEDİ |
| 8 | 6 dil, yazı boyu 1.0 ve 1.15, Android'de kesik kelime yok | Android geçti (787cd71a). iOS DENENMEDİ |
| 9 | Google Test Lab işareti (`modules/test-lab`, yalnız Android) | Android derlemesi oldu, uygulama açılıyor. İşaretin Google Test Lab telefonunda çalıştığı DENENMEDİ |
| 10 | Sunucu `feat/api-1.3` yayında | Geçti: 808bb7f yayında (sürüm bdeec36a, 2026-12-23 gece New York, sahibin sözüyle). Geri dönüş d0b20144. Ortak dala alındı |
| 11 | Mağaza resimleri (CEO, 2026-12-22): 5 ekran, bu sırayla: akış, doğru tahmin bileti (+30), düello, Kaşif Puanı (profil), Zincirini büyüt (davet biletleri). Sürüm donup denendikten sonra GERÇEK ekrandan: iOS simülatöründen 6 dil, Google Play için Android'den 6 dil (60 ekran). Seri, Yarış, zincir ve tarihli bilet (2b) resmi yok; Dovelet görünmez. Android akışında "Google Play'de aç" kalır; düelloda "Bu patlar" düğmeleri görünür | Bekliyor |
| 12 | Mağaza metni 6 dilde son ekranlarla karşılaştırıldı | 6 dilde metin hazır: sekme ve düğme adları uygulamayla aynı, uzunluklar sınırın altında. Son ekranlarla ikinci okuma resimlerden sonra |
| 13 | iOS derleme makinesi `xcode-27` | Geçti: 2026-12-24, Xcode 27.1, ücretsiz makine. İlk deneme boş makine olmadığı için iptal oldu, ikincisi başarılı |
| 14 | Sahibe son resimleri göster (sahip, 2026-12-22: "bitince son resimleri göster"): gerçek iPhone ve Android ekranlarından | İlk set gösterildi (23 Aralık: akış, Keşfet, profil, yükleme, ayarlar, katlanan iPhone). Bilet, düello ve zincir gerçek cihazdan henüz yok |
| 15 | Sahibin sözü | Bekliyor |

## Bulut provası (23 Aralık gece, yerel sunucu, canlı veri ve gerçek hesap yok)
* **Giriş, sunucu yolu:** kendi anahtarımızla imzalanmış deneme kimlikleriyle Apple ve Google girişi, kayıt, çıkış, yeniden giriş, 18 yaş sınırı, hesap silme, inceleme hesabı: geçti. Telefondaki Apple ve Google penceresi DENENMEDİ.
* **Resim ve tanıtım yükleme, ekrandan (web derlemesi):** logo 512x512, kapak 1500x500, bozuk dosyada anlaşılır yazı, eski dosyanın silinmesi, kaydet, herkese açık sayfa, tanıtım yükleme, inceleme, onay, yayında görünme: 20/20, hem bugünkü sunucu koduyla hem `feat/api-1.3` ile. Videodan kapak resmi çıkarma web'de çalışmaz, telefonda bakılacak.
* **Birleştirme provası:** gönderim kutusundaki sırayla tek satır çakışma, sonuç birebir beklenen kod, testler geçti.
* **cf91ba5d:** kapak resmi olmayan tanıtım listelerde boş kutu değil, simge ve başlık gösterir; tanıtımı olmayan üretici yükleme düğmesine yönlendirilir (6 dil). Web'de görüldü, telefonda DENENMEDİ.
* **2026-12-24, sahip kararı:** 1.3.0 PromoVote adıyla çıkar. Gönderme kapısı `docs/prompts/magaza-gonderim-1.3.0.md` bölüm 7.
* **2026-12-24, test kanalları (ortak dal d91b56e8, uygulama 53bd9379):** Android 1.3.0 (20) Google kapalı testte, iOS 1.3.0 (23) App Store Connect'e yüklendi, TestFlight işlemesi bekleniyor. İncelemeye gönderilmedi. Kalan: gerçek Google girişi (Android, mağaza imzası), iPhone'da Apple ve Google girişi, iOS turu ve 1.1.1 üstüne güncelleme, K3 tekrarı, iOS ekran çekimi.
