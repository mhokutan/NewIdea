// Admin panel, version 2: home (/admin), waiting list (/admin/bekleyen), app list and one common app page
// (/admin/uygulama, /admin/uygulama/<id>), other pages (/admin/diger) and the stream that fills them
// (/admin/ozet.ndjson). The page skeleton is sent at once; ONE request then brings every block as its source answers,
// so a slow source only holds its own block (never one request per app: /admin allows 20 requests a minute per IP).
// Blocks are HTML made here and escaped here; the browser file public/admin-home.js only puts them in their place.
import { APPS, OTHER, appHref, appOf, appPages, liveApps, nameOf } from "./admin-apps.js";
import { dollars, FEW, SAME, addDays, agoText, dayTotal, diffOf, dlPlan, dlSum, dlTake, givesKey, lightOf, num, nyClock, nyTime, partSum, pctText, shortDay, sumOf, timeOf, trendOf, who, windowOf, yesterday } from "./admin-calc.js";
import { adCard } from "./admin-ads.js";
import { adSum } from "./ads-data.js";
import { hoursSince, savedSummary, saveSummary, sources } from "./admin-data.js";
import { dropolisApi } from "./feedback-admin.js";

export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const int = (v) => Math.round(v).toLocaleString("tr-TR");
const usd = dollars;
const small = (t) => `<span class="p-none">${esc(t)}</span>`;
const ICON = {
  home: '<path d="M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z"/>', list: '<path d="M4.5 6.5 6 8l3-3M4.5 13 6 14.5l3-3M4.5 19.5 6 21l3-3M12.5 7H20M12.5 13.5H20M12.5 20H20"/>',
  apps: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>',
  more: '<path d="M4 7h16M4 12h16M4 17h16"/>', go: '<path d="m9 6 6 6-6 6"/>', out: '<path d="M14 5h5v5M19 5l-8 8M10 6H5v13h13v-5"/>', turn: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L20 9.5M20 4.5v5h-5"/>',
};
export const icon = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
const GO = icon("go");
const lamp = (lv, label) => `<i class="lamp lamp-${lv}" role="img" aria-label="${esc(label)}" title="${esc(label)}"></i>`;

// ---------- small charts (one series, one color, words next to it) ----------
export function spark(line, label) {
  const vals = line.map((x) => x.v).filter((v) => v !== null);
  if (vals.length < 2) return '<span class="spark"></span>';
  // The line shows the shape, not the size: at least 40% of the highest value fits in the height, so noise stays flat.
  const W = 76, H = 26, max = Math.max(...vals, 1), min = Math.min(...vals), mid = (max + min) / 2, span = Math.max(max - min, max * 0.4), x = (i) => 3 + (i * (W - 6)) / (line.length - 1), y = (v) => H / 2 - ((v - mid) / span) * (H - 8);
  let d = "", pen = false;
  line.forEach((p, i) => { if (p.v === null) { pen = false; return; } d += `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`; pen = true; });
  const li = line.findLastIndex((p) => p.v !== null);
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}"><path d="${d}"/><circle cx="${x(li).toFixed(1)}" cy="${y(line[li].v).toFixed(1)}" r="3"/></svg>`;
}
// Bars; a day that was not measured is a hatched gap, never a 0 bar. Touching a bar writes its day and value above.
export function bars(win, { title, fmt = int, unit = "" } = {}) {
  const ok = win.filter((x) => x.v !== null);
  if (!ok.length) return `<p class="p-empty">${esc(title)}: bu aralıkta ölçüm yok.</p>`;
  const max = Math.max(...ok.map((x) => x.v), 1e-9), last = ok.at(-1), say = (x) => `${shortDay(x.d)}: ${x.v === null ? "ölçülmedi" : fmt(x.v) + (unit ? " " + unit : "")}`;
  const top = ok.reduce((a, x) => (x.v > a.v ? x : a), ok[0]);
  return `<figure class="bars" data-bars><figcaption><span>${esc(title)}</span><b data-say aria-live="polite">${esc(say(last))}</b></figcaption>
<div class="bars-p" role="img" aria-label="${esc(`${title}. ${ok.length} gün ölçüldü, en yüksek ${say(top)}, son ${say(last)}`)}">${win.map((x) => `<i data-t="${esc(say(x))}"${x.v === null ? ' class="gap"' : ""}><u style="height:${x.v === null ? 100 : x.v > 0 ? Math.max(2, Math.round((100 * x.v) / max)) : 0}%"></u></i>`).join("")}</div>
<div class="bars-x"><span>${shortDay(win[0].d)}</span><span>${win.length > 8 ? shortDay(win[Math.floor(win.length / 2)].d) : ""}</span><span>${shortDay(win.at(-1).d)}</span></div></figure>`;
}
const ARROW = { up: "▲", down: "▼", same: "=" };
const trendChip = (t, app) => `<span class="tr tr-${t.kind}"${t.now !== null && t.before !== null ? ` title="${esc(`${who(app)} toplamı, son 7 gün ${int(t.now)}, önceki 7 gün ${int(t.before)}`)}"` : ""}>${ARROW[t.kind] ? `<span aria-hidden="true">${ARROW[t.kind]}</span> ` : ""}${esc(t.text)}</span>`;
// One big number: value (HTML or null), a word under it, then change and small print. null is a grey "yok", never 0.
// --w is the width of the text in em: the size shrinks before a long value could wrap or be cut (admin-panel.css).
const emOf = (t) => [...t].reduce((a, c) => a + (/[.,]/.test(c) ? 0.3 : c === "≈" ? 0.52 : c === " " ? 0.08 : 0.62), 0);
export const big = (v, label, { chip = "", note = "", cls = "", wait = false } = {}) => {
  const w = v === null ? 1.7 : emOf(v), say = wait ? '<b class="sk" aria-hidden="true"></b>' : v === null ? '<b class="yok">yok</b>' : `<b style="--w:${w.toFixed(2)}">${v.replace("≈ ", '<i>≈</i> ')}</b>`;
  return `<div class="n${cls ? " " + cls : ""}${!wait && w > 3.9 ? " wide" : ""}">${say}<span>${esc(label)}</span>${chip}${note ? `<small>${esc(note)}</small>` : ""}</div>`;
};
const diffChip = (d) => (d ? `<span class="tr tr-${d.kind}"><span aria-hidden="true">${ARROW[d.kind]}</span> ${esc(d.text)}</span>` : "");
const rowLink = (href, lv, text, sub = "") => `<a class="p-row" href="${esc(href)}">${lamp(lv, lv === "r" ? "Bozuk" : "Bekliyor")}<span>${esc(text)}${sub ? `<small>${esc(sub)}</small>` : ""}</span>${GO}</a>`;
const kv = (k, v, note = "") => `<div class="kv"><span>${esc(k)}</span><b>${v}${note ? `<small>${esc(note)}</small>` : ""}</b></div>`;

// The value of one finished day. Not there yet: says so and gives the last day that came.
export function dayValue(days, key, end, fmt = int) {
  const r = days.find((x) => x.d === end);
  if (r && !r.partial && num(r[key]) !== null) return { html: `${r.approx && key === "usd" ? "≈ " : ""}${fmt(r[key])}`, late: "" };
  const measured = days.filter((x) => !x.partial && x.d < end && num(x[key]) !== null).at(-1);
  if (!measured) return { html: null, late: "" };
  return { html: null, late: `${shortDay(end)} henüz gelmedi, son gün ${shortDay(measured.d)}: ${fmt(measured[key])}` };
}
const STORE_LABEL = { apple: "App Store", google: "Google Play" };
// The store's own word for a version that is not out yet, in Turkish.
const STATE = { WAITING_FOR_REVIEW: "inceleme bekliyor", IN_REVIEW: "incelemede", PENDING_DEVELOPER_RELEASE: "onaylandı, yayın bekliyor", PENDING_APPLE_RELEASE: "onaylandı, yayın bekliyor", PROCESSING_FOR_DISTRIBUTION: "yayına hazırlanıyor", PROCESSING_FOR_APP_STORE: "yayına hazırlanıyor", ACCEPTED: "onaylandı", REJECTED: "reddedildi", METADATA_REJECTED: "reddedildi", INVALID_BINARY: "paket geçersiz", DEVELOPER_REJECTED: "geri çekildi", PREPARE_FOR_SUBMISSION: "hazırlanıyor, gönderilmedi", READY_FOR_REVIEW: "hazır, gönderilmedi", WAITING_FOR_EXPORT_COMPLIANCE: "ihracat sorusu bekliyor" };
// { short, note } of one store: what is out, what comes next. Never guesses: a state that was not read is said to be so.
export function storeState(app, k, info) {
  const src = k === "apple" ? "app_store" : "google_play", r = info?.ok ? info.rows.find((x) => x.p === app.id && x.s === src) : null, out = !!app.stores[k];
  const next = r?.next ? `${r.next} ${STATE[r.state] || "durumu bilinmiyor"}` : "";
  if (!out && !r) return null;
  return { short: [out || r.live ? `yayında${r?.live ? `, ${r.live}` : ""}` : "", next].filter(Boolean).join("; ") || "yayında değil", note: r?.at ? `${nyTime(r.at)} okundu` : k === "google" ? "Google sürümü panele vermiyor" : "Sürüm henüz okunmadı" };
}
const stateLine = (app, info) => ["google", "apple"].map((k) => { const s = storeState(app, k, info); return s ? `${STORE_LABEL[k]}: ${s.short}` : ""; }).filter(Boolean).join(". ");
const noData = (s) => (s.reason === "none" ? `<p class="p-empty">${esc(s.why)}</p>` : `<p class="p-warn">${esc(s.why || "Okunamadı")}</p>`), noWord = (s) => (s.reason === "none" ? "henüz veri yok" : "okunamadı");
const dlText = (dl) => (dl === null ? "Mağaza raporu okunamadı" : Object.entries(dl).map(([k, r]) => `${k === "apple" ? "App Store" : "Google"} ${r ? `${int(r.v)} (${shortDay(r.d)})` : "rapor yok"}`).join(", "));

