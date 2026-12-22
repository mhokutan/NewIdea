> **KULLANMA. Tek sürüm 1.3.0** (sahip kararı, 2026-12-22: iki sürüm aynı anda yürümez). 1.2.0 ayrı çıkmıyor; bu kutu yalnız kayıt olarak duruyor, çalıştırma. 1.3.0'ın kutusu ekranlar donunca yazılacak.

# 1.2.0 tam hazır listesi

Sahip kuralı (kalıcı, aynen): "bu butun uygulama ve oyunlar icin soyliyorum ; tam hazir olmadan build alma ve magazaya gonderme olmasin".
Bu liste dolmadan mağaza derlemesi yok. Hedef 28 Aralık 2026; eksik varsa 4 Ocak 2027. Derleme ve gönderme ayrıca sahibin evetini ister.

| # | Şart | Durum (2026-12-22) | Kanıt |
|---|---|---|---|
| 1 | Kapsam donmuş | AÇIK | 25 Aralık akşamı, commit buraya yazılır |
| 2 | Bütün testler son uçta yeşil | bugün yeşil, donunca yeniden | uygulama 308/308, tsc temiz, lint 0 hata; birleştirme provasında sunucu 154/154 |
| 3 | Bağımsız okumada açık yüksek ya da orta bulgu yok | TAMAM, donunca yalnız yeni fark | masaüstü 5 tur okudu; son uç 51e14ac kodu temiz |
| 4 | Sunucu düzeltmeleri canlıda | TAMAM (8ed20e2, sürüm 9b467bb5, 2026-12-22; 76fdfcb içinde) | `docs/ops/api-1222-yayin-kutusu.md` |
| 5 | Ekran ve 6 dil kontrolü | bugün tamam, donunca yeniden | 72 ekran, 320 ve 390 genişlik; yeni metinler ana dili konuşan biri tarafından okunmadı |
| 6 | Kayıtta son adım baştan açılıyor (emülatör) | GEÇTİ (Android 14 emülatör, 360x640) | 1.1.1'de kayıyordu, 1.2.0'da en üstten açılıyor (51e14ac) |
| 7 | Android kayıt yolu A, A2, B, D | GEÇTİ | emülatör, e-posta yolu |
| 8 | 1.1.1 karşılaştırması | GEÇTİ | emülatör; 1.1.1'den güncellemede oturum, tahmin ve kayıt duruyor |
| 9 | Android'de gerçek Google girişi | AÇIK | `docs/prompts/google-giris-denemesi.md`: canlı 1.1.1 derleme beklemez, 1.2.0 için TEK test derlemesi |
| 10 | iOS: gönderilecek paket gerçek telefonda | DENENMEDİ | TestFlight'tan güncelleme, 3 soğuk açılış, giriş, ana ekran, bir oy ver |
| 11 | iOS SDK | BİLİNİYOR, FARKLI | Mac denemesi Xcode 27.1. Gönderim paketi GitHub makinesinde (macos-26, `eas build --local`; EAS bulutu değil, eas.json'daki image satırı etkilemez). Son derleme (13 Aralık) Xcode 26.6, iOS 26.5 SDK. Yani Mac'te denenen paket gönderilenle aynı SDK değil. Apple Nisan 2027'den sonra iOS 27 SDK istiyor. Yeni derlemede sürüm "Xcode version" adımından okunur |
| 12 | Son uygulama kodu | `50a3a14` | 51e14ac üstüne iki düzeltme (sonuç penceresi, hediye listesi), CEO onayı 2026-12-22, bağımsız okuma temiz. Yukarıdaki emülatör satırları 51e14ac ile geçti; bu uçla kısa tekrar masaüstünde bekliyor |

## Denendi / denenmedi
| Konu | Android | iPhone |
|---|---|---|
| iPhone doğum tarihi alanı (2026-12-22 düzeltmesi) | yok | denenmedi |
| E-posta ile giriş, kayıt | denendi (emülatör) | denenmedi (1.2.0) |
| Google ile giriş | denenmedi | denenmedi |
| Apple ile giriş | yok | denenmedi |
| 1.1.1'den yükseltme | denendi (emülatör) | denenmedi (web'de denendi) |
| Günlük hatırlatma, paylaşma penceresi, video | denendi (emülatör) | denenmedi |
| Yarış haberi bildirimi | denenmedi (test paketinde bildirim dosyası yok) | denenmedi |
| Üretici kaydı ve tanıtım yükleme | denendi (emülatör, 360x640) | denenmedi |
| Yükleme: çok uzun ya da çok büyük video, kötü bağlantı | denenmedi | denenmedi |
| Logo ve banner yükleme (25 Aralık turu) | denenmedi | denenmedi |
| Normal boy ekranda üretici kaydı (25 Aralık turu) | denenmedi | denenmedi |
| İnceleme sonrası yayın: "In review" satırı, onay, canlıda görünme (25 Aralık turu, yerel sunucu) | denenmedi | denenmedi |
| Android 10 ve 15, gerçek telefon | denenmedi | gerçek iPhone denenmedi |
| Uygulama bağlantıları (davet) | denendi (emülatör, kapalı ve arka planda) | denenmedi |
| Büyük yazı, küçük ekran | denendi (Mac testleri) | denendi (Mac testleri), zincirde en büyük yazı hariç |
