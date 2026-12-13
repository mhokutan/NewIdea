# PromoVote simgesi B

Karar: sahip, 2026-12-08 ("logo b olsun"). Beyaz zemin, lacivert (#0B1B3A) daire, üstte sarı (#FFD60A), altta beyaz çift ok. A ve C önerileri depoda kalır, kullanılmaz.
Mağazada simge ve görsellerin değişmesi bir sonraki build ile (renk geçişi kararı); gönderim sahibin o günkü evet'iyle. Bu dalda (`feat/renk-b`) hiçbir şey canlıya ya da mağazaya gitmedi.

## Dosyalar
| Ne | Dosya |
|---|---|
| Ana çizim | `icon-b.svg` (normal), `icon-b-small.svg` (64 px ve altı için kalın kesim: daha büyük daire, daha kalın oklar) |
| Uygulama simgesi (Expo, iOS ve Android boyutlarını bundan üretir) | `apps/mobile/assets/images/icon.png` (1024, saydamlık yok) |
| Android uyarlanabilir | ön katman `android-icon-foreground.png` (daire güvenli bölgede, 626 px içinde), arka katman `android-icon-background.png` (beyaz), `adaptiveIcon.backgroundColor` #FFFFFF |
| Android tema simgesi (tek renk) | `android-icon-monochrome.png` (daire, oklar oyuk) |
| Bildirim simgesi (Android, tek renk) | `notification-icon.png` 96 px, `app.json` içinde `expo-notifications` eklentisi, renk #0B1B3A |
| Açılış ekranı | açık: beyaz zemin, `splash-icon.png`; koyu: lacivert zemin, `splash-icon-dark.png` (dairenin çevresinde ince çizgi) |
| Uygulama içi logo | Giriş ekranı `icon.png` kullanıyor, otomatik B oldu. Başka logo kullanımı yok |
| Hazır boyut setleri (kontrol ve elle yükleme için) | `icon-set/ios/icon-{20..1024}.png`, `icon-set/android/mipmap-*.png`, `icon-set/android/play-store-512.png` |
| Küçük boyut kontrolü | `icon-set/kontrol/normal-{29,40,48}.png` ve `kalin-{29,40,48}.png`. Normal kesimde oklar 29 px'de inceliyor; 64 px ve altındaki hazır boyutlar ve favicon kalın kesimle üretildi |
| Site | `web/landing/public/favicon.svg` (kalın kesim), `admin-icon-180.png`, `admin-icon-512.png`, paylaşım görseli `og.png` (1200x630, lacivert) |
| Mağaza ekran görüntüsü taslakları (B ve Yön 1) | `magaza/1-zincir-1290x2796.png`, `2-yaris`, `3-koltuklar`; kaynak `magaza/kaynak/sablon.html` (yazı tipleri OFL 1.1, lisans dosyaları yanında) |

## Not
* iOS simgesi Expo tarafından 1024'ten küçültülür; küçük boyutlarda kalın kesimi kullanmak için elle simge seti gerekir. Şu an ana ekranda (60 pt ve üstü) normal kesim yeterli, Ayarlar (29 pt) ve Spotlight (40 pt) boyutları biraz ince kalabilir. Önerim: build öncesi simülatörde (Mac mini) bakılsın, gerekirse `ios.icon` için hazır set kullanılsın.
* Mağaza görüntüleri sadece zincir yarışını gösteriyor. Uygulamanın ana akışının B ile yeni görüntüleri, uygulama ekranları B'ye geçince alınacak.
