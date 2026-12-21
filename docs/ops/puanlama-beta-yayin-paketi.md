# Beta puanlama ve herkese aynı Drop: API yayın paketi (2026-12-21, promovote-dev)

**YAYINLANMADI.** CEO kararı (2026-12-21), onayı CEO sahipten alır. Uygulama derlemesi gerekmez (1.1.x ve 1.2.0 aynı API'yi kullanır).
Dal: `feat/api-puanlama-beta`, taban 9a81fc7. **Canlı kontrol (2026-12-21 22:40 UTC, Cloudflare sürüm listesi):** son kod yüklemesi hâlâ 30b32089 (9a81fc7, 2026-12-17); ondan sonraki 12 sürümün hepsi "secret" değişikliği (her akşam ~20:05 günlük video işinin INGEST_TOKEN yenilemesi), kod aynı. Bugünkü davet yayını (a0de0a3, fb9fef87) promovote-landing Worker'ını değiştirdi, promovote-api'yi değil. Bu yüzden yeniden tabanlama gerekmedi; dal canlı kaynağın üstünde. Değişen dosyalar yalnız `services/api/src/index.js`, `services/api/wrangler.jsonc`, yeni test `services/api/test/beta-scoring.test.mjs` ve bu belge.

## Neden
Canlıda hiçbir çağrı puan almadı (docs/release/1.2.0/DAVRANIS.md bölüm 3): bir çağrı sonradan en az 5 çağrı isterken en kalabalık tanıtım 3 çağrı aldı. Herkes ayrı tanıtımlar gördüğü için çağrılar dağılıyor.

## Ne değişiyor
* `CALL_MIN_LATER` (Worker değişkeni, wrangler.jsonc'de "2"): haftada 50'den az kaşif varken bir çağrının sonuçlanması için gereken sonraki çağrı sayısı. Önce sabit 5'ti. 1 ile 10 dışı ya da bozuk değer 5'e düşer. 50 kaşif üstünde 10 kuralı aynı.
* `DROP_POOL` (değişken, "7"): /v1/drop havuzu 21 yerine 7; sıralama tohumundan dil çıkarılır. Aynı dili konuşan herkes günün aynı 7 tanıtımını görür (dil sırası yaratıcı içinde korunur). Uygulama zaten "çağırmadıklarını önce" alıyor; havuz 7 olunca çağırdıkları sona geçer, liste aynı 7 kalır.
* Geçmiş: çözücü yalnız `outcome = 'pending'` satırları okur; `void` olmuş 8 çağrı yeniden puanlanmaz (testle kanıtlı). Bekleyen 14 çağrı yeni eşikle değerlendirilir (21 günü geçenler zaten void'e düşer).
* Geri dönüş tek ayar: tanıtım başına ortalama 5 çağrı olunca `CALL_MIN_LATER` "5" ve `DROP_POOL` "21" (wrangler.jsonc'de değiştir, deploy). Ölçüm sorgusu:
  `select round(avg(n),1) from (select count(*) n from calls where created_at >= datetime('now','-7 days') group by promo_id);`

## Hile etkisi (iki hesapla kendine puan)
Eşik 2 olunca bir kişinin çağrısını sonuçlandırmak için 2 sonraki çağrı yeter; biri iki ek hesap açıp aynı tanıtıma "Will blow up" derse kendi çağrısını "doğru" yapabilir. Koruma: (1) sonraki çağrılar yalnız en az 3 günlük hesaplardan sayılır (yeni açılan hesaplar sonucu değiştiremez; testle kanıtlı), (2) günde yalnız ilk 7 çağrı puan alır, (3) her çağrı en çok 30 puan (erken çağrı x3), (4) sıralama ve Charts 20 kaşifle açılır, (5) zincirde aynı cihazdan çok hesap tuzlu cihaz özetiyle görünür. Kalan risk: 3 gün bekletilmiş iki hesapla kişi kendi skorunu birkaç çağrıda şişirebilir. Ödül nakit değil, puan harcanmaz; bu beta aşamasında kabul edilebilir. Hacim gelince eşik 5'e döner. İsterse sonraki adım: sonraki çağrıları yalnız farklı cihaz özetinden saymak.

## Bugün bekleyen çağrılara etkisi (canlı, yalnız sayı, 2026-12-21)
* Bekleyen (pending) çağrı 14, hepsi 7 günü geçmiş. Eşik 2 olunca sonuçlanacak olan **0** (hiçbirinin sonradan en az 3 günlük hesaptan 2 çağrısı yok). Etkilenen kullanıcı **0**, dağıtılacak puan **0**.
* Bildirim gitmez: sonuç bildirimi kodda yok (yalnız yarış haberleri var) ve kayıtlı push anahtarı 0.
* Yani yayın geçmişi değiştirmez; etkisi yalnız bundan sonra yapılan çağrılarda görülür.

## Yayın (sahip onayı 2026-12-21 "5 isi onayliyorum", masaüstü yapar)
1. `cd services/api && npm ci && npm test` (100/100).
2. `npx wrangler deployments list`: en üstteki sürüm "Secret Change" olabilir (her akşam yenilenir); şart: o sürümün kodu 30b32089 (9a81fc7). Kontrol: Cloudflare panelinde promovote-api > Deployments'ta son "Upload/Version upload" satırı 30b32089 olmalı, aradakiler yalnız "Secret". Değilse DUR. **En üstteki sürüm kimliğini geri alma için not et** (2026-12-21 22:40'ta `fe748074-6b27-4d68-b2d9-1b0b03e1cf5f`).
3. `npx wrangler deploy --message "feat/api-puanlama-beta: beta threshold 2, same 7 drop"`.
4. Tetikleyiciler değişmez (`17 4 * * *` ve `0,7 * * * *`), deploy sonrası `npx wrangler triggers list` ile bak.

## Kontrol
* `curl -s https://api.promovote.com/health`: ok, resolve_calls bir sonraki :07'de koşmuş.
* `curl -s -H 'Accept-Language: en' https://api.promovote.com/v1/drop | jq '.promos|length'` 7; `es` ile tekrar, ilk tanıtımlar dil sırası dışında aynı.
* Ertesi gün: `select outcome, count(*) from calls group by outcome;` (sonraki çağrısı 2'ye ulaşan çağrılar correct ya da incorrect olur).

## Geri alma
`npx wrangler rollback <2. adımda not edilen en üst sürüm>` (2026-12-21'de fe748074-6b27-4d68-b2d9-1b0b03e1cf5f). 30b32089'a DÖNME: o sürüm 17 Aralık'ın gizli anahtarlarını taşır (INGEST_TOKEN eski). Veritabanı değişikliği yok.
