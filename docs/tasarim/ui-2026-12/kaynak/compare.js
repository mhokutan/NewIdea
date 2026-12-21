// "bugün / öneri" pictures for the five screens, and OZET.png with all five. Run after shot.js: node compare.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const repo = path.resolve(root, '../../..');
const uri = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
const store = (n) => path.join(repo, 'store/assets/1.2.0/tr', n);
const png = (n) => path.join(root, 'png', n);
const font = fs.readFileSync(path.join(__dirname, '..', 'ekranlar/a-secki.html'), 'utf8').match(/(@font-face\{[^}]*\})+/)[0];
// [file, title, sentence, figures]; a figure is [label, note, picture, proposal?, height]
const OLD = (pic, how) => ['Bugün', how, pic, false];
const NEW = (label, pic, note = 'örnek veri') => [label, note, png(pic), true];
const SHOT = 'ekran görüntüsü 1.2.0';
const PAIRS = [
  ['a-secki', 'Seçki: tahmin anı öncesi', 'İki cevap aynı boyda ve aynı güçte; videonun yazısı menülerle üst üste binmiyor.',
    [OLD(store('01-akis.png'), SHOT), NEW('Öneri', 'a-secki-tr.png')]],
  ['b-tahmin', 'Tahminden hemen sonra', 'İki cevap da bir bilet oluyor; küçük telefonda da video görünür kalıyor.',
    [OLD(store('02-tahmin.png'), SHOT), NEW('Patlayacak', 'b-tahmin-tr.png'), NEW('Bana göre değil', 'b-tahmin-hayir-tr.png'), NEW('Küçük telefon', 'b-tahmin-320x568-tr.png', '320x568')]],
  ['c-sonuc', 'Sonuç geldi', 'Üç sonuç da aynı biletle açılıyor; tutmayan ve sayılmayan kimseyi utandırmıyor, sıradaki adımı gösteriyor.',
    [NEW('Tuttu', 'c-sonuc-tr.png', '+10 (en iyi durum +30)'), NEW('Sayılmadı', 'c-sonuc-sayilmadi-tr.png'), OLD(png('bugun-sonuc-koddan.png'), 'koddan çizildi'), NEW('Bu sefer değil', 'c-sonuc-tutmadi-tr.png')]],
  ['d-profil', 'Profil ve puan', 'Yeni kaşif sıfır duvarı yerine tek bir boş bilet ve tek bir iş görüyor; sonra biletler birikiyor.',
    [OLD(png('bugun-profil-koddan.png'), 'koddan çizildi'), NEW('Yeni kaşif', 'd-profil-yeni-tr.png', 'boş hal'), NEW('Biletlerle', 'd-profil-tr.png')]],
  ['e-kayit', 'Kayıt', 'Kaşif için üç adım yerine tek ekran: yapılacak iş doğum tarihi ve onay.',
    [OLD(png('bugun-kayit-koddan.png'), 'koddan çizildi (3 adımın 2.si)'), NEW('Öneri', 'e-kayit-tr.png')]],
];
const css = `${font}*{box-sizing:border-box;margin:0;padding:0}body{background:#E9ECF3;color:#0B1B3A;font-family:IS,sans-serif;width:880px}
section{padding:26px 20px 24px}h2{font-size:30px;letter-spacing:-.6px}
.why{font-size:21px;line-height:28px;margin:6px 0 16px;font-weight:600}
.cols{display:flex;flex-wrap:wrap;gap:20px}figure{width:410px}
figcaption{font-size:19px;font-weight:700;margin-bottom:8px;display:flex;justify-content:space-between;align-items:baseline}
figcaption small{font-size:14px;font-weight:600;color:#3B4A68}
img{width:410px;height:auto;display:block;border-radius:26px}
figure.new figcaption b{background:#FFD60A;border-radius:6px;padding:0 8px}`;
const block = ([k, title, why, figs]) => `<section id="${k}"><h2>${title}</h2><p class="why">${why}</p><div class="cols">${figs.map(([label, note, pic, isNew]) =>
  `<figure class="${isNew ? 'new' : ''}"><figcaption><b>${label}</b><small>${note}</small></figcaption><img src="${uri(pic)}"></figure>`).join('')}</div></section>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 880, height: 900 }, deviceScaleFactor: 1.25 });
  const render = async (html, out) => {
    await p.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style>${html}`);
    await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
    await p.screenshot({ path: out, fullPage: true });
  };
  for (const pair of PAIRS) await render(block(pair), path.join(root, 'karsilastirma', pair[0] + '.png'));
  await render(`<section style="padding-bottom:0"><h2 style="font-size:36px">PromoVote: bugün ve öneri</h2><p class="why" style="margin-bottom:0">Tek yön: her tahmin bir bilet.</p></section>` + PAIRS.map(block).join(''), path.join(root, 'OZET.png'));
  await b.close();
})();
