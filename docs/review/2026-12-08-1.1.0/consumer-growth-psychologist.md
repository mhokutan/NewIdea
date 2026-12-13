# Tüketici büyüme psikoloğu: 1.1.0 incelemesi (2026-12-08)

İki uzman, iki açı. A: zincir yarışı insanları geri getirir mi. B: karanlık desen, arkadaş baskısı, adalet.

## Uzman A: geri dönüş döngüleri

* İyi: "canlı halka" kuralı (son 7 günde bir tahmin) haftalık bir dönme sebebi. Sayılmak için 2 günde 3 tahmin, yeni gelene ilk hafta alışkanlık kurdurur. Davet ekranı ("Mira sana bir koltuk ayırdı", 31 saat) kişisel ve net. "Son zamanlarda dalında" akışı ve imza anı (dalında biri sayılınca) iyi ödüller.
* Zayıf: yarışın tek girişi Profil sekmesindeki kart (`apps/mobile/src/app/(tabs)/me.tsx`). Push yok, Today's Drop'ta veya bir tahminden sonra zincirden hiç söz edilmiyor. "Halkan solmak üzere" bilgisi sadece zincir ekranını açan kişiye görünüyor. Yani döngünün tetikleyicisi yok, kullanıcı hatırlamak zorunda.

## Uzman B: karanlık desen ve adalet

* İyi: para yok, satın alma yok, kişi başına ödül yok, doğru tahmin şartı yok, "dürt" düğmesi yok, kimse silinmiyor, solan kişi tek tahminle dönüyor. 48 saatlik sayaç gerçek bir kuralı gösteriyor, sahte aciliyet değil.
* Sorun: davet eden kişi, arkadaşının "İnceleniyor / Kontrol" durumunu adıyla görüyor (`ChainViews.tsx` satır 139, 152, 191). Aynı tableti paylaşan bir çift veya aile otomatik olarak incelemeye düşebiliyor; bu, masum bir arkadaşı hile şüphesiyle damgalar ve utandırır.
* Küçük risk: dal ağacında solan arkadaşlar adıyla sönük görünüyor. Davet edenin arkadaşını sıkıştırmasına yol açabilir. Kabul edilebilir, çünkü dürtme düğmesi yok; böyle kalmalı.

## Puanlar

| Başlık | Puan | Kanıt |
|---|---|---|
| Geri dönüş | 7 | Haftalık "canlı" kuralı güçlü ama yarışa giden tek yol Profil kartı, uygulama içinde hatırlatan bir an yok. |
| Oturum süresi | 8 | Sayılmak ve canlı kalmak tahmin istiyor, bu yüzden zaman akışta geçiyor; zincir ekranı kısa ve net. |
| Özgünlük | 8 | Davet zincirleri yeni değil, ama solan ve geri dönen halkalar, koltuk bileti ve ağaç bu kategoride taze. |
| Marka ve görünüm güvenliği | 9 | Lacivert, beyaz, sarı vurgu ve kendi çift ok simgesi; açık lisanslı yazı tipleri, başka bir markaya benzemiyor. |
| Alan puanım (büyüme etiği) | 7 | Baskı düşük ve adil, ama "İnceleniyor" durumunun arkadaşlara adıyla gösterilmesi bir damgalama riski. |

## 8'e çıkarmak için en küçük değişiklikler (sırayla)

1. **Geri dönüş tetikleyicisi (uygulama içi, push değil):** `apps/mobile/src/app/(tabs)/index.tsx` Today's Drop bitiş kartına tek satırlık zincir kartı ekle (`api.myChain()`): "Zincirin: 37 canlı halka. Senin halkan 2 gün sonra solar." Sadece kişinin kendi durumu, arkadaş adı yok. Dokununca `/chain`. Yarış kapalıyken (404) gizli.
2. **İncelemeyi gizle:** `services/api/src/chains.js` ağaç ve koltuk cevabında (yaklaşık satır 327) başkasına giden `review` durumunu `pending` olarak gönder; "İnceleniyor" yazısı sadece kişinin kendisine görünsün. `ChainViews.tsx` 139, 152, 191 bu durumda "Bekliyor" göstersin.
3. Dal ağacında solan arkadaş için dürtme düğmesi veya bildirim eklenmesin; bunu `docs/ZINCIR-YARISI-TASARIM.md` içine kural olarak yaz.

1 ve 2 yapılırsa Geri dönüş 8 ve alan puanı 8 olur. Bu bir hukuk görüşü değildir.

## Yeniden puan (2026-12-08 akşam)

106e959 kontrol edildi.

* Düzeltme 1 yapıldı: Today's Drop bitiş kartında `ChainLine` var (`index.tsx`). Sadece kişinin kendi zinciri ve canlı halka sayısı, arkadaş adı yok, 44 pt, dokununca `/chain`, yarış kapalıyken gizli. Zincirde olmayana "5 arkadaşını davet et" satırı çıkıyor. Satır "2 gün sonra solar" demiyor ama "bugünkü tahminlerin seni canlı tutar" diyor; yeterli.
* Düzeltme 2 doğru yapıldı: `chains.js` içinde `shownStatus` koltuk ve ağaç cevabında `review` durumunu başkalarına `pending` gönderiyor, çizimde de bekliyor gibi görünüyor. Test eklendi.
* Düzeltme 3 (dürtme yok kuralı) tasarım belgesine yazılmamış. Puanı düşürmüyor ama yazılması iyi olur.

| Başlık | Puan | Kanıt |
|---|---|---|
| Geri dönüş | 8 | Her gün biten drop kartı artık zinciri hatırlatıyor. |
| Oturum süresi | 8 | Satır tahmine yönlendiriyor, zaman akışta kalıyor. |
| Özgünlük | 8 | Solan ve dönen halka, koltuk bileti ve ağaç değişmedi. |
| Marka ve görünüm güvenliği | 9 | Kendi çift ok simgesi ve renkleri, başka markaya benzemiyor. |
| Alan puanım (büyüme etiği) | 8 | İnceleme durumu artık başkalarına gösterilmiyor, damgalama riski kalktı. |

Sonuç: geçti. Bu bir hukuk görüşü değildir.
