# Ofis villası

## Üçüncü tur (villa 3, 2026-12-09)

Sahip: "karakterleri büyüt yazıları küçült şimdi yap". Tasarım Stüdyosu incelemesi ve karakter taslakları da eklendi. Canlı değil.
* **Karakterler 1,4 kat büyük**, gölge elipsi de büyüdü. Saç biçimi kişiyi ayırır (KARAKTER satırındaki saç sözünden): tepe topuz (Derin), yan topuz (Vitrin), ensede düşük topuz (Nora Şafak), küt saç (Mina Defter), bıyık (Masa Usta), kısa saç. Ana giysi lacivert değilse kişinin kendi rengi (ör. bej, bordo); sarı yine göğüste tek küçük rozet; kişi başına tek aksesuar.
* **Yazılar sakin:** uzaktan yalnız oda etiketleri, takılan ve senden evet bekleyen kişiler için küçük rozet; diğerleri durum noktası. Yaklaşınca, bir odaya dokununca ya da gezintide en çok 8 kişinin adı görünür (dokunulan oda önce). Etiket kafanın üstüne çıkmaz. Balonlar 10,5 px, oda etiketleri 10 px. Toplantıda yalnız en yeni balon (masaüstü 220 px, telefon 160 px).
* **Telefon:** 3D sahne ekranın daha çoğunu alır, düğmeler küçük ama dokunma alanı 44 px, "Senden beklenen" düğmelerin üstünü kapatmaz (alta indi), pano kapalı başlar.
* **Ev hissi:** koridorda her kapının yanında tablo, koridor uçlarında ve antrede bitki.
* Önizleme: `villa3-genel.png`, `villa3-ic.png` (bekleyen kişinin yüzü), `villa3-toplanti.png`, `villa3-telefon.png`, `villa3-karakter.png`, `villa3-telefon-toplanti.png`. villa2 dosyaları duruyor.
* **Tasarım Stüdyosu villa 3 incelemesi:** oda etiketi hiç gizlenmez ve her şeyden önce yerleşir; etikette kişi sayısı ve tek durum ("HAULING EMPIRE · 11 · 1 takıldı"). Kişi balonunda rol yerine kişilik adı (ör. "Masa Usta"); model harfi yalnız yan panelde. Kuş bakışında boştaki ve kapalı kişilerin noktası yok. Yukarıdan ve arkadan okunsun diye topuz ve küt saç büyük, kulaklık büyük, omuzlarda kişiye özel sakin bir renk. Hiçbir yazı 11 pikselden küçük değil. Kantar'ın boynundaki gözlük artık görünür ("gözlüğü" de sayılır).
* Eksik: iki kat yok; oturanlar kuzeye baktığı için kuş bakışında yüzler değil saçlar görünür (yüz için gezintide kişiye dokun).

## İkinci tur (villa 2, 2026-12-09, yarıda durduruldu)

Sahip isteği: "hepsi önerin gibi olsun, villa ikinci turu başlat". CEO 2026-12-09 öncelik değişikliğiyle işi durdurdu; bu bölüm nerede kalındığını yazar. Canlı değil, dağıtım yok.

