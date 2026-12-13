# İçerik üreticisi ekonomisi uzmanı: 1.1.0 incelemesi (2026-12-08)

İki uzman, iki açı. A: yarış üreticiye ne veriyor (bayrak, üretici zincirleri, dikkat). B: ürün "reklamların sosyal medyası" olarak kalıyor mu, yoksa tanıtımlardan uzaklaşıyor mu.

## Uzman A: üreticiye etkisi

* İyi: üretici zincir kurabiliyor ve davet edebiliyor, kendisi sayılmıyor. Para, Pro ve kişi başına ödül yok. Toplu tahmin sınırı (aynı saatte aynı promoya 10'dan fazla üye) üreticinin kendi kitlesiyle listeleri şişirmesini kesiyor. Doğru.
* Sorun 1: bayrak uygulamada hiç kurulmuyor. `api.startChain` sadece ad gönderiyor, `flagHandle` yok; sunucu da üretici kendi zincirini kurunca bayrağı ona bağlamıyor (`services/api/src/chains.js` yaklaşık satır 144). Yarış ekranındaki "@haulingempire" yalnız örnek veride var. Yani tasarımdaki asıl büyüme motoru (üretici kendi kitlesini getirir) üreticiye görünür bir şey vermiyor.
* Sorun 2: yarış şeridindeki `@handle` düz yazı (`ChainViews.tsx` satır 222), üretici sayfasına gitmiyor. Davet sayfası (`z/[code].tsx`, `/v1/invites/:code`) zincirin hangi üreticinin bayrağını taşıdığını söylemiyor.
* Üretici stüdyosunda zincirden gelen ilgi (takip, kayıt) görünmüyor. Sonraki sürüme kalabilir.

## Uzman B: reklamların sosyal medyası kalıyor mu

* İyi: sayılmak ve canlı kalmak tahmin istiyor, yani zaman yine akışta, videoların başında geçiyor. Yarış listeleri tanıtım listelerinden ayrı, Hit Score ve Today's Drop'a dokunmuyor.
* Risk: beş zincir ekranında hiç tanıtım yok. Halka, koltuk, ağaç ve kulvar var; video yok. Yarış kendi başına bir oyun gibi okunuyor. Bayrağın üretici sayfasına gitmesi bu bağı geri kurar; indirme düğmesi yine eklenmemeli (3.2.2(i) geçmişi).
* Küçük: zincir ekranında "you" yazısı yazı tipsiz (serif) görünüyor, yarışta "to..." kesik (`390-ok-chain.png`, `390-ok-race.png`).

## Puanlar

| Başlık | Puan | Kanıt |
|---|---|---|
| Geri dönüş | 8 | 7 günde bir tahmin kuralı haftalık dönüş sebebi ve dönüş akışa çıkıyor. |
| Oturum süresi | 8 | Sayılmak için iki günde 3 tahmin gerekiyor, süre videolarda geçiyor. |
| Özgünlük | 8 | Üretici bayraklı zincir yarışı bu kategoride yeni, solan halka fikri taze. |
| Marka ve görünüm güvenliği | 9 | Lacivert, beyaz, sarı vurgu, kendi halka ve çift ok çizimi, OFL yazı tipleri. |
| Alan puanım (üretici ekonomisi) | 7 | Bayrak uygulamada hiç kurulmuyor ve tıklanmıyor, üretici yarıştan görünürlük almıyor. |

## 8'e çıkarmak için en küçük değişiklikler (sırayla)

1. `services/api/src/chains.js` `POST /v1/chains`: kuran kişi üreticiyse `flag_profile_id` onun kendi profil id'si olsun (`flagHandle` gerekmesin).
2. `apps/mobile/src/ui/chain/ChainViews.tsx` satır 222: `@handle` dokununca `/creator/<handle>` açsın (indirme düğmesi yok, sadece profil).
3. `services/api/src/chains.js` `/v1/invites/:code` bayrak handle'ını döndürsün; `apps/mobile/src/app/z/[code].tsx` ve `web/landing/public/z.js` tek satır "@handle bayrağı altında" göstersin.
4. Nit: `ChainArt.tsx` "you" etiketine uygulamanın yazı tipini ver; yarışta "to 1,000" kesilmesin.

1 ve 2 yapılırsa alan puanı 8 olur. Bu bir hukuk görüşü değildir.

## Yeniden puan (2026-12-08 akşam)

106e959 kontrol edildi.

* Düzeltme 1 yapıldı ve doğru: `chains.js` `POST /v1/chains` içinde kuran kişi üreticiyse bayrak onun kendi profili oluyor, `flagHandle` gerekmiyor. Test var (`maker2` zinciri liderlikte `flag: "maker2"`).
* Düzeltme 2 yapıldı: `ChainViews.tsx` yarış şeridinde `@handle` altı çizili bir bağlantı, dokununca `/creator/<handle>` açılıyor (sayfa var). İndirme düğmesi eklenmemiş, doğru. Küçük not: dokunma alanı yazı kadar, 44 pt değil.
* Düzeltme 3 yapılmadı: davet sayfası hâlâ bayrağı söylemiyor. Sonraki küçük iş olarak kalsın.
* Ek iyi: inceleme altındaki üye başkalarına "bekliyor" görünüyor, davet açılışı sayılıyor.

| Başlık | Puan | Kanıt |
|---|---|---|
| Geri dönüş | 8 | Haftalık tahmin kuralı değişmedi, dönüş akışa çıkıyor. |
| Oturum süresi | 8 | Sayılmak için tahmin gerekiyor, süre videolarda geçiyor. |
| Özgünlük | 8 | Üretici zinciri artık gerçekten üreticinin bayrağını taşıyor. |
| Marka ve görünüm güvenliği | 9 | Görünüm değişmedi, kendi çizimler ve OFL yazı tipleri. |
| Alan puanım (üretici ekonomisi) | 8 | Bayrak kuruluyor ve üretici sayfasına götürüyor, üretici yarıştan görünürlük alıyor. |

Sonuç: geçti. Bu bir hukuk görüşü değildir.
