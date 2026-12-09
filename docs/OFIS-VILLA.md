# Ofis villası (ilk sürüm, 2026-12-09)

Sahip isteği (2026-12-08, CEO aracılığıyla): "ofiste 360 derece gezmek istiyorum ve bunu villa gibi bir şey yap".
Dal: `feat/ofis-villa` (üstünde `feat/zincir` ve Toplantı Odası). Canlı değil; canlıya alma sahibin bu geliştirici oturumuna yazdığı sözle (site ve API dağıtımı).

## Bu sürümde olan
* **360° gez:** ofis sahnesinin üstünde "360° gez" ve "Ev görünümü" düğmeleri. Gezinti açıkken: sürükle ile tam tur dön, tekerlek ve iki parmakla yaklaş ve kaydır, WASD ya da ok tuşlarıyla yürü (sahne odaklıyken). Bakış noktası villa arazisinin içinde kalır; kamera ortografik ve zeminin altına inemez, bu yüzden duvarın içine girme sorunu olmaz. "Ev görünümü" plan görünümüne döner. Kişiye dokununca eskisi gibi kişi paneli açılır.
* **Villa dışı:** evin çevresinde çim, güney tarafında ahşap teras, havuz ve şezlonglar, çevrede alçak poligonlu ağaçlar. Hepsi kodla çizilen basit şekiller (indirilen model yok); ağaçlar tek çizim çağrısında (instanced), telefonda akıcı kalsın diye.
* **Toplantı Odası (2026-12-09):** dinlenme alanında yuvarlak masa, dört sandalye ve "TOPLANTI ODASI" tabelası. `office_messages` tablosuna yeni satır gelince yazan kişi masasından kalkıp masaya yürür, alıcı da gelir (`ceo` ise CEO; `all` ise CEO ve o an boşta iki kişi; başka kimlikse o kişi; `owner` ise yalnız yazan). Karşılıklı dururlar; yazanın balonunda metnin ilk 120 karakteri ve "..." görünür, balona dokununca tam metin yan panelde açılır. `reply_to` cevapları alıcının balonu olarak sırayla çıkar (5 saniyede bir). 20 ile 30 saniye sonra herkes masasına ve kendi duruşuna döner (çalışan yine yazar, bekleyen yine ayakta). Aynı anda çok mesaj gelirse sıraya girer; bir sonraki toplantı öncekiler masaya dönünce başlar. Sayfa ilk açıldığında son 10 dakikanın mesajları tarayıcı başına bir kez oynar (görülen kimlikler tarayıcıda saklanır); eskiler yalnız "Toplantı Odası" listesinde. Tür rengi: takıldı kırmızı, soru sarı, bitti yeşil, sahip mor ve belirgin. Toplantı sürerken altta "Toplantıda: X ile Y" şeridi; dokununca kamera masaya gider. Metin her zaman textContent ile; link, e-posta, anahtar ya da uzun sayıya benzeyen kısım balonda "…" olur. `KARAKTER:` satırları toplantı açmaz. Gerçek mesaj varken eski rastgele masa toplantıları (startMeeting) çalışmaz; mola, kahve ve sohbet sürer. Hareketi azaltma açıksa kimse yürümez, balonlar masanın çevresinde görünür.
* **Karakterler (2026-12-09):** her oturum `office_messages` tablosuna kendi `KARAKTER:` satırını yazdı. Satırlar `web/landing/content/office-karakter.json` içinde (kimlik başına en yeni satır), `python3 web/landing/scripts/office_karakter.py` bunları `public/office/personas.json` içine çevirir: isim, beden (kadın ya da erkek model), yaş, konuşma tarzı, hikaye, uzmanlık, sever, sevmez, masasında ve bir `look` bloğu (saç rengi, kıyafetin ana ve ikinci rengi, gözlük, kulaklık, şapka, tablet). Model eldeki ücretsiz CC0 karakterlerle olabildiğince uyar: saç ve kıyafet renkleri ortak renk atlasının sütunlarından (lacivert, mavi, sarı, turuncu, kırmızı, yeşil, krem, siyah, gri, beyaz), aksesuarlar kodla çizilen basit parçalar. Kişi panelinde "Masasında" satırı da var. 22 kimlik kendi karakterini yazdı.
  * **KARAKTER satırı olmayanlar** (rolden ya da eski kayıttan): `dovelet-desktop`, `empire-desktop`, `hauling-p3`, `poleris-desktop`, `robo-works`. Satır gelince betiği yeniden çalıştırmak yeter.
* **POLERIS odası:** `poleris-` önekli kimlikler kendi odalarında (renk camgöbeği); kimse yokken oda açılmaz.
* **Kişilikler:** `public/office/personas.json` yeni kimliklerle güncellendi (hauling-sosyal, hauling-tempo, hauling-yurtdisi, hauling-p1, hauling-p2, hauling-p3, hauling-h1, hauling-plan, hauling-apple, dropolis-iap, dropolis-apple, dropolis-asset, dovelet-ui, dovelet-desktop, poleris-ui, poleris-desktop); eski kayıtlar duruyor, listede olmayan kimlik görünmez.

## Önizleme
`docs/office-screenshots/villa-genel.png` (masaüstü genel plan, çim, teras, havuz), `villa-oda.png` (gezinti açık, döndürülmüş ve yaklaşılmış), `villa-toplanti.png` (390 telefon, toplantı balonu ve şerit), `villa-toplanti-masa.png` (masaüstü, yazan ve CEO masada, balon).

## Testler
`node --test web/landing/tests/office.test.mjs`: 15 test geçiyor (villa testi toplantı yürüyüşünü, şeridi, KARAKTER satırının toplantı açmadığını ve balona dokununca panelin açıldığını da kontrol eder; mevcut pano, notlar, görev kartları ve isim balonu testleri bozulmadı).

## Sonraki adımlar (ikinci sürüm için öneri)
* İki katlı villa ve oda oda gerçek duvarlar (şu an cam odalar plan içinde; kamera ortografik olduğu için birinci şahıs yürüyüş yok). Birinci şahıs görünüm istenirse perspektif kameraya geçiş ve duvar çarpışması gerekir (yaklaşık 1 ile 2 gün).
* Kişiye ya da odaya dokununca kameranın yumuşak geçişle oraya gitmesi (şu an kişi paneli açılıyor).
* Gece havuz ışığı, teras lambaları.

## Lisans
Yeni dış model yok; çimen, teras, havuz ve ağaçlar kodla çizildi. Mevcut modeller CC0 (`web/landing/CREDITS.md`).
