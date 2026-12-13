# promovote.com, renk B (taslak, canlı değil)

Dal `feat/renk-b`. Değişen: `web/landing/public/styles.css` (renk belirteçleri lacivert), `feed.css`, `explore.css`, `profile.css`, `duel.css` (elle yazılmış siyah ve mor griler lacivert tonlarına), `build.py` (logo B, theme-color), `about.html` (logo B, theme-color), üretilen sayfalar (`index.html`, `explore.html`, `duel.html`, `creators/*.html`; sadece renk ve logo satırları değişti, içerik aynı).
Kural: genel düğmeler (Join, Follow, Join the waitlist, seçili hashtag, monogram avatarlar) beyaz; sarı sadece vurgu (logo, "of ads." vurgusu, rozetler, "New creator", "Will blow up").
Görüntüler: `tel-*.png` (390 genişlik), `masa-*.png` (1280). Başlıklar: ana sayfa (akış), Explore, Duel, creator sayfası, hakkında.
Dağıtım: sahibin evet'iyle, canlı sürümün üstüne. Dağıtmadan önce bu dal canlı içerikle (haftalık tanıtımlar, `content/promos.json`) birleştirilir ve `build.py` yeniden çalıştırılır; yoksa son haftaların tanıtımları siteden düşer.
