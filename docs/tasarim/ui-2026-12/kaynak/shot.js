// PNG renders: proposal screens in en and tr, today's code-drawn screens in tr. 390x844 at 2x.
// Run: node shot.js   (from this folder)
const { chromium } = require('playwright');
const path = require('path');
const root = path.resolve(__dirname, '..');
const url = (f, q = '') => 'file://' + path.join(root, f) + q;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const shot = async (f, q, out) => {
    await p.goto(url(f, q));
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(root, 'png', out) });
  };
  for (const s of ['a-secki', 'b-tahmin', 'c-sonuc', 'd-profil', 'e-kayit']) for (const l of ['en', 'tr']) await shot(`ekranlar/${s}.html`, '?lang=' + l, `${s}-${l}.png`);
  for (const l of ['en', 'tr']) {
    await shot('ekranlar/b-tahmin.html', `?lang=${l}&call=no`, `b-tahmin-hayir-${l}.png`);
    await shot('ekranlar/c-sonuc.html', `?lang=${l}&r=void`, `c-sonuc-sayilmadi-${l}.png`);
    await shot('ekranlar/c-sonuc.html', `?lang=${l}&r=miss`, `c-sonuc-tutmadi-${l}.png`);
    await shot('ekranlar/d-profil.html', `?lang=${l}&state=new`, `d-profil-yeni-${l}.png`);
  }
  await p.setViewportSize({ width: 320, height: 568 });
  await shot('ekranlar/b-tahmin.html', '?lang=tr', 'b-tahmin-320x568-tr.png');
  await shot('ekranlar/b-tahmin.html', '?lang=tr&call=no', 'b-tahmin-hayir-320x568-tr.png');
  await p.setViewportSize({ width: 390, height: 844 });
  for (const s of ['sonuc', 'profil', 'kayit', 'duello']) await shot(`bugun/${s}.html`, '', `bugun-${s}-koddan.png`);
  await b.close();
})();
