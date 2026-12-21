# Dropolis redeemBlock: yayın kutusu (2026-12-21, promovote-dev)

Sahip onayı 2026-12-21 ("5 isi onayliyorum", CEO iletti). Yayını masaüstü yapar. Dal `feat/dropolis-redeem-block`, bugünkü canlı kaynağın (`feat/dropolis-davet-sayfasi` f64e91d = sürüm cdd611c2) üstünde. Fark yalnız 2 dosya: `services/dropolis/src/index.js` (+2 satır, GET /v1/referral'a `redeemBlock`) ve yeni test `test/redeem-block.test.mjs`. Davet sayfasından silinen satır yok.

Ne yapar: GET /v1/referral cevabına `redeemBlock` ekler: "" (kod kullanılabilir), "already_redeemed", "device_used", "too_old". `canRedeem` aynı kalır; eski oyun sürümleri alanı yok sayar.

## Önce
1. `git fetch && git checkout feat/dropolis-redeem-block && git pull`
2. `cd services/api && npm ci && cd ../dropolis && node --test test/*.test.mjs` (151/151; wrangler'lı testler `services/api/node_modules/.bin/wrangler` kullanır).
3. `cd services/dropolis && npx wrangler deployments list`: en üst sürüm `cdd611c2-34ae-44a9-8fe8-76426217e5e0` olmalı. Değilse DUR, CEO'ya yaz.

## Yayın
`npx wrangler deploy --message "feat/dropolis-redeem-block: GET /v1/referral redeemBlock"`

## Sonra
* `curl -s https://dropolis-api.promovote.com/health` ok.
* `curl -s -o /dev/null -w "%{http_code}" https://dropolis.promovote.com/i/ABCDEF` 200 (davet sayfası yerinde).
* Bir test misafiriyle (başlık `X-Dropolis-Test: 1`): `POST /v1/auth/guest` sonra `GET /v1/referral` cevabında `"redeemBlock":""` ve `"canRedeem":true`.

## Geri alma
`npx wrangler rollback cdd611c2-34ae-44a9-8fe8-76426217e5e0` (veritabanı değişikliği yok).
