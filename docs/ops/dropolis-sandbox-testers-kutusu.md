# Dropolis: deneme satın almasını testçilere sınırlama kutusu (promovote-dev, 2026-12-21)

**YAYINLANMADI.** Ne zaman: Dropolis 1.2 incelemesi bitip sürüm yayına çıkınca (CEO 2026-12-21). O zamana kadar ayar `all` kalır.

Ne değişir: deneme (sandbox) ile yapılan satın alma yalnız `is_test = 1` hesaplarda taş verir. Gerçek satın almalar aynı kalır.

## DİKKAT: sonraki her mağaza incelemesi
Apple incelemecisi canlı sunucuda deneme satın alması yapar ve hesabı testçi değildir. Ayar `testers` iken satın alma 402 alır ve inceleme reddedilebilir. Bu yüzden satın alma içeren her yeni sürümü göndermeden **önce** ayar `all` yapılır, onaydan sonra yine `testers`. TestFlight ve Google lisans testi yapan hesaplar da önce `is_test = 1` olmalı.

## Önce
1. `npx wrangler deployments list`: canlı sürümün kaynağını bulun ve O dalın ucundan çalışın. Eski daldan dağıtım yapmayın.
2. `services/dropolis/wrangler.jsonc`, `vars` içine tek satır: `"IAP_SANDBOX": "testers",`
3. `node --test test/*.test.mjs` hepsi geçmeli.

## Yayın (sahibin onayıyla)
`npx wrangler deploy --message "IAP_SANDBOX testers"`

## Sonra
* `/health` ok.
* Dağıtım çıktısında `IAP_SANDBOX: "testers"` görünür.
* Testçi hesapla deneme alımı 200, normal hesapla 402 `sandbox_not_allowed`.

## Geri alma
Aynı satır `"all"` yapılır ve yeniden dağıtılır.
