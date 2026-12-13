// Run: node --test tests/real-users.test.mjs
// Gerçek kullanıcı (docs/gercek-kullanici.md): /admin/gercek-kullanicilar and the store pages show real users first and
// store downloads apart, with the excluded grey row. PromoVote through a fake API, Dropolis on an in-memory copy of
// dropolis-db (migrations 0001 and 0003), store numbers on an in-memory metrics_daily. No network, no live data.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { cleanContract, dropolisRealUsers } from "../src/real-users.js";
import { d1 } from "../../../services/api/test/d1-shim.mjs";

globalThis.HTMLRewriter = class { on() { return this; } transform(r) { return r; } };
const DRO = new URL("../../../services/dropolis/migrations/", import.meta.url).pathname;
const API = new URL("../../../services/api/migrations/", import.meta.url).pathname;
const day = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const assets = { fetch: async (req) => new Response("asset:" + new URL(req.url).pathname, { headers: { "Content-Type": "text/html" } }) };
const AUTH = { Authorization: "Basic " + btoa("admin:pw-test-123") };

function world(extra = {}) {
  const DROPOLIS_DB = d1([DRO + "0001_init.sql", DRO + "0003_is_test.sql"]);
  const user = (id, created, test = 0) => DROPOLIS_DB.sqlite.exec(`insert into users (id, device_id, name, created_at, last_seen, is_test) values ('${id}', 'dev-${id}', '${id}', '${created}T10:00:00.000Z', '${created}T10:00:00.000Z', ${test})`);
  const act = (id, ...days) => days.forEach((d) => DROPOLIS_DB.sqlite.exec(`insert into daily_active (user_id, day) values ('${id}', '${day(d)}')`));
  user("r1", day(1)); user("r2", day(10)); user("r3", day(60)); user("t1", day(2), 1); user("t2", day(90), 1); user("t3", day(90), 1);
  act("r1", 0, 1); act("r2", 9, 10); act("r3", 3, 5, 40); act("t1", 0, 1); act("t2", 0); act("t3", 50);
  const APPDB = d1([API + "0007_jobs_and_logs.sql", API + "0020_metrics_daily.sql"]);
  const m = (prod, source, d, metric, v) => APPDB.sqlite.exec(`insert into metrics_daily (product_id, source, date, metric, value) values ('${prod}', '${source}', '${day(d)}', '${metric}', ${v})`);
  m("promovote", "app_store", 2, "downloads", 5); m("promovote", "app_store", 20, "downloads", 7); m("promovote", "app_store", 2, "updates", 99);
  m("promovote", "google_play", 3, "installs", 4); m("dropolis", "google_play", 3, "installs", 11); m("dropolis", "google_play", 40, "installs", 50);
  const env = { ASSETS: assets, ADMIN_PASSWORD: "pw-test-123", ADMIN_API_TOKEN: "tok", RELEASED_VERSIONS: "1.0.2, 1.1.0, nope", DROPOLIS_DB, APPDB, ...extra };
  const go = (path) => worker.fetch(new Request("https://promovote.com" + path, { headers: AUTH }), env, { waitUntil() {}, passThroughOnException() {} });
  return { env, go, DROPOLIS_DB };
}

const PV = { as_of: "2026-12-11T15:00:00.000Z", new_real_7d: 3, new_real_30d: 9, active2_7d: 4, active2_30d: 12,
  extra: { new_scouts_30d: 8, new_creators_30d: 1, active2_accounts_30d: 7, active2_guests_30d: 5 }, excluded: { test: 6, review: 1, internal: 5, unreleased: 2 }, released: ["1.0.2", "1.1.0"] };
function fakeFetch(answer) {
  const real = globalThis.fetch, seen = [];
  globalThis.fetch = async (u, init) => {
    const s = { u: String(u), token: init?.headers?.["X-Admin-Token"], auth: init?.headers?.Authorization };
    seen.push(s);
    const a = answer(s);
    return new Response(typeof a.body === "string" ? a.body : JSON.stringify(a.body), { status: a.status, headers: { "Content-Type": "application/json" } });
  };
  return { seen, restore: () => { globalThis.fetch = real; } };
}
const section = (html, name) => { const i = html.indexOf(`<section class="ru-card" aria-label="${name}">`); assert.ok(i >= 0, name); return html.slice(i, html.indexOf("</section>", i)); };

