// "Oyun içi sayılar": the anonymous play counts of the small games, one page per game (/admin/oyun-ici?p=<id>).
// Read through the service binding SAYAC (entrypoint Panel), read only. No binding or no data: words, never a zero.
import { appOf, liveApps } from "./admin-apps.js";
import { addDays } from "./admin-calc.js";
import { bars, big, esc } from "./admin-panel.js";

const int = (v) => Math.round(v).toLocaleString("tr-TR"), LEVELS = 8, SHOWN = 50;
const NONE = '<p class="p-empty">henüz veri yok</p>', bosWord = '<b class="yok bos">henüz veri yok</b>';
const mins = (s) => (s < 60 ? `${int(s)} sn` : `${int(s / 60)} dk`);
const place = new Intl.DisplayNames("tr", { type: "region" }), country = (c) => { try { return c ? place.of(c) : "Ülke belli değil"; } catch { return "Ülke belli değil"; } };
const kv = (k, v, note = "") => `<div class="kv"><span>${esc(k)}</span><b>${esc(v)}${note ? `<small>${esc(note)}</small>` : ""}</b></div>`;
const card = (title, inner, note = "") => `<section class="p-sec"><h2>${esc(title)}</h2><div class="p-card">${inner}${note ? `<p class="p-note">${esc(note)}</p>` : ""}</div></section>`;
export const counterApps = (apps) => liveApps(apps).filter((a) => a.counter);

/** The page of one game from the counter's answer r (null: not connected or not readable). */
export function counterHtml(app, r, { range = 30, state = "ok" } = {}) {
  if (!r) return `<div class="p-card">${state === "error" ? '<p class="p-warn">Sayılar okunamadı. Biraz sonra tekrar dene.</p>' : `<p class="p-empty">Sayaç daha açık değil. ${esc(app.name)} oyununun yeni sürümüyle birlikte açılacak.</p>`}</div>`;
  const by = new Map();
  for (const g of r.gunler) { const t = by.get(g.gun) || { yeni: 0, aktif: 0, oturum: 0, sure: 0, reklam: 0 }; for (const k in t) t[k] += g[k]; by.set(g.gun, t); }
  const first = r.gunler[0]?.gun, has = by.size > 0, days = Array.from({ length: Math.min(range, 30) }, (_, i) => addDays(r.bugun, i + 1 - Math.min(range, 30)));
  const line = (k) => days.map((d) => ({ d, v: !has || d < first ? null : by.get(d)?.[k] ?? 0 })), sum = (k) => line(k).reduce((a, x) => a + (x.v || 0), 0), today = by.get(r.bugun);
  const num = (v, label, note) => big(v === null ? null : v, label, { note }).replace('<b class="yok">yok</b>', bosWord), back = r.donus.oran;
  const warn = [r.acik ? "" : "Sayaç şu an uzaktan kapalı, yeni sayı gelmiyor.", ...r.listesiz.map((z) => `Sürüm ${z.surum} (${z.sistem === "ios" ? "iPhone" : "Android"}) yayın listesinde yok, ${int(z.kurulum)} kişi sayılmadı.`)].filter(Boolean);
  return `${warn.map((w) => `<p class="p-warn">${esc(w)}</p>`).join("")}
<div class="p-card tot"><div class="nums">${num(has ? int(today?.yeni ?? 0) : null, "bugün yeni", has ? `${days.length} günde ${int(sum("yeni"))}` : "")}${num(has ? int(today?.aktif ?? 0) : null, "bugün oynayan", "")}${num(back === null ? null : `%${Math.round(back * 100)}`, "ertesi gün dönen", back === null ? "" : `${int(r.donus.yeni)} kişiden ${int(r.donus.donen)}`)}${num(sum("oturum") ? mins(sum("sure") / sum("oturum")) : null, "ortalama oturum", "")}</div></div>
<div class="p-two">${card("Her gün", has ? bars(line("aktif"), { title: "Oynayan" }) + bars(line("yeni"), { title: "Yeni oyuncu" }) + bars(line("reklam"), { title: "İzlenen ödüllü reklam" }) : NONE)}
${card("En çok bırakılan bölüm", r.biraktigi.length ? r.biraktigi.slice(0, LEVELS).map((x) => kv(`Bölüm ${x.bolum}`, `${int(x.kisi)} kişi`)).join("") : NONE, "Bölümü yarım bırakıp en az 3 gündür gelmeyenler.")}
${card("En çok kaybedilen yer", r.kaybettigi.length ? r.kaybettigi.slice(0, LEVELS).map((x) => kv(`Bölüm ${x.bolum}, ${x.neden}`, `${int(x.kez)} kez`, `${int(x.kisi)} kişi`)).join("") : NONE)}
${card("Oyuncular", r.oyuncular.length ? r.oyuncular.slice(0, SHOWN).map((o) => `<div class="kv"><span>Oyuncu ${esc(o.no)}<small>${esc(country(o.ulke))}, ${o.sistem === "ios" ? "iPhone" : "Android"}</small></span><b>${o.bolum ? `Bölüm ${esc(o.bolum)}` : ""}<small>${int(o.gun)} gün, ${mins(o.sure)}, son ${esc(o.son.slice(8))}.${esc(o.son.slice(5, 7))}</small></b></div>`).join("") : NONE, r.oyuncular.length > SHOWN ? `Son oynayan ${SHOWN} kişi.` : "İsim yok, yalnız sıra numarası.")}</div>
<p class="p-note">Paylaşmayı kapatanlar burada yok, gerçek sayı daha yüksek olabilir.${r.test ? ` Bizim ${int(r.test)} telefon sayılmadı.` : ""}</p>`;
}

export async function counterPage(env, url, apps) {
  const list = counterApps(apps), app = appOf(url.searchParams.get("p"), list) || list[0];
  if (!app) return { path: "/admin/uygulama", title: "Oyun içi sayılar", html: NONE };
  let r = null, state = env.SAYAC ? "ok" : "off";
  if (env.SAYAC) try { r = await env.SAYAC.rapor(app.id); if (!r) state = "error"; } catch (e) { state = "error"; console.error("game_counter", e?.name || "error"); }
  return { path: `/admin/oyun-ici?p=${app.id}`, title: `${app.name}: oyun içi sayılar`, html: `<div class="p-head"><h1>${esc(app.name)}, oyun içi</h1></div>${counterHtml(app, r, { state })}` };
}
