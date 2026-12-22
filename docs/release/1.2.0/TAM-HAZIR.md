# 1.2.0 tam hazır listesi

Sahip kuralı (kalıcı, aynen): "bu butun uygulama ve oyunlar icin soyliyorum ; tam hazir olmadan build alma ve magazaya gonderme olmasin".
Bu liste dolmadan mağaza derlemesi yok. Hedef 28 Aralık 2026; eksik varsa 4 Ocak 2027. Derleme ve gönderme ayrıca sahibin evetini ister.

| # | Şart | Durum (2026-12-22) | Kanıt |
|---|---|---|---|
| 1 | Kapsam donmuş | AÇIK | 25 Aralık akşamı, commit buraya yazılır |
| 2 | Bütün testler son uçta yeşil | bugün yeşil, donunca yeniden | uygulama 294/294, sunucu 127/127, tsc temiz, lint 0 hata |
| 3 | Bağımsız okumada açık yüksek ya da orta bulgu yok | SÜRÜYOR | iki tur okundu, bulgular düzeldi; masaüstü son farkı okuyacak |
| 4 | Sunucu düzeltmeleri canlıda | AÇIK, sahip onayı ister (1.2.0 teknik olarak bunsuz da çalışır) | `feat/api-1222`, 127/127; dalda artık tek API kopyası var, `docs/ops/api-1222-yayin-kutusu.md` |
| 5 | Ekran ve 6 dil kontrolü | bugün tamam, donunca yeniden | 72 ekran, 320 ve 390 genişlik; yeni metinler ana dili konuşan biri tarafından okunmadı |
| 6 | Kayıtta son adım baştan açılıyor (emülatör) | AÇIK, masaüstü | tarayıcıda geçti |
| 7 | Android kayıt yolu A, A2, B, D | GEÇTİ | emülatör, e-posta yolu |
| 8 | 1.1.1 karşılaştırması | AÇIK, masaüstü | |
| 9 | Android'de gerçek Google girişi | AÇIK | `docs/prompts/google-giris-denemesi.md`: canlı 1.1.1 derleme beklemez, 1.2.0 için TEK test derlemesi |

## Denendi / denenmedi
| Konu | Android | iPhone |
|---|---|---|
| iPhone doğum tarihi alanı (2026-12-22 düzeltmesi) | yok | denenmedi |
| E-posta ile giriş, kayıt | denendi (emülatör) | denenmedi (1.2.0) |
| Google ile giriş | denenmedi | denenmedi |
| Apple ile giriş | yok | denenmedi |
| 1.1.1'den yükseltme | denenmedi (web'de denendi) | denenmedi (web'de denendi) |
| Bildirim, paylaşma penceresi, video | denenmedi | denenmedi |
| Uygulama bağlantıları (davet) | denenmedi | denenmedi |
| Büyük yazı, küçük ekran | denendi (Mac testleri) | denendi (Mac testleri), zincirde en büyük yazı hariç |
