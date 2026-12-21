# PromoVote davet sayfası (feat/davet-web): yayın paketi (2026-12-21)

**Yayınlanacak commit: b967ac1** (feat/davet-web ucu; 304 düzeltmesi dahil). Değişen landing dosyaları 7506311'e göre aynı 5 dosya. Landing testleri 67/67.

## Canlının üstünde olduğunun kanıtı
* Canlı promovote-landing sürümü `e0b09e48-efb0-496e-9fa3-409be6cf455f` (2026-12-14, mesajı "Codex web ... 30475f5"), kaynağı paylaşılan dalın 7506311 commit'i (CLAUDE.md).
* `git diff --stat 7506311 origin/feat/davet-web -- web/landing` yalnız 5 dosya gösterir: `public/race-i18n.js`, `public/z.html`, `public/z.js`, `src/index.js`, `tests/zincir.test.mjs`. Paylaşılan dalın ucu 710ef75'te (hafta 52) web/landing değişikliği yok.

## Kim ve nasıl (CLAUDE.md landing kuralı)
Sahibin o günkü sözüyle, Cloudflare yetkisi olan oturum (promovote-dev). Landing yalnız paylaşılan dalın güncel ucundan yayınlanır:
1. `git checkout claude/gracious-pasteur-nu8ssc && git pull && git merge --no-ff origin/feat/davet-web` (çatışma beklenmez) ve `git push`.
2. `cd web/landing && python3 build.py && node --test tests/*.test.mjs` (ofis testleri ağ ister; bulutta `node --test $(ls tests/*.test.mjs | grep -v office)`).
3. `npx wrangler deployments list`: en üst kod sürümü `e0b09e48` olmalı; değilse DUR, önce onun kaynağını birleştir.
4. `npx wrangler deploy --message "feat/davet-web b967ac1: invite page, app first, code and copy, smart banner, preview, clean codes"`.

## Öncesi ve sonrası kontroller
| Kontrol | Komut | Beklenen |
|---|---|---|
| Davet sayfası | `curl -s -o /dev/null -w "%{http_code}" https://promovote.com/z/ABCD2345` | 200 (öncesinde de 200 ise CHAINS_ON açık demektir) |
| Akıllı afiş | `curl -s https://promovote.com/z/ABCD2345 \| grep -o 'apple-itunes-app[^>]*'` | `app-id=6819894584, app-argument=https://promovote.com/z/ABCD2345` (yalnız sonrası) |
| Temiz adres | `curl -sI https://promovote.com/z/abcd2345.` | 301, `Location: https://promovote.com/z/ABCD2345` (yalnız sonrası) |
| AASA | `curl -s https://promovote.com/.well-known/apple-app-site-association` | `"/z/*"` bileşeni var (öncesi ve sonrası aynı) |
| assetlinks | `curl -s https://promovote.com/.well-known/assetlinks.json` | `com.miapera.promovote` ve parmak izi `89:96:84:...:F7:9F` (aynı) |
| Ana sayfa | `curl -s -o /dev/null -w "%{http_code}" https://promovote.com/` | 200 |
Telefonda: iPhone Safari'de /z/<gerçek kod>: üstte afiş, ilk düğme "Uygulamam var: davetimi aç", kod ve Kopyala.

## Geri alma
`cd web/landing && npx wrangler rollback e0b09e48-efb0-496e-9fa3-409be6cf455f`