### Olan
* **Gerçek ev:** cam ofis ızgarası gitti. Ev dış duvarları, pencereleri, kapı boşlukları olan iç duvarları ve bir giriş kapısı var. Kuş bakışında duvarlar mimar maketi gibi bel hizasında kesik (koyu kapakla), kuzey ve batı dış duvarları tam boy, üstünde çatı saçağı. Gezinti görünümünde bütün duvarlar tam boy.
* **Odalar:** her birim, en az bir kişisi varsa, evin bir odası (kişisi olmayan birime oda açılmaz; boş "BOŞ ODA" kalktı). Oda kişi sayısına göre büyür (en çok 16 masa). Odalar bir koridorun iki yanında sıralı; büyük ekipte iki koridor ve dört sıra. Doğuda antre: giriş kapısı terasa açılır, GENEL MÜDÜR odası girişin yanında ve antreye de kapısı var. Evin odaları: SALON (kanepeler, TV ve konsol, langırt), MUTFAK (kahve tezgahı, su, buzdolabı, yemek masası, salona kapısı var), TOPLANTI ODASI (uzun masa, sandalyeler, kapının üstünde "Toplantı Odası" tabelası). Salonun cam kapısı terasa ve havuza açılır. Birim renkleri kapı çerçevesinde, halıda ve isim etiketinde.
* **Yürüme ızgarası:** 25 cm hücreler; duvarlar ve eşyalar dolu, kapı boşlukları boş. Herkes (mola, sohbet, posta, toplantı) A* ile kapılardan geçerek yürür. Test duvar içinde kimse olmadığını kontrol eder.
* **İçeride gez:** "360° gez" artık göz hizasında perspektif kamera. Sürükle bak, WASD ya da oklar (sol ve sağ ok döner), ekrandaki ok düğmeleri, telefonda çubuk ya da yere dokunup oraya yürü. Duvarlar kamerayı durdurur (duvar boyunca kayar). Kişiye ya da odaya dokununca kamera 0,8 sn yumuşak geçişle oraya gider (kuş bakışında da). "Ev görünümü" kuş bakışına döner. Gezintide etiketler yalnız duvar arkasında değilse görünür.
* **Toplantı odası:** office_messages toplantısı yeni odaya taşındı. Yazan masanın batı ucunda, okuyan doğu ucunda yüz yüze durur, kapılardan yürüyerek gelirler. Cevaplar (reply_to) aynı toplantıda sırayla. "KARAKTER STİL NOTU" satırı da toplantı açmaz. Şerit kameraya yumuşak geçişle toplantı odasını gösterir.
* **Karakterler:** herkes lacivert ya da beyaz giyer (atlasın bir sütunu lacivert boyanır), ikinci renk sakin bir ton, sarı yalnız göğüste küçük bir rozet. Kişi başına tek aksesuar (kulaklık, şapka, gözlük, telefon ya da tablet). Her karakterin altında yumuşak tek ton gölge elipsi. Dokununca 0,3 sn kısa tepki (hareket azaltmada yok). Rol sonundaki "(Fable)" de model harfi olarak görünür.
* **Gece:** New York gecesinde havuz ışığı ve teras lambaları yanar (`?saat=22`).
* **Zayıf cihaz:** 4 çekirdek ve altı, küçük ekran ya da telefon: gölge yok, daha az ağaç, düşük piksel oranı. `?basit=0` ya da `?basit=1` ile zorlanabilir.

### Önizleme
`docs/office-screenshots/villa2-genel.png` (kuş bakışı, gerçek veri), `villa2-ic.png` (gezinti, Hauling odası), `villa2-toplanti.png` (PromoVote ve CEO toplantı odasında), `villa2-telefon.png` (390 telefon). Eski `villa-*.png` dosyaları silindi.

### Testler
`node --test web/landing/tests/office.test.mjs`: 16 test. Yeni "villa 2" testi yerel office tablolarını temizler, yalnız `tests/fixtures/office-real-2026-12-09.json` (canlı 27 oturum ve açık kartlar) verisini yükler; odaları, duvar içinde kimse olmadığını, gezinti ve duvar çarpışmasını, toplantı odasını ve telefonu kontrol eder. Değişen beklenti: 52 kişilik testte "BOŞ ODA" etiketi artık beklenmiyor (bilerek kaldırıldı).

### Eksik ve buradan devam
* **Sahip geri bildirimi (henüz yapılmadı):** "çok kalabalık, ya yazılar küçülsün ya karakterler büyüsün". Yapılacaklar: karakterleri 1,3 ile 1,5 kat büyüt (`makeActor` içindeki `fit(body, { h: 1.35 })`, masa ve duvara girmediğini kontrol et); isim balonları 10 ile 11 px, adlar yalnız çalışan, bekleyen, takılan ve seçili kişide, boştakiler ve kapalılar yalnız nokta; oda etiketleri daha küçük; telefonda üstteki "Senden beklenen" ve düğmeler daha küçük; etiket kafayı örtmesin; toplantı balonu masaüstünde en çok 220 px, telefonda 160 px, yalnız son iki balon.
* Ev dokunuşları hazır ama eklenmedi: koridor tabloları ve bitkiler (oturum notlarında `homeTouches`).
* İki kat yok (tek kat, açık çatı kesiti). İstenirse üst kat yarı saydam ya da kat seçici düğmeyle eklenir.
* Gerçek sahip cihazında (telefon) akıcılık denenmedi; test ortamı swiftshader.

## İlk tur (2026-12-09)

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
