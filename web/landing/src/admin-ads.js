// "Reklam geliri": the home card (adCard) and the page /admin/unity-ads (adsPage), both from ads-data.js, so the numbers agree.
import { addDays, dollars, nyTime, yesterday } from "./admin-calc.js";
import { adSum } from "./ads-data.js";
import { bars, big, esc, icon } from "./admin-panel.js";

const HREF = "/admin/unity-ads", RANGES = [7, 30, 90], int = (v) => Math.round(v).toLocaleString("tr-TR");
const today = (now) => addDays(yesterday(now), 1), NOTE = "Tahmini gelir, ödeme değil.";
const why = (days, a, b) => (days.some((x) => x.d >= a && x.d <= b && x.why === "late") ? "rapor daha gelmedi" : days.some((x) => x.d >= a && x.d <= b && x.why === "bad") ? "okunamadı" : "veri yok");
// One number: a sum with a missing day says so, and a sum with no known day is words, never $0.
const cell = (days, a, b, label, extra = "") => { const s = adSum(days, a, b), late = why(days, a, b); return big(s.v === null ? null : dollars(s.v), label, { note: s.v === null ? late : s.missing ? `${s.missing} gün eksik, ${late}` : extra }); };
const ecpm = (s) => (s.v === null || !s.imp ? null : dollars((s.v / s.imp) * 1000));
const spans = (now) => { const y = yesterday(now), t = today(now); return { y, t, end: addDays(t, 1), week: addDays(y, -6), month: t.slice(0, 8) + "01" }; };
const source = (ad) => (ad.src === "Unity" ? "LevelPlay okunamadı, yedek olarak yalnız Unity Ads gösteriliyor. Öteki ağlar bu sayıda yok." : "");

export function adCard(ad, now = Date.now()) {
  if (!ad?.ok) return `<div class="p-card"><p class="p-warn">Reklam geliri okunamadı.</p><a class="p-more" href="${HREF}">Reklam geliri sayfası ${icon("go")}</a></div>`;
  const s = spans(now), names = (ad.apps || []).filter((g) => !g.test && (adSum(g.days, s.month, s.end).v || 0) > 0).length;
  return `<a class="p-card ad-card" href="${HREF}">${source(ad) ? `<p class="p-warn">${source(ad)}</p>` : ""}<div class="nums ad-n">${cell(ad.days, s.y, s.y, "dün")}${cell(ad.days, s.week, s.y, "son 7 gün")}${cell(ad.days, s.month, s.end, "bu ay", "bugün dahil")}</div><span class="p-more">${ad.apps ? `Oyun oyun gör${names ? `, bu ay ${names} oyun` : ""}` : "Ayrıntı"} ${icon("go")}</span><small class="p-dim">${NOTE} Günler UTC.</small></a>`;
}

const facts = (s) => (s.v === null ? "" : `${int(s.imp)} gösterim, bin gösterim ${ecpm(s) || "yok"}`);
const money = (s, w) => (s.v === null ? `<span class="p-none">${w}</span>` : dollars(s.v) + (s.missing ? "*" : ""));
function appRow(g, a, b) {
  const s = adSum(g.days, a, b), OS = { ios: "iPhone", android: "Android", other: "Platformu belli değil" };
  const os = Object.keys(OS).filter((k) => g.os[k]).map((k) => { const x = adSum(g.os[k], a, b); return `<div class="kv"><span>${OS[k]}<small>${facts(x)}</small></span><b>${money(x, why(g.os[k], a, b))}</b></div>`; }).join("");
  return `<details class="ad-row"><summary><span>${esc(g.name)}<small>${facts(s)}</small></span><b>${money(s, why(g.days, a, b))}</b></summary>${os}</details>`;
}
const rows = (title, l, a, b, note = "") => (l.length ? `<section class="p-sec"><h2>${title}</h2><div class="p-card ad-list">${l.sort((x, y) => (adSum(y.days, a, b).v ?? -1) - (adSum(x.days, a, b).v ?? -1)).map((g) => appRow(g, a, b)).join("")}${note ? `<p class="p-note">${note}</p>` : ""}</div></section>` : "");
const PLACE = new Intl.DisplayNames("tr", { type: "region" }), place = (c) => { try { return PLACE.of(String(c).toUpperCase()); } catch { return String(c); } };
function table(title, r, key, name = String) {
  if (!r) return "";
  const l = r.ok ? r.rows.map((x) => ({ k: x[key] ? name(x[key]) : "?", v: Number(x.revenue), imp: Number(x.impressions) || 0 })).filter((x) => Number.isFinite(x.v)).sort((x, y) => y.v - x.v) : [];
  return `<details class="p-box"><summary><b>${title}</b><span>${r.ok ? l.length : "okunamadı"}</span></summary><div class="p-in">${!r.ok ? '<p class="p-warn">Okunamadı.</p>' : l.length ? l.slice(0, 40).map((x) => `<div class="kv"><span>${esc(x.k)}<small>${facts(x)}</small></span><b>${dollars(x.v)}</b></div>`).join("") : '<p class="p-empty">veri yok</p>'}</div></details>`;
}

