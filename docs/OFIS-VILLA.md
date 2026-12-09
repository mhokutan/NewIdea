# Ofis villası (ilk sürüm, 2026-12-09)

Sahip isteği (2026-12-08, CEO aracılığıyla): "ofiste 360 derece gezmek istiyorum ve bunu villa gibi bir şey yap".
Dal: `feat/ofis-villa` (üstünde `feat/zincir` ve Toplantı Odası). Canlı değil; canlıya alma sahibin bu geliştirici oturumuna yazdığı sözle (site ve API dağıtımı).

## Bu sürümde olan
* **360° gez:** ofis sahnesinin üstünde "360° gez" ve "Ev görünümü" düğmeleri. Gezinti açıkken: sürükle ile tam tur dön, tekerlek ve iki parmakla yaklaş ve kaydır, WASD ya da ok tuşlarıyla yürü (sahne odaklıyken). Bakış noktası villa arazisinin içinde kalır; kamera ortografik ve zeminin altına inemez, bu yüzden duvarın içine girme sorunu olmaz. "Ev görünümü" plan görünümüne döner. Kişiye dokununca eskisi gibi kişi paneli açılır.
* **Villa dışı:** evin çevresinde çim, güney tarafında ahşap teras, havuz ve şezlonglar, çevrede alçak poligonlu ağaçlar. Hepsi kodla çizilen basit şekiller (indirilen model yok); ağaçlar tek çizim çağrısında (instanced), telefonda akıcı kalsın diye.
* **Toplantı odası:** dinlenme alanındaki koltuklar ve yuvarlak masa toplantı köşesi oldu; `office_messages` içindeki son mesajlar (masaüstünde 3, telefonda 1) masanın üstünde balon olarak görünür (Toplantı Odası bölümüyle aynı veri, tür rengiyle). Ayrı bir oda planı büyütüp isim balonlarını sığdırmıyordu, bu yüzden köşe seçildi.
* **POLERIS odası:** `poleris-` önekli kimlikler kendi odalarında (renk camgöbeği); kimse yokken oda açılmaz.
* **Kişilikler:** `public/office/personas.json` yeni kimliklerle güncellendi (hauling-sosyal, hauling-tempo, hauling-yurtdisi, hauling-p1, hauling-p2, hauling-p3, hauling-h1, hauling-plan, hauling-apple, dropolis-iap, dropolis-apple, dropolis-asset, dovelet-ui, dovelet-desktop, poleris-ui, poleris-desktop); eski kayıtlar duruyor, listede olmayan kimlik görünmez.

## Önizleme
`docs/office-screenshots/villa-genel.png` (masaüstü genel plan, çim, teras, havuz, toplantı balonları), `villa-oda.png` (gezinti açık, döndürülmüş ve yaklaşılmış), `villa-toplanti.png` (390 telefon, toplantı balonları).

## Testler
`node --test web/landing/tests/office.test.mjs`: 15 test geçiyor (yeni: villa testi; mevcut pano, notlar, görev kartları ve isim balonu testleri bozulmadı).

## Sonraki adımlar (ikinci sürüm için öneri)
* İki katlı villa ve oda oda gerçek duvarlar (şu an cam odalar plan içinde; kamera ortografik olduğu için birinci şahıs yürüyüş yok). Birinci şahıs görünüm istenirse perspektif kameraya geçiş ve duvar çarpışması gerekir (yaklaşık 1 ile 2 gün).
* Kişiye ya da odaya dokununca kameranın yumuşak geçişle oraya gitmesi (şu an kişi paneli açılıyor).
* Gece havuz ışığı, teras lambaları.

## Lisans
Yeni dış model yok; çimen, teras, havuz ve ağaçlar kodla çizildi. Mevcut modeller CC0 (`web/landing/CREDITS.md`).