// ---------- blocks ----------
// "13 ile 19 Ara"; a day in between that no report covers is named.
const spanText = (days) => {
  const a = days.at(-1), b = days[0], gap = []; for (let d = a; d < b; d = addDays(d, 1)) if (!days.includes(d)) gap.push(shortDay(d));
  return `${a.slice(0, 7) === b.slice(0, 7) ? Number(a.slice(8)) : shortDay(a)} ile ${shortDay(b)}${gap.length ? `, ${gap.length < 3 ? gap.join(", ") : gap.length + " gün"} eksik` : ""}`;
};
const STORE = { apple: "App Store", google: "Google" };
const outText = (o) => `${STORE[o.k]} ${o.last ? `son rapor ${shortDay(o.last)}` : "rapor yok"}`;
// Downloads of 7 days, both stores, the SAME days for every store and app: the reports end on different days.
async function weekDl(S, app = null) {
  const r = await S.store();
  if (!r.ok) return { v: null, note: "mağaza raporu okunamadı", split: "Mağaza raporu okunamadı" };
  const plan = dlPlan(liveApps(S.apps), r.rows, S.yest), days = dlTake(plan, 7), before = dlTake(plan, 14).slice(7);
  const now = dlSum(plan, days, app), old = before.length === 7 ? dlSum(plan, before, app) : { v: null };
  const out = plan.out.filter((o) => !app || o.app.id === app.id), split = [...Object.keys(app?.stores || {}).filter((k) => k in now.by).map((k) => `${STORE[k]} ${int(now.by[k])} (son rapor ${shortDay(plan.lastOf(app.id, k))})`), ...out.map(outText)].join(", ");
  return { v: now.v, plan, days, out, split, diff: diffOf(now.v, old.v, int), note: now.v !== null ? spanText(days) : out.length ? "rapor yok" : "7 günlük rapor yok" };
}
const list3 = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} ve ${l.at(-1)}` : l[0] || "");
// Home, first thing: yesterday's totals of all apps. An app that measures the number but did not send yesterday leaves
// NO total ("yok", with what came written small). Apps that never measure it are named under the numbers.
function totalHtml(S, got, dl) {
  const apps = liveApps(S.apps), by = new Map(apps.map((a) => [a.id, got["app:" + a.id]])), week = addDays(S.yest, -7), all = [];
  const cell = (key, label, fmt) => {
    const t = dayTotal(apps, by, key, S.yest), o = dayTotal(apps, by, key, week), gives = apps.filter((a) => givesKey(a, key)), few = gives.length < apps.length ? `${gives.length} uygulama` : "";
    if (few) all.push(`${label === "satış" ? "Satış" : "Yeni kişi"} toplamında ${list3(apps.filter((a) => !gives.includes(a)).map((a) => a.name))} yok, orada ölçülmüyor.`);
    if (t.out.length) return big(null, label, { wait: true, note: `Bekleniyor: ${t.out.join(", ")}` });
    if (t.missing.length) return big(null, label, { note: `${list3(t.missing)} gelmedi${t.part === null ? "" : `, ötekiler ${fmt(t.part)}`}` });
    return big((t.approx ? "≈ " : "") + fmt(t.v), label, { chip: diffChip(diffOf(t.v, o.v, fmt)), note: [few, o.v === null ? "" : `${shortDay(week)}: ${fmt(o.v)}`].filter(Boolean).join(", ") });
  };
  const c = [cell("active", "oyuncu, kullanıcı", int), dl ? big(dl.v === null ? null : int(dl.v), "indirme, 7 gün", { chip: diffChip(dl.diff), note: dl.note }) : big(null, "indirme, 7 gün", { wait: true }), cell("fresh", "yeni kişi", int), cell("usd", "satış", usd)];
  if (dl?.out?.length) all.push(`İndirmede yok: ${dl.out.map((o) => `${o.app.name} ${outText(o)}`).join(", ")}.`);
  const own = apps.filter((a) => a.stats?.type !== "ops").map((a) => a.name), theirs = apps.filter((a) => a.stats?.type === "ops").map((a) => a.name);
  if (theirs.length) all.push(`Test hesapları ${list3(own)} sayılarından çıkarıldı. ${list3(theirs)} sayıları kendi sunucusundan gelir, test ayrımı orada yapılır.`);
  return `<div class="p-card tot"><div class="nums xl">${c.join("")}</div>${all.length ? `<p class="p-note">${esc(all.join(" "))}</p>` : ""}</div>`;
}
async function totalBlock(S, emit) {
  const jobs = { ...Object.fromEntries(liveApps(S.apps).map((a) => ["app:" + a.id, S.stats(a)])), dl: weekDl(S) }, make = (g) => totalHtml(S, g, g.dl && (g.dl.broken ? { v: null, note: "okunamadı" } : g.dl));
  return make(await follow(jobs, emit && ((g) => emit({ toplam: make(g) }))));
}
async function appState(S, app) {
  const s = await S.stats(app), trend = trendOf(s.days, S.yest);
  return { s, trend, light: lightOf(app, s, trend) };
}
// The four numbers stand at the same places as in the totals above: players, downloads, new, sales.
export async function appRow(S, app) {
  const [{ s, trend, light }, dl, info] = await Promise.all([appState(S, app), weekDl(S, app), app.stats ? null : S.storeInfo()]);
  // An app that sends no numbers yet: the same card, with what the stores know. "Henüz veri yok" is not a 0.
  if (!app.stats) {
    const no = (label) => `<div class="n"><b class="yok bos">henüz veri yok</b><span>${esc(label)}</span></div>`, per = who(app).toLowerCase();
    return `<a class="app" href="${appHref(app.id)}"><div class="app-h">${lamp("n", light.label)}<b>${esc(app.name)}</b><span class="tr tr-none">yalnız mağaza</span></div><div class="nums">${no(`${per}, dün`)}${dl.v === null ? no("indirme, 7 gün") : big(int(dl.v), "indirme, 7 gün", { note: dl.note, cls: "lg" })}</div><p class="app-d">${esc(stateLine(app, info))}</p><p class="app-d">İndirme: ${esc(dl.split)}</p></a>`;
  }
  const late = [], val = (key, label, fmt) => { const r = dayValue(s.days, key, S.yest, fmt); if (r.late) late.push(`${label}: ${r.late}`); return r.html; };
  const per = who(app).toLowerCase(), [saleKey, saleWord, saleFmt] = saleOf(app, s);
  const why = light.lv === "g" || light.lv === "n" ? "" : `<p class="app-why w-${light.lv}">${esc(light.why.slice(0, 2).map((w) => w[1]).join(". "))}</p>`;
  const nums = [big(val("active", per, int), `${per}, dün`, { chip: s.ok ? trendChip(trend, app) : "", cls: "lg" }), big(dl.v === null ? null : int(dl.v), "indirme, 7 gün", { note: dl.note, cls: "lg" }), big(val("fresh", "yeni", int), "yeni, dün"), big(saleKey ? val(saleKey, "satış", saleFmt) : null, `${saleWord}, dün`)];
  return `<a class="app" href="${appHref(app.id)}"><div class="app-h">${lamp(light.lv, light.label)}<b>${esc(app.name)}</b>${s.ok ? spark(trend.line, `Son 7 gün ${per}: ${trend.line.map((x) => x.v ?? "ölçülmedi").join(", ")}`) : `<span class="tr tr-none">${esc(light.label)}</span>`}</div>${why}<div class="nums">${nums.join("")}</div>${late.length ? `<p class="app-d">${esc(late[0])}</p>` : ""}<p class="app-d">İndirme: ${esc(dl.split)}</p></a>`;
}
// Which sales number an app has. Counts of PromoVote come from the store report, days late: never "yesterday".
function saleOf(app, s) {
  if (s.days.some((d) => num(d.usd) !== null)) return ["usd", "satış", usd];
  return app.stats?.type === "ops" && s.days.some((d) => num(d.units) !== null) ? ["units", "satış adedi", int] : [null, "satış", usd];
}

// Waits for the named sources. While some are still out, "onPart" gets what came so far, at most every PART.waitMs, so one
// slow source never holds the answers of the others. A source that breaks counts as "could not be read".
export const PART = { waitMs: 400 };
async function follow(jobs, onPart) {
  const got = {}; let timer = null, done = false;
  const tick = () => { timer = null; if (!done) try { onPart(got); } catch (e) { console.error("panel_part", e?.message); } };
  await Promise.all(Object.entries(jobs).map(([k, p]) => Promise.resolve(p).catch((e) => { console.error("panel_job", k, e?.message); return { ok: false, broken: true }; }).then((v) => { got[k] = v; if (onPart && !timer) timer = setTimeout(tick, PART.waitMs); })));
  done = true; clearTimeout(timer);
  return got;
}
const stateJobs = (S, apps) => Object.fromEntries(apps.map((a) => ["app:" + a.id, appState(S, a)]));
const comingNote = (names) => (names.length ? `<p class="p-note">Bekleniyor: ${esc(names.join(", "))}.</p>` : "");

// Everything that waits for the owner, as sources (jobs) and the list made from the ones that came. A source that could
// not be read is named, so "nothing" is never claimed wrongly. Which source feeds which kind of row: KINDS.
const KINDS = { bozuk: ["app"], evet: ["office"], video: ["videos"], sikayet: ["reports", "app"], yorum: ["reviews"], mesaj: ["messages"], diger: ["chains", "x", "jobs"] };
const LABEL = { office: "Ofis", videos: "Video onayı", reports: "Şikayetler", reviews: "Mağaza yorumları", messages: "Geri bildirim", chains: "Zincir", x: "X sırası", jobs: "Mağaza raporu" };
function waitPlan(S, only = null) {
  const apps = liveApps(S.apps).filter((a) => !only || a.id === only.id), all = !only, pv = all || only.id === "promovote";
  const jobs = { ...stateJobs(S, apps), ...(all ? { office: S.office(), jobs: S.jobs() } : {}), ...(pv ? { videos: S.videos(), reports: S.reports(), chains: S.chains(), x: S.x() } : {}), reviews: S.reviews(), ...(apps.some((a) => a.feedback) ? { messages: S.messages() } : {}) };
  const build = ({ office, videos, reports, reviews, messages, chains, x, jobs: runs, ...rest }) => {
    const items = [], unread = [], warn = [];
    const add = (kind, order, lv, text, href, sub = "") => items.push({ kind, order, lv, text, href, sub });
    for (const a of apps) {
      const st = rest["app:" + a.id];
      if (!st) continue;
      if (st.broken) { unread.push(a.name); continue; }
      const { light, s } = st, page = a.detail?.[0] || appHref(a.id);
      if (light.lv === "r") add("bozuk", 0, "r", light.why[0][1].startsWith(a.name) ? light.why[0][1] : `${a.name}: ${light.why[0][1]}`, appHref(a.id));
      if (light.lv === "y") warn.push({ kind: "bozuk", lv: "y", text: `${a.name}: ${light.why.map((w) => w[1]).join(". ")}`, href: appHref(a.id) });
      if (s.reportsOpen) add("sikayet", 3, "y", `${s.reportsOpen} oyuncu şikayeti, ${a.name}`, page);
      if (s.cheatOpen) add("sikayet", 3, "y", `${s.cheatOpen} hile işareti, ${a.name}`, page);
    }
    if (office) { if (!office.ok) unread.push(LABEL.office); else if (office.projects.length) add("evet", 1, "y", `${office.projects.length} onay kartı: ${[...new Set(office.projects)].slice(0, 2).join(", ")}`, "/admin/office"); }
    if (videos) { if (!videos.ok) unread.push(LABEL.videos); else if (videos.n) add("video", 2, "y", `${videos.n} video onay bekliyor`, "/admin/onay"); }
    if (reports) { if (!reports.ok) unread.push(LABEL.reports); else {
      // Child safety and harmful links: red and first of all, above everything else that waits.
      if (reports.urgent) add("sikayet", -1, "r", `ACİL: ${reports.urgent} şikayet, çocuk güvenliği ya da zararlı link, PromoVote`, "/admin/bekleyen#sikayet");
      if (reports.n > reports.urgent) add("sikayet", 3, "y", `${reports.n - reports.urgent} kullanıcı şikayeti, PromoVote`, "/admin/bekleyen#sikayet");
    } }
    if (reviews) { if (!reviews.ok) unread.push(LABEL.reviews); else for (const a of apps) { const n = reviews.rows.filter((q) => q.p === a.id).reduce((t, q) => t + q.n, 0); if (n) add("yorum", 4, "y", `${n} yorum cevap bekliyor, ${a.name}`, `/admin/yorumlar?p=${a.id}&w=1`); } }
    if (messages) {
      const by = messages.ok ? messages.by : messages.partial || {};
      if (!messages.ok) unread.push(`${LABEL.messages}${messages.bad?.length ? ` (${messages.bad.join(", ")})` : ""}`);
      for (const a of apps) if (by[a.id]) add("mesaj", 4, "y", `${by[a.id]} yeni mesaj, ${a.name}`, `/admin/geri-bildirim?p=${a.id}&status=new`);
    }
    if (chains) { if (!chains.ok) unread.push(LABEL.chains); else if (chains.n) add("diger", 5, "y", `${chains.n} zincir bayrağı açık`, "/admin/zincir"); }
    if (x) {
      if (!x.ok) unread.push(LABEL.x);
      else {
        const left = x.until ? Math.floor((timeOf(x.until) - S.now) / 864e5) : null;
        if (!x.queued) add("diger", 5, "y", "X sırası boş, yeni post çıkmıyor", "/admin/x"); else if (left !== null && left < 3) add("diger", 5, "y", left < 1 ? "X sırası bugün bitiyor" : `X sırası ${left} gün içinde bitiyor`, "/admin/x");
        if (x.failed) add("diger", 5, "y", `${x.failed} X postu gönderilemedi (3 gün)`, "/admin/x");
      }
    }
    if (runs) { const h = runs.ok ? hoursSince(runs.by.store_stats, S.now) : null; if (!runs.ok) unread.push(LABEL.jobs); else if (h === null || h > 26) add("diger", 5, "y", h === null ? "Mağaza raporu hiç okunmadı" : `Mağaza raporu ${Math.round(h)} saattir okunmadı`, "/admin/durum"); }
    items.sort((p, q) => p.order - q.order);
    return { items, unread, warn };
  };
  const coming = (got, want = jobs) => Object.keys(want).filter((k) => !(k in got)).map((k) => (k.startsWith("app:") ? nameOf(k.slice(4), S.apps) : LABEL[k]));
  const only4 = (kind) => Object.fromEntries(Object.entries(jobs).filter(([k]) => KINDS[kind].includes(k.split(":")[0])));
  return { jobs, build, coming, only4 };
}
const unreadNote = (u) => (u.length ? `<p class="p-warn">${u.length} kaynak okunamadı, liste eksik olabilir: ${esc(u.join(", "))}.</p>` : "");
// The rows that do not fit are named in the last row, so a waiting review or message is never out of sight.
function waitBlock({ items, unread }, { max = 4, app = null, coming = [] } = {}) {
  if (app) items = items.map((i) => ({ ...i, text: i.text.replace(`, ${app.name}`, "").replace(`${app.name}: `, "") }));
  if (!items.length) return coming.length ? comingNote(coming) + unreadNote(unread) : unread.length ? unreadNote(unread) : '<p class="p-ok">Senden beklenen bir şey yok.</p>';
  return `<div class="p-card p-list">${items.slice(0, max).map((i) => rowLink(i.href, i.lv, i.text, i.sub)).join("")}${items.length > max ? `<a class="p-row all" href="/admin/bekleyen"><span>Hepsini gör (${items.length} konu)<small>${esc(items.slice(max).map((i) => i.text).join(". "))}</small></span>${GO}</a>` : ""}</div>${comingNote(coming)}${unreadNote(unread)}`;
}
const topics = (n) => (n ? `<b class="cnt">${n}</b> konu` : "");
// The slim line at the very top of the home page: how much is wrong, how much waits. It opens the full list.
function alertLine({ items, unread, warn }, coming = []) {
  const red = items.filter((i) => i.lv === "r").length, urgent = items.some((i) => i.order < 0), yel = warn.length + unread.length, todo = items.length - red, lv = red ? "r" : yel ? "y" : todo || coming.length ? "n" : "g";
  const bad = [urgent ? "ACİL şikayet var" : "", red ? `${red} sorun` : "", yel ? `${yel} uyarı` : ""].filter(Boolean).join(", "), rest = todo ? `${todo} iş seni bekliyor` : "";
  const text = bad || rest ? [bad && `<b>${bad}</b>`, rest].filter(Boolean).join(", ") : coming.length ? "Sorunlara bakılıyor" : "Sorun yok, bekleyen iş yok";
  return `<a class="p-alert a-${lv}" href="/admin/bekleyen">${lamp(lv, { r: "Bozuk", y: "Dikkat", n: "Bilgi", g: "İyi" }[lv])}<span>${text}</span>${GO}</a>`;
}
async function waitingBlock(S, app, emit) {
  const w = waitPlan(S, app), max = app ? 20 : 4;
  const r = w.build(await follow(w.jobs, emit && ((got) => { const b = w.build(got), coming = w.coming(got); emit({ bekleyen: waitBlock(b, { max, app, coming }), ...(app ? {} : { uyari: alertLine(b, coming) }) }); })));
  return { bekleyen: waitBlock(r, { max, app }), "bekleyen-n": topics(r.items.length), ...(app ? {} : { badge: badge(r.items.length), uyari: alertLine(r) }) };
}

// Who is inside right now, first on the home page (owner, 27 Dec). An app that does not count this is left out, one that did
// not answer is named: the total is only the apps listed under it.
export async function nowBlock(S, emit) {
  const apps = liveApps(S.apps).filter((a) => a.stats), make = (got) => nowHtml(apps, got);
  return make(await follow(Object.fromEntries(apps.map((a) => ["app:" + a.id, S.stats(a)])), emit && ((got) => emit({ simdi: make(got) }))));
}
export function nowHtml(apps, got) {
  const on = [], out = [], bad = [], none = apps.filter((a) => a.stats.noNow).map((a) => a.name);
  for (const a of apps.filter((x) => !x.stats.noNow)) {
    const s = got["app:" + a.id], old = s?.staleMin !== null && s?.staleMin !== undefined;
    if (!s) out.push(a.name); else if (!s.ok || old || (a.stats.type !== "promovote" && num(s.now) === null)) bad.push(a.name); else if (num(s.now) !== null) on.push({ a, v: num(s.now), regions: s.regions });
  }
  const notes = [out.length ? `Bekleniyor: ${out.join(", ")}.` : "", bad.length ? `Okunamadı, toplama girmedi: ${bad.join(", ")}.` : ""].filter(Boolean);
  if (!on.length) return `<div class="p-card">${out.length ? '<span class="sk"></span><span class="sk w70"></span>' : `<p class="p-warn">Online sayısı okunamadı${bad.length ? `: ${esc(list3(bad))}` : ""}.</p>`}</div>`;
  return `<div class="p-card s-card"><div class="s-now"><b>${int(on.reduce((t, x) => t + x.v, 0))}</b><span>kişi şu an online</span></div>${notes.length ? `<p class="p-warn">${esc(notes.join(" "))}</p>` : ""}
