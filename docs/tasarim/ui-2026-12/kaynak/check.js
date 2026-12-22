// Automated checks of the proposal screens.
// One part:  node check.js 390x844 200     (size and text percent; writes check-part-*.json)
// Flows:     node check.js flows           (menu open and close, sign up states, motion)
// Summary:   node check.js report          (reads the parts, writes check-result.json, prints counts)
// Layout: en, tr, de, every state. Tap targets >= 44x44. Contrast >= 4.5:1, measured from the pixels rendered behind
// each line of text (text hidden, screenshot, per pixel ratio), with the bright and the dark video frame.
// Reported value per text = 1st percentile of its pixels (the worst 1% is ignored as antialias noise).
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const root = path.resolve(__dirname, '..');
const SCREENS = ['a-secki', 'b-tahmin', 'c-sonuc', 'd-profil', 'e-kayit'];
const STATES = { 'a-secki': ['', '&menu=1', '&menu=1&follow=0', '&info=1'], 'b-tahmin': ['', '&call=no'], 'c-sonuc': ['', '&r=void', '&r=miss'], 'd-profil': ['', '&state=new'], 'e-kayit': ['', '&s=eksik', '&s=alinmis', '&s=yas'] };
const HAS_FRAME = new Set(['a-secki', 'b-tahmin', 'e-kayit']);
const SIZES = ['320x568', '375x667', '390x844'];
const TEXTS = [100, 130, 200];
const LANGS = ['en', 'tr', 'de'];

const layout = () => {
  const out = [], W = innerWidth, H = innerHeight;
  const name = (e) => e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().replace(/\s+/g, '.') : '') + ' "' + (e.textContent || e.value || e.getAttribute('aria-label') || '').trim().slice(0, 30) + '"';
  if (document.documentElement.scrollWidth > W) out.push(`page scrolls sideways: ${document.documentElement.scrollWidth} > ${W}`);
  const texts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    const e = n.parentElement;
    if (!n.textContent.trim() || e.closest('script') || e.closest('[inert]') || !e.checkVisibility()) continue;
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
  // controls must not lie on each other, nor on text that is not theirs
  const shown = (e) => { const b = e.getBoundingClientRect(), sc = e.closest('.scroll'); if (!sc) return b; const c = sc.getBoundingClientRect(); return { left: b.left, right: b.right, top: Math.max(b.top, c.top), bottom: Math.min(b.bottom, c.bottom) }; };
  const ctl = [...document.querySelectorAll('a,button,input,label')].filter((e) => !e.closest('[inert]') && !e.classList.contains('back') && e.checkVisibility()).map((e) => ({ e, b: shown(e) }));
  const cross = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3;
  for (let i = 0; i < ctl.length; i++) for (let j = i + 1; j < ctl.length; j++) if (!ctl[i].e.contains(ctl[j].e) && !ctl[j].e.contains(ctl[i].e) && cross(ctl[i].b, ctl[j].b)) out.push(`controls overlap: ${name(ctl[i].e)} / ${name(ctl[j].e)}`);
  for (const c of ctl) for (const x of texts) if (!c.e.contains(x.e) && !x.e.contains(c.e) && cross(c.b, x.b)) out.push(`text under a control: ${name(x.e)} / ${name(c.e)}`);
  for (const e of document.querySelectorAll('input:not([type=checkbox])')) if (!e.closest('[inert]') && e.checkVisibility() && e.scrollWidth > e.clientWidth + 1) out.push('input value cut: ' + name(e));
  // boxes: nothing wider than the screen, no content wider than its button
  for (const e of document.querySelectorAll('body *')) {
    if (e.closest('svg,script,[inert]') || !e.checkVisibility()) continue;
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
    if (!e.checkVisibility() || e.closest('[inert]')) continue;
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
    if (!n.textContent.trim() || e.closest('script') || e.closest('[inert]') || !e.checkVisibility()) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    for (const b of r.getClientRects()) add(e, b);
  }
  for (const e of document.querySelectorAll('input:not([type=checkbox])')) { if (e.closest('[inert]') || !e.checkVisibility()) continue; const b = e.getBoundingClientRect(); add(e, { left: b.left, top: b.top + 12, width: 50, height: b.height - 24, bottom: b.bottom - 12 }); }
  return list;
};

