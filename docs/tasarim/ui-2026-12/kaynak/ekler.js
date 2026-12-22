// EKLER.png: one overview of the additions (menu, large text, sign up states). Run after shot.js: node ekler.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const uri = (n) => 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'png', n)).toString('base64');
const font = fs.readFileSync(path.join(root, 'ekranlar/a-secki.html'), 'utf8').match(/(@font-face\{[^}]*\})+/)[0];
const ROWS = [
  ['Başlık menüsü', 'Başlığa dokununca açılır. Dışarı dokunmak, X ya da Esc kapatır.', [
    ['Günün seçkisi seçili', 'ek-menu-tr.png'], ['Kimseyi takip etmiyorsan', 'ek-menu-takip-yok-tr.png'], ['Menü, %200 yazı', 'ek-200-menu-tr.png'], ['Ayrıntı sayfası, %200 yazı', 'ek-200-ayrinti-tr.png']]],
  ['Yazı %200', 'Yazı büyür, simgeler ve kenar boşlukları büyümez. İki tahmin tuşu alt alta, aynı boyda.', [
    ['Seçki', 'ek-200-a-secki-tr.png'], ['Tahmin anı', 'ek-200-b-tahmin-tr.png'], ['Sonuç', 'ek-200-c-sonuc-tr.png'], ['Profil', 'ek-200-d-profil-tr.png'], ['Kayıt', 'ek-200-e-kayit-tr.png']]],
  ['Kayıt halleri', 'Tuş her zaman basılır; eksik, ilgili yerin yanında yazıyla söylenir.', [
    ['Eksik bilgi', 'ek-kayit-eksik-tr.png'], ['Kullanıcı adı alınmış', 'ek-kayit-alinmis-tr.png'], ['18 yaşından küçük', 'ek-kayit-yas-tr.png'], ['Eksik bilgi, %200 yazı', 'ek-200-kayit-eksik-tr.png']]],
];
const css = `${font}*{box-sizing:border-box;margin:0;padding:0}body{background:#E9ECF3;color:#0B1B3A;font-family:IS,sans-serif;width:1600px;padding:24px 30px}
h1{font-size:34px}h2{font-size:26px;margin-top:24px}p{font-size:18px;margin:4px 0 12px;font-weight:600}
.cols{display:flex;gap:20px}figure{width:292px}figcaption{font-size:17px;font-weight:700;margin-bottom:6px}img{width:292px;display:block;border-radius:20px}`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  await p.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style><h1>Ek: menü, büyük yazı ve kayıt halleri</h1>` + ROWS.map(([h, why, figs]) =>
    `<h2>${h}</h2><p>${why}</p><div class="cols">${figs.map(([label, pic]) => `<figure><figcaption>${label}</figcaption><img src="${uri(pic)}"></figure>`).join('')}</div>`).join(''));
  await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
  await p.screenshot({ path: path.join(root, 'EKLER.png'), fullPage: true });
  await b.close();
})();
