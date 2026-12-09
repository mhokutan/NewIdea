# Ofis villası ve toplantı odası: zincir yarışına dokunmadan dağıtım

Tarih: 2026-12-09. Salt okunur inceleme, commit ve dağıtım yok.

## Kısa cevap

Evet, ayrı çıkarılabilir. Ama `feat/ofis-villa` dalını olduğu gibi dağıtmak olmaz: dal `feat/zincir` üstünde (tabanı `3e4098e`, yani zincir, renk B, simge B ve toplantı odası commit'i dahil). Dağıtım için canlı tabanda temiz bir çalışma ağacı açılır ve yalnız ofis dosyaları ile ofis parçaları alınır. Bunu geçici bir kopyada denedim: parçalar temiz uygulandı, iki Worker için sözdizimi kontrolü geçti, kopyada hiç "chain" geçmiyor ve `node --test web/landing/tests/office.test.mjs` bu kopyada (taban `54f729b` + yalnız ofis parçaları) hatasız geçti (15 test, toplantı odası ve villa dahil).

## 1. `feat/ofis-villa` neyi değiştiriyor

`origin/main` yok (depoda ana dal tanımlı değil, tek hat `feat/zincir` ve türevleri). Karşılaştırma tabanı olarak iki nokta kullandım:

* Canlıya en yakın bilinen commit: `54f729b` (2026-12-06, Hafta 50). Landing son dağıtımları: `ba8b997f` (12-06), `494a8400` (12-07), `d206d628` ve `cc516c08` (12-08 20:05). Hangi commit'in tam canlı olduğunu depo göstermiyor, bu bir risk (aşağıda).
* Villa dalının tabanı: `3e4098e` (toplantı odası commit'i, `feat/zincir` ucu).

Villa dalı `3e4098e` üstüne 455 dosya ekler, ama yalnız şunlar kod:

| Grup | Dosyalar |
|---|---|
| Yalnız ofis (landing) | `web/landing/public/admin-office.js`, `web/landing/public/office/personas.json`, `web/landing/content/office-karakter.json`, `web/landing/scripts/office_karakter.py`, `web/landing/src/index.js` (yalnız ofis CSS ve HTML parçaları), `web/landing/tests/office.test.mjs`, `web/landing/tests/fixtures/office-real-2026-12-09.json` |
| Ofis dokümanı | `docs/OFIS-VILLA.md`, `docs/office-ceo.md`, `docs/office-screenshots/*`, `CLAUDE.md`, `docs/BECERILER-2026-12-09.md`, `docs/GORSEL-KAYNAKLARI.md` |
| Beceriler | `.claude/skills/*` (418 dosya, yalnız geliştirme aracı, Worker'a girmez) |
| Zincir | Villa dalının kendi farkında yok. |
| API | Villa dalının kendi farkında yok (`services/api` değişmiyor). |

Yani villanın kendisi zincir içermiyor. Zincir, villanın altındaki `feat/zincir` tabanından geliyor.

## 2. Toplantı odası ve zincir aynı dosyalarda karışık mı

Toplantı odası commit'i `3e4098e` `feat/zincir` ucunda, yani zincir kodunun üstünde. Canlı tabana (`54f729b`) göre iki Worker'ın `src/index.js` dosyasında zincir ve ofis aynı dosyada karışık:

### API: `services/api/src/index.js`

Ofis parçaları (alınacak):
* `GET /v1/admin/office` yanıtında `messages: await officeMessages(c.env)` satırı
* `async function officeMessages(env)` (son 200 mesaj, tablo yoksa boş döner)
* `GET /v1/admin/office/messages`
* `POST /v1/admin/office/messages` (gönderen `owner`, 1 ile 1500 karakter)

Zincir parçaları (alınmayacak):
* `import { mountChains, countChains } from "./chains.js"`
* `mountChains(app, ...)` çağrısı
* `countChains(env)` saatlik işte
* `REPORT_TARGETS` içinde `"chain"` ve `/v1/reports` içindeki zincir kolu
* `APP_EVENTS` satırı (zincir hunisi olayları ekliyor)
* `services/api/src/chains.js` ve `migrations/0040_chains.sql` hiç gelmez

Göç dosyası: `services/api/office-migrations/0006_office_messages.sql` canlıda zaten uygulanmış (tablo var ve kullanılıyor). Dağıtım için gereken yalnız repoya kayıt dosyası (testler yerel D1'e uygular). `d1_migrations` kaydı sahipte yok mu diye canlıda bakılmalı, yeniden uygulama yapma.

### Landing: `web/landing/src/index.js`

Alınacak (ofis): `officeAgents` içindeki `messages` alanı, `officeMessage()` fonksiyonu, `.of-*` CSS (villa ve toplantı), sekme satırı ve "Toplantı Odası" bölümü HTML'i, `of-data` JSON'a `messages`, rotalar `POST /admin/office/message` ve `GET /admin/office/messages.json`.

Alınmayacak (zincir): `ADMIN_GROUPS` içindeki `/admin/zincir` bağlantısı, `chainsPage()` ve `FUNNEL`/`FLAG_TR`, `/admin/zincir` ve `/admin/zincir/:id/rename` rotaları, AASA'daki `/z/*` kolu, `CHAINS_ON` 404 kapısı, `/z/<kod>` yönlendirmesi.

Ayrıca zincirle birlikte gelen ama ofis olmayan landing dosyaları hiç alınmaz: `public/zincir*`, `public/z.*`, `public/fonts/zincir/*`, renk B (`styles.css`, `feed.css`, `explore.css`, `profile.css`, `duel.css`, `build.py`, `index.html`, `about.html`, `privacy.html`, `creators/*.html`, `og.png`, `favicon.svg`, admin simgeleri). Bunlar toplu dağıtımda yan etkiyle canlıya çıkar (renk B ve gizlilik metni). Villa dalını olduğu gibi dağıtmak bunları da yayınlar, bu ayrı bir karar.

### CHAINS_ON varsayılanı ve geri düşüş (zincir kodu yine de çıkarsa)

Bu bölüm yalnız "villa dalını tam dağıtırsak ne olur" sorusu için. Önerilen tarif zincir kodunu hiç göndermez.

* Her iki Worker'da `CHAINS_ON` kodda yok, `wrangler.jsonc` `vars` içinde tanımlı değil. İkisinde de `keep_vars: true` var. Tanımsızken `on()` yanlış döner.
* API: `/v1/chains*`, `/v1/invites/*`, `/v1/me/chain*` 404 verir. İstisna: `REVIEW_EMAIL` (`review@promovote.com`) hesabı kapıdan geçer. Bu bilerek (Apple 2.3.1). Göç 0040 uygulanmadıysa bu hesapta tablo hatası olur. `countChains` kapalıyken 0 döner. `/v1/admin/chains` kapalıyken de çalışır (tablo yoksa `ready: false`).
* Landing: `/zincir`, `/zincir.html`, `/zincir.js`, `/z`, `/z.html`, `/z.js`, `/z/<kod>` 404. `/zincir-kurallar` her zaman açık. AASA'da `/z/*` yalnız `CHAINS_ON === "1"` iken eklenir, yani kapalıyken iPhone bağlantıları açılmaz, mevcut `?v=` kolu aynı kalır.
* Yani kapalı kalması güvenli bir geri düşüş. Yine de önerim: gerekçesi olmadan zincir kodunu canlıya sokma (renk B, `/admin/zincir`, `/zincir-kurallar` ve `chains` tablosuz API yolları da çıkar, ve `docs/YAYIN-GUNU.md` sırasını bozar: önce mağaza yayını, göç 0040, sonra API ve site).

## 3. Güvenli dağıtım tarifi (yalnız ofis)

Yalnız Hazım'ın "evet" sözünden sonra. Dağıtım yapan oturum bu adımları izler.

1. Canlı sürümü doğrula: `cd web/landing && npx wrangler deployments list` ve `cd services/api && npx wrangler deployments list`. Son sürüm kimlikleri bu belgedeki ile aynı mı (landing `cc516c08`, 12-08 20:05). Farklıysa araya başka oturum girmiştir: o commit'i bul (`git log` ve CLAUDE.md), taban onun olsun. Gerekirse Cloudflare aracıyla canlı Worker kodunu `54f729b` derlemesiyle karşılaştır.
2. Taban: `git worktree add ../ofis-deploy <canlı commit>` (şimdilik en iyi tahmin `54f729b`). Zincirli dallardan ya da `feat/ofis-villa` ucundan açma.
3. Landing dosyaları villa ucundan al (`origin/feat/ofis-villa`): `public/admin-office.js`, `public/office/personas.json`, `content/office-karakter.json`, `scripts/office_karakter.py`, `tests/office.test.mjs`, `tests/fixtures/office-real-2026-12-09.json`.
4. Landing `src/index.js`: `git diff 54f729b origin/feat/ofis-villa -- web/landing/src/index.js` farkından 10 parçadan şunları ÇIKAR: 1 (`ADMIN_GROUPS`), 7 (`chainsPage`), 8 (`/admin/zincir` rotaları), 10 (AASA, 404 kapısı, `/z/` yönlendirmesi). Kalan 6 parçayı `git apply` ile uygula. Denedim, temiz uygulandı.
5. API `src/index.js`: `git diff 54f729b 3e4098e -- services/api/src/index.js` farkından yalnız `office` geçen 2. parçayı uygula (`messages` alanı, `officeMessages`, iki `/v1/admin/office/messages` rotası). `chains.js` ve `0040` yok, importlar yok. `services/api/office-migrations/0006_office_messages.sql` dosyasını `3e4098e`'den ekle (canlıda zaten uygulanmış, `wrangler d1 migrations apply` ya da yeniden uygulama yapma).
6. `src/index.js` içinde `/admin-office.js?v=3` değerini `?v=4` yap (yoksa yöneticinin tarayıcısı eski betiği önbellekten kullanır). Bu tek satır ek değişiklik.
7. Kontrol: `grep -n "chain\|zincir\|CHAINS" web/landing/src/index.js services/api/src/index.js` boş olmalı. `git diff --stat <canlı>` yalnız ofis dosyalarını göstermeli (`styles.css`, `public/zincir*`, `chains.js` yok).
8. Testler: `node --test web/landing/tests/office.test.mjs` (villa testi, toplantı yürüyüşü, `office_messages` yerel D1). Landing'de `node --test web/landing/tests/*.test.mjs` içinde `zincir.test.mjs` tabanda yok, sorun değil. `node --check` iki `index.js` için. API'de `node --test services/api/test/calls.test.mjs` (dokunulmadığını doğrular).
9. Dağıtım sırası: önce API (`cd services/api && npx wrangler deploy`, yeni uç `messages` alanı geriye uyumlu), sonra landing (`cd web/landing && npx wrangler deploy`). Dağıtımdan hemen önce `wrangler deployments list` bir kez daha: araya başka dağıtım girdiyse uzak dalı birleştir.
10. Dağıtım sonrası: `/admin/office` aç (3D sahne, Toplantı Odası listesi), `https://promovote.com/zincir` hâlâ 404, `https://promovote.com/.well-known/apple-app-site-association` yalnız `?v=` kolunu içeriyor. Yeni sürüm kimliklerini CLAUDE.md'ye yaz (sonra, ayrı commit).

Not: `.claude/skills` ve `docs` dağıtımı etkilemez, canlıya yalnız Worker ve `public/` gider.

## 4. Riskler

* Canlı taban belirsiz. `feat/zincir`'de canlıdaki dağıtımları işaretleyen bir etiket yok. 12-07 ve 12-08 dağıtımları (diğer oturumlar) `54f729b` sonrası küçük değişiklikler içerebilir. Adım 1 bu yüzden zorunlu.
* Sürdürülen iki parçalı yama elle: villa dalı ile `feat/zincir` sonra birleşirken `src/index.js` çakışabilir (aynı bölgeler). Ofis dağıtımı yapan ayrı dal ya da commit, villa dalına geri birleştirilmeli.
* Yanlışlıkla toplu dağıtım: `feat/ofis-villa` ucundan `wrangler deploy` renk B, gizlilik metni ve `/zincir-kurallar` ile zincir sayfalarını da yayınlar (kapalı kalsa bile). Yayın günü sırasını bozar.
* Villa gerçek cihazda (telefon) akıcılık denenmedi (`docs/OFIS-VILLA.md`); swiftshader'da denendi.
* Toplantı odası yazma yolu API `POST .../messages` (admin token). Yeni giriş yolu, okuma ve yazma yalnız yönetici girişiyle. `office_messages` canlı tabloyu kullanıyor, şema değişmiyor.
* Ofis dağıtımı sonrası `CHAINS_ON`, AASA, `/z/*` ve zincir API'si olduğu gibi kalır, çünkü zincir kodu hiç gönderilmez.
