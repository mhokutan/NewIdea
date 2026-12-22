# PromoVote API küçük düzeltmeler: yayın kutusu (2026-12-22, promovote-dev)

**İlk parça canlıda** (c396627, 2026-12-22 01:42 UTC, sürüm c708061d, geri alma 5e95fc7b).
**İkinci parça YAYINLANMADI**, sahibin onayı gerekir. **1.2.0 mağaza kapısı**: 1.2.0 gönderilmeden önce yayında olmalı (uygulama düzeltilen tanıtımda düğmeyi ve dili artık gönderiyor). Migration yok, yeni ayar yok. 1.1.1 aynen çalışır.

İkinci parça: düzeltilen tanıtımda düğme ve dil, yarış haberi gönderiminin sağlamlığı, ayrılan hesapların hediyesi, daveti ve düello oyu, zincir sıra numarası, günlük işte taslak temizliği, inceleme kararı, mağaza sayılarında uygulama başına hata ayırma.

Birinci parça: inceleme bayraklarına yönetici kararı (`POST /v1/admin/chains/flags/:id`), hediye stok sayımı, kurucu tanıtım yükleme sınırı, eski taslak temizliği, silinen hesaptan sonra takipçi sayısı, dosya temizliğinin yeniden denenmesi, ofis toplantı odası mesajlarının geri gelmesi (17 Aralık yayınından beri canlıda kapalı).

1. `cd services/api && npm ci && npm test` (140/140).
2. `npx wrangler deployments list`: canlı kod c708061d olmalı (üstünde "Secret Change" olabilir). En üstteki sürümü geri alma için not et. Başka kod varsa DUR.
3. `npx wrangler deploy --message "feat/api-1222: <commit>"`
4. `/health` ok, `/v1/app/flags` cevabı öncekiyle aynı.
   Üretici deneme hesabıyla: bir taslağın dilini ve düğmesini uygulamadan değiştir, listede yeni hâlini gör (`GET /v1/me/promos`), taslağı sil.
   Sıra önemli: bu sunucu, 1.2.0 mağazaya gitmeden ÖNCE yayında olmalı; eski sunucu bu iki alanı sessizce yok sayar.
5. Geri alma: `npx wrangler rollback <2. adımdaki sürüm>`

Sonra: yönetim sayfasına bu karar için iki düğme (site işi, ayrı).
