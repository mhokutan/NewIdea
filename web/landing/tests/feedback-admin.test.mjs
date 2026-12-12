// Run: node --test tests/feedback-admin.test.mjs
// Geri bildirim admin page: admin login, product switcher, JSON proxy to the API with the admin token, same origin
// writes only, and no user text in the page HTML (the browser script draws it with textContent).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../src/index.js";

globalThis.HTMLRewriter = class { on() { return this; } transform(r) { return r; } };
const assets = { fetch: async (req) => new Response("asset:" + new URL(req.url).pathname, { headers: { "Content-Type": "text/html" } }) };
const ENV = { ASSETS: assets, ADMIN_PASSWORD: "pw-test-123", ADMIN_API_TOKEN: "tok" };
const AUTH = { Authorization: "Basic " + btoa("admin:pw-test-123") };
const go = (path, init = {}, env = ENV) => worker.fetch(new Request("https://promovote.com" + path, { ...init, headers: { ...AUTH, ...(init.headers || {}) } }), env, { waitUntil() {}, passThroughOnException() {} });

function fakeApi(answer = () => ({ status: 200, body: { ok: true } })) {
  const real = globalThis.fetch, seen = [];
  globalThis.fetch = async (u, init) => {
    const s = { u: String(u), method: init?.method, token: init?.headers?.["X-Admin-Token"], body: init?.body ? JSON.parse(init.body) : null };
    seen.push(s);
    const a = answer(s);
    return new Response(JSON.stringify(a.body), { status: a.status, headers: { "Content-Type": "application/json" } });
  };
  return { seen, restore: () => { globalThis.fetch = real; } };
}
const ID = "11111111-2222-3333-4444-555555555555";

test("needs the admin login; nav has the page in Durum and in PromoVote", async () => {
  const anon = await worker.fetch(new Request("https://promovote.com/admin/geri-bildirim"), ENV, { waitUntil() {}, passThroughOnException() {} });
  assert.equal(anon.status, 401);
  const r = await go("/admin/geri-bildirim?p=promovote");
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /class="grp on" aria-current="true"><b>PromoVote/, "PromoVote group lit");
  assert.match(html, /href="\/admin\/geri-bildirim\?p=promovote" class="tab on" aria-current="page">Geri bildirim/, "lit inside the PromoVote group");
  const durum = await (await go("/admin/geri-bildirim")).text();
  assert.match(durum, /class="grp on" aria-current="true"><b>Durum/, "without ?p the Durum group is lit");
  assert.match(durum, /href="\/admin\/geri-bildirim" class="tab on" aria-current="page">Geri bildirim/, "Durum group entry");
  assert.match(html, /<script src="\/admin-feedback\.js\?v=2" defer><\/script>/);
  for (const n of ["PromoVote", "Hauling Empire", "Poleris", "Dovelet", "Dropolis"]) assert.match(html, new RegExp(`>${n}`), n);
  assert.equal((html.match(/\(bağlanmadı\)/g) || []).length, 3, "PromoVote and Dropolis are connected");
  assert.match(r.headers.get("Cache-Control"), /no-store/);
});

test("other products show bağlanmadı and never call the API", async () => {
  const api = fakeApi();
  try {
    for (const p of ["haulingempire", "poleris", "lovelet"]) {
      const html = await (await go(`/admin/geri-bildirim?p=${p}`)).text();
      assert.match(html, /bağlanmadı\.<\/b>/, p);
      assert.doesNotMatch(html, /admin-feedback\.js/, p);
    }
    assert.equal(api.seen.length, 0);
  } finally { api.restore(); }
});

