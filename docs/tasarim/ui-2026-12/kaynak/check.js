// Automated checks of the proposal screens. Run: node check.js  (writes check-result.json next to it)
// Layout: en, tr, de at 320x568, 320x693 and 390x844. Tap targets >= 44x44. Contrast >= 4.5:1, measured from the
// pixels rendered behind each line of text (text hidden, screenshot, per pixel ratio), with the bright and the dark
// video frame. Reported value per text = 1st percentile of its pixels (the worst 1% is ignored as antialias noise).
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const root = path.resolve(__dirname, '..');
const SCREENS = ['a-secki', 'b-tahmin', 'c-sonuc', 'd-profil', 'e-kayit'];
const STATES = { 'b-tahmin': ['', '&call=no'], 'c-sonuc': ['', '&r=void', '&r=miss'], 'd-profil': ['', '&state=new'] };
const states = (s) => STATES[s] || [''];
const HAS_FRAME = new Set(['a-secki', 'b-tahmin', 'e-kayit']);
const SIZES = [[320, 568], [320, 693], [375, 667], [390, 844]];
const LANGS = ['en', 'tr', 'de'];

const layout = () => {
  const out = [], W = innerWidth, H = innerHeight;
  const name = (e) => e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().replace(/\s+/g, '.') : '') + ' "' + (e.textContent || e.value || e.getAttribute('aria-label') || '').trim().slice(0, 30) + '"';
  if (document.documentElement.scrollWidth > W) out.push(`page scrolls sideways: ${document.documentElement.scrollWidth} > ${W}`);
  const texts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    const e = n.parentElement;
    if (!n.textContent.trim() || e.closest('script') || !e.checkVisibility()) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    for (const b of r.getClientRects()) {
      if (!b.width) continue;
      if (b.left < -0.5 || b.right > W + 0.5) out.push('text outside the screen: ' + name(e));
      // clipped by an ancestor: sideways for any clipping box, up and down only for boxes that cannot scroll
      for (let a = e; a && a !== document.body; a = a.parentElement) {
        const s = getComputedStyle(a), box = a.getBoundingClientRect();
        if (s.overflowX !== 'visible' && (b.left < box.left - 1 || b.right > box.right + 1)) { out.push('cut sideways: ' + name(e)); break; }
        const scrolls = /auto|scroll/.test(s.overflowY) && a.scrollHeight > a.clientHeight;
        if (scrolls) break;
        if (s.overflowY !== 'visible' && (b.top < box.top - 1 || b.bottom > box.bottom + 1)) { out.push('cut top or bottom: ' + name(e)); break; }
      }
      // only the part that is visible inside a scroll area can collide with something else
      const sc = e.closest('.scroll');
      if (sc) { const s = sc.getBoundingClientRect(); if (b.bottom > s.top + 2 && b.top < s.bottom - 2) texts.push({ e, b: { left: b.left, right: b.right, top: Math.max(b.top, s.top), bottom: Math.min(b.bottom, s.bottom) } }); }
      else texts.push({ e, b });
    }
  }
  // two different texts on top of each other (line boxes are a bit taller than the glyphs: allow 4px)
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
    const A = texts[i], B = texts[j];
    if (A.e === B.e || A.e.contains(B.e) || B.e.contains(A.e)) continue;
    const x = Math.min(A.b.right, B.b.right) - Math.max(A.b.left, B.b.left), y = Math.min(A.b.bottom, B.b.bottom) - Math.max(A.b.top, B.b.top);
    if (x > 2 && y > 4) out.push(`texts overlap: ${name(A.e)} / ${name(B.e)}`);
  }
  // boxes: nothing wider than the screen, no content wider than its button
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('svg,script') || !e.checkVisibility()) continue;
    const b = e.getBoundingClientRect();
    if (b.width && (b.left < -0.5 || b.right > W + 0.5) && !e.closest('[style*="hidden"]')) {
      let clipped = false; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== 'visible') { clipped = true; break; }
      if (!clipped) out.push('box outside the screen: ' + name(e));
    }
    if (/^(A|BUTTON|H1|H2|P|B|SPAN)$/.test(e.tagName) && e.clientWidth && e.scrollWidth > e.clientWidth + 1) out.push('content wider than box: ' + name(e));
  }
  // fixed bars must be fully on screen, and so must the call keys on the drop screen
  for (const e of document.querySelectorAll('.tabs,.key')) { const b = e.getBoundingClientRect(); if (b.bottom > H + 0.5) out.push('below the fold: ' + name(e)); }
  // tap targets
  const small = [];
  for (const e of document.querySelectorAll('a,button,input,label')) {
    if (e.tagName === 'INPUT' && e.closest('label')) continue;
    if (!e.checkVisibility()) continue;
    const b = (e.tagName === 'INPUT' ? e.parentElement : e).getBoundingClientRect();
    if (b.width < 43.5 || b.height < 43.5) small.push(`${name(e)} ${b.width.toFixed(0)}x${b.height.toFixed(0)}`);
  }
  const art = document.querySelector('.art,.peek');
  return { problems: [...new Set(out)], small, targets: document.querySelectorAll('a,button,label').length, art: art ? Math.round(art.getBoundingClientRect().height) : null };
};

