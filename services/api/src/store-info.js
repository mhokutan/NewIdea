// Store state and version of every app for the admin panel, read once an hour. Apple: App Store Connect API (one request
// for all apps, the same key as the sales reports, read only). Google has no read only way to ask for this, so the panel
// says so instead of guessing. Only versions and states, no personal data.
import { APPS, appleToken } from "./stats.js";

const LIVE = new Set(["READY_FOR_SALE", "READY_FOR_DISTRIBUTION"]);
const OLD = new Set(["REPLACED_WITH_NEW_VERSION", "REMOVED_FROM_SALE", "DEVELOPER_REMOVED_FROM_SALE"]);
const newer = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };

/** One answer of GET /v1/apps?include=appStoreVersions as rows. An app Apple did not send gives no row. */
export function appleInfo(json, apps = APPS) {
  const by = new Map((json?.included || []).filter((v) => v.type === "appStoreVersions").map((v) => [v.id, { v: String(v.attributes?.versionString || "").slice(0, 20), s: String(v.attributes?.appVersionState || v.attributes?.appStoreState || "").slice(0, 40) }]));
  return (json?.data || []).flatMap((a) => {
    const app = apps.find((x) => x.bundle === a.attributes?.bundleId);
    if (!app) return [];
    const vs = (a.relationships?.appStoreVersions?.data || []).map((r) => by.get(r.id)).filter((x) => x?.v);
    const top = (l) => l.reduce((p, c) => (!p || newer(c.v, p.v) ? c : p), null);
    const live = top(vs.filter((x) => LIVE.has(x.s))), next = top(vs.filter((x) => !LIVE.has(x.s) && !OLD.has(x.s) && (!live || newer(x.v, live.v))));
    return [{ product: app.product, live: live?.v || null, next: next?.v || null, state: next?.s || null }];
  });
}

export async function collectStoreInfo(env) {
  if (!env.ASC_STATS_KEY_P8 || !env.ASC_STATS_KEY_ID || !env.ASC_STATS_ISSUER_ID) return;
  const apps = APPS.filter((a) => a.bundle);
  const q = new URLSearchParams({ "filter[bundleId]": apps.map((a) => a.bundle).join(","), include: "appStoreVersions", "fields[apps]": "bundleId,appStoreVersions", "fields[appStoreVersions]": "versionString,appVersionState,appStoreState", "limit[appStoreVersions]": "10", limit: "50" });
  const r = await fetch(`https://api.appstoreconnect.apple.com/v1/apps?${q}`, { headers: { Authorization: `Bearer ${await appleToken(env)}` } });
  const note = (t) => env.DB.prepare("insert into job_runs (name, ran_at) values ('store_info_note', ?) on conflict (name) do update set ran_at = excluded.ran_at").bind(t);
  if (!r.ok) { await note(`apple ${r.status}`).run(); return; } // the old rows stay, the panel shows how old they are
  const rows = appleInfo(await r.json()), now = new Date().toISOString();
  await env.DB.batch([...rows.map((x) => env.DB.prepare("insert into store_info (product_id, store, live_version, next_version, next_state, checked_at) values (?, 'app_store', ?, ?, ?, ?) on conflict (product_id, store) do update set live_version = excluded.live_version, next_version = excluded.next_version, next_state = excluded.next_state, checked_at = excluded.checked_at").bind(x.product, x.live, x.next, x.state, now)), note(`ok ${rows.length}`)]);
}
