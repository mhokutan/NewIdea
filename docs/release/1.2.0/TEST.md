# 1.2.0 kapısı, belge 3: TEST (başladı 2026-12-21, son hal 27 Aralık)

Kural (sahip, CEO 2026-12-21): simülatör turu yok; tarayıcıda ana akışlar + otomatik testler + denetim. Tek istisna: Android kayıt kanıtı kutusu (masaüstü). Sonuçlar "geçti / kaldı / denenmedi" diye yazılır; cihazda denenmeyen hiçbir şey "geçti" sayılmaz.

## Ortam
* Web derlemeleri: 1.2.0 = feat/ui-1.2-codex, 1.1.1 = paylaşılan dal 7506311 (yalnız web'de açılsın diye KeyboardSafe'e 2 satır web koruması). `npx expo export -p web`.
* API taklidi: Playwright route ile (canlı veri yok). Betikler `apps/mobile/scripts/web-flow/`.
* Otomatik: uygulama `node --test tests/*.test.mjs` (255), API `npm test` (100), site (67), Dropolis (151).

## Sonuçlar
| Akış | 1.2.0 | 1.1.1 | Not |
|---|---|---|---|
| Kayıt, Kaşif, normal ad, sonuna kadar (profil POST) | GEÇTİ (web) | GEÇTİ (web) | onboarding-flow.mjs ok-full |
| Kayıt, Türkçe ad (Şükrü Öz → sukruoz) | GEÇTİ (web) | GEÇTİ (web) | |
| Kayıt, kullanıcı adı kontrolü bir kez bağlantı hatası | GEÇTİ (uyarı, yeniden dener, 4. denemede İleri açık) | KALDI (İleri yazısız ve kalıcı kapalı) | kök neden belgesi |
| Kayıt, kontrol hiç çalışmıyor | GEÇTİ (uyarı + Tekrar dene) | KALDI (yazı yok) | |
| Kayıt, kontrol hata + kayıt başarılı (CEO öneri b) | GEÇTİ (web): İleri açık, profil oluştu, 1 gönderim | | onboarding-flow.mjs down-full |
| Kayıt, kontrol hata + gönderimde 409 handle_unavailable | GEÇTİ (web): kullanıcı adı adımına döndü, "Bu kullanıcı adı alınmış" yazdı, yazılan ad ve kullanıcı adı duruyor | | down-taken409-full |
| Kayıt, "Profil oluştur"a 120 ms arayla çift basış | GEÇTİ (web): tek gönderim | | ok-double-full |
| Ad "Ayşe Yılmaz" kullanıcı adı | GEÇTİ: `ayseyilmaz` (koşuda bulundu: önce `ayseylmaz` çıkıyordu, ı harfi düşüyordu; düzeltildi) | KALDI | |
| Android kayıt (doğum tarihi penceresi, klavye) | GEÇTİ (emülatör, Android 14, e-posta yolu, 2d3a8b8, 2026-12-22): yol A, A2, B, D | masaüstü raporu | Google düğmesi ve hesap seçimi DENENMEDİ; yol C (1.1.1 karşılaştırma) bekliyor |

### Uçtan uca (gerçek API kodu, yerel boş veritabanı, tarayıcı; 2026-12-21)
Betikler `apps/mobile/scripts/web-flow/` (README orada). Uygulama 1.2.0 web derlemesi, API `feat/api-puanlama-beta`.
| Akış | 1.2.0 |
|---|---|
| Misafir: ilk ekranda açıklama satırı, 1. tahminden sonra kayboluyor, ilk açılışta yarış penceresi yok | GEÇTİ (web) |
| 3. tahmin → "Sonuçlarını gör" penceresi → giriş → hemen "Profilini tamamla" → profil | GEÇTİ (web) |
| 3 misafir tahmini yeni hesaba geçti (veritabanında 3 satır) | GEÇTİ (web) |
| Zincir kurma, Davetler, Yarış ekranı, davet oluşması | GEÇTİ (web) |
| Davet: küçük harfli bağlantı, misafir → giriş → "Önce profilini bitir" → profil → koltuk kendiliğinden, doğru hesapta | GEÇTİ (web). İlk koşuda KALDI: yarış penceresi giriş ekranının üstünü kapatıyordu; düzeltildi (5264ac1). 1.1.1'de aynı hata canlıda var |
| 1.1.1'den yükseltme: 1.1.1'de kurulan hesap 1.2.0'da açık kaldı, tahmin kaydedildi | GEÇTİ (web; telefonda oturum başka yerde saklanır, DENENMEDİ) |
| 6 dil x 6 ekran x 2 genişlik (320, 390): 72 ekran | Yatay taşma 0, çevrilmemiş ana metin 0. Bulunan ve düzeltilen: misafir satırı 320'de 5 dilde kesiliyordu. Kalan, bilerek tek satır: tanıtım başlığı ve açıklaması uzunsa "..." ile biter |

Denenmeyenler (geçti sayılmaz): Apple ve Google ile gerçek giriş, bildirimler, video oynatma, paylaşma penceresi, iOS bağlantıları; hepsi telefon ister. Profil adımlarının içi 6 dilde taranmadı.
Web'e özgü, telefonda olmayan görüntü: sekme çubuğu üstte ve akış başlıkları yanlış yerde.

## Otomatik testler (son)
Uygulama 283/283, API 107/107, site 67/67, Dropolis 162/162.

## Sıradaki
1. Android kayıt yolu C (1.1.1 karşılaştırma, masaüstü) ve imzalı derlemede gerçek Google girişi.
2. İmzalı derlemede yukarıdaki denenmeyenler.