// every visible line of text (and input value) with its color, in viewport coordinates
const textBoxes = () => {
  const list = [];
  const add = (e, b) => {
    if (b.width < 2 || b.top < 0 || b.bottom > innerHeight) return;
    // text partly scrolled under a bar is measured at the other scroll position, when it is whole
    const sc = e.closest('.scroll');
    if (sc) { const s = sc.getBoundingClientRect(); if (b.top < s.top - 3 || b.bottom > s.bottom + 1) return; }
    // only what is really on top (not scrolled under a bar)
    const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    if (!hit || !(hit === e || e.contains(hit) || hit.contains(e))) return;
    const s = getComputedStyle(e);
    list.push({ x: b.left, y: b.top, w: b.width, h: b.height, color: s.color, fontPx: parseFloat(s.fontSize), text: (e.textContent || e.value).trim().slice(0, 40) });
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    const e = n.parentElement;
    if (!n.textContent.trim() || e.closest('script') || !e.checkVisibility()) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    for (const b of r.getClientRects()) add(e, b);
  }
  for (const e of document.querySelectorAll('input:not([type=checkbox])')) { const b = e.getBoundingClientRect(); add(e, { left: b.left, top: b.top + 12, width: 50, height: b.height - 24, bottom: b.bottom - 12 }); }
  return list;
};

