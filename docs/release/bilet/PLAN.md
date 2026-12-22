# Bilet arayüzü: plan (promovote-dev, 2026-12-21)

Karar: sahip yönü beğendi (2026-12-21). 1.2.0'a girmez, ondan sonraki sürümün işi. Tasarım: dal `feat/ui-calisma-2026-12`, `docs/tasarim/ui-2026-12/`.

## Sıra
1. **Kayıt ekranı** (tek ekran). Önce bu: Google ile gelen 10 gerçek hesabın hiçbiri profil açmadı.
2. **Tahmin bileti** (Seçki tuşları, tahminden sonra kopan bilet, sonuç tarihi).
3. Sonuç paneli, sonra profil.
4. "Günün seçkisi" menüsü (Takip, Yeni, Ekip seçimi). Tahmin biletiyle aynı sürümde olmalı, çünkü üst sekmeler oraya taşınıyor.

## Kodlamadan önce
| İş | Durum |
|---|---|
| Eksik menü, büyük yazı halleri, kayıt hata halleri çizimi | yapılıyor |
| Tek ekran kayıt API'de deneme | bitti, aşağıda |
| Çizimlerin sahibe gösterilmesi | bekliyor |

## Tek ekran kayıt: API denemesi
Dal `feat/tek-ekran-kayit`, `services/api/test/onboarding-single-screen.test.mjs` (4 yeni test, yerel boş veritabanı, gerçek API kodu). **Sunucuda değişiklik gerekmiyor.**
* Ad, kullanıcı adı, doğum tarihi ve onay ile Kaşif profili açılıyor; hemen tahmin yapabiliyor.
* İlgi alanları sonra `PATCH /v1/me` ile kaydoluyor.
* Kural: uygulama `bio`, `links` ve `interests` alanlarını hiç göndermemeli. Boş liste gönderirse 400 alır.
* Onay yok, tarih yok, ad alınmış, 18 yaş altı: bugünkü cevapların aynısı.
* Denenmedi: gerçek telefon, gerçek Apple ve Google girişi.

## Tek ekran kayıt: uygulama kodu (dal `feat/bilet-kayit`)
Yazıldı, telefonda denenmedi. Ekran `apps/mobile/src/ui/Onboarding.tsx`, kurallar `src/lib/sign-up.ts`, ilgi alanı sorusu `src/ui/InterestsSheet.tsx`. Tarayıcı denemesi: `apps/mobile/scripts/web-flow/sign-up.mjs` ve `sign-up-layout.mjs`.
* Bilette "24 saat içinde kaydet" yerine "Tahminden sonra 24 saat içinde kaydet" yazıyor: süre tahminle başlıyor.
* Telefonda bekleyen tahmin yoksa bilet çizilmiyor, başlık "Seni tanıyalım".
* 18 yaş altı ekranında "Hesap açılmadı" yerine "Profil açılmadı" yazıyor: giriş yapınca kısa süre bir kullanıcı kaydı oluşuyor, API onu siliyor.
* Tarih seçicinin sınırı değişmedi: telefonda 18 yaş altı bir tarih neredeyse seçilemiyor. İstisna: sınır telefonun yerel gününe göre, sunucu yaşı UTC'ye göre sayıyor. UTC'nin doğusunda (örneğin İstanbul'da 00:00 ile 03:00 arası) tam bugün 18 olan tarih sunucuda 17 sayılır ve 18 yaş altı ekranı çıkar; seçici de o tarihte açılıyor. Sınır ve bu saat farkı birlikte karara bağlanmalı. Karar sahibin ve hukukçunun.

## Önerilen kararlar
* **İlgi alanları nerede sorulsun:** ilk kez "İzlemeye devam et"e basınca, bir kez, geçilebilir. Bugün ilgi alanı yalnız o sıralamayı etkiliyor, Günün seçkisini etkilemiyor.
* **Üretici:** kısa ekranda "Üretici misin?" bağlantısı; üreticinin adım adım kaydı bugünkü gibi kalır (açıklama ve link zorunlu).

## Kabul ölçüsü
* Önceki ve sonraki sürüm için: kayıt ekranını görenden profili bitirene oran (`onb_view`, `onb_submit`, `onboarding_done`, sürüme göre).
* İki tahmin tuşu aynı boyda; tahminden önce kalabalık oranı yok.
* 6 dil, 320 genişlik, yüzde 200 yazı.