<div class="s-apps s-on">${on.sort((x, y) => y.v - x.v).map((x) => `<a class="s-app" href="${appHref(x.a.id)}"><span>${esc(x.a.name)}</span><b>${int(x.v)}</b></a>${x.regions?.length ? `<ul class="s-where" aria-label="${esc(x.a.name)}, haritaya göre">${x.regions.map(([k, n]) => `<li>${esc(k)} <b>${int(n)}</b></li>`).join("")}</ul>` : ""}`).join("")}</div><p class="p-note">Son 5 dakikada içeride olanlar, en fazla 5 dakika eski. Bölge, oyuncunun oynadığı haritadır.${none.length ? ` Online sayısı ölçülmüyor: ${esc(none.join(", "))}.` : ""}</p></div>`;
}

// Sales of every app at a glance, today included. The feeds count UTC days, so "today" is every day after yesterday: in the
// evening that is the New York day and the UTC day that already began (19:00 New York), so a sale shows as soon as it is made.
export async function salesBlock(S, emit) {
  const apps = liveApps(S.apps).filter((a) => a.stats), make = (got) => salesHtml(S, apps, got);
  return make(await follow(Object.fromEntries(apps.map((a) => ["app:" + a.id, S.stats(a)])), emit && ((got) => emit({ satis: make(got) }))));
}
// Like the old panel (owner, 26 Dec: "easier to see"): the money first, Apple and Google side by side, the days as bars, then
// what was sold. An app that did not answer never hides the money of the others: its name stands under the numbers.
export function salesHtml(S, apps, got) {
  const T = 30, out = [], bad = [], money = [], counts = [], zero = [], none = [];
  for (const a of apps) {
    const s = got["app:" + a.id], paid = givesKey(a, "usd");
    if (!s) { out.push(a.name); continue; }
    if (paid && (!s.ok || !s.days.some((d) => num(d.usd) !== null))) { bad.push(a.name); continue; }
    const key = paid ? "usd" : s.ok ? saleOf(a, s)[0] : null;
    if (!key) { none.push(a.name); continue; }
    // "Today" is every day after yesterday, see salesBlock.
    const now = s.days.filter((d) => d.d > S.yest), sumNow = (k) => (now.some((d) => num(d[k]) !== null) ? now.reduce((t, d) => t + (num(d[k]) || 0), 0) : null);
    const win = [...windowOf(s.days, key, S.yest, T - 1), { d: addDays(S.yest, 1), v: sumNow(key) }], span = s.days.filter((d) => d.d > addDays(S.yest, 1 - T));
    const all = win.reduce((t, x) => t + (x.v || 0), 0), row = { a, s, win, all, n: sumNow("units"), span };
    if (paid) money.push(row); else (all ? counts : zero).push(row);
  }
  if (!money.length) return `<div class="p-card">${out.length ? '<span class="sk"></span><span class="sk"></span><span class="sk w70"></span>' : `<p class="p-warn">Satış okunamadı: ${esc(list3(bad))}.</p>`}</div>`;
  const win = money[0].win.map((x, i) => ({ d: x.d, v: money.every((m) => m.win[i].v === null) ? null : money.reduce((t, m) => t + (m.win[i].v || 0), 0) }));
  const of = (n) => win.slice(-n).reduce((t, x) => t + (x.v || 0), 0), nowN = money.reduce((t, m) => t + (m.n || 0), 0), days = money.flatMap((m) => m.span), approx = days.some((d) => d.approx);
  const store = (k) => { const l = days.filter((d) => d.by), n = l.reduce((t, d) => t + d.by[k + "N"], 0); return l.length ? `<div class="s-store"><span>${k === "apple" ? "Apple" : "Google"}</span><b>${usd(l.reduce((t, d) => t + d.by[k], 0))}</b><small>${int(n)} satış, ${T} gün</small></div>` : ""; };
  const prods = money.flatMap((m) => (m.s.products || []).filter((p) => num(p.count)).map((p) => ({ ...p, app: m.a.name }))).sort((a, b) => num(b.count) - num(a.count)).slice(0, 5);
  const line = (r, v) => `<a class="s-app" href="${appHref(r.a.id)}#para"><span>${esc(r.a.name)}</span><b>${v}</b></a>`;
  const empty = [...money.filter((m) => !m.all), ...zero].map((r) => r.a.name), notes = [out.length ? `Bekleniyor: ${out.join(", ")}.` : "", bad.length ? `Okunamadı, toplama girmedi: ${bad.join(", ")}.` : ""].filter(Boolean);
  return `<div class="p-card s-card"><div class="s-now"><b>${win.at(-1).v === null ? "yok" : usd(of(1))}</b><span>bugün${nowN ? `, ${int(nowN)} satış` : ""}</span></div>