test("Dropolis real users: test players never counted, shown apart", async () => {
  const { DROPOLIS_DB } = world();
  const r = await dropolisRealUsers(DROPOLIS_DB);
  assert.equal(r.new_real_7d, 1, "r1");
  assert.equal(r.new_real_30d, 2, "r1, r2");
  assert.equal(r.active2_7d, 2, "r1 (days 0, 1), r3 (days 3, 5)");
  assert.equal(r.active2_30d, 3, "plus r2");
  assert.deepEqual(r.extra, { active_30d: 3 });
  assert.deepEqual(r.excluded, { test: 2, review: null, internal: null, unreleased: null }, "t1 new, t2 active; t3 not seen in 30 days");
});

test("contract answers are cleaned: numbers only, plain extra keys, no text", () => {
  const c = cleanContract({ as_of: "<script>", new_real_7d: "<img src=x>", new_real_30d: -4, active2_7d: 2.6, active2_30d: 1e3,
    extra: { good_key: 3, "Bad Key<": 4, text_value: "x", ...Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`k${i}`, i])) }, excluded: { test: 2, review: "1" } });
  assert.equal(c.as_of, null);
  assert.equal(c.new_real_7d, null);
  assert.equal(c.new_real_30d, null);
  assert.equal(c.active2_7d, 3);
  assert.equal(c.active2_30d, 1000);
  assert.equal(c.extra.good_key, 3);
  assert.ok(!("Bad Key<" in c.extra) && !("text_value" in c.extra));
  assert.ok(Object.keys(c.extra).length <= 12);
  assert.deepEqual(c.excluded, { test: 2, review: null, internal: null, unreleased: null });
  assert.equal(cleanContract("nope"), null);
});

test("overview page: login, Durum nav, PromoVote from the API with the store versions, Dropolis, three bağlanmadı", async () => {
  const w = world();
  const anon = await worker.fetch(new Request("https://promovote.com/admin/gercek-kullanicilar"), w.env, { waitUntil() {}, passThroughOnException() {} });
  assert.equal(anon.status, 401);
  const api = fakeFetch(() => ({ status: 200, body: PV }));
  let html;
  try {
    const r = await w.go("/admin/gercek-kullanicilar");
    assert.equal(r.status, 200);
    assert.match(r.headers.get("Cache-Control"), /no-store/);
    html = await r.text();
  } finally { api.restore(); }
  assert.equal(api.seen.length, 1, "only the PromoVote API is called; the other apps have no endpoint yet");
  assert.equal(api.seen[0].token, "tok");
  assert.match(api.seen[0].u, /\/v1\/admin\/real-users\?released=1\.0\.2%2C1\.1\.0$/, "only real versions from RELEASED_VERSIONS");
  assert.match(html, /class="grp on" aria-current="true"><b>Durum/);
  assert.match(html, /href="\/admin\/gercek-kullanicilar" class="tab on" aria-current="page">Gerçek kullanıcılar/);
  const pv = section(html, "PromoVote");
  assert.ok(pv.indexOf("Gerçek kullanıcı") < pv.indexOf("Mağaza indirmeleri"), "real users first");
  assert.match(pv, /<b>3<\/b><span>Yeni gerçek hesap, 7 gün/);
  assert.match(pv, /<b>12<\/b><span>2 ya da daha çok gün gelen, 30 gün/);
  assert.match(pv, /Sayılmayanlar \(son 30 gün, her hesap ya da cihaz bir kez, toplamlara eklenmedi\):<\/span><span>Test: <b>6<\/b><\/span><span>Mağaza inceleme: <b>1<\/b><\/span><span>Bizim hesap ve cihazlar: <b>5<\/b><\/span><span>Yayınlanmamış sürüm: <b>2<\/b>/);
  assert.match(pv, /<b>5<\/b><span>Apple indirme, 7 gün/, "updates are not downloads");
  assert.match(pv, /<b>12<\/b><span>Apple indirme, 30 gün/);
  assert.match(pv, /<b>4<\/b><span>Google Play edinme, 30 gün/);
  assert.match(pv, /TestFlight/);
  assert.match(pv, /Yayınlanmış sürümler: 1\.0\.2, 1\.1\.0/);
  const dro = section(html, "Dropolis");
  assert.match(dro, /<b>2<\/b><span>Yeni gerçek hesap, 30 gün/);
  assert.match(dro, /Test: <b>2<\/b><\/span><span>Mağaza inceleme: <b>ölçülmüyor<\/b>/);
  assert.doesNotMatch(dro, /Apple indirme/, "Dropolis is on Google Play only");
  assert.match(dro, /<b>11<\/b><span>Google Play edinme, 7 gün/);
  for (const [n, key] of [["Hauling Empire", "HE_REAL_URL ve HE_REAL_KEY"], ["Poleris", "POLERIS_REAL_URL ve POLERIS_REAL_KEY"], ["Dovelet", "DOVELET_REAL_URL ve DOVELET_REAL_KEY"]]) {
    const s = section(html, n);
    assert.match(s, /bağlanmadı\./, n);
    assert.ok(s.includes(key), n);
  }
});

