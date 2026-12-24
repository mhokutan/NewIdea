# promovote-api: iki saatlik cron tek trigger (2026-12-16)

Sahip kararı (CEO üzerinden, 2026-12-16): "hayir 5 dolarlik gecmeyelim parasiz yolu dene". Cloudflare ücretsiz planda
hesap başına 5 cron trigger var ve hepsi doluydu (dovelet-push 1, promovote-api 3, promovote-landing 1); Hauling'in
dakikalık nöbetçisi (hauling-watchdog) bu yüzden trigger kuramıyor (hata 10072).

## promovote-api'nin cron'ları (önce)
| İfade | İş | Süre (tahmin) |
|---|---|---|
| `17 4 * * *` | Günlük: 30 günü dolan hesap silmeleri, oturum ve eski geri bildirim temizliği, haftalık seri | birkaç saniye |
| `0 * * * *` | Saat başı: sıradaki X gönderisi, mağaza istatistikleri, mağaza yorumları (her çalışmada bir uygulama) | birkaç saniye, X ve mağaza API'lerine bağlı |
| `7 * * * *` | Saat 7 geçe: tahmin sonuçları, zincir sayımı, yarış haberi bildirimi, kaçan X gönderisi (5 dk), X istatistikleri, mağaza istatistikleri | birkaç saniye |
Süreler `GET https://api.promovote.com/health` (job_runs) ve Workers günlüğünden doğrulanabilir.

## Değişiklik
* `wrangler.jsonc`: `"crons": ["17 4 * * *", "0,7 * * * *"]` (3 yerine 2 trigger; Cloudflare `0,7 * * * *` ifadesini tek trigger sayar).
* `src/cron.js`: iş `event.scheduledTime`'ın UTC dakikasıyla seçilir (0: saat başı işi, 7: 7 geçe işi); başka dakika gelirse hiçbir şey yapılmaz ve `cron_unknown_minute` günlüğe yazılır. Eski tek ifadeler (`0 * * * *`, `7 * * * *`) de tanınır, yani eski wrangler.jsonc'ye geri dönmek bu kodla da çalışır.
* `src/index.js`: aynı işler, aynı sırayla; her adımın hatası adıyla günlüğe yazılır (`social_failed` vb., eskisi gibi) ve sonraki adım yine çalışır.
* Test: `node --test test/cron.test.mjs` (dakika 0 ve 7 doğru iş, başka dakika hiçbiri, hata veren adım ötekini durdurmaz, gerçek adım listesi eski sırayla aynı, wrangler.jsonc 2 trigger). Bütün API testleri 87/87.

## Yayın ayrımı (1.2.0 API değişiklikleri GİRMEZ)
Canlı promovote-api sürümü 4d1f0571 (2026-12-13, mesajı "fix/profil-foto 13b4f2e"); o tarihten sonra yalnız secret değişikliği var. Bu dal (`ops/api-cron-birlesim`) TAM OLARAK 13b4f2e'den açıldı ve üstünde yalnız bu commit var. PV-3 `after`, yarış komşusu ve sıra düzeltmesi (feat/ui-1.2-codex) ve paylaşılan daldaki toplantı odası uçları (claude/gracious-pasteur-nu8ssc, canlıda değil) bu yayına girmez. Kontrol: `git diff 13b4f2e ops/api-cron-birlesim --stat` yalnız `services/api/src/cron.js`, `src/index.js`, `wrangler.jsonc`, `test/cron.test.mjs` ve bu belgeyi gösterir.
Not: 1.2.0 API yayını gün geldiğinde bu commit'i de içermeli (feat/ui-1.2-codex'e birleştirilir), yoksa cron yeniden 3'e çıkar.

## Nasıl yayına alınır (sahibin sözüyle)
Bu dalın `services/api` klasöründe: `npx wrangler deployments list` ile canlı sürümün hâlâ 4d1f0571 (ya da yalnız secret değişikliği) olduğunu gör; sonra `npx wrangler deploy --message "ops/api-cron-birlesim: minutes 0 and 7 in one trigger"`. Ardından Cloudflare panelinde promovote-api > Settings > Triggers (ya da `npx wrangler triggers` bulunmuyorsa panel) iki cron göstermeli: `17 4 * * *` ve `0,7 * * * *`. Hesaptaki toplam trigger 4'e iner; hauling-watchdog'un trigger'ı o zaman kurulabilir. İlk saat başında ve 7 geçede `npx wrangler tail promovote-api` ya da panel günlüğünde hata olmadığını, `GET https://api.promovote.com/health` içindeki job_runs satırlarında (resolve_calls vb.) o saatin çalışmasının göründüğünü doğrula; `cron_unknown_minute` görünmemeli.

## Geri alma
Kod: `npx wrangler rollback 4d1f0571-a7cb-4cf1-bedc-7cde8409f046`. DİKKAT (denetim 2026-12-17 L1): `wrangler rollback` yalnız kodu ve sürüm ayarlarını geri alır, cron tetikleyicileri geri gelmeyebilir; trigger'lar ayrı bir ayardır. Geri almadan sonra panelde promovote-api > Settings > Triggers'a bak; eski üç cron yoksa onları `npx wrangler triggers deploy` ile (eski wrangler.jsonc'deki `"crons": ["17 4 * * *", "7 * * * *", "0 * * * *"]` ile, yani 13b4f2e'deki services/api klasöründen) ayrıca kur. Daha güvenli yol: yalnız kodu değil yapılandırmayı da eski hâline getirmek için 13b4f2e'nin services/api klasöründen `npx wrangler deploy` (bu, kodu ve üç trigger'ı birlikte kurar). Bu dalın kodu eski tek ifadeleri de tanıdığı için, yalnız trigger'ları üçe çıkarmak da güvenlidir (cron.js `0 * * * *` ve `7 * * * *` ifadelerini de eşler). Not: trigger'lar üçe dönünce hesap toplamı 5'e çıkar; o sırada başka bir Worker 5. yeri aldıysa kurulum 10072 hatası verir, önce o trigger kaldırılır.

## promovote-landing'in cron'u (ikinci boş yer)
`17 21 * * *` yalnız `tiktokCron` çalıştırıyor (günlük TikTok taslakları). Sahip TikTok'u 2026-11-18'de durdurdu ("tiktok'tan paylaşım falan yapmayın"): bağlantı `paused-2026-11-18`, kuyruk boş, iş her gün "not connected" yazıp çıkıyor. Yani şu an hiçbir iş yapmıyor. Öneri: landing'in trigger'ını kaldır (`web/landing/wrangler.jsonc` içinde `"triggers": { "crons": [] }`), hesap 3'e iner. TikTok yeniden açılırsa iş promovote-api'nin günlük trigger'ına taşınabilir (landing veritabanına bağlanmak gerekir) ya da trigger geri eklenir. Bu değişiklik landing yayın kuralına tabi (CLAUDE.md: yalnız claude/gracious-pasteur-nu8ssc'nin güncel ucundan, build, test, deployments list, sonra deploy); bu dala girmedi, sahip isterse ayrı küçük landing yayını olarak hazırlarım.