// the two call keys: same width, height, size and weight, fully on screen above the tab bar
const keyInfo = () => [...document.querySelectorAll('.key')].map((k) => { const b = k.getBoundingClientRect(), c = getComputedStyle(k), tabs = document.querySelector('.tabs').getBoundingClientRect(); return { w: +b.width.toFixed(1), h: +b.height.toFixed(1), font: c.fontSize, weight: c.fontWeight, seen: b.top >= 0 && b.bottom <= tabs.top + 0.5 }; });
// feed: video left uncovered, from the top of the video (or under the row of side buttons) to the caption
const videoSeen = () => { const art = document.querySelector('.ticket .art').getBoundingClientRect(), who = document.querySelector('.who .n').getBoundingClientRect(), img = document.querySelector('.who img'), side = document.querySelector('.side'), s = side.getBoundingClientRect(); const top = getComputedStyle(side).flexDirection === 'row' ? s.bottom : art.top; const cap = img.checkVisibility() ? Math.min(who.top, img.getBoundingClientRect().top) : who.top; return Math.floor(Math.min(cap, art.bottom) - top); };
// the main action can be brought fully on screen and nothing lies on it
const reach = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility() && !e.closest('[inert]')).map((e) => {
  e.scrollIntoView({ block: 'nearest' });
  const b = e.getBoundingClientRect();
  const hit = [[0.5, 0.5], [0.2, 0.2], [0.8, 0.8], [0.2, 0.8], [0.8, 0.2]].every(([x, y]) => { const h = document.elementFromPoint(b.left + b.width * x, b.top + b.height * y); return h && (h === e || e.contains(h)); });
  return { ok: hit && b.top >= -0.5 && b.bottom <= innerHeight + 0.5, what: (e.textContent || '').trim().slice(0, 30) || e.getAttribute('aria-label') };
});
const primary = (s, st) => s === 'a-secki' ? (st.includes('menu') ? '#menu .mrow[aria-current],#menu [data-close].iconbtn' : st.includes('info') ? '#info [data-close].iconbtn' : '.key')
  : s === 'b-tahmin' || s === 'c-sonuc' ? '.foot .btn,.under .btn,.acts .btn' : s === 'd-profil' ? (st ? '.empty .btn' : '') : st.includes('yas') ? '.yas .btn,.foot .btn' : '#save';

const url = (s, q) => 'file://' + path.join(root, 'ekranlar', s + '.html') + q;
const open = async (page, s, q) => { await page.goto(url(s, q)); await page.evaluate(() => document.fonts.ready); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); };
const scroller = () => [...document.querySelectorAll('.scroll')].find((e) => e.checkVisibility() && !e.closest('[inert]'));

async function part(size, tx) {
  const [w, h] = size.split('x').map(Number);
  const br = await chromium.launch();
  const page = await br.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
  const lab = await br.newPage();
  const result = { layout: [], contrast: [], external: [], keys: [], reach: [], video: [] };
  page.on('request', (r) => { if (!/^(file|data):/.test(r.url())) result.external.push(r.url().slice(0, 80)); });
  const tag = (s, st, l) => ({ screen: s + st, size, lang: l, text: tx });
  for (const s of SCREENS) for (const l of LANGS) for (const st of STATES[s]) {
    const q = '?lang=' + l + st + (tx === 100 ? '' : '&text=' + tx);
    await open(page, s, q);
    result.layout.push({ ...tag(s, st, l), ...(await page.evaluate(layout)) });
    // scrolled to the end as well
    const moved = await page.evaluate(`(() => { const e = (${scroller})(); if (!e || e.scrollHeight <= e.clientHeight + 1) return false; e.scrollTop = e.scrollHeight; return true; })()`);
    if (moved) result.layout.push({ ...tag(s, st, l), at: 'end', ...(await page.evaluate(layout)) });
    await open(page, s, q);
    if (s === 'a-secki' && !st) { result.keys.push({ ...tag(s, st, l), keys: await page.evaluate(keyInfo) }); result.video.push({ ...tag(s, st, l), px: await page.evaluate(videoSeen) }); }
    if (primary(s, st)) result.reach.push({ ...tag(s, st, l), found: await page.evaluate(reach, primary(s, st)) });

    for (const frame of HAS_FRAME.has(s) ? ['bright', 'dark'] : ['-']) {
      await open(page, s, q + (frame === '-' ? '' : '&frame=' + frame));
      // the result stamp is rotated: measured straight, so the sample box holds only the stamp behind the letters
      await page.addStyleTag({ content: '.stamp{rotate:none;transform:translate(-50%,-50%)!important}' });
      await page.evaluate(`(() => { const e = (${scroller})(); if (e) e.scrollTop = 0; })()`);
      for (let guard = 0; guard < 20; guard++) {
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
        for (const r of rows) result.contrast.push({ ...tag(s, st, l), frame, ...r });
        const more = await page.evaluate(`(() => { const e = (${scroller})(); if (!e) return false; const was = e.scrollTop; e.scrollTop = was + e.clientHeight * 0.6; return e.scrollTop > was + 1; })()`);
        if (!more) break;
      }
    }
  }
  await br.close();
  fs.writeFileSync(path.join(__dirname, `check-part-${size}-${tx}.json`), JSON.stringify(result));
  console.log(size, tx, 'done: layout', result.layout.length, 'contrast', result.contrast.length);
}

