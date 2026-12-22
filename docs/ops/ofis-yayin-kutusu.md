# Yeni ofis sayfası: yayın kutusu (2026-12-22)

**YAYINDA: 22 Aralık 2026, sahibin "evet"i ile.** Aşağıdaki adımlar yapıldı, tekrar yapılmaz.

* `office-db` zaman dizini eklendi.
* promovote-api `9b467bb5-11c2-46c7-8190-e85e96608450` (`8ed20e2`). Geri alma: `e7aa90e8-1190-45d6-b932-238b52c8b4c6`.
* promovote-landing `ab803ed6-2964-45a2-b8b8-42da02116f16` (`52be4b0`). Geri alma: `0ad5c058-0f30-4bf3-98a1-dc1547e5c3e4`.
* Bakıldı: `/health`, akış, site sayfaları, 3D kütüphaneleri ve 27 model dosyası açılıyor.
* Bakılamadı: giriş arkasındaki canlı ofis sayfası (3. bölüm). Sahibi bir kez açıp bakacak.

## Ne yayınlanıyor

* **Ofis yeni görünümde**: kendi mobilyalarımız, gerçek insan boyunda (1,73 m) kişiler, dolu toplantı masası, gündüz ve gece ışığı.
* **Takip**: üstte özet (şu an çalışan, bugün biten, senden beklenen, son bilgi), kişi listesinde "Şu an", "Son biten", bilginin yaşı. 6 saatten eski bilgi "bilgi eski" olur ve çalışan sayılmaz.
* **Toplantı masası**: son 60 dakikada yazanlar masada oturur (en çok 8, telefonda 6 kişi).
* **Telefon**: önce özet ve liste gelir, 3D ofis ancak ona yaklaşınca yüklenir.
* **Son düzeltmeler**: yazarken yenileme yazıyı bozmaz, cevaba yazılan cevap görünür, bir dokunuş bir mesaj gönderir, oda planı değişince ev de hep değişir, 360 gezintide kamera duvarda kalmaz.
* Ofis sayfasının kendi metinlerinde mağaza ve uygulama sürümü yok. Birim adı "MAĞAZA VE BÜYÜME" duruyor, çünkü gerçek bir ekibin adı (sahibe sorulacak).

Yeni ayar, yeni anahtar, yeni tablo yok.

## 0. Veritabanına tek satır (`office-db`)

Mesajları zamana göre hızlı okumak için. Zaten varsa hiçbir şey yapmaz. D1 aracıyla çalıştırılır, sahibin eveti gerekir:

    create index if not exists office_messages_time on office_messages(created_at)

## 1. Önce API

Dal `feat/api-ofis-2`, commit `8ed20e2` (canlıdaki `76fdfcb` üstüne).

1. `cd services/api && npm ci && npm test` (153/153 geçmeli).
2. `npx wrangler deployments list`: canlı kod `76fdfcb` olmalı (üstünde "Secret Change" olabilir). En üstteki sürüm numarasını yaz, geri alma budur. Başka kod varsa DUR, önce onu bul ve birleştir.
3. `npx wrangler deploy --message "feat/api-ofis-2: 8ed20e2"`
4. `https://api.promovote.com/health` ok olmalı. Canlı ofis sayfası (eski hâli) açılmaya devam etmeli.
5. Geri alma: `npx wrangler rollback <2. adımda yazdığın sürüm>`

## 2. Sonra site

Canlı dal `claude/gracious-pasteur-nu8ssc`. Yayın yalnız o dalın güncel ucundan yapılır.

1. `git pull`, sonra `git merge feat/ofis-son`.
2. Dalın ucundaki `7cfdce4` ("7 gün" metni) zaten canlıda: promovote-landing `0ad5c058`, sahibin eveti ile yayınlandı. Commit mesajındaki "NOT deployed" eski.
3. `python3 web/landing/build.py`, sonra `git status`: beklenmeyen bir değişiklik varsa DUR.
4. `cd web/landing && node --test tests/*.test.mjs`. Ofis testi yanında yeni API kodunu ister (`services/api`, 1. adımdaki dal) ve birkaç dakika sürer. `zincir-live-e2e` canlı API'ye bağlanır, ayrı çalıştırılır.
5. `npx wrangler deployments list`: en üstteki sürüm bildiğin son yayın olmalı. Numarasını yaz, geri alma budur. Bilmediğin bir sürüm varsa DUR.
6. `npx wrangler deploy --message "feat/ofis-son: <commit>"`
7. Geri alma: `npx wrangler rollback <5. adımda yazdığın sürüm>`

Site eski API ile de çalışır: yalnız "Bugün biten" yerinde "?" görünür ve kişilerin kendi mesajları durumlarını değiştirmez. Yani API geri alınırsa siteyi de geri almak gerekmez.

## 3. Yayından sonra bak

* `promovote.com/admin/office` açılıyor, kod girişi (Cloudflare Access) aynı.
* Özet: "Bugün biten" yerinde sayı var ("?" ise API yeni değil), "Son bilgi" yakın bir zaman.
* Liste: kişi sayısı tablodakiyle aynı, bir kişiye dokununca panel açılıyor.
* 3D: ev, odalar ve kişiler görünüyor, "360° gez" ve "Ev görünümü" çalışıyor.
* Toplantı Odası: mesajlar geliyor, "Cevapla" ve "Gönder" çalışıyor, son yazanlar masada.
* Telefon: üstte özet, altında liste, aşağı inince 3D açılıyor, yana kayma yok.
* `/admin/office/full` açılıyor.
* Tarayıcı konsolunda kırmızı hata yok. Sayfa eski görünüyorsa bir kez sert yenile.

## Denenmeyenler

* Gerçek telefon, iOS Safari ve gerçek ekran kartı denenmedi. Bütün denemeler bilgisayarda, ekran kartsız Chrome ile ve uydurma veriyle yapıldı.
* Canlı site, canlı API ve canlı veri denenmedi.
* Telefonda klavye açıkken yazma denenmedi (yazının ve imlecin yerinde kaldığı masaüstünde test edildi).