test("the list JSON goes to the API with the admin token and clean filters; user text never in the page HTML", async () => {
  const api = fakeApi(() => ({ status: 200, body: { ready: true, items: [{ id: ID, text: "<img src=x onerror=alert(1)>" }], total: 1, page: 1, pages: 1, counts: { new: 1 } } }));
  try {
    const r = await go("/admin/geri-bildirim.json?status=new&category=bug&page=2");
    assert.equal(r.status, 200);
    const d = await r.json();
    assert.equal(d.items[0].text, "<img src=x onerror=alert(1)>", "raw JSON; the browser script uses textContent");
    assert.equal(api.seen[0].token, "tok");
    assert.match(api.seen[0].u, /\/v1\/admin\/feedback\?status=new&category=bug&page=2$/);
    await go("/admin/geri-bildirim.json?status=drop%20table&category=x&page=-5");
    assert.match(api.seen[1].u, /\/v1\/admin\/feedback\?page=1$/, "unknown filters are dropped");
    const page = await (await go("/admin/geri-bildirim?p=promovote&status=%22%3E%3Cscript%3E")).text();
    assert.doesNotMatch(page, /<script>/);
  } finally { api.restore(); }
  const src = readFileSync(new URL("../public/admin-feedback.js", import.meta.url), "utf8");
  assert.doesNotMatch(src, /innerHTML|insertAdjacentHTML|outerHTML|document\.write/);
  assert.match(src, /el\("p", \{ class: "fb-text", text: x\.text \}\)/);
});

test("reply and status: same origin JSON only, checked, then passed to the API", async () => {
  const api = fakeApi((s) => (s.u.endsWith("/status") && s.body?.status === "answered" ? { status: 409, body: { error: { code: "no_reply" } } } : { status: 200, body: { ok: true } }));
  const post = (path, body, headers = {}) => go(path, { method: "POST", body: JSON.stringify(body), headers: { Origin: "https://promovote.com", "Content-Type": "application/json", ...headers } });
  try {
    assert.equal((await post(`/admin/geri-bildirim/${ID}/reply`, { reply: "Thanks" }, { Origin: "https://evil.example" })).status, 403);
    assert.equal((await post(`/admin/geri-bildirim/${ID}/reply`, { reply: "Thanks" }, { "Content-Type": "text/plain" })).status, 415);
    assert.equal((await post("/admin/geri-bildirim/not-an-id/reply", { reply: "Thanks" })).status, 404);
    assert.equal((await post(`/admin/geri-bildirim/${ID}/reply`, { reply: "  " })).status, 400);
    assert.equal((await post(`/admin/geri-bildirim/${ID}/reply`, { reply: "x".repeat(2001) })).status, 400);
    assert.equal((await post(`/admin/geri-bildirim/${ID}/status`, { status: "deleted" })).status, 400);
    assert.equal(api.seen.length, 0, "nothing reached the API so far");
    const ok = await post(`/admin/geri-bildirim/${ID}/reply`, { reply: " Fixed in 1.1.1 " });
    assert.equal(ok.status, 200);
    assert.deepEqual([api.seen[0].method, api.seen[0].token, api.seen[0].body], ["POST", "tok", { reply: "Fixed in 1.1.1" }]);
    assert.match(api.seen[0].u, new RegExp(`/v1/admin/feedback/${ID}/reply$`));
    assert.equal((await post(`/admin/geri-bildirim/${ID}/status`, { status: "closed" })).status, 200);
    assert.equal((await post(`/admin/geri-bildirim/${ID}/status`, { status: "answered" })).status, 409, "API answer code is kept");
    assert.equal((await go(`/admin/geri-bildirim/${ID}/reply`)).status, 405);
  } finally { api.restore(); }
});

test("without the admin token the JSON says no_key", async () => {
  const r = await go("/admin/geri-bildirim.json", {}, { ASSETS: assets, ADMIN_PASSWORD: "pw-test-123" });
  assert.equal(r.status, 502);
  assert.equal((await r.json()).error, "no_key");
});

