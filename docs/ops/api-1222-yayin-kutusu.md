# PromoVote API küçük düzeltmeler: yayın kutusu (2026-12-22, promovote-dev)

**YAYINLANMADI**, sahibin onayı gerekir. **1.2.0 mağaza kapısı** (CEO 2026-12-22): 1.2.0 gönderilmeden önce yayında olmalı. Dal `feat/api-1222`, canlı kaynağın (5e95fc7b) üstünde. Migration yok, yeni ayar yok.

İçinde: inceleme bayraklarına yönetici kararı (`POST /v1/admin/chains/flags/:id`), hediye stok sayımı, kurucu tanıtım yükleme sınırı, eski taslak temizliği, silinen hesaptan sonra takipçi sayısı, dosya temizliğinin yeniden denenmesi, ofis toplantı odası mesajlarının geri gelmesi (17 Aralık yayınından beri canlıda kapalı).

1. `cd services/api && npm ci && npm test` (127/127).
2. `npx wrangler deployments list`: canlı kod 5e95fc7b olmalı (üstünde "Secret Change" olabilir). En üstteki sürümü geri alma için not et. Başka kod varsa DUR.
3. `npx wrangler deploy --message "feat/api-1222: small fixes"`
4. `/health` ok, `/v1/app/flags` cevabı öncekiyle aynı.
5. Geri alma: `npx wrangler rollback <2. adımdaki sürüm>`

Sonra: yönetim sayfasına bu karar için iki düğme (site işi, ayrı).