/** extra: { net, country, unity } raw answers for the same range (net and unity also serve the check below). */
export function adsHtml(ad, { range = 30, now = Date.now(), extra = {} } = {}) {
  const pills = `<div class="p-range"><span>Aralık</span>${RANGES.map((r) => `<a href="${HREF}?range=${r}"${r === range ? ' class="on" aria-current="true"' : ""}>${r} gün</a>`).join("")}</div>`, top = '<div class="p-head"><h1>Reklam geliri</h1></div>';
  if (!ad?.ok) return `${top}<div class="p-card"><p class="p-warn">Reklam geliri okunamadı.</p><p class="p-note">${/^auth_/.test(ad?.reason || "") ? "LevelPlay anahtarları kabul etmedi." : ad?.reason === "no_key" ? "LevelPlay bağlı değil." : "LevelPlay ve Unity şu an yanıt vermedi. Biraz sonra tekrar dene."}</p></div>`;
  const s = spans(now), b = ad.end, a = addDays(b, 1 - range), win = ad.days.filter((x) => x.d >= a), tot = adSum(win, a, b), apps = ad.apps || [];
  const known = apps.filter((g) => g.app), test = apps.filter((g) => g.test), other = apps.filter((g) => !g.app && !g.test);
  // The split and the total are two answers: what no app row holds is shown, not swallowed. Today still moves, so it is left out.
  const y = addDays(b, -1), sum = apps.reduce((t, g) => t + (adSum(g.days, a, y).v || 0), 0), all = adSum(win, a, y).v || 0, gap = ad.apps ? all - sum : 0, odd = Math.abs(gap) > Math.max(0.05, all * 0.01);
  const warn = [source(ad), ad.why === "split" ? "Oyunlara göre ayrım okunamadı. Toplam doğru, oyun satırları yok." : "", ad.why === "list" ? "LevelPlay uygulama listesi okunamadı, bazı oyunlar Diğer altında görünebilir." : ""].filter(Boolean);
  const fin = (o) => (o?.ok ? o.rows : []), lpUnity = fin(extra.net).filter((x) => /unity/i.test(x.networkName || "")).reduce((t, x) => t + (Number(x.revenue) || 0), 0), un = fin(extra.unity).reduce((t, x) => t + (Number(x.revenue_sum) || 0), 0);
  if (ad.src === "LevelPlay" && extra.net?.ok && extra.unity?.ok && un > lpUnity * 1.1 + 1) warn.push(`Unity bu aralıkta ${dollars(un)} diyor, LevelPlay içindeki Unity payı ${dollars(lpUnity)}. LevelPlay'e bağlı olmayan bir oyun olabilir. Fark toplama eklenmedi.`);
  const done = win.filter((x) => x.d >= s.week && x.d <= s.y && x.usd !== null), pace = done.length ? done.reduce((t, x) => t + x.usd, 0) / done.length : 0;
  return `${top}${warn.map((w) => `<p class="p-warn">${esc(w)}</p>`).join("")}
<div class="p-card tot"><div class="nums">${cell(ad.days, s.t, s.end, "bugün", "gün devam ediyor")}${cell(ad.days, s.y, s.y, "dün")}${cell(ad.days, s.week, s.y, "son 7 gün")}${cell(ad.days, s.month, s.end, "bu ay", "bugün dahil")}</div></div>
${pills}<div class="p-card">${bars(win.map((x) => ({ d: x.d, v: x.usd })), { title: `Günlük toplam, ${range} gün`, fmt: dollars })}<div class="kv"><span>${range} günde toplam<small>${facts(tot)}</small></span><b>${money(tot, why(win, a, b))}</b></div></div>
${ad.apps ? rows(`Oyunlar, ${range} gün`, known, a, b, `${ad.quiet.length ? `LevelPlay'de kayıtlı, reklamı görünmeyen: ${esc(ad.quiet.join(", "))}. ` : ""}Satıra dokun: iPhone ve Android ayrı.`) || `<section class="p-sec"><h2>Oyunlar</h2><div class="p-card"><p class="p-empty">veri yok</p></div></section>` : ""}
${rows("Diğer", other, a, b, "LevelPlay'de var ama panelde hangi oyun olduğu belli değil. Toplama dahil.")}${rows("Test kayıtları", test, a, b, "LevelPlay toplamına dahil.")}
${odd ? `<p class="p-warn">Oyun satırlarının toplamı ile LevelPlay toplamı arasında ${dollars(Math.abs(gap))} fark var (bugün hariç).</p>` : ""}
<div class="ad-more">${table("Reklam ağları", ad.src === "LevelPlay" ? extra.net : null, "networkName")}${table("Ülkeler", ad.src === "LevelPlay" ? extra.country : null, "country", place)}
<details class="p-box"><summary><b>100 dolara ne kaldı</b><span></span></summary><div class="p-in"><div class="kv"><span>100 dolar için gereken gösterim</span><b>${tot.v && tot.imp ? int(100 / (tot.v / tot.imp)) : '<span class="p-none">veri yok</span>'}</b></div><div class="kv"><span>Bu hızla 100 dolar<small>${pace ? `günde ortalama ${dollars(pace)}, son ${done.length} gün` : ""}</small></span><b>${pace ? `${int(Math.ceil(100 / pace))} gün` : '<span class="p-none">veri yok</span>'}</b></div></div></details></div>
<p class="p-note">${NOTE} Kaynak: ${ad.src === "LevelPlay" ? "LevelPlay, bütün reklam ağları dahil. Unity ayrıca eklenmez." : "Unity Ads."} Günler UTC${ad.at ? `, son güncelleme ${esc(nyTime(ad.at))} (New York)` : ""}. * bazı günler eksik. Taralı gün veri yok demektir, sıfır demek değildir.</p>`;
}
