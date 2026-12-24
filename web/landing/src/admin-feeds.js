// Product feeds (each product's own read-only endpoint, daily totals only). Keys stay on this Worker. The addresses
// come from the app list (src/admin-apps.js). Moved here from index.js together with one retry (owner note 2026-12-23:
// Hauling Empire answered 502 once in 24 hours and the panel fell back to old data at once).
import { APPS, appOf } from "./admin-apps.js";

export const RETRY = { waitMs: 1000, firstMs: 10000, secondMs: 6000 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// One try: { data } or { reason }.
async function tryFeed(f, key, prod, query, ms) {
  try {
    const res = await fetch(`${f.url}?${query}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(ms) });
    if (!res.ok) { console.error("feed_status", prod, res.status); await res.body?.cancel?.().catch(() => {}); return { reason: "http_" + res.status }; }
    const text = await res.text();
    return text.length > 1000000 ? { reason: "too_big" } : { data: JSON.parse(text) };
  } catch (err) {
    console.error("feed_error", prod, err?.message);
    return { reason: "fetch_failed" };
  }
}
// Only a server error or no answer is worth a second try. 401, 403, 404 and 429 give the same answer again.
export const worthRetry = (reason) => reason === "fetch_failed" || /^http_5\d\d$/.test(reason || "");

// A short fresh cache and a 1 day backup copy. Supabase functions can be slow on a cold start, so the first wait is
// 10 s; when both tries fail the page shows the last good copy with its age.
export async function productFeed(env, prod, query, ttl, apps = APPS) {
  const app = appOf(prod, apps), f = app?.stats?.type === "ops" ? app.stats : null;
  const key = f && env[f.key];
  if (!key) return { ok: false, reason: "no_key" };
  const cache = caches.default;
  const cacheKey = new Request(`https://promovote.com/__cache/feed-v1-${prod}-${encodeURIComponent(query)}`);
  const backupKey = new Request(`https://promovote.com/__cache/feed-backup-v1-${prod}-${encodeURIComponent(query)}`);
  const hit = await cache.match(cacheKey);
  if (hit) return { ok: true, data: await hit.json() };
  let r = await tryFeed(f, key, prod, query, RETRY.firstMs);
  if (r.reason && worthRetry(r.reason)) {
    await sleep(RETRY.waitMs);
    r = await tryFeed(f, key, prod, query, RETRY.secondMs);
  }
  if (!r.reason) {
    await Promise.all([
      cache.put(cacheKey, new Response(JSON.stringify(r.data), { headers: { "Content-Type": "application/json", "Cache-Control": `max-age=${ttl}` } })),
      cache.put(backupKey, new Response(JSON.stringify({ at: Date.now(), data: r.data }), { headers: { "Content-Type": "application/json", "Cache-Control": "max-age=86400" } })),
    ]).catch((e) => console.error("feed_cache", prod, e?.message));
    return { ok: true, data: r.data };
  }
  const old = await cache.match(backupKey);
  if (old) { const b = await old.json(); return { ok: true, data: b.data, staleMin: Math.round((Date.now() - b.at) / 60000), reason: r.reason }; }
  return { ok: false, reason: r.reason };
}

// Why a product feed failed, in plain Turkish.
export const feedWhy = (r, name) => {
  const why = r?.reason || "";
  if (why === "no_key") return `${name} için bağlantı anahtarı girilmemiş.`;
  if (why === "http_401" || why === "http_403") return `${name} sunucusu anahtarı kabul etmedi (kod ${why.slice(5)}). Anahtar iki tarafta aynı değil.`;
  if (why.startsWith("http_")) return `${name} sunucusu hata verdi (kod ${why.slice(5)}).`;
  if (why === "fetch_failed") return `${name} sunucusuna ulaşılamadı ya da cevap bozuk geldi (iki kez denendi).`;
  if (why === "too_big") return `${name} cevabı çok büyük geldi.`;
  return `${name} verisi şu an alınamıyor.`;
};
