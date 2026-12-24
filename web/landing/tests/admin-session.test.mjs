// The request limits of the panel, with counters that behave like Cloudflare's (per key, one minute).
import { test } from "node:test"; import assert from "node:assert/strict";
import { env, cacheClear } from "../yerel/veri.mjs"; import worker from "../src/index.js"; import { COOKIE, HOURS, newSession, sessionOf } from "../src/admin-session.js";
const counter = (max) => { const m = new Map(); return { m, limit: async ({ key }) => { m.set(key, (m.get(key) || 0) + 1); return { success: m.get(key) <= max }; } }; };
function world() {
  cacheClear(); const E = { ...env(), LIMIT: counter(20), LIMIT_ADMIN: counter(120) };
  const go = (path, { pass = E.ADMIN_PASSWORD, cookie, ip = "203.0.113.7", ...i } = {}) => worker.fetch(new Request("https://promovote.com" + path, { redirect: "manual", ...i, headers: { Accept: "text/html", "CF-Connecting-IP": ip, ...(pass ? { Authorization: "Basic " + btoa("a:" + pass) } : {}), ...(cookie ? { Cookie: cookie } : {}), ...i.headers } }), E, { waitUntil() {}, passThroughOnException() {} });
  const signIn = async () => (await go("/admin/diger")).headers.get("Set-Cookie").split(";")[0];
  return { E, go, signIn };
}
test("a signed in owner opens 60 pages and their data in a minute; the 121st request waits", async () => {
  const w = world(), cookie = await w.signIn(), pages = ["/admin/diger", "/admin/uygulama", "/admin/bekleyen", "/admin"];
  for (let i = 0; i < 60; i++) assert.equal((await w.go(pages[i % 4], { cookie })).status, 200, "page " + i);
  for (let i = 0; i < 60; i++) { const r = await w.go("/admin/office.json", { cookie, headers: { Accept: "*/*" } }); assert.equal(r.status, 200); await r.body?.cancel(); }
  assert.equal((await w.go("/admin/diger", { cookie })).status, 429); assert.equal(w.E.LIMIT.m.get("a:203.0.113.7"), 1, "only the sign in used the strict limit");
});
test("password guesses stop at the 21st, and then the right password is refused too", async () => {
  const w = world(); for (let i = 0; i < 20; i++) { const r = await w.go("/admin", { pass: "guess" + i }); assert.equal(r.status, 401); assert.equal(r.headers.get("Set-Cookie"), null); }
  assert.equal((await w.go("/admin", { pass: "guess20" })).status, 429);
  const right = await w.go("/admin"); assert.equal(right.status, 429, "a right guess looks like a wrong one"); assert.equal(right.headers.get("Set-Cookie"), null);
});
test("made up, changed, old and foreign cookies stay in the strict limit", async () => {
  const w = world(), good = await w.signIn(), other = { ...w.E, ADMIN_PASSWORD: "new password" };
  const bad = [`${COOKIE}=1`, good.slice(0, -1) + (good.endsWith("0") ? "1" : "0"), good.replace(/=(\d{13})/, (_, t) => "=" + (Number(t) - 1)), (await newSession(w.E, Date.now() - HOURS * 36e5 - 1000)).split(";")[0], (await newSession(w.E, Date.now() + 36e5)).split(";")[0], (await newSession(other)).split(";")[0]];
  for (const c of bad) assert.equal(await sessionOf(new Request("https://promovote.com/admin", { headers: { Cookie: c } }), w.E), null, c);
  let last; for (let i = 0; i < 20; i++) last = await w.go("/admin", { cookie: bad[i % bad.length], pass: "x" }); assert.equal(last.status, 429, "20 more after the sign in"); assert.equal(w.E.LIMIT_ADMIN.m.size, 0);
});
test("the cookie alone opens nothing, and it is closed to scripts and other sites", async () => {
  const w = world(), cookie = await w.signIn(); assert.equal((await w.go("/admin", { cookie, pass: null })).status, 401); assert.equal((await w.go("/admin", { cookie, pass: "wrong" })).status, 401);
  const c = await newSession(w.E); for (const k of ["HttpOnly", "Secure", "SameSite=Lax", "Path=/admin", "Max-Age=43200"]) assert.ok(c.includes(k), k); assert.doesNotMatch(c, new RegExp(w.E.ADMIN_PASSWORD));
  assert.equal((await w.go("/admin/diger", { cookie })).headers.get("Set-Cookie"), null, "not written again");
});
test("without the binding everything stays as before", async () => {
  const w = world(); delete w.E.LIMIT_ADMIN; for (let i = 0; i < 20; i++) assert.equal((await w.go("/admin/diger")).status, 200); assert.equal((await w.go("/admin/diger")).status, 429);
});
