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
  assert.match(html, /<script src="\/admin-feedback\.js\?v=1" defer><\/script>/);
  for (const n of ["PromoVote", "Hauling Empire", "Poleris", "Dovelet", "Dropolis"]) assert.match(html, new RegExp(`>${n}`), n);
  assert.equal((html.match(/\(bağlanmadı\)/g) || []).length, 4, "only PromoVote is connected");
  assert.match(r.headers.get("Cache-Control"), /no-store/);
});

test("other products show bağlanmadı and never call the API", async () => {
  const api = fakeApi();
  try {
    for (const p of ["haulingempire", "poleris", "lovelet", "dropolis"]) {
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