<div class="s-past">${[["Dün", win.at(-2).v], ["7 gün", of(7)], [`${T} gün`, of(T)]].map(([l, v]) => `<div><span>${l}</span><b>${v === null ? "yok" : usd(v)}</b></div>`).join("")}</div>${notes.length ? `<p class="p-warn">${esc(notes.join(" "))}</p>` : ""}
<div class="s-stores">${store("apple")}${store("google")}</div>${bars(win, { title: "Günlük satış", fmt: usd })}
<div class="s-apps">${money.filter((m) => m.all).map((m) => line(m, usd(m.all))).join("")}${counts.map((c) => line(c, `${int(c.all)} adet`)).join("")}</div>
${prods.length ? `<h3>Ne satıldı, ${T} gün</h3>${prods.map((p) => kv(SOLD[p.product_id] || p.product_id || "?", `${int(num(p.count))} adet`, [{ apple: "Apple", google: "Google" }[p.store], p.app].filter(Boolean).join(", "))).join("")}` : ""}
<details class="s-more"><summary>Bu sayılar nasıl sayılıyor</summary><p class="p-note">${empty.length ? `Satışı olmayan: ${esc(empty.join(", "))}. ` : ""}${none.length ? `Satış bilgisi gelmeyen: ${esc(none.join(", "))}. ` : ""}Abonelik yenilemesi de satıştır. Tutar alıcının ödediğidir, mağaza payı düşülmedi.${approx ? " Bazı satışlarda ABD liste fiyatı kullanıldı." : ""} Gün New York saatiyle 19:00'da değişir, 19:00 sonrası satış ertesi gün de Bugün altında görünür.</p></details></div>`;
}
const SOLD = { noads_monthly: "Reklamsız, aylık", noads: "Reklamsız", noads_life: "Reklamsız, ömür boyu" };

const cellSum = (p, fmt = usd) => (p.v === null ? small("yok") : `${fmt(p.v)}${p.missing ? "*" : ""}`);
export async function moneyBlock(S, emit) {
  const apps = liveApps(S.apps).filter((a) => a.stats), jobs = { ...Object.fromEntries(apps.map((a) => ["app:" + a.id, S.stats(a)])), ads: S.ads() };
  const make = (got) => moneyHtml(S, apps.filter((a) => got["app:" + a.id]).map((a) => [a, got["app:" + a.id]]), got.ads || null, apps.filter((a) => !got["app:" + a.id]));
  return make(await follow(jobs, emit && ((got) => emit({ para: make(got) }))));
}
// "out": apps that did not answer yet. Their money is missing from the sum, so the row says so and there is no total.
function moneyHtml(S, stats, ads, out) {
  stats = stats.map(([a, s]) => [a, { ...s, days: s.days || [] }]);
  const paid = (a) => a.stats.money === "usd" || a.stats.type === "dropolis", less = out.some(paid);
  const bad = stats.filter(([a, s]) => !s.ok && paid(a)).map(([a]) => a.name);
  const have = stats.filter(([, s]) => s.days.some((d) => num(d.usd) !== null)), none = stats.filter(([a, s]) => s.ok && !have.some(([b]) => b.id === a.id)).map(([a]) => a.name);
  const cols = (days, key) => { const w = windowOf(days, key, S.yest, 14); return [partSum(w.slice(13)), partSum(w.slice(7)), partSum(w.slice(0, 7))]; };
  const add = (l) => [0, 1, 2].map((i) => l.reduce((a, c) => ({ v: c[i].v === null ? a.v : (a.v || 0) + c[i].v, missing: a.missing + c[i].missing }), { v: null, missing: 0 }));
  const sale = add(have.map(([, s]) => cols(s.days, "usd"))), adv = ads?.ok ? cols(ads.days, "usd") : null;
  const row = (l, c, cls = "") => `<tr${cls}><th scope="row">${l}</th>${c.map((p) => `<td>${cellSum(p)}</td>`).join("")}</tr>`;
  const tot = adv && !bad.length && !less ? row("Toplam", add([sale, adv]), ' class="sum"') : "";
  const gaps = [...sale, ...(adv || [])].some((p) => p.missing && p.v !== null), approx = have.some(([, s]) => s.days.some((d) => d.approx && d.d > addDays(S.yest, -14)));
  const notes = [out.length || !ads ? `Bekleniyor: ${[...out.map((a) => a.name), ...(ads ? [] : ["reklam geliri"])].join(", ")}.` : "", bad.length ? `Okunamadı, toplama girmedi: ${bad.join(", ")}.` : "", ads && !ads.ok ? "Reklam geliri okunamadı." : "", none.length ? `Tutar gelmiyor: ${none.join(", ")}.` : "", gaps ? "* bazı günler eksik." : "", approx ? "Bazı satışlarda yerel fiyat gelmedi, ABD liste fiyatı kullanıldı." : "", "Satış, alıcının ödediği tutardır (mağaza payı düşülmedi)."].filter(Boolean);
  // The two big numbers are full sums only: one missing day, app or source and there is none.
  const sums = adv && !bad.length && !less ? add([sale, adv]) : null, wait = out.length > 0 || !ads;
  const top = (i, l) => { const p = sums?.[i], v = p && p.v !== null && !p.missing ? usd(p.v) : null; return big(v, l, { cls: "lg", wait: wait && !sums, note: v === null && !wait ? "bazı veriler eksik" : "" }); };
  return `<div class="p-card"><div class="nums money-n">${top(0, "satış ve reklam, dün")}${top(1, "satış ve reklam, 7 gün")}</div><table class="money"><thead><tr><th scope="col"><span class="sr">Tür</span></th><th scope="col">Dün</th><th scope="col">Son 7 gün</th><th scope="col">Önceki 7 gün</th></tr></thead><tbody>${less && !have.length ? "" : row(less ? "Satış<small>şu ana kadar gelenler</small>" : "Satış", sale)}${adv ? row(`Reklam<small>${ads.src === "Unity" ? "yalnız Unity, yedek" : "LevelPlay, bütün oyunlar"}</small>`, adv) : ""}${tot}</tbody></table><p class="p-note">${esc(notes.join(" "))}</p></div>`;
}
export async function systemBlock(S, emit) {
  const ops = liveApps(S.apps).filter((a) => a.stats), make = (got) => systemHtml(S, ops, got);
  return make(await follow({ ...stateJobs(S, ops), jobs: S.jobs(), x: S.x(), site: S.site() }, emit && ((got) => emit({ sistem: make(got) }))));
}
function systemHtml(S, ops, got) {
  const states = ops.filter((a) => got["app:" + a.id]).map((a) => ({ a, ...(got["app:" + a.id].broken ? { s: { ok: false } } : got["app:" + a.id]) })), out = ops.filter((a) => !got["app:" + a.id]).map((a) => a.name);
  const jobs = got.jobs || { ok: false, wait: 1 }, x = got.x || { ok: false, wait: 1 }, site = got.site || { ok: false, wait: 1 }, no = (o) => (o.wait ? "bekleniyor" : "okunamadı");
  const bad = states.filter((x) => !x.s.ok), old = states.filter((x) => x.s.staleMin !== null && x.s.staleMin !== undefined);
  const h = jobs.ok ? hoursSince(jobs.by.store_stats, S.now) : null, left = x.ok && x.until ? Math.max(0, Math.floor((timeOf(x.until) - S.now) / 864e5)) : null;
  const crash = states.filter(({ a }) => a.crash === "ops").map(({ a, s }) => { const v = num(s.health?.crash_free_sessions_7d); return `${a.name} ${v === null ? "bilinmiyor" : pctText(v)}`; });
  const ln = (lv, k, v, note = "") => `<div class="kv">${lamp(lv, lv === "g" ? "İyi" : lv === "n" ? "Bilgi" : "Dikkat")}<span>${esc(k)}</span><b>${esc(v)}${note ? `<small>${esc(note)}</small>` : ""}</b></div>`;
  return `<div class="p-card">${ln(bad.length ? "r" : out.length ? "n" : old.length ? "y" : "g", "Veri gelen uygulama", `${states.length - bad.length} / ${ops.length}`, out.length ? `Bekleniyor: ${out.join(", ")}` : bad.length ? `Gelmiyor: ${bad.map((b) => b.a.name).join(", ")}` : old.length ? `Eski veri: ${old.map((b) => b.a.name).join(", ")}` : "")}
${ln(jobs.wait ? "n" : !jobs.ok || h === null || h > 26 ? "y" : "g", "Mağaza raporu", !jobs.ok ? no(jobs) : nyTime(jobs.by.store_stats) || "hiç okunmadı")}
${ln("n", "Çökmesiz oturum, 7 gün", crash.join(", ") || (out.length ? "bekleniyor" : "ölçülmüyor"), "Öteki uygulamalarda ölçülmüyor")}
${ln(x.wait ? "n" : !x.ok || x.paid_out || !x.queued || left < 3 ? "y" : "g", "X sırası", !x.ok ? no(x) : x.paid_out ? "X kredisi bitti, otomatik paylaşım durdu" : `${x.queued} post${left !== null ? `, ${left} gün yeter` : ""}`)}
${ln("n", "PromoVote sitesi, dün", site.ok ? `${int(site.v || 0)} ziyaretçi` : no(site), site.ok ? `Bekleme listesi ${int(site.w || 0)} kişi` : "")}</div>`;
}

