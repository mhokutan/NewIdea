# Dropolis sunucu düzeltmeleri: yayın kutusu (2026-12-21, promovote-dev)

**YAYINLANMADI**, sahibin onayı gerekir. Dal `fix/dropolis-server-1221`, canlı kaynağın (sürüm f53aab8a, `feat/dropolis-redeem-block`) üstünde. Göç (migration) yok. İki yeni hız sınırı bağlantısı var (`GUEST_LIMIT`, `EVENTS_IP_LIMIT`), `wrangler deploy` kendisi kurar.

## Önce
1. `git fetch && git checkout fix/dropolis-server-1221 && git pull`
2. `cd services/api && npm ci && cd ../dropolis && node --test test/*.test.mjs` (162/162).
3. `npx wrangler deployments list`: en üst kod sürümü `f53aab8a-4b13-4e0a-b5b1-0d0e9bbd5c68` olmalı. Değilse DUR, CEO'ya yaz.

## Yayın
`npx wrangler deploy --message "fix/dropolis-server-1221: server fixes"`

## Sonra
* `curl -s https://dropolis-api.promovote.com/health` ok; `https://dropolis.promovote.com/i/ABCDEF` 200.
* Test misafiri (`X-Dropolis-Test: 1`): `POST /v1/auth/guest`, sonra `GET /v1/referral` 200 ve `redeemBlock` alanı var.
* İlk gün: `npx wrangler tail` içinde 429 artışı olmamalı.

## Geri alma
`npx wrangler rollback f53aab8a-4b13-4e0a-b5b1-0d0e9bbd5c68`
