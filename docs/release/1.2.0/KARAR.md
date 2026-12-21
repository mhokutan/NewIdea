# 1.2.0 kapısı, belge 4: KARAR (taslak, 2026-12-21; son hal 27 Aralık, TEST belgesinden sonra)

## Soru (CEO): 20 gündür yeni gerçek profil yokken 1.2.0'daki yenilikler mi, yoksa ilk giriş ve ilk çağrı mı öne alınmalı?
**Cevap: ilk giriş ve ilk çağrı.** Gerekçe (DAVRANIS): Drop'u gören 44 cihazdan 3'ü çağrı yaptı; Android'de giriş yapan 3 kişinin 0'ı profil açtı; gerçek kişiden zincir daveti 0; hiçbir çağrı puan almadı. Zincir yarışı, davet ve skor, ilk çağrıyı ve profili geçen kişi olmadan çalışmaz; şu an o kişi yok.
Bu yüzden:
1. **1.2.0 çıksın** ama "yeni özellik sürümü" olarak değil, ilk giriş sürümü olarak: içindeki kayıt düzeltmeleri (kullanıcı adı kilidi, "Tahminlerini sakla" sonrası profil, adım olayları), ilk açılışta yarış penceresinin çıkmaması (1.1.1'de Android'de 12 cihaz ilk açılışta pencereyi gördü, hiçbiri çağrı yapmadı), tahmin bileti ve davet düzeltmeleri zaten bu amaca hizmet ediyor. Yeni özellik eklenmez.
2. **Sunucu tarafı hemen (derleme beklemeden, onayla):** beta puanlama ve herkese aynı Drop (`feat/api-puanlama-beta`), ki ilk çağrı bir hafta içinde sonuç ve puan görsün.
3. **1.2.0'dan sonraki iş sırası:** yalnız ilk çağrı ve kayıt, ölçüt tutana kadar yeni özellik yok. Ölçüt: Drop'u görenlerin en az %20'si ilk çağrıyı yapar; Android'de giriş yapanların en az yarısı profili bitirir (1.2.0 olaylarıyla 7 günde ölçülür).

## D) İlk ekran: neden çağrı yapılmıyor, 1.2.0'a sığacak tek değişiklik
Bulgular:
* Giriş duvarı değil: misafir 3 çağrıyı girişsiz yapabiliyor (1.0.3'ten beri).
* 1.1.1'de ilk açılışta zincir yarışı penceresi akışın üstüne çıkıyordu (Android'de 12 cihaz). 1.2.0'da düzeldi (3. çağrı ya da 2. oturumdan sonra).
* **1.2.0'da misafirin ilk ekranında ne yapacağını söyleyen satır yok:** 1.1.1'deki "Make your call. Results in 7 days." şeridi tasarım sadeleşmesinde (a17bb0d) kaldırıldı. İlk ekranda yalnız "Not for me / Will blow up" çubuğu var; neyin tahmin edildiği ve sonucun ne zaman geleceği yazmıyor.
* Düğme yeri: çağrı çubuğu altta, başparmak bölgesinde; sorun yer değil, anlam.
**Öneri (tek değişiklik):** hiç çağrısı olmayan misafirde ilk tanıtımda çağrı çubuğunun hemen üstünde tek satır: "Bu tanıtım tutacak mı? Tahmin et, sonuç 7 günde." (6 dil), ilk çağrıdan sonra bir daha görünmez. Kod: PromoReel'de tek koşullu satır + 6 dil metin; yarım gün. Ölçüm: `guest_first_call / drop_view`. CEO evet derse 25 Aralık listesine girer.

## E) Diğer kararlar (CEO 2026-12-21)
* Mac R10 ile R14: "tarayıcı testi + denetimle kapandı, cihazda denenmedi" (geçti denmez).
* Google nonce: 1.2.0'a alınamadı (ücretsiz kütüphanede yok); sonraki sürüm, lisans sahip kararı.
* Apple token iptali: sonraki sürüm; sahipten gereken bilgiler PLAN-DURUM C'de.
* Gönderim günü panel maddeleri masaüstü kutusunda kalır.
* Mağaza görselleri: es 5 görsel, 02/03 tarihli kalır.

## Derleme kapısı (28 Aralık; tutmazsa 4 Ocak)
| Şart | Durum |
|---|---|
| PLAN-DURUM | ilk hal 2026-12-21 |
| DAVRANIS | ilk hal 2026-12-21 |
| Android kayıt kanıtı (masaüstü kutusu) | bekliyor |
| TEST (tarayıcıda ana akışlar, 1.1.1'den yükseltme, 6 dil) | 27 Aralık |
| Sahip "build al" | CEO alır |