// ---------- pages as lists of blocks: [block name, promise of { place: html }] ----------
const homeBlocks = (S, emit) => [
  ["simdi", nowBlock(S, emit).then((h) => ({ simdi: h }))],
  ["satis", salesBlock(S, emit).then((h) => ({ satis: h }))],
  ["reklam", S.ads().then((ad) => ({ reklam: adCard(ad, S.now) }))],
  ["toplam", totalBlock(S, emit).then((h) => ({ toplam: h }))],
  ...liveApps(S.apps).map((a) => ["app-" + a.id, appRow(S, a).then((h) => ({ ["app-" + a.id]: h }))]),
  ["bekleyen", waitingBlock(S, null, emit)],
  ["para", moneyBlock(S, emit).then((h) => ({ para: h }))],
  ["sistem", systemBlock(S, emit).then((h) => ({ sistem: h }))],
];
export const badge = (n) => (n ? `<em aria-label="${n} konu bekliyor">${n > 99 ? "99+" : n}</em>` : "");

const REASON = { impersonation: "Taklit hesap", spam_or_scam: "Spam ya da dolandırıcılık", malicious_link: "Zararlı link", nudity_or_sexual: "Cinsel içerik", hate_or_harassment: "Nefret ya da taciz", violence: "Şiddet", copyright: "Telif hakkı", trademark: "Marka hakkı", minor: "Çocuk güvenliği (18 yaş altı)", misleading_perk: "Yanıltıcı ödül" };
const TARGET = { profile: "Profil", avatar: "Profil resmi", banner: "Kapak resmi", display_name: "Görünen ad", bio: "Tanıtım yazısı", link: "Link", promo: "Tanıtım", perk: "Ödül", hashtag: "Etiket" };
// One report: what, why, when, and two buttons. The reported promo or creator opens on the public site.
function reportCard(x) {
  const why = x.tag === "undisclosed_ai" ? "Yapay zeka belirtilmemiş" : REASON[x.reason] || x.reason, what = x.tag === "chain" ? "Zincir adı" : TARGET[x.target] || x.target;
  const who = [x.title, x.name || (x.handle ? "@" + x.handle : "")].filter(Boolean).join(", "), href = x.slug ? `/?v=${encodeURIComponent(x.slug)}` : x.handle && x.target !== "promo" ? `/@${encodeURIComponent(x.handle)}` : "";
  const form = (action, label) => `<form method="post" action="/admin/sikayet/${esc(x.id)}"><input type="hidden" name="action" value="${action}"><button type="submit" class="btn btn-small">${label}</button></form>`;
  return `<div class="p-rep${x.urgent ? " urgent" : ""}"><div class="kv"><span>${x.urgent ? "ACİL: " : ""}${esc(why)}<small>${esc([what, who].filter(Boolean).join(", "))}${href ? ` <a href="${href}" target="_blank" rel="noopener noreferrer">Aç</a>` : ""}</small></span><b>${esc(nyTime(x.at))}</b></div><div class="p-do">${form("ok", "Baktım, sorun yok")}${form("done", "İşlem yapıldı")}</div></div>`;
}
const list = (l) => (l.length ? `<div class="p-card p-list">${l.map((i) => rowLink(i.href, i.lv, i.text, i.sub)).join("")}</div>` : "");
function waitBlocks(S, emit) {
  const w = waitPlan(S);
  // Every part waits only for its own sources; a part with several says what is still out.
  const group = async (k, empty, { keep = () => true, extra = "" } = {}) => {
    const need = w.only4(k), rows = (got) => { const b = w.build(got); return list([...b.items, ...b.warn].filter((i) => i.kind === k && keep(i))); };
    const got = await follow(need, emit && ((g) => emit({ [k]: rows(g) + extra + comingNote(w.coming(g, need)) })));
    return (rows(got) || (w.build(got).unread.length ? unreadNote(w.build(got).unread) : empty ? `<p class="p-ok">${esc(empty)}</p>` : "")) + extra;
  };
  const complaints = async () => {
    const r = await S.reportItems(), mine = r.ok ? r.items.filter((x) => x.sender === "person") : [], others = r.ok ? r.items.filter((x) => x.sender !== "person") : [];
    const cards = (l) => l.slice(0, 50).map(reportCard).join("") + (l.length > 50 ? `<p class="p-note">İlk 50 gösteriliyor, toplam ${int(l.length)}.</p>` : "");
    const own = !r.ok ? '<p class="p-warn">PromoVote şikayetleri okunamadı.</p>'
      : `${mine.length ? `<div class="p-card"><h3>PromoVote: ${int(mine.length)} açık şikayet</h3>${cards(mine)}</div>` : '<p class="p-ok">PromoVote için açık şikayet yok.</p>'}${others.length ? `<p class="p-note">${int(others.length)} test kaydı gizlendi.</p>` : ""}`;
    // Player reports and cheat flags of the games stand above the PromoVote list.
    return group("sikayet", "", { keep: (i) => !i.text.endsWith(", PromoVote"), extra: own });
  };
  return [
    ["liste", follow(w.jobs).then((g) => w.build(g)).then(({ items, unread }) => ({ unread: unreadNote(unread), "bekleyen-n": topics(items.length), badge: badge(items.length) }))],
    ["bozuk", group("bozuk", "Bozuk bir şey yok.").then((h) => ({ bozuk: h }))],
    ["evet", S.officeItems().then((r) => ({ evet: !r.ok ? '<p class="p-warn">Ofis okunamadı.</p>' : r.items.length ? `<div class="p-card p-list">${r.items.slice(0, 20).map((t) => rowLink("/admin/office", "y", t.title, [nameOfProject(t.project), nyTime(t.at)].filter(Boolean).join(", "))).join("")}</div>` : '<p class="p-ok">Evetini bekleyen kart yok.</p>' }))],
    ["video", group("video", "Onay bekleyen video yok.").then((h) => ({ video: h }))],
    ["sikayet", complaints().then((h) => ({ sikayet: h }))],
    ["yorum", group("yorum", "Cevap bekleyen yorum yok.").then((h) => ({ yorum: h + '<p class="p-note">Yalnız yazısı olan yorumlar sayılır. Cevabı mağaza panelinde yazarsın; buraya düşmesi saatler, Google\'da birkaç gün sürebilir.</p>' }))],
    ["mesaj", group("mesaj", "Yeni mesaj yok.").then((h) => ({ mesaj: h }))],
    ["diger", group("diger", "Başka bekleyen yok.").then((h) => ({ diger: h }))],
  ];
}
const nameOfProject = (p) => { const x = String(p || ""); return x ? (appOf(x.toLowerCase())?.name || (/^hauling/i.test(x) ? "Hauling Empire" : /^dovelet/i.test(x) ? "Dovelet" : x)) : ""; };