async function flows() {
  const br = await chromium.launch();
  const page = await br.newPage({ viewport: { width: 390, height: 844 } });
  const out = { steps: [], motion: [], external: [] };
  page.on('request', (r) => { if (!/^(file|data):/.test(r.url())) out.external.push(r.url().slice(0, 80)); });
  const ok = (name, v) => out.steps.push({ name, ok: !!v });
  const focus = () => page.evaluate(() => document.activeElement.className + ' ' + (document.activeElement.textContent || '').trim().slice(0, 20));
  const closed = () => page.evaluate(() => document.querySelector('#menu').hidden && ![...document.querySelector('.phone').children].some((c) => c.inert));
  for (const l of LANGS) for (const tx of ['', '&text=200']) {
    const k = ` ${l}${tx}`;
    await open(page, 'a-secki', '?lang=' + l + tx);
    for (const how of ['Escape', 'x', 'outside']) {
      await page.click('.pick');
      ok(how + ': opens, focus on current row' + k, (await focus()).startsWith('mrow') && await page.evaluate(() => document.activeElement.getAttribute('aria-current') === 'true'));
      if (how === 'Escape') await page.keyboard.press('Escape'); else if (how === 'x') await page.click('#menu .iconbtn'); else await page.mouse.click(195, 30);
      ok(how + ': closes, focus back on title' + k, await closed() && (await focus()).startsWith('pick'));
    }
    await page.click('.pick');
    const inside = [];
    for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); inside.push(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest('#menu'))); }
    ok('Tab stays in the menu' + k, inside.every(Boolean));
    ok('rows at least 48 high, four of them' + k, await page.evaluate(() => { const r = [...document.querySelectorAll('#menu .mrow')]; return r.length === 4 && r.every((e) => e.getBoundingClientRect().height >= 48); }));
    ok('no "For you" label' + k, await page.evaluate(() => !/for you|sana özel|für dich/i.test(document.body.innerText)));
    await page.keyboard.press('Escape');
    await page.click('.side [data-a=more]');
    ok('More button opens the details sheet' + k, await page.evaluate(() => !document.querySelector('#info').hidden));
    await open(page, 'e-kayit', '?lang=' + l + tx);
    ok('save button is enabled' + k, await page.isEnabled('#save'));
    await page.click('#save');
    ok('tap with missing parts names both' + k, await page.isVisible('#e-birth') && await page.isVisible('#e-terms'));
    await page.check('input[name=terms]');
    ok('ticking the box removes its message' + k, !(await page.isVisible('#e-terms')) && await page.isVisible('#e-birth'));
    await open(page, 'e-kayit', '?s=alinmis&lang=' + l + tx);
    await page.click('#sugg');
    ok('suggestion fills the field' + k, await page.inputValue('input[name=username]') === 'deniz_7' && !(await page.isVisible('#e-handle')));
    await open(page, 'e-kayit', '?s=yas&lang=' + l + tx);
    ok('under 18: no field, no date button, one button' + k, await page.evaluate(() => { const v = (q) => [...document.querySelectorAll(q)].filter((e) => e.checkVisibility()).length; return v('input') === 0 && v('button') === 0 && v('a.btn') === 1; }));
  }
  for (const s of SCREENS) {
    const count = async (mode) => { await page.emulateMedia({ reducedMotion: mode }); await open(page, s, '?lang=tr'); return page.evaluate(() => document.getAnimations().length); };
    out.motion.push({ screen: s, normal: await count('no-preference'), reduced: await count('reduce') });
  }
  await br.close();
  fs.writeFileSync(path.join(__dirname, 'check-part-flows.json'), JSON.stringify(out));
  const bad = out.steps.filter((x) => !x.ok);
  console.log('flow steps', out.steps.length, 'failed', bad.length, bad.map((x) => x.name).slice(0, 20));
}

