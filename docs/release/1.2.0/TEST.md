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
| "Tahminlerini sakla" ile giriş → profil | birim testi var; tarayıcıda DENENMEDİ | | 841fae1 |
| Android kayıt (doğum tarihi penceresi, klavye) | DENENMEDİ, masaüstü kutusu bekliyor | | derleme şartı |
| Oy (misafir 3 çağrı, bilet, misafir satırı) | DENENMEDİ: web derlemesinde akış sayfası başsız tarayıcıda dizilmiyor (çağrı çubuğu ekran dışında), düzeltilecek | | sıradaki iş |
| Davet: kod alanı, girişten sonra koltuk, eksik profil, kapalı/kendi davet | birim testleri + çürütme denetimi (c4eec00); tarayıcıda DENENMEDİ | | sıradaki iş |
| Zincir: Zincirim, Davetler, Yarış | DENENMEDİ | | sıradaki iş |
| 1.1.1'den yükseltme (saklı hesap, misafir çağrıları, bekleyen davet) | DENENMEDİ | | plan: 1.1.1 web'de durum bırak, aynı tarayıcı profilinde 1.2.0'ı aç (localStorage aynı köken) |
| 6 dil (en, es, tr, pt, de, fr) | metin anahtarı testleri geçiyor; ekran taraması DENENMEDİ | | plan: her ana ekran 6 dilde 320 ve 390 genişlikte ekran görüntüsü |

## Sıradaki (27 Aralık'a kadar)
1. Akış sayfasının web'de doğru dizilmesi (test düzeni için), sonra oy akışı ve misafir satırı.
2. Davet ve zincir akışları taklit API ile.
3. Yükseltme senaryosu.
4. 6 dil ekran taraması ve rapor.