(async () => {
  const br = await chromium.launch();
  const page = await br.newPage({ reducedMotion: 'reduce' });
  const lab = await br.newPage();
  const result = { layout: [], contrast: [], motion: [], external: [], keys: [], after: [] };
  page.on('request', (r) => { if (!/^(file|data):/.test(r.url())) result.external.push(r.url().slice(0, 80)); });
  const open = async (s, q) => { await page.goto('file://' + path.join(root, 'ekranlar', s + '.html') + q); await page.evaluate(() => document.fonts.ready); };

  for (const s of SCREENS) for (const [w, h] of SIZES) for (const l of LANGS) for (const st of states(s)) {
    await page.setViewportSize({ width: w, height: h });
    await open(s, '?lang=' + l + st);
    result.layout.push({ screen: s + st, size: `${w}x${h}`, lang: l, ...(await page.evaluate(layout)) });
    if (s === 'a-secki') result.keys.push({ size: `${w}x${h}`, lang: l, keys: await page.evaluate(() => [...document.querySelectorAll('.key')].map((k) => { const b = k.getBoundingClientRect(), span = k.querySelector('span'), c = getComputedStyle(k); return { w: +b.width.toFixed(1), h: +b.height.toFixed(1), font: c.fontSize, weight: c.fontWeight, lines: Math.round(span.getBoundingClientRect().height / (parseFloat(c.fontSize) * 1.1)) }; })) });
    // visible video after a call: from the top of the video to the top of the ticket stub, and Next fully on screen
    if (s === 'b-tahmin') result.after.push({ size: `${w}x${h}`, lang: l, st, ...(await page.evaluate(() => { const v = document.querySelector('.peek').getBoundingClientRect(), slip = document.querySelector('.slip').getBoundingClientRect(), tabs = document.querySelector('.tabs').getBoundingClientRect(), next = document.querySelector('.btnwrap .btn').getBoundingClientRect(); return { video: Math.floor(Math.min(slip.top, v.bottom) - v.top), next: next.bottom <= tabs.top + 0.5 }; })) });
  }

  for (const s of SCREENS) for (const [w, h] of [[320, 693], [390, 844]]) for (const l of LANGS) for (const frame of HAS_FRAME.has(s) ? ['bright', 'dark'] : ['-']) for (const st of states(s)) {
    await page.setViewportSize({ width: w, height: h });
    await open(s, `?lang=${l}&frame=${frame === '-' ? '' : frame}${st}`);
    for (const pos of ['top', 'end']) {
      if (pos === 'end') { const moved = await page.evaluate(() => { const e = document.querySelector('.scroll'); if (!e || e.scrollHeight <= e.clientHeight) return false; e.scrollTop = e.scrollHeight; return true; }); if (!moved) break; }
      // the result stamp is rotated: measured straight, so the sample box holds only the stamp behind the letters
      await page.addStyleTag({ content: '.stamp{transform:translate(-50%,-50%)!important}' });
      const boxes = await page.evaluate(textBoxes);
      const style = await page.addStyleTag({ content: '*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important}svg{visibility:hidden}' });
      const png = (await page.screenshot()).toString('base64');
      await style.evaluate((n) => n.remove());
      const rows = await lab.evaluate(async ({ png, boxes }) => {
        const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
        const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
        const lin = (v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        const L = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        return boxes.map((b) => {
          const d = x.getImageData(Math.max(0, Math.round(b.x)), Math.round(b.y + b.h * 0.18), Math.max(1, Math.round(b.w)), Math.max(1, Math.round(b.h * 0.64))).data;
          const [r, g, bl, a = 1] = b.color.match(/[\d.]+/g).map(Number);
          const ratios = [];
          for (let i = 0; i < d.length; i += 4) {
            const f = L(r * a + d[i] * (1 - a), g * a + d[i + 1] * (1 - a), bl * a + d[i + 2] * (1 - a)), k = L(d[i], d[i + 1], d[i + 2]);
            ratios.push((Math.max(f, k) + 0.05) / (Math.min(f, k) + 0.05));
          }
          ratios.sort((m, n) => m - n);
          return { text: b.text, fontPx: b.fontPx, ratio: +ratios[Math.floor(ratios.length * 0.01)].toFixed(2), worst: +ratios[0].toFixed(2) };
        });
      }, { png, boxes });
      for (const r of rows) result.contrast.push({ screen: s + st, size: `${w}x${h}`, lang: l, frame, ...r });
    }
  }

  await page.setViewportSize({ width: 390, height: 844 });
  for (const s of SCREENS) {
    const count = async (mode) => { await page.emulateMedia({ reducedMotion: mode }); await open(s, '?lang=tr'); return page.evaluate(() => document.getAnimations().length); };
    result.motion.push({ screen: s, normal: await count('no-preference'), reduced: await count('reduce') });
  }
  await br.close();
  fs.writeFileSync(path.join(__dirname, 'check-result.json'), JSON.stringify(result, null, 1));

  const lay = result.layout.filter((r) => r.problems.length);
  console.log('layout runs', result.layout.length, 'with problems', lay.length);
  for (const r of lay) console.log(' ', r.screen, r.size, r.lang, r.problems.join(' | '));
  const sm = result.layout.filter((r) => r.small.length);
  console.log('tap targets checked', result.layout.reduce((a, r) => a + r.targets, 0), 'runs with small targets', sm.length);
  for (const r of sm.slice(0, 12)) console.log(' ', r.screen, r.size, r.lang, r.small.join(' | '));
  const low = result.contrast.filter((c) => c.ratio < 4.5);
  console.log('contrast measurements', result.contrast.length, 'below 4.5', low.length, 'min', Math.min(...result.contrast.map((c) => c.ratio)));
  const seen = new Set();
  for (const c of low) { const k = c.screen + c.text + c.frame; if (!seen.has(k)) { seen.add(k); console.log(' ', c.screen, c.size, c.lang, c.frame, c.ratio, JSON.stringify(c.text)); } }
  for (const s of SCREENS) { const m = result.contrast.filter((c) => c.screen.startsWith(s)); console.log(' min', s, Math.min(...m.map((c) => c.ratio)), 'worst pixel', Math.min(...m.map((c) => c.worst))); }
  const unequal = result.keys.filter((r) => Math.abs(r.keys[0].w - r.keys[1].w) > 0.5 || Math.abs(r.keys[0].h - r.keys[1].h) > 0.5 || r.keys[0].font !== r.keys[1].font || r.keys[0].weight !== r.keys[1].weight);
  console.log('call keys checked', result.keys.length, 'unequal', unequal.length);
  console.log('keys tr/390', JSON.stringify(result.keys.filter((r) => r.size === '390x844').map((r) => [r.lang, r.keys])));
  console.log('"no" on two lines', JSON.stringify(result.keys.filter((r) => r.keys[0].lines > 1).map((r) => r.lang + ' ' + r.size)));
  console.log('after call: min visible video', Math.min(...result.after.map((r) => r.video)), 'per size', JSON.stringify([...new Set(result.after.map((r) => r.size))].map((z) => [z, Math.min(...result.after.filter((r) => r.size === z).map((r) => r.video))])), 'Next hidden', result.after.filter((r) => !r.next).map((r) => r.lang + ' ' + r.size + r.st));
  console.log('external requests', result.external.length);
  console.log('motion', JSON.stringify(result.motion));
  console.log('video/frame heights', JSON.stringify(result.layout.filter((r) => r.art && r.lang === 'tr').map((r) => `${r.screen} ${r.size}: ${r.art}`)));
})();