// ---------- Dropolis (dropolis-api through the service binding DROPOLIS, Authorization: Bearer ADMIN_API_TOKEN) ----------
const DID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", TID = "99999999-8888-7777-6666-555555555555";
function fakeDropolis(answer = () => ({ status: 200, body: { ok: true } })) {
  const seen = [];
  const binding = {
    fetch: async (req) => {
      const s = { u: req.url, method: req.method, auth: req.headers.get("Authorization"), body: req.method === "POST" ? JSON.parse(await req.text() || "null") : null };
      seen.push(s);
      const a = answer(s);
      if (a.throw) throw new Error("down");
      return new Response(typeof a.body === "string" ? a.body : JSON.stringify(a.body), { status: a.status, headers: { "Content-Type": "application/json" } });
    },
  };
  return { seen, env: { ...ENV, DROPOLIS: binding } };
}
const ROW = { id: DID, user_id: "player-secret-id", category: "bug", text: "<b>Truck</b> stuck on Mars", app_version: "1.1.0", platform: "android", lang: "tr",
  mission: 12, diag: { os: "Android 15", device: "Pixel 8", level: 7 }, created_at: "2026-12-10T15:00:00.000Z", status: "new",
  reply: null, reply_lang: null, replied_at: null, reply_seen_at: null, reply_by: null, is_test: 0 };

test("dropolis: page is connected, lit in the Dropolis group, with its own status list", async () => {
  const html = await (await go("/admin/geri-bildirim?p=dropolis")).text();
  assert.match(html, /class="grp on" aria-current="true"><b>Dropolis/);
  assert.match(html, /href="\/admin\/geri-bildirim\?p=dropolis" class="tab on" aria-current="page">Geri bildirim/);
  assert.match(html, /data-product="dropolis"/);
  assert.match(html, /<input type="hidden" name="p" value="dropolis">/);
  assert.doesNotMatch(html, /value="read"/, "dropolis-api has no read status");
  assert.match(html, /admin-feedback\.js\?v=2/);
});

test("dropolis: list goes through the binding with the Bearer token, mapped, tests hidden, no user_id", async () => {
  const d = fakeDropolis(() => ({ status: 200, body: { items: [ROW, { ...ROW, id: TID, is_test: 1 }], counts: { new: 2, answered: 0 } } }));
  const real = globalThis.fetch; let publicCalls = 0; globalThis.fetch = async () => { publicCalls++; return new Response("{}"); };
  try {
    const r = await go("/admin/geri-bildirim.json?p=dropolis&status=read&category=bug&page=3", {}, d.env);
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(d.seen[0].auth, "Bearer tok");
    assert.equal(d.seen[0].method, "GET");
    assert.equal(d.seen[0].u, "https://dropolis-api.promovote.com/v1/admin/feedback?category=bug&limit=200", "read is not a Dropolis status, dropped");
    assert.equal(publicCalls, 0, "never the public internet");
    assert.equal(j.ready, true);
    assert.equal(j.items.length, 1);
    assert.equal(j.hiddenTest, 1);
    assert.deepEqual([j.page, j.pages, j.total], [1, 1, 1]);
    const x = j.items[0];
    assert.deepEqual({ id: x.id, category: x.category, text: x.text, appVersion: x.appVersion, platform: x.platform, osVersion: x.osVersion, deviceModel: x.deviceModel, lang: x.lang, mission: x.mission, level: x.level, status: x.status, createdAt: x.createdAt },
      { id: DID, category: "bug", text: "<b>Truck</b> stuck on Mars", appVersion: "1.1.0", platform: "android", osVersion: "Android 15", deviceModel: "Pixel 8", lang: "tr", mission: 12, level: 7, status: "new", createdAt: "2026-12-10T15:00:00.000Z" });
    assert.ok(!JSON.stringify(j).includes("player-secret-id"), "player id never reaches the browser");
    assert.deepEqual(j.counts, { new: 2, answered: 0, closed: 0 });
  } finally { globalThis.fetch = real; }
});