test("one app per product group; another app's endpoint with its key, bad values never reach the page, failures do not break it", async () => {
  const w = world({ HE_REAL_URL: "https://he.example/functions/v1/store-stats?feed=real", HE_REAL_KEY: "he-key" });
  let api = fakeFetch((s) => (s.u.startsWith("https://he.example/") ? { status: 200, body: { as_of: "2026-12-11T10:00:00Z", new_real_7d: 40, new_real_30d: "<script>alert(1)</script>", active2_7d: 21, active2_30d: 70, extra: { payers_30d: 3, "<b>": 1 }, excluded: { test: 9, review: 0, internal: 2, unreleased: 0 } } } : { status: 500, body: {} }));
  let html;
  try { html = await (await w.go("/admin/gercek-kullanicilar?p=haulingempire")).text(); } finally { api.restore(); }
  assert.equal(api.seen.length, 1);
  assert.equal(api.seen[0].auth, "Bearer he-key");
  assert.match(html, /class="grp on" aria-current="true"><b>Hauling Empire/);
  assert.match(html, /href="\/admin\/gercek-kullanicilar\?p=haulingempire" class="tab on" aria-current="page">Gerçek kullanıcılar/);
  assert.doesNotMatch(html, /alert\(1\)|<b><\/b>/);
  assert.match(html, /<b>40<\/b><span>Yeni gerçek hesap, 7 gün/);
  assert.match(html, /veri yok<\/span><\/b><span>Yeni gerçek hesap, 30 gün/);
  assert.match(html, /Test: <b>9<\/b>/);
  assert.doesNotMatch(html, /aria-label="PromoVote"/, "only the chosen app");

  api = fakeFetch(() => ({ status: 500, body: {} }));
  try {
    const r = await w.go("/admin/gercek-kullanicilar?p=haulingempire&x=1");
    assert.equal(r.status, 200);
    assert.match(await r.text(), /Uç hata verdi \(kod 500\)/);
    const pv = await (await w.go("/admin/gercek-kullanicilar?p=promovote")).text();
    assert.match(pv, /Veri şu an alınamıyor|Uç hata verdi/);
  } finally { api.restore(); }
  api = fakeFetch(() => ({ status: 200, body: "null" }));
  try { const r = await w.go("/admin/app-store?p=promovote"); assert.equal(r.status, 200); assert.match(await r.text(), /Cevap sözleşmeye uymuyor/); } finally { api.restore(); }
  api = fakeFetch(() => ({ status: 503, body: { error: { code: "not_ready" } } }));
  try { assert.match(await (await w.go("/admin/gercek-kullanicilar?p=promovote")).text(), /migration 0043/); } finally { api.restore(); }
  const bad = world({ HE_REAL_URL: "http://plain.example/x", HE_REAL_KEY: "k" });
  api = fakeFetch(() => ({ status: 200, body: {} }));
  try { assert.match(await (await bad.go("/admin/gercek-kullanicilar?p=haulingempire")).text(), /geçerli bir https adresi değil/); assert.equal(api.seen.length, 0, "no key sent over plain http"); } finally { api.restore(); }
});

test("store pages open with real users, then the store report labeled as installs", async () => {
  const w = world();
  const api = fakeFetch(() => ({ status: 200, body: PV }));
  try {
    for (const [path, name] of [["/admin/google-play?p=dropolis", "Dropolis"], ["/admin/app-store?p=promovote", "PromoVote"]]) {
      const html = await (await w.go(path)).text();
      const real = html.indexOf('<section class="ru-card"'), detail = html.indexOf("Mağaza raporu ayrıntısı");
      assert.ok(real > 0 && detail > real, path);
      assert.ok(html.indexOf("<h1>") < real, `${path}: under the title`);
      assert.match(html, /Sayılmayanlar/, path);
      assert.match(html, /günde mağaza (indirmesi|yüklemesi)/, path);
      assert.ok(html.includes(name), path);
    }
  } finally { api.restore(); }
});
