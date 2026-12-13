# PromoVote 1.1.0 açılış günü: tek sayfa kontrol listesi

Hazırlandı 12 Aralık 2026. Durum o gün: iOS 1.1.0 (21) incelemede, "manuel yayın". Play 1.1.0 (18) %20 kademeli
incelemede, managed publishing KAPALI (Google onaylayınca kendiliğinden yayına çıkar), Play'de yarış görselleri ve
sürüm notundaki yarış satırı YOK. Canlı: göçler 0040 ile 0043, API b0e764ab (yarış kapalı), site f24de9b4 (yalnız
kurallar 6 dil ve gizlilik yeni; renk B ve yarış sayfaları yok).

**Tetik:** iOS onayı gelince CEO sahibe "yayınla ve yarışı aç" diye birlikte sorar. Sahip geliştirici oturumuna kendi
sözüyle yazar (örnek "yayınla ve yarışı aç"). Aşağıdaki sıra o sözden sonra, aynı saatte yapılır.

## 1. Başlamadan (geliştirici, 10 dk)
* `npx wrangler deployments list` (promovote-landing ve promovote-api): sürüm numaralarını yaz (geri alma için).
* Sezon tarihleri: başlangıç = bugün (NY), bitiş = başlangıç + 90 gün. Bir satır olarak not et.

## 2. Sunucu ayarları (geliştirici, sahibin sözüyle)
promovote-api (wrangler.jsonc'de `keep_vars` yok, bu yüzden **Secret** olarak gir, dağıtımda silinmez):
* `CHAINS_ON = 1`, `CHAIN_INTRO_ON = 1` (tanıtım penceresi), `CHAIN_SEASON_START = YYYY-MM-DD` (bugün).
* `CHAIN_PUSH_ON = 1` yalnız yarış haberleri bildirimi de bugün başlayacaksa (öneri: 1 gün sonra, ilk günün sayıları görüldükten sonra).
promovote-landing (keep_vars açık; yine Secret): `CHAINS_ON = 1`, `RELEASED_VERSIONS` değerine `1.1.0` ekle.

## 3. Site (geliştirici, sahibin sözüyle)
* Canlı tabandan (deploy/ofis-villa ucu) worktree; üstüne `test/zincir-renk-b` landing kısmını birleştir (renk B,
  `/zincir`, `/z/<kod>`, ana sayfa yarış bandı, geri bildirim ve gerçek kullanıcı yönetici sayfaları, Dropolis geri
  bildirim sekmesi) ve `feat/kurallar-diller` (6 dil kuralları). `python3 web/landing/build.py`, landing testleri.
* Kurallar sayfasında `#season-dates` paragrafına kesin başlangıç ve bitiş tarihini 6 dilde yaz.
* Dağıt. Kontrol: `/zincir` 200, `/z/test` davet sayfası, `/zincir-kurallar?lang=tr` tarihli, ana sayfada bant,
  AASA'da `/z/*` var.

## 4. Mağazalar (masaüstü ya da sahip)
* **App Store Connect:** 1.1.0 "Release This Version".
* **Play Console:** ana mağaza sayfasına 6 dilde `store/assets/1.1.0/android/<dil>/05-zincir.png` ve
  `06-yaris.png` ekle; sürüm notuna yarış satırını ekle (`docs/store/1.1.0-gonderim.md`). Kademeli yayını
  ilk gün hata yoksa %50, sonraki gün %100.

## 5. İçerik (geliştirici, sahibin sözüyle)
* Hauling de, fr, pt: `npx wrangler d1 execute promovote-db --remote --file services/api/release/2026-12-hauling-de-fr-pt.sql`
  (bu oturumun wrangler anahtarı D1'e yazamazsa aynı SQL Cloudflare D1 aracıyla).

## 6. İlk saat kontrolü (geliştirici)
* `api.promovote.com/health` 200; `/v1/app/flags` chainRace ve chainIntro true.
* Bir test hesabıyla (X-PromoVote-Test) zincir başlat, davet aç, sil (canlıda test hesabı is_test olur, sayılmaz).
* `/admin/zincir` ve `/admin/gercek-kullanicilar` açılıyor.
* Hata olursa: `CHAINS_ON` Secret'ını sil (yarış hemen kapanır, sayfalar 404), siteyi önceki sürüme geri al
  (`npx wrangler rollback <sürüm>`).

## 7. Sonra
* Toplantı odasına ve CEO'ya tek satır. CLAUDE.md'ye canlı sürümler.
* 1.1.1 listesi: kurallar bağlantısına `?lang=`, Google Play bellek ölçümü (Android vitals), Xcode 27 UIScene kontrolü.