test("dropolis: not live yet (404, 401, 500, down, no binding) is a calm ready:false, not an error", async () => {
  for (const a of [{ status: 404, body: { error: { code: "not_found" } } }, { status: 401, body: { error: { code: "unauthorized" } } }, { status: 500, body: "Internal error" }, { throw: true }]) {
    const d = fakeDropolis(() => a);
    const r = await go("/admin/geri-bildirim.json?p=dropolis", {}, d.env);
    assert.equal(r.status, 200, JSON.stringify(a));
    const j = await r.json();
    assert.deepEqual([j.ok, j.ready], [true, false], JSON.stringify(a));
  }
  const nb = await (await go("/admin/geri-bildirim.json?p=dropolis")).json();
  assert.deepEqual([nb.ok, nb.ready, nb.why], [true, false, "no_binding"]);
  const src = readFileSync(new URL("../public/admin-feedback.js", import.meta.url), "utf8");
  assert.match(src, /Dropolis sunucusu henüz yayında değil\./);
});

test("dropolis: reply and close are same origin JSON, checked, then sent with the Bearer token", async () => {
  const d = fakeDropolis((s) => (s.u.includes(TID) ? { status: 404, body: { error: { code: "not_found" } } } : { status: 200, body: { ok: true } }));
  const post = (path, body, headers = {}, env = d.env) => go(path, { method: "POST", body: JSON.stringify(body), headers: { Origin: "https://promovote.com", "Content-Type": "application/json", ...headers } }, env);
  assert.equal((await post(`/admin/geri-bildirim/dropolis/${DID}/reply`, { reply: "Hi" }, { Origin: "https://evil.example" })).status, 403);
  assert.equal((await post(`/admin/geri-bildirim/dropolis/${DID}/close`, {}, { Origin: "https://evil.example" })).status, 403);
  assert.equal((await post(`/admin/geri-bildirim/dropolis/${DID}/reply`, { reply: "Hi" }, { "Content-Type": "text/plain" })).status, 415);
  assert.equal((await post("/admin/geri-bildirim/dropolis/nope/reply", { reply: "Hi" })).status, 404);
  assert.equal((await post(`/admin/geri-bildirim/dropolis/${DID}/reply`, { reply: " " })).status, 400);
  assert.equal((await post(`/admin/geri-bildirim/dropolis/${DID}/reply`, { reply: "x".repeat(2001) })).status, 400);
  assert.equal((await go(`/admin/geri-bildirim/dropolis/${DID}/close`, {}, d.env)).status, 405);
  assert.equal(d.seen.length, 0, "nothing reached dropolis-api so far");
  assert.equal((await post(`/admin/geri-bildirim/dropolis/${DID}/reply`, { reply: " Fixed in 1.1.1 ", replyLang: "tr" })).status, 200);
  assert.deepEqual([d.seen[0].u, d.seen[0].method, d.seen[0].auth, d.seen[0].body],
    [`https://dropolis-api.promovote.com/v1/admin/feedback/${DID}/reply`, "POST", "Bearer tok", { reply: "Fixed in 1.1.1", replyBy: "founder", replyLang: "tr" }]);
  await post(`/admin/geri-bildirim/dropolis/${DID}/reply`, { reply: "ok", replyLang: "<script>" });
  assert.equal(d.seen[1].body.replyLang, undefined, "odd language codes are dropped");
  assert.equal((await post(`/admin/geri-bildirim/dropolis/${DID}/close`, {})).status, 200);
  assert.equal(d.seen[2].u, `https://dropolis-api.promovote.com/v1/admin/feedback/${DID}/close`);
  assert.equal((await post(`/admin/geri-bildirim/dropolis/${TID}/close`, {})).status, 404, "missing message");
  const down = fakeDropolis(() => ({ status: 401, body: { error: { code: "unauthorized" } } }));
  const r = await post(`/admin/geri-bildirim/dropolis/${DID}/reply`, { reply: "Hi" }, {}, down.env);
  assert.equal(r.status, 503);
  assert.equal((await r.json()).error, "not_live");
});
