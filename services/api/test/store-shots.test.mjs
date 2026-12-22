// Run: node --test test/store-shots.test.mjs   The local sample data for the 1.2.0 store shots, read through the real API.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import worker from "../src/index.js";
import { d1 } from "./d1-shim.mjs";
const M = new URL("../migrations/", import.meta.url).pathname, SECRET = "k9Q2x7Lp4Zr8Vw1Nc6Ty3Hb5Mj0Gd2Fs", later = "2099-01-01T00:00:00.000Z";
const F = (f) => readFileSync(new URL(`../scripts/test-seeds/magaza-1.2.0-${f}.sql`, import.meta.url), "utf8");
test("store shots: 16 results, 11 right, 69%, points add up to 180 and follow the rules; the ticket date is in January", async () => {
  const DB = d1(readdirSync(M).filter((f) => f.endsWith(".sql")).sort().map((f) => M + f));
  DB.sqlite.exec(`insert into user (id, name, email, emailVerified, createdAt, updatedAt) values ('u', 'u', 'u@x.test', 1, '${later}', '${later}'); insert into session (id, expiresAt, token, createdAt, updatedAt, userId) values ('s', '${later}', 'tok', '${later}', '${later}', 'u');
    insert into account_private (user_id, account_type, birth_year, age_confirmed_at, language, terms_accepted_at, terms_version) values ('u', 'scout', 1990, '2026-12-01', 'en', '2026-12-01', 'x');
    insert into profiles (id, owner_user_id, type, handle, display_name, created_at) values ('p', 'u', 'scout', 'novapine', 'Nova Pine', '2026-12-20T00:00:00.000Z')`);
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode("tok")))));
  const call = async (method, path, body) => (await worker.fetch(new Request("https://api.test" + path, { method, headers: { cookie: `__Secure-better-auth.session_token=${encodeURIComponent("tok." + sig)}`, "content-type": "application/json" }, body: body && JSON.stringify(body) }), { DB, BETTER_AUTH_SECRET: SECRET, API_URL: "https://api.test", CHAINS_ON: "1" }, { waitUntil() {}, passThroughOnException() {} })).json();
  DB.sqlite.exec(F("bilet"));
  const id = DB.sqlite.prepare("select id from promos where slug = 'dropolis-parcel-to-mars'").get().id;
  const t = await call("POST", "/v1/calls", { promoId: id, choice: "will_blow_up" }); assert.equal(t.call.resolvesAt, "2027-01-27T14:41:00.000Z");
  for (let i = 0; i < 2; i++) { // twice: it cleans up after itself
    DB.sqlite.exec(F("profil")); const s = await call("GET", "/v1/me/scout");
    assert.deepEqual([s.score, s.level, s.nextLevelAt, s.resolved, s.right, s.calledIt, s.accuracy, s.open.length, s.results.length, s.streak.weeks, s.streak.freezes], [180, 3, 225, 16, 11, 2, 69, 4, 16, 3, 0]);
    assert.equal(s.results.reduce((n, r) => n + r.points, 0), 180);
    for (const r of s.results) assert.ok(r.outcome === "correct" ? [10, 20, 30].includes(r.points) : r.points === 0);
    assert.deepEqual(s.results.slice(0, 3).map((r) => [r.promo.creator.handle, r.points]), [["dropolis", 30], ["dovelet", 20], ["nicheable", 0]]);
    assert.equal(s.results.filter((r) => r.points === 30 && r.choice === "will_blow_up").length, s.calledIt);
  }
});