function report() {
  const all = { layout: [], contrast: [], external: [], keys: [], reach: [], video: [] };
  for (const z of SIZES) for (const t of TEXTS) { const r = JSON.parse(fs.readFileSync(path.join(__dirname, `check-part-${z}-${t}.json`))); for (const k in all) all[k].push(...r[k]); }
  const fl = JSON.parse(fs.readFileSync(path.join(__dirname, 'check-part-flows.json')));
  all.external.push(...fl.external);
  const id = (r) => `${r.screen} ${r.size} ${r.lang} ${r.text}${r.at ? ' ' + r.at : ''}`;
  const lay = all.layout.filter((r) => r.problems.length);
  console.log('layout runs', all.layout.length, 'with problems', lay.length);
  for (const r of lay.slice(0, 40)) console.log(' ', id(r), r.problems.slice(0, 3).join(' | '));
  const sm = all.layout.filter((r) => r.small.length);
  const targets = all.layout.reduce((a, r) => a + r.targets, 0);
  console.log('tap targets counted', targets, 'runs with small targets', sm.length);
  for (const r of sm.slice(0, 12)) console.log(' ', id(r), r.small.join(' | '));
  const low = all.contrast.filter((c) => c.ratio < 4.5);
  const min = all.contrast.reduce((a, c) => Math.min(a, c.ratio), 99);
  console.log('contrast measurements', all.contrast.length, 'below 4.5', low.length, 'min', min);
  const seen = new Set();
  for (const c of low) { const k = c.screen + c.text + c.frame + c.text; if (!seen.has(k) && seen.size < 30) { seen.add(k); console.log(' ', id(c), c.frame, c.ratio, JSON.stringify(c.text)); } }
  const unequal = all.keys.filter((r) => r.keys.length !== 2 || Math.abs(r.keys[0].w - r.keys[1].w) > 0.5 || Math.abs(r.keys[0].h - r.keys[1].h) > 0.5 || r.keys[0].font !== r.keys[1].font || r.keys[0].weight !== r.keys[1].weight);
  const hidden = all.keys.filter((r) => r.keys.some((k) => !k.seen));
  console.log('call key pairs', all.keys.length, 'unequal', unequal.length, 'not fully on screen', hidden.length, hidden.map(id));
  const miss = all.reach.filter((r) => !r.found.length || r.found.some((f) => !f.ok));
  console.log('main action runs', all.reach.length, 'not reachable', miss.length);
  for (const r of miss.slice(0, 20)) console.log(' ', id(r), JSON.stringify(r.found));
  const table = {};
  for (const v of all.video) table[`${v.size} ${v.text}`] = Math.min(table[`${v.size} ${v.text}`] ?? 9999, v.px);
  console.log('feed: smallest uncovered video height', JSON.stringify(table));
  console.log('external requests', all.external.length);
  console.log('flow steps', fl.steps.length, 'failed', fl.steps.filter((x) => !x.ok).length);
  console.log('motion', JSON.stringify(fl.motion));
  fs.writeFileSync(path.join(__dirname, 'check-result.json'), JSON.stringify({ layoutRuns: all.layout.length, layoutProblems: lay, tapTargets: targets, smallTargets: sm, contrastMeasured: all.contrast.length, contrastMin: min, contrastBelow: low, keys: all.keys, unreachable: miss, mainActionRuns: all.reach.length, videoMin: table, external: all.external, flows: fl.steps, motion: fl.motion }, null, 1));
  for (const f of fs.readdirSync(__dirname)) if (f.startsWith('check-part-')) fs.unlinkSync(path.join(__dirname, f));
}

const [a1, a2] = process.argv.slice(2);
if (a1 === 'flows') flows(); else if (a1 === 'report') report(); else if (a1 && a2) part(a1, +a2);
else console.log('node check.js <320x568|375x667|390x844> <100|130|200> | flows | report');
