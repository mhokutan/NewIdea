// PNG renders: proposal screens in en and tr, today's code-drawn screens in tr. 390x844 at 2x.
// Run: node shot.js   (from this folder). node shot.js ek  renders only the additions (ek-*.png).
const { chromium } = require('playwright');
const path = require('path');
const root = path.resolve(__dirname, '..');
const url = (f, q = '') => 'file://' + path.join(root, f) + q;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const shot = async (f, q, out) => {
    if (process.argv[2] === 'ek' && !out.startsWith('ek-')) return;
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
  // additions: title menu and sign up states (TR, EN), large text 200% (TR)
  for (const l of ['en', 'tr']) {
    await shot('ekranlar/a-secki.html', `?lang=${l}&menu=1`, `ek-menu-${l}.png`);
    await shot('ekranlar/a-secki.html', `?lang=${l}&menu=1&follow=0`, `ek-menu-takip-yok-${l}.png`);
    await shot('ekranlar/e-kayit.html', `?lang=${l}&s=eksik`, `ek-kayit-eksik-${l}.png`);
    await shot('ekranlar/e-kayit.html', `?lang=${l}&s=alinmis`, `ek-kayit-alinmis-${l}.png`);
    await shot('ekranlar/e-kayit.html', `?lang=${l}&s=yas`, `ek-kayit-yas-${l}.png`);
  }
  for (const s of ['a-secki', 'b-tahmin', 'c-sonuc', 'd-profil', 'e-kayit']) await shot(`ekranlar/${s}.html`, '?lang=tr&text=200', `ek-200-${s}-tr.png`);
  await shot('ekranlar/a-secki.html', '?lang=tr&text=200&menu=1', 'ek-200-menu-tr.png');
  await shot('ekranlar/a-secki.html', '?lang=tr&text=200&info=1', 'ek-200-ayrinti-tr.png');
  await shot('ekranlar/e-kayit.html', '?lang=tr&text=200&s=eksik', 'ek-200-kayit-eksik-tr.png');
  await p.setViewportSize({ width: 320, height: 568 });
  await shot('ekranlar/b-tahmin.html', '?lang=tr', 'b-tahmin-320x568-tr.png');
  await shot('ekranlar/b-tahmin.html', '?lang=tr&call=no', 'b-tahmin-hayir-320x568-tr.png');
  await p.setViewportSize({ width: 390, height: 844 });
  for (const s of ['sonuc', 'profil', 'kayit', 'duello']) await shot(`bugun/${s}.html`, '', `bugun-${s}-koddan.png`);
  await b.close();
})();