// The ad money of one app, the same source and the same days as the "Reklam geliri" page. v: finished days of the range.
function adLines(S, app, ads, range) {
  const link = `<a class="p-more" href="/admin/unity-ads">Reklam ayrıntısı ${GO}</a>`, g = ads.ok ? ads.apps?.find((x) => x.app?.id === app.id) : null;
  if (g) { const s = adSum(g.days, addDays(S.yest, 1 - range), S.yest); return { v: s.v, html: `${bars(windowOf(g.days, "usd", S.yest, range), { title: "Günlük reklam geliri (LevelPlay)", fmt: usd })}${kv(`${range} günde reklam`, s.v === null ? small("veri yok") : usd(s.v), s.missing ? `${s.missing} gün eksik` : "tahmini, bugün hariç")}${link}` }; }
  if (!app.ads) return { v: null, html: '<p class="p-note">Bu uygulamada reklam geliri ölçülmüyor.</p>' };
  return { v: null, html: `<p class="${ads.ok && ads.apps ? "p-note" : "p-warn"}">${!ads.ok ? "Reklam geliri okunamadı." : ads.apps ? "LevelPlay'de bu oyun için daha reklam geliri görünmüyor." : "Reklam geliri oyunlara göre ayrılamadı. Toplam, Reklam geliri sayfasında."}</p>${link}` };
}
function appBlocks(S, app, range, emit) {
  const st = S.stats(app, 30), long = range > 30 ? S.stats(app, range) : st, state = appState(S, app);
  const per = who(app).toLowerCase(), win = (s, k) => windowOf(s.days, k, S.yest, range);
  const out = [
    ["ozet", Promise.all([state, S.downloads(app), weekDl(S, app), S.store()]).then(async ([{ s, trend, light }, dl, wk, st0]) => {
      const c = (key, label, fmt) => { const r = key ? dayValue(s.days, key, S.yest, fmt) : { html: null, late: "" }, day = addDays(S.yest, -7), at = (d) => windowOf(s.days, key, d, 1)[0].v, old = key ? at(day) : null; return big(r.html, label, { chip: key ? diffChip(diffOf(at(S.yest), old, fmt)) : "", note: r.late || (old === null || r.html === null ? "" : `${shortDay(day)}: ${fmt(old)}`) }); };
      const [saleKey, saleWord, saleFmt] = saleOf(app, s), month = wk.plan && dlTake(wk.plan, 30, app), mo = month?.length === 30 ? dlSum(wk.plan, month, app) : { v: null }, tot = wk.plan?.end && st0.ok ? await S.dlTotal(app, wk.plan) : null;
      const notMeasured = [app.crash ? "" : "Çökme", s.days.some((d) => num(d.active) !== null) ? "" : `Günlük ${per}`].filter(Boolean), bad = light.lv === "r" || light.lv === "y";
      return { ozet: `${bad ? `<a class="p-alert a-${light.lv}" href="#durum">${lamp(light.lv, light.label)}<span><b>${light.why.length} ${light.lv === "r" ? "sorun" : "uyarı"}</b>: ${esc(light.why[0][1])}</span>${GO}</a>` : ""}<div class="p-card tot"><div class="nums xl">${c("active", `${per}, dün`, int)}${big(wk.v === null ? null : int(wk.v), "indirme, 7 gün", { chip: diffChip(wk.diff), note: wk.note })}${c("fresh", "yeni kişi, dün", int)}${c(saleKey, `${saleWord}, dün`, saleFmt)}${big(mo.v === null ? null : int(mo.v), "indirme, 30 gün", { note: mo.v === null ? "30 günlük rapor yok" : spanText(month) })}${big(tot ? int(tot.v) : null, "indirme, toplam", { note: tot ? `${shortDay(tot.from)} ile ${shortDay(wk.plan.end)}${tot.gaps ? ", eksik günler var" : ""}` : "rapor yok" })}</div><p class="p-note">İndirme 7 gün: ${esc(wk.split)}. Toplam, panelin kayıt tuttuğu ilk günden sayılır.</p></div>
<div class="p-card" id="durum"><div class="light">${lamp(light.lv, light.label)}<div><b>${esc(light.label)}</b>${light.why.length ? `<ul>${light.why.map((w) => `<li>${esc(w[1])}</li>`).join("")}</ul>` : '<p>Beklenen veriler geldi, bilinen bir sorun yok.</p>'}${notMeasured.length ? `<p class="p-dim">Bu uygulamada ölçülmüyor: ${esc(notMeasured.join(", "))}</p>` : ""}</div></div></div>
${s.ok ? `${s.now === null || s.now === undefined ? "" : `<div class="p-card"><div class="nums">${big(int(s.now), "şu an içeride")}</div></div>`}
<div class="p-card trendline"><div>${trendChip(trend, app)}<p>${trend.now !== null && trend.before !== null ? `Son 7 gün ${int(trend.now)}, önceki 7 gün ${int(trend.before)} (günlük ${per} toplamı)` : trend.kind === "gap" ? "14 günün bazıları ölçülmedi, karşılaştırma yapılmadı" : `Günlük ${per} sayısı yok`}</p></div>${spark(trend.line, "Son 7 gün")}</div>` : ""}
<p class="p-note">Son mağaza indirmesi: ${esc(dlText(dl))}.${s.at ? ` Son veri: ${esc(nyTime(s.at))}.` : ""}</p>` };
    })],
    ["bekleyen", waitingBlock(S, app, emit)],
    ["oyuncu", long.then((s) => {
      if (!s.ok) return { oyuncu: noData(s), "oyuncu-s": noWord(s) };
      const a = partSum(win(s, "active")), n = win(s, "active").filter((x) => x.v !== null).length, f = partSum(win(s, "fresh")), ses = win(s, "session").filter((x) => x.v !== null);
      return { "oyuncu-s": a.v === null ? "ölçülmüyor" : `günde ${int(a.v / n)}`,
        oyuncu: `${bars(win(s, "active"), { title: `Günlük ${per}` })}${s.days.some((d) => num(d.fresh) !== null) ? bars(win(s, "fresh"), { title: "Günlük yeni" }) : '<p class="p-note">Günlük yeni sayısı bu uygulamada ölçülmüyor. 7 ve 30 günlük sayı aşağıdaki kartta.</p>'}
${!s.days.some((d) => num(d.fresh) !== null) ? "" : kv(`${range} günde yeni`, f.v === null ? small("ölçülmüyor") : int(f.v), f.v !== null && f.missing ? `${f.missing} gün eksik` : "")}${kv("Ortalama oturum", ses.length ? (ses.reduce((x, y) => x + y.v, 0) / ses.length).toLocaleString("tr-TR", { maximumFractionDigits: 1 }) + " dk" : small("ölçülmüyor"))}
${app.stats.type === "promovote" ? `<p class="p-note">Hesap ya da cihaz sayılır. Test, mağaza inceleme ve bizim hesaplar sayılmaz. Sürümler: ${esc(S.env.RELEASED_VERSIONS || "hepsi")}.${s.version ? ` <b>${esc(s.version.v)} sürümünü 7 günde ${int(s.version.n)} hesap ya da cihaz kullandı ama bu sürüm yayındaki sürümler listesinde yok, sayılmadı.</b> Mağazada yayındaysa Claude'a "${esc(s.version.v)} sürümünü panelin listesine ekle" de.` : ""}</p>` : ""}` };
    })],
    ["gercek", S.deps.realUsersBlock(S.env, app.id).then((h) => ({ gercek: h }))],
    ["magaza", Promise.all([S.store(), S.downloads(app), S.ratings(), S.storeInfo()]).then(([r, dl, rt, info]) => {
      if (!r.ok) return { magaza: '<p class="p-warn">Mağaza raporu okunamadı.</p>', "magaza-s": "okunamadı" };
      const parts = Object.keys(dl).map((k) => {
        const src = k === "apple" ? "app_store" : "google_play", m = k === "apple" ? "downloads" : "installs";
        const days = r.rows.filter((x) => x.product_id === app.id && x.source === src && x.metric === m).map((x) => ({ d: x.date, v: x.value })), end = dl[k]?.d;
        const w = end ? windowOf(days, "v", end, range) : [], sum = partSum(w), rate = rt.ok ? rt.rows.find((x) => x.p === app.id && x.s === src) : null;
        const st = storeState(app, k, info), star = r.rows.filter((x) => x.product_id === app.id && x.metric === "rating_avg").sort((a, b) => (a.date < b.date ? 1 : -1))[0];
        return { k, sum, html: `<div class="store"><h3>${STORE_LABEL[k]}</h3>${kv("Durum", esc(st.short), st.note)}${end ? bars(w, { title: "İndirme" }) : '<p class="p-empty">Henüz rapor yok. Mağaza ilk indirmeden sonra rapor yapar.</p>'}${kv(`${range} günde indirme`, sum.v === null ? small("yok") : int(sum.v), end ? `son gün ${shortDay(end)}` : "")}${kv("Yazılı yorum puanı", rate?.n ? `${Number(rate.avg).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} ★` : small("yok"), rate?.n ? `${rate.n} yorum` : "")}${k === "google" ? kv("Google ortalama puanı", star ? `${Number(star.value).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} ★` : small("yok"), star ? shortDay(star.date) : "") : ""}<a class="p-more" href="/admin/${k === "apple" ? "app-store" : "google-play"}?p=${app.id}">Ayrıntı: kaynaklar, günlük tablo ${GO}</a><a class="p-more" href="${k === "apple" ? `https://appstoreconnect.apple.com/apps/${esc(app.stores.apple)}` : "https://play.google.com/console/"}" target="_blank" rel="noopener noreferrer">${k === "apple" ? "App Store Connect" : "Play Console"} ${icon("out")}</a></div>` };
      });
      return { magaza: `<div class="stores">${parts.map((p) => p.html).join("")}${!app.stores.apple && storeState(app, "apple", info) ? `<div class="store"><h3>App Store</h3>${kv("Durum", esc(storeState(app, "apple", info).short), storeState(app, "apple", info).note)}<p class="p-empty">Daha yayında değil, indirme raporu yayından sonra başlar.</p></div>` : ""}</div><p class="p-note">Mağaza raporu 1 ile 5 gün geriden gelir. Google inceleme durumunu ve yayın yüzdesini panele vermiyor, Play Console'dan bak.</p>`, "magaza-s": parts.map((p) => `${p.k === "apple" ? "App Store" : "Google"} ${p.sum.v === null ? "yok" : int(p.sum.v)}`).join(", ") };
    })],
    ["para", Promise.all([long, S.ads()]).then(([s, ads]) => {
      const mine = adLines(S, app, ads, range);
      if (!s.ok) return { para: (s.reason === "none" && mine.v !== null ? '<p class="p-note">Satış: henüz veri yok.</p>' : noData(s)) + mine.html, "para-s": mine.v === null ? noWord(s) : `${usd(mine.v)} reklam` };
      const money = s.days.some((d) => num(d.usd) !== null), u = win(s, "units"), un = partSum(u), m = partSum(win(s, "usd")), ref = partSum(win(s, "refunds"));
      const head = money ? (m.v === null ? "satış ölçülmüyor" : usd(m.v) + " satış") : un.v !== null ? `${int(un.v)} satış` : "ölçülmüyor";
      return { "para-s": head + (mine.v !== null ? `, ${usd(mine.v)} reklam` : ""), para: `${money ? bars(win(s, "usd"), { title: "Günlük satış", fmt: usd }) : un.v !== null ? bars(u, { title: "Günlük satış adedi" }) + '<p class="p-note">Bu uygulamada satış tutarı gelmiyor, yalnız adet.</p>' : '<p class="p-empty">Satış bu uygulamada ölçülmüyor.</p>'}${money || un.v !== null ? kv(`${range} günde satış`, un.v === null ? small("ölçülmüyor") : `${int(un.v)} adet`) : ""}${app.stats.type === "promovote" ? '<p class="p-note">Yalnız Apple raporundan. Google satış adedi gelmiyor.</p>' : ""}${money ? kv("İade", ref.v === null ? small("ölçülmüyor") : usd(ref.v)) : ""}${num(s.subs) !== null && s.subs !== undefined ? kv("Etkin abonelik", int(s.subs)) : ""}
${s.products?.length ? `<h3>En çok satanlar, 30 gün</h3>${s.products.slice().sort((a, b) => (num(b.count) || 0) - (num(a.count) || 0)).slice(0, 5).map((p) => kv(p.product_id ?? "?", `${num(p.count) ?? "?"} adet`, { apple: "Apple", google: "Google" }[p.store] || "")).join("")}` : ""}
${mine.html}${app.detail ? `<a class="p-more" href="${app.detail[0]}">Satış ayrıntısı ${GO}</a>` : ""}` };
    })],
    ["saglik", Promise.all([st, S.store()]).then(([s, r]) => {
      const h = s.health || {}, cf = app.crash === "ops" ? num(h.crash_free_sessions_7d) : null, err = Array.isArray(h.top_errors_7d) ? h.top_errors_7d.filter((e) => e && typeof e === "object") : null, cron = Array.isArray(h.cron_failures_24h) ? h.cron_failures_24h : null;
      const cr = r.ok ? r.rows.filter((x) => x.product_id === app.id && x.metric === "crashes" && x.date >= addDays(S.today, -30)) : [], val = (v, f = int) => (num(v) === null ? small("ölçülmüyor") : f(num(v)));
      const play = app.stores.google ? kv("Google Play çökme raporu", cr.length ? `${int(cr.reduce((a, x) => a + x.value, 0))} çökme` : small("rapor yok"), cr.length ? "son 30 gün" : "") : "";
      if (!s.ok) return { saglik: (s.reason === "none" ? play : "") + noData(s), "saglik-s": s.reason === "none" && cr.length ? "mağaza raporu" : noWord(s) };
      return { "saglik-s": cf !== null ? `${pctText(cf)} çökmesiz` : "çökme ölçülmüyor",
        saglik: `${kv("Çökmesiz oturum, 7 gün", cf === null ? small("ölçülmüyor") : pctText(cf))}${play}${kv("Açık olay", val(h.incidents_open))}${kv("Gönderilmemiş uyarı", val(h.alerts_unsent))}${kv("Hatalı zamanlanmış iş, 24 saat", cron ? int(cron.length) : small("ölçülmüyor"))}${kv("Veritabanı", val(h.db_size_mb, (v) => int(v) + " MB"))}
${err?.length ? `<h3>En sık hatalar, 7 gün</h3>${err.slice(0, 5).map((e) => kv(e.group ?? "?", val(e.count))).join("")}` : ""}${app.detail ? `<a class="p-more" href="${app.detail[0]}">Bütün ayrıntılar ${GO}</a>` : ""}` };
    })],
    ["yorum", Promise.all([S.reviews(), S.env.APPDB ? S.env.APPDB.prepare("SELECT store, rating, title, body, reviewed_at, reply FROM store_reviews WHERE product_id = ? ORDER BY reviewed_at DESC LIMIT 3").bind(app.id).all().catch(() => null) : null, app.feedback ? S.messages() : null]).then(([w, l, m]) => {
      const n = w.ok ? w.rows.filter((x) => x.p === app.id).reduce((a, x) => a + x.n, 0) : null, mn = m ? (m.ok ? m.by : m.partial || {})[app.id] ?? null : null;
      return { "yorum-s": n === null ? "okunamadı" : n ? `${n} cevap bekliyor` : "bekleyen yok",
        yorum: `${!l ? '<p class="p-warn">Yorumlar okunamadı.</p>' : l.results.length ? l.results.map((r) => `<article class="rev"><p class="rev-h"><b aria-label="${r.rating} yıldız">${"★".repeat(r.rating)}<i>${"★".repeat(5 - r.rating)}</i></b><span>${r.store === "app_store" ? "App Store" : "Google Play"}, ${esc(nyTime(r.reviewed_at))}</span></p>${r.title ? `<p><b>${esc(r.title)}</b></p>` : ""}<p>${r.body ? esc(String(r.body).slice(0, 240)) + (r.body.length > 240 ? "..." : "") : small("Yazı yok, yalnız puan")}</p><p class="p-dim">${r.reply ? "Cevaplandı" : r.body ? "Cevap bekliyor" : ""}</p></article>`).join("") : '<p class="p-empty">Henüz yorum yok.</p>'}<a class="p-more" href="/admin/yorumlar?p=${app.id}">Bütün yorumlar ${GO}</a>${app.feedback ? `<a class="p-more" href="/admin/geri-bildirim?p=${app.id}">Uygulama içi mesajlar${mn === null ? "" : ` (${int(mn)} yeni)`} ${GO}</a>` : '<p class="p-note">Uygulama içi mesajlar bu panele bağlı değil.</p>'}` };
    })],
  ];
  // An app that sends no numbers yet says so in words.
  if (!app.stats) out[0][1] = out[0][1].then((h) => ({ ozet: h.ozet.replaceAll('<b class="yok">yok</b>', '<b class="yok bos">henüz veri yok</b>') }));
  return out;
}

// ---------- the stream ----------
// "emit" takes unfinished blocks: the page shows them only where nothing older stands.
export function blocksOf(S, view, app, range, emit = null) {
  const list = view === "app" ? appBlocks(S, app, range, emit) : view === "bekleyen" ? waitBlocks(S, emit) : homeBlocks(S, emit);
  // A block that breaks says so in its own place; the others go on.
  return list.map(([k, p]) => p.catch((e) => { console.error("panel_block", k, e?.message); const no = '<p class="p-warn">Bu bölüm okunamadı. Biraz sonra yenile.</p>'; return { [k]: no, ...(view === "home" && k === "bekleyen" ? { uyari: no } : {}) }; }).then((h) => h));
}
function makeSources(env, deps, { apps = APPS, range = 7, now = Date.now(), fresh = false } = {}) {
  const S = sources(env, deps, { now, apps, storeDays: Math.max(range + 8, 52), fresh });
  return S;
}
function viewOf(url, apps) {
  const v = url.searchParams.get("v"), app = v === "app" ? appOf(url.searchParams.get("a"), apps) : null, r = Number(url.searchParams.get("range"));
  return { view: v === "bekleyen" ? "bekleyen" : v === "app" ? "app" : "home", app, range: [7, 30, 90].includes(r) ? r : 30 };
}
export function stream(env, url, deps, headers, { apps = APPS } = {}) {
  const { view, app, range } = viewOf(url, apps);
  if (view === "app" && !app?.live) return Response.json({ ok: false }, { status: 404, headers });
  const S = makeSources(env, deps, { apps, range, fresh: view === "bekleyen" }), enc = new TextEncoder();
  let gone = false;
  const body = new ReadableStream({
    async start(c) {
      const send = (o) => { if (!gone) try { c.enqueue(enc.encode(JSON.stringify(o) + "\n")); } catch { gone = true; } };
      // The day comes first: numbers of another day are taken off the page before new ones arrive.
      const all = { gun: dayText(S.yest) };
      send({ start: 1, day: S.yest, h: { gun: all.gun } });
      await Promise.all(blocksOf(S, view, app, range, (p) => send({ p })).map((p) => p.then((h) => { Object.assign(all, h); send({ h }); })));
      const at = Date.now();
      if (view === "home") await saveSummary({ at, day: S.yest, h: all });
      send({ end: 1, at: nyClock(at), full: nyTime(at) });
      if (!gone) try { c.close(); } catch { /* closed by the browser */ }
    },
    cancel() { gone = true; },
  });
  return new Response(body, { headers: { ...headers, "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform" } });
}

// ---------- page skeletons ----------
const dayText = (d) => `Dün, ${shortDay(d)}`;
const WAITBAR = '<span class="sk" aria-hidden="true"></span>';
const hold = (k, old, sk = WAITBAR, tag = "div") => `<${tag} data-k="${k}"${old?.[k] === undefined ? ' aria-busy="true"' : ""}>${old?.[k] ?? sk}</${tag}>`;
// "old": { day, saved, age } of the numbers already on the page (day also on the app page: whose "Dün" stands there).
const head = (title, note, stream, full, old = {}) => `<div class="p-head"><h1>${title}</h1>${full ? `<p class="p-at">${esc(full)}</p>` : `<p class="p-at" id="p-at" role="status">${esc(note)}</p><button type="button" class="p-re" id="p-re" aria-label="Yenile">${icon("turn")}</button>`}</div>${full ? "" : `<div id="panel" data-src="${esc(stream)}"${old.day ? ` data-day="${old.day}"` : ""}${old.saved ? ` data-saved="${esc(old.saved)}" data-age="${old.age}"` : ""}></div><noscript><p class="p-warn">Bu tarayıcıda JavaScript kapalı. <a href="?tam=1">Sayfayı tek seferde aç</a></p></noscript><script src="/admin-home.js?v=2" defer></script>`}`;
const sect = (title, inner, extra = "", id = "") => `<section class="p-sec"${id ? ` id="${id}"` : ""}><h2>${title}${extra}</h2>${inner}</section>`;
const rowSk = '<div class="app sk-app" aria-hidden="true"><span class="sk w40"></span><span class="sk"></span><span class="sk w70"></span></div>';

// Opened again within a minute: the saved numbers are enough, the page asks nothing (data-age, public/admin-home.js).
const FRESH_MS = 60000;
// The player table (days played, sessions, total time) was three taps away in the new panel (owner, 28 Dec: "it is gone").
const playersLink = (a, label) => `<div class="p-card p-list p-players"><a class="p-row" href="${a.players[0]}"><span>${esc(label)}<small>${esc(a.players[2])}</small></span>${GO}</a></div>`;
export function homeBody(S, old, full, savedAt) {
  const live = liveApps(S.apps), soon = S.apps.filter((a) => !a.live);
  const age = savedAt ? Math.max(0, S.now - savedAt) : 0, note = savedAt ? (age < FRESH_MS ? nyClock(savedAt) : `${nyClock(savedAt)} verisi, yenileniyor`) : "Yükleniyor";
  return `${head("Panel", note, "/admin/ozet.ndjson", full, { day: S.yest, ...(savedAt ? { saved: nyTime(savedAt), age } : {}) })}${hold("uyari", old, '<div class="p-alert"><span class="sk"></span></div>')}
${sect("Şu an online", hold("simdi", old, '<div class="p-card"><span class="sk"></span><span class="sk w70"></span></div>'))}
${live.filter((a) => a.players).map((a) => playersLink(a, `${a.name}: ${a.players[1].toLocaleLowerCase("tr-TR")}`)).join("")}
${sect("Satışlar", hold("satis", old, '<div class="p-card"><span class="sk"></span><span class="sk"></span><span class="sk w70"></span></div>'))}
${sect("Reklam geliri", hold("reklam", old, '<div class="p-card"><span class="sk"></span><span class="sk w70"></span></div>'))}
${sect("Bütün uygulamalar", hold("toplam", old, `<div class="p-card tot"><div class="nums xl">${["oyuncu, kullanıcı", "indirme, 7 gün", "yeni kişi", "satış"].map((l) => big(null, l, { wait: true })).join("")}</div></div>`), `<span class="p-day" data-k="gun">${dayText(S.yest)}</span>`)}
<div class="p-home"><div>
${sect("Uygulamalar", `<div class="apps">${live.map((a) => hold("app-" + a.id, old, `<a href="${appHref(a.id)}" class="app sk-app"><span class="app-h"><i class="lamp lamp-n"></i><b>${esc(a.name)}</b></span><span class="sk"></span><span class="sk w70"></span></a>`)).join("")}
${soon.length ? `<a class="app soon" href="/admin/uygulama"><span class="app-h">${lamp("n", "Henüz çıkmadı")}<b>${esc(soon.map((a) => a.name).join(", "))}</b><span class="tr tr-none">Henüz çıkmadı</span></span></a>` : ""}</div>
<p class="p-note">Çizgi son 7 biten günün ${"oyuncu ya da kullanıcı"} sayısı. Yüzde, son 7 günü önceki 7 günle karşılaştırır; %${SAME} altı "aynı", 7 günde ${FEW} altı "az veri". Üstteki büyük sayılar bir hafta önceki aynı günle, indirme önceki 7 günle karşılaştırılır. Gri "yok": ölçülmüyor ya da daha gelmedi, sıfır demek değildir. Mağaza raporu geç gelir, bu yüzden indirme dünün değil, iki mağazanın da rapor verdiği son 7 günün sayısıdır.</p>`, "")}
</div><div>
${sect(`Senden beklenen ${hold("bekleyen-n", old, "", "span")}`, hold("bekleyen", old, '<div class="p-card"><span class="sk"></span><span class="sk w70"></span></div>'))}
${sect("Para", hold("para", old, '<div class="p-card"><span class="sk"></span><span class="sk"></span></div>'))}
${sect("Sistem", hold("sistem", old, '<div class="p-card"><span class="sk"></span><span class="sk"></span><span class="sk w70"></span></div>'))}
${sect("Mağaza durumu", `<div class="p-card"><p class="p-note" style="margin:0 0 6px">Google'ın inceleme durumunu ve yayın yüzdesini panel okuyamıyor. Mağazadan bak:</p><a class="p-more" href="https://appstoreconnect.apple.com/apps" target="_blank" rel="noopener noreferrer">App Store Connect ${icon("out")}</a><a class="p-more" href="https://play.google.com/console/" target="_blank" rel="noopener noreferrer">Play Console ${icon("out")}</a></div>`)}
</div></div>`;
}
const SAID = { "ok=sikayet": '<p class="p-ok" role="status">Şikayet kapatıldı.</p>', "err=sikayet": '<p class="p-warn" role="status">Şikayet kapatılamadı. Daha önce kapanmış olabilir.</p>' };
const waitBody = (old, full, said = "") => `${head("Bekleyen", "Yükleniyor", "/admin/ozet.ndjson?v=bekleyen", full)}${said}<p class="p-lead">Senden beklenen her şey, türüne göre ${hold("bekleyen-n", old, "", "span")}</p>${hold("unread", old, "")}<div class="p-two">
${[["Bozuk ya da dikkat", "bozuk"], ["Evetini bekleyen", "evet"], ["Video onayı", "video"], ["Şikayet", "sikayet"], ["Mağaza yorumu", "yorum"], ["Uygulama içi mesaj", "mesaj"], ["Diğer", "diger"]].map(([t, k]) => sect(t, hold(k, old, '<div class="p-card"><span class="sk"></span></div>'), "", k)).join("")}</div>`;
function appBody(S, app, range, old, full) {
  const box = (k, title, more = "") => `<details class="p-box" id="${k}"><summary><b>${title}</b>${hold(k + "-s", old, "", "span")}</summary><div class="p-in">${hold(k, old, '<span class="sk"></span><span class="sk w70"></span>')}${more}</div></details>`;
  const src = `/admin/ozet.ndjson?v=app&a=${app.id}&range=${range}`;
  const pages = appPages(app);
  return `${head(esc(app.name), "Yükleniyor", src, full, { day: S.yest })}
<nav class="jump" aria-label="Bölümler">${[["ozet", "Özet"], ["bekleyen", "Bekleyen"], ["oyuncu", who(app) + "lar"], ["magaza", "Mağaza"], ["para", "Para"], ["saglik", "Sağlık"], ["yorum", "Yorum"], ["ozel", "Sayfalar"]].map(([k, l]) => `<a href="#${k}">${l === "Kullanıcılar" ? l : l === "Oyuncular" ? l : l}</a>`).join("")}</nav>
${app.players ? playersLink(app, app.players[1]) : ""}
<div class="p-app"><div><section class="p-sec" id="ozet"><h2>Özet<span class="p-day" data-k="gun">${dayText(S.yest)}</span></h2>${hold("ozet", old, '<div class="p-card"><span class="sk"></span><span class="sk"></span><span class="sk w70"></span></div>')}</section>
${sect(`Bekleyen ${hold("bekleyen-n", old, "", "span")}`, hold("bekleyen", old), "", "bekleyen")}</div>
<div><div class="p-range"><span>Grafikler</span>${[7, 30, 90].map((r) => `<a href="?range=${r}"${r === range ? ' class="on" aria-current="true"' : ""}>${r} gün</a>`).join("")}</div>
${box("oyuncu", who(app) + "lar", hold("gercek", old))}${box("magaza", "Mağaza")}${box("para", "Para")}${box("saglik", "Sağlık")}${box("yorum", "Yorum ve mesaj")}
<section class="p-sec" id="ozel"><h2>Bütün sayfaları</h2><div class="p-card p-list">${pages.map(([h, l]) => `<a class="p-row" href="${h}"><span>${esc(l)}</span>${GO}</a>`).join("")}</div></section></div></div>`;
}
function soonBody(app) {
  return `<div class="p-head"><h1>${esc(app.name)}</h1></div><div class="p-card"><div class="light">${lamp("n", "Henüz çıkmadı")}<div><b>Henüz çıkmadı</b><p>Çıkınca burada öteki uygulamalarla aynı sayfa açılır: özet, bekleyen, ${who(app).toLowerCase()}lar, mağaza, para, sağlık, yorum.</p><p class="p-dim">Gereken: uygulama listesinde mağaza numaraları, sayıları yollayan bağlantı.</p></div></div></div>`;
}
const appsBody = (apps, old) => `<div class="p-head"><h1>Uygulamalar</h1></div><div class="p-two">${apps.map((a) => (a.live ? `<section class="p-card acard"><a class="p-row big" href="${appHref(a.id)}"><span>${esc(a.name)}<small>${a.kind === "oyun" ? "Oyun" : "Uygulama"}, ${Object.keys(a.stores).map((k) => STORE_LABEL[k]).join(" ve ")}</small></span>${GO}</a><div class="p-chips">${appPages(a).map(([h, l]) => `<a href="${h}">${esc(l)}</a>`).join("")}</div></section>` : `<section class="p-card acard"><a class="p-row big" href="${appHref(a.id)}"><span>${esc(a.name)}<small>Henüz çıkmadı</small></span>${GO}</a></section>`)).join("")}</div>`;
export const otherBody = (extra) => `<div class="p-head"><h1>Diğer</h1></div><div class="p-two">${OTHER.map(([t, items]) => sect(t, `<div class="p-card p-list">${items.map(([h, l, s]) => `<a class="p-row" href="${h}"><span>${esc(l)}${s ? `<small>${esc(s)}</small>` : ""}</span>${GO}</a>`).join("")}</div>`)).join("")}
${extra.length ? sect("Ek linkler", `<div class="p-card p-list">${extra.map((x) => `<a class="p-row" href="${esc(x.href)}"><span>${esc(x.name)}${x.sub ? `<small>${esc(x.sub)}</small>` : ""}</span>${GO}</a>`).join("")}</div>`) : ""}
${sect("Hesap", '<div class="p-card p-list"><a class="p-row" href="/cdn-cgi/access/logout"><span>Çıkış</span>' + GO + "</a></div>")}</div>`;

// Request limit reached on an /admin page: plain Turkish instead of a bare English line. Shown before the
// login is checked, so it holds nothing but this text and the address the visitor asked for.
export function tooMany(request, url, headers) {
  const read = request.method === "GET" || request.method === "HEAD", to = read ? url.pathname + url.search : "/admin";
  const say = read ? "Bir dakika içinde çok sayfa açıldı. Bozulan bir şey yok, 1 dakika bekle ve tekrar dene." : "Bir dakika içinde çok işlem yapıldı. <b>Son işlem kaydedilmedi.</b> 1 dakika bekle, sonra o işlemi tekrar yap.";
  return new Response(`<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>Biraz bekle</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0B1B3A;color:#fff;font:17px/1.5 system-ui,sans-serif}main{max-width:340px;padding:24px}h1{font-size:26px;margin:0 0 10px}p{margin:0 0 22px;color:#d5deee}b{color:#fff}a{display:flex;align-items:center;justify-content:center;min-height:50px;border-radius:14px;background:#ffd60a;color:#0B1B3A;font-weight:700;text-decoration:none}</style></head><body><main><h1>Biraz bekle</h1><p>${say}</p><a href="${esc(to)}">${read ? "Tekrar dene" : "Panele dön"}</a></main></body></html>`, { status: 429, headers: { ...headers, "Content-Type": "text/html; charset=utf-8", "Retry-After": "60" } });
}

// Returns a Response for the panel's own addresses, else null.
export async function handlePanel(request, env, url, path, { adminPage, ADMIN_HEADERS, extra, ...deps }, opts = {}) {
  const apps = opts.apps || APPS;
  const mine = path === "/admin" || path === "/admin/ozet.ndjson" || path === "/admin/bekleyen" || path === "/admin/diger" || path === "/admin/uygulama" || path.startsWith("/admin/uygulama/");
  if (!mine) return null;
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405, headers: ADMIN_HEADERS });
  const d = { ...deps, dropolisApi };
  if (path === "/admin/ozet.ndjson") return stream(env, url, d, ADMIN_HEADERS, { apps });
  if (path === "/admin/diger") return adminPage(path, "Diğer", otherBody(extra));
  if (path === "/admin/uygulama") return adminPage(path, "Uygulamalar", appsBody(apps));
  const id = path.startsWith("/admin/uygulama/") ? path.slice(16) : null, app = id ? appOf(id, apps) : null;
  if (id && !app) return adminPage(path, "Bulunamadı", '<div class="p-head"><h1>Uygulama bulunamadı</h1></div><p class="p-empty">Uygulama listesine dön ve oradan seç.</p>', { status: 404 });
  if (app && !app.live) return adminPage(path, app.name, soonBody(app));
  const view = path === "/admin" ? "home" : app ? "app" : "bekleyen", r = Number(url.searchParams.get("range")), range = [7, 30, 90].includes(r) ? r : 30;
  let all = null, full = "", savedAt = null;
  const S = makeSources(env, d, { apps, range, fresh: view === "bekleyen" });
  if (url.searchParams.get("tam") === "1") { all = Object.assign({}, ...(await Promise.all(blocksOf(S, view, app, range)))); full = nyClock(Date.now()); }
  else if (view === "home") { const s = await savedSummary(); if (s?.h?.toplam && s.day === S.yest && yesterday(s.at) === S.yest) { all = s.h; savedAt = s.at; } /* numbers of another day never stand under today's "Dün" */ }
  if (view === "home") return adminPage(path, "Panel", homeBody(S, all, full, savedAt), { badge: all?.badge });
  return view === "app" ? adminPage(path, app.name, appBody(S, app, range, all, full)) : adminPage(path, "Bekleyen", waitBody(all, full, SAID[url.searchParams.has("ok") ? `ok=${url.searchParams.get("ok")}` : `err=${url.searchParams.get("err")}`] || ""), { badge: all?.badge });
}
