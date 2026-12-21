# promovote-api düzeltmeleri: yayın kutusu (2026-12-21, promovote-dev)

**YAYINLANMADI**, sahibin onayı gerekir. Dal `feat/api-puanlama-beta`, canlı kaynağın (sürüm 7a1646cc, c38eac0) üstünde. Göç (migration) yok, yeni değişken yok. Puanlama düzeltmesi içerdiği için ilk çağrılar sonuçlanmadan yayınlanması iyi olur.

## Önce
1. `git fetch && git checkout feat/api-puanlama-beta && git pull`
2. `cd services/api && npm ci && npm test` (107/107).
3. `npx wrangler deployments list`: son kod yüklemesi 7a1646cc olmalı; üstünde yalnız "Secret Change" satırları olabilir (her akşam yenilenir). Başka kod yüklemesi varsa DUR. **En üstteki sürüm kimliğini geri alma için not et.**

## Yayın
`npx wrangler deploy --message "feat/api-puanlama-beta: fixes 2026-12-21"`

## Sonra
* `curl -s https://api.promovote.com/health` ok.
* `/v1/drop?lang=en`, `?lang=tr` ve `?lang=es` aynı 7 kimliği aynı sırada verir (5 dakika önbellek olabilir).
* Bir sonraki tam saatte X gönderisi bir kez çıkar, `social_posts` satırı `posted` olur.

## Geri alma
`npx wrangler rollback <3. adımda not edilen en üst sürüm>` (veritabanı değişikliği yok).

Not (2026-12-21 23:56 UTC): canlı sürüm 887be840 = 7a1646cc ile aynı kod, yalnız `CHAIN_INTRO_ON` 0 yapıldı (sahip onayı). 7a1646cc sürümüne geri dönmek tanıtım penceresini yeniden açar.
