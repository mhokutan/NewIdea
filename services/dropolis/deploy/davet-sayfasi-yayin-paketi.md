# Dropolis davet sayfası: yayın paketi (2026-12-21)

Dal `feat/dropolis-davet-sayfasi` (NewIdea), canlı dropolis-api e9697c17'nin kaynağı `claude/dropolis-1.2-server` fd29035'in üstünde. Yalnız davet sayfası ve .well-known dosyaları değişir; oyun API'si, veritabanı ve migration'lar değişmez.

## Kim, ne zaman
Sahibin o günkü sözüyle (CEO toplar), Cloudflare yetkisi olan oturum (promovote-dev ya da masaüstü). Migration yok.

## Öncesi
1. `cd services/dropolis && npx wrangler deployments list`: en üstteki sürüm `e9697c17-a4a0-4ea2-9660-427f6d7153a1` olmalı (yalnız secret değişikliği varsa o sürümün kodu yine e9697c17). Başka bir kod sürümü varsa DUR: önce onun kaynağını bu dala birleştir.
2. `git log --oneline -2`: üstte bu dalın commit'i, altında fd29035.
3. Testler, ağ ve wrangler olan bir ortamda (masaüstü; bulut oturumunda 8'i ortam yüzünden düşer):
   `cd services/api && npm ci` (wrangler için), sonra `cd ../dropolis && node --test test/*.test.mjs` → hepsi geçmeli (149). Bulutta: `node --test test/invite-page.test.mjs` 8/8.

## Yayın
`cd services/dropolis && npx wrangler deploy --message "feat/dropolis-davet-sayfasi: invite page six languages, one store button, copy, app link files"`

## Sonrası (2 dakika)
* `curl -s -o /dev/null -w "%{http_code}\n" https://dropolis.promovote.com/i/ABCDEF` → 200; sayfada kod ve "Ayarlar › Arkadaşlarını davet et › Arkadaşından kod mu aldın?" (tr tarayıcıda) görünür.
* `curl -s https://dropolis.promovote.com/.well-known/assetlinks.json` → `{"error":"not_configured"}` ve 404 (APPLE_TEAM_ID ve ANDROID_SHA256 değişkenleri gelene kadar, beklenen); HTML ASLA dönmemeli.
* `curl -s https://dropolis-api.promovote.com/health` → `{"ok":true,...}`.
* Android telefonda davet bağlantısı: Google Play düğmesi tek, dokununca kod kopyalanır.

## Geri alma
`npx wrangler rollback e9697c17-a4a0-4ea2-9660-427f6d7153a1`

## Sonra (sahip bilgisi gelince, ayrı adım)
Worker değişkenleri: `APPLE_TEAM_ID` (10 karakter), `ANDROID_SHA256` (Play uygulama imzalama ve yükleme anahtarı SHA-256, virgülle). iPhone sürümü canlı olunca `IOS_LIVE=1` (akıllı afiş). Bunlar gizli değil, wrangler.jsonc vars ya da panel.
