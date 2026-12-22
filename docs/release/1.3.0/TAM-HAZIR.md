# PromoVote 1.3.0: tam hazır listesi

Kural (sahip): tam hazır olmadan derleme ve mağaza yok. Bütün satırlar "geçti" olunca CEO sahibe götürür; derleme için sahibin aynı günkü sözü gerekir. Denenmeyen şeye "DENENMEDİ" yazılır.

| # | Madde | Durum (2026-12-22) |
|---|---|---|
| 1 | Kapsam donduruldu (`KAPSAM.md`) | Geçti |
| 2 | Otomatik testler, tip ve kural kontrolü | Geçti: 381 test. Son uçta tekrar edilecek |
| 3 | Bağımsız kod okuması, yüksek ve orta bulgu kalmadı | Dört okuma yapıldı (son: b6f01e3 ve sunucu), uygulamada yüksek ve orta yok, bulgular kapandı. Cihaz turunda değişen kod yeniden okunacak |
| 4 | iOS gerçek derleme (Xcode 27.1), simülatör turu | Sürüyor (iOS 27.0, iPhone 17e simülatörü, 90cc9e3). GEÇTİ: açılış, üst boşluk, saat rengi, kaydırma, sola çekme, misafir tahmini, düello ve bileti, davet bağlantısı, klavye açıkken kapatma (19 kez, çökme 0), sonuç penceresi bir kez, geri alma, hediye hatası, bildirim izni, uygulama açıkken bant yok, büyük yazıda menü. Etkinlik ekranı, video değiştirme, üretici kaydı 4 adım. Kapak ve logo ezilmeden kaydediliyor (8 dosya ölçüldü). KISMEN: 6. satıra bak. DENENMEDİ: Keşfet'in altı, yüklenen resmin uygulamada görünmesi, Apple ve Google ile giriş, 18:00 hatırlatması, ses |
| 5 | Android gerçek derleme, emülatör turu | DENENMEDİ |
| 6 | iPhone Duo: katlama, yan tutuş | GEÇTİ (885fa62): katlayınca tanıtım yerinde, video baştan başlamıyor, bilet duruyor, açık ekran dik ve yatay. DÜZELTİLDİ, yeniden bakılacak: başlığa dokununca akış 1. tanıtıma dönüyordu. DENENMEDİ: "..." menüsü, kapalı ekran yan |
| 7 | Mağazadaki 1.1.1'in üstüne güncelleme (Android ve iOS) | DENENMEDİ |
| 8 | 6 dil, yazı boyu 1.0 ve 1.15, Android'de kesik kelime yok | DENENMEDİ |
| 9 | Google Test Lab işareti (`modules/test-lab`, yalnız Android) | Kod hazır, Android derlemesi DENENMEDİ |
| 10 | Sunucu `feat/api-1.3` yayında | Bekliyor (sahibin sözü) |
| 11 | Mağaza resimleri (CEO, 2026-12-22): 5 ekran, bu sırayla: akış, doğru tahmin bileti (+30), düello, Kaşif Puanı (profil), Zincirini büyüt (davet biletleri). Sürüm donup denendikten sonra GERÇEK ekrandan: iOS simülatöründen 6 dil, Google Play için Android'den 6 dil (60 ekran). Seri, Yarış, zincir ve tarihli bilet (2b) resmi yok; Dovelet görünmez. Android akışında "Google Play'de aç" kalır; düelloda "Bu patlar" düğmeleri görünür | Bekliyor |
| 12 | Mağaza metni 6 dilde son ekranlarla karşılaştırıldı | Taslak var |
| 13 | iOS derleme makinesi `xcode-27` | Dosya hazır, orada derleme DENENMEDİ |
| 14 | Sahibe son resimleri göster (sahip, 2026-12-22: "bitince son resimleri göster"): gerçek iPhone ve Android ekranlarından | Bekliyor |
| 15 | Sahibin sözü | Bekliyor |
