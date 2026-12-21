// Unit tests for the Dropolis in-app purchase module (src/purchases.js). Run from the repo root:
//   node --test services/dropolis/test/purchases.test.mjs
// Covers: Google Play receipt check (valid, test purchase, sandbox policy, store down, invalid answers), the ledger
// (one grant per transaction, owned by one player, one time items, concurrent calls), request validation, the purchase
// list, account deletion (anonymous totals and tombstones), and the Apple StoreKit 2 JWS chain check with a fake
// Apple like certificate chain made with openssl at runtime. Everything runs in memory: a small fake D1 over
// node:sqlite, a stubbed fetch (no real Apple or Google server is ever called), and keys generated at test time.
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  verifyPurchase, listPurchases, purchaseDeleteStatements, resetGoogleTokenCache, verifyAppleJWS, retryAcknowledgements,
  BUNDLE_ID, PRODUCTS,
} from "../src/purchases.js";

const SERVICE = resolve(import.meta.dirname, "..");

// ---------- fake D1 over node:sqlite ----------
const norm = (args) => args.map((a) => (a === undefined ? null : a));

class Stmt {
  constructor(raw, sql, args = []) { this.raw = raw; this.sql = sql; this.args = args; }
  bind(...args) { return new Stmt(this.raw, this.sql, norm(args)); }
  _exec() {
    const st = this.raw.prepare(this.sql);
    if (/^\s*select/i.test(this.sql)) {
      return { results: st.all(...this.args), meta: { changes: 0 } };
    }
    const r = st.run(...this.args);
    return { results: [], meta: { changes: Number(r.changes) } };
  }
  async first() { return this.raw.prepare(this.sql).get(...this.args) ?? null; }
  async all() { return { results: this.raw.prepare(this.sql).all(...this.args) }; }
  async run() { return this._exec(); }
}

class FakeD1 {
  constructor() {
    this.raw = new DatabaseSync(":memory:");
    this.raw.exec("PRAGMA foreign_keys = ON");
    const dir = join(SERVICE, "migrations");
    for (const f of readdirSync(dir).filter((n) => /^000[1-9].*\.sql$/.test(n)).sort()) {
      this.raw.exec(readFileSync(join(dir, f), "utf8"));
    }
  }
  prepare(sql) { return new Stmt(this.raw, sql); }
  async batch(stmts) {
    this.raw.exec("BEGIN");
    try {
      const out = stmts.map((s) => s._exec());
      this.raw.exec("COMMIT");
      return out;
    } catch (e) {
      this.raw.exec("ROLLBACK");
      throw e;
    }
  }
}

// ---------- helpers ----------
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
const readBody = async (req) => {
  const text = await req.text();
  return text ? JSON.parse(text) : {}; // throws on bad JSON, like index.js
};
const post = (body) => new Request("https://api.test/v1/purchases/verify", {
  method: "POST", body: typeof body === "string" ? body : JSON.stringify(body),
});

let userSeq = 0;
function makeUser(db, { isTest = 0 } = {}) {
  const id = `u${++userSeq}`;
  const now = new Date().toISOString();
  db.raw.prepare("insert into users (id, device_id, name, avatar, country, created_at, last_seen, is_test) values (?,?,?,?,?,?,?,?)")
    .run(id, `dev${userSeq}`, `Player ${userSeq}`, "a1", "US", now, now, isTest);
  return db.raw.prepare("select * from users where id = ?").get(id);
}

// Calls verifyPurchase and returns { status, body }.
async function verify(env, me, body, extra = {}) {
  const res = await verifyPurchase(post(body), env, me, { json, readBody, ...extra });
  return { status: res.status, body: await res.json() };
}
async function list(env, me) {
  const res = await listPurchases(env, me, { json });
  return { status: res.status, body: await res.json() };
}
const rows = (db, sql = "select * from purchases", ...a) => db.raw.prepare(sql).all(...a);

// Fetch stub: every test sets a handler; any call without one fails loudly (never reaches a real server).
const realFetch = globalThis.fetch;
let calls;
// The server reads Google's purchases.productsv2 first (seventh audit A7-1). Unless a test passes { v2 }, v2 answers
// 404 (it does not know the token) and the legacy purchases.products answer below decides, as before.
function stubFetch(handler, { v2 } = {}) {
  calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    if (String(url).includes("/productsv2/")) return v2 ? v2(String(url), init) : new Response("{}", { status: 404 });
    return handler(String(url), init);
  };
}
const TOKEN_URI = "https://oauth2.googleapis.com/token";
const playUrl = (product, token) =>
  `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.promovote.dropolis/purchases/products/${product}/tokens/${encodeURIComponent(token)}`;
const playCalls = () => calls.filter((c) => c.url.includes("androidpublisher") && !c.url.includes("/productsv2/"));
const v2Calls = () => calls.filter((c) => c.url.includes("/productsv2/"));

// Handler: token endpoint works, the Play API answers with `purchase` (an object) or a custom Response function.
function googleHandler(purchase, { status = 200 } = {}) {
  return (url) => {
    if (url === TOKEN_URI) return json({ access_token: "fake-access-token", expires_in: 3600 });
    if (url.includes("androidpublisher")) {
      if (typeof purchase === "function") return purchase(url);
      if (url.endsWith(":acknowledge")) return new Response(null, { status: 204 });
      // Google names the bought product in its answer; a test can override it (or remove it with productId: undefined).
      return json(status === 200 && !("productId" in purchase) ? { ...purchase, productId: productOfUrl(url) } : purchase, status);
    }
    throw new Error(`unexpected fetch ${url}`);
  };
}
const productOfUrl = (url) => decodeURIComponent(url.split("/products/")[1].split("/")[0]);
const goodPurchase = (over = {}) => ({ purchaseState: 0, orderId: "GPA.1234-5678", ...over });

let SA_JSON;
before(() => {
  // Real RSA key made at runtime, never stored.
  const { privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  SA_JSON = JSON.stringify({
    client_email: "test-sa@example.iam.gserviceaccount.com",
    private_key: privateKey.export({ type: "pkcs8", format: "pem" }),
    token_uri: TOKEN_URI,
  });
});

let db, env;
beforeEach(() => {
  db = new FakeD1();
  env = { DB: db, GOOGLE_PLAY_SERVICE_ACCOUNT: SA_JSON };
  resetGoogleTokenCache();
  stubFetch(() => { throw new Error("fetch not expected"); });
});
afterEach(() => { globalThis.fetch = realFetch; });

const android = (over = {}) => ({
  platform: "android", productId: "dropolis.gems_m", transactionId: "GPA.1234-5678", purchaseToken: "tok-1", ...over,
});

// ---------- Google Play ----------
test("android: valid purchase grants gems and writes the ledger", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const me = makeUser(db);
  const r = await verify(env, me, android());
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, {
    ok: true, transactionId: "GPA.1234-5678", productId: "dropolis.gems_m", again: false,
    grant: { gems: 450, skin: null, cityCard: false }, sandbox: false,
    accountGems: 450, gemsGrantedNow: true, gemsAlreadyGranted: false, restored: false,
  });
  const all = rows(db);
  assert.equal(all.length, 1);
  assert.equal(all[0].transaction_id, "tok-1"); // keyed on the purchase token
  assert.equal(all[0].client_transaction_id, "GPA.1234-5678");
  assert.equal(all[0].order_id, "GPA.1234-5678");
  assert.equal(all[0].user_id, me.id);
  assert.equal(all[0].gems, 450);
  assert.equal(all[0].sandbox, 0);
  assert.equal(all[0].price_usd, 4.99); // catalog list price (owner approved 2026-11-21)
  // The Play API was called with the Bearer token from the token endpoint.
  const pc = playCalls();
  assert.equal(pc.length, 2, "get, then the server acknowledges the gem pack too (sixth audit M1)");
  assert.equal(pc[0].url, playUrl("dropolis.gems_m", "tok-1"));
  assert.equal(pc[1].url, playUrl("dropolis.gems_m", "tok-1") + ":acknowledge");
  assert.equal(pc[0].init.headers.Authorization, "Bearer fake-access-token");
  const tokenCall = calls.find((c) => c.url === TOKEN_URI);
  assert.equal(tokenCall.init.method, "POST");
  assert.match(tokenCall.init.body, /grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=/);
});

test("android: purchase token accepted as transactionId when Google gives no order id", async () => {
  stubFetch(googleHandler({ purchaseState: 0 }));
  const me = makeUser(db);
  const r = await verify(env, me, android({ transactionId: "tok-1" }));
  assert.equal(r.status, 200);
  assert.equal(r.body.transactionId, "tok-1");
  assert.equal(rows(db)[0].order_id, null);
});

test("android: test purchase is sandbox, price 0", async () => {
  stubFetch(googleHandler(goodPurchase({ purchaseType: 0 })));
  const me = makeUser(db);
  const r = await verify(env, me, android());
  assert.equal(r.status, 200);
  assert.equal(r.body.sandbox, true);
  const row = rows(db)[0];
  assert.equal(row.sandbox, 1);
  assert.equal(row.price_usd, 0);
});

test("android: IAP_SANDBOX=testers blocks sandbox for normal players, allows is_test players", async () => {
  stubFetch(googleHandler(goodPurchase({ purchaseType: 0 })));
  env.IAP_SANDBOX = "testers";
  const normal = makeUser(db);
  const r1 = await verify(env, normal, android());
  assert.equal(r1.status, 402);
  assert.deepEqual(r1.body, { error: "not_valid", reason: "sandbox_not_allowed" });
  assert.equal(rows(db).length, 0);
  const tester = makeUser(db, { isTest: 1 });
  const r2 = await verify(env, tester, android());
  assert.equal(r2.status, 200);
  assert.equal(r2.body.sandbox, true);
  assert.equal(rows(db).length, 1);
});

test("android: a used token on a second account answers 409 owned_by_other", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const a = makeUser(db), b = makeUser(db);
  assert.equal((await verify(env, a, android())).status, 200);
  const r = await verify(env, b, android());
  assert.equal(r.status, 409);
  assert.deepEqual(r.body, { error: "owned_by_other" });
  assert.equal(rows(db).length, 1);
  assert.equal(rows(db)[0].user_id, a.id);
});

test("same transaction twice: again=true, one row, store not called the second time", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const me = makeUser(db);
  const first = await verify(env, me, android());
  const playBefore = playCalls().length;
  const second = await verify(env, me, android());
  assert.equal(second.status, 200);
  assert.equal(first.body.again, false);
  assert.equal(second.body.again, true);
  assert.deepEqual(second.body.grant, first.body.grant);
  assert.equal(rows(db).length, 1);
  assert.equal(playCalls().length, playBefore, "second call must not reach the store");
});

test("ledger answer: same token with another product answers 402 product_id", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const me = makeUser(db);
  await verify(env, me, android());
  const r = await verify(env, me, android({ productId: "dropolis.gems_s" }));
  assert.equal(r.status, 402);
  assert.deepEqual(r.body, { error: "not_valid", reason: "product_id" });
});

test("two concurrent calls make one row and exactly one again=false", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const me = makeUser(db);
  const [a, b] = await Promise.all([verify(env, me, android()), verify(env, me, android())]);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.equal(rows(db).length, 1);
  assert.equal([a, b].filter((x) => x.body.again === false).length, 1);
  assert.equal([a, b].filter((x) => x.body.again === true).length, 1);
});

test("android: network failure answers 503 store_unreachable and writes nothing", async () => {
  stubFetch((url) => {
    if (url === TOKEN_URI) return json({ access_token: "t", expires_in: 3600 });
    throw new TypeError("fetch failed");
  });
  const me = makeUser(db);
  const r = await verify(env, me, android());
  assert.equal(r.status, 503);
  assert.deepEqual(r.body, { error: "store_unreachable" });
  assert.equal(rows(db).length, 0);
});

test("android: Google 500 answers 503", async () => {
  stubFetch(googleHandler({}, { status: 500 }));
  const me = makeUser(db);
  const r = await verify(env, me, android());
  assert.equal(r.status, 503);
  assert.deepEqual(r.body, { error: "store_unreachable" });
  assert.equal(rows(db).length, 0);
});

test("android: token endpoint failure answers 503", async () => {
  stubFetch((url) => (url === TOKEN_URI ? json({ error: "bad" }, 400) : json({}, 200)));
  const r = await verify(env, makeUser(db), android());
  assert.equal(r.status, 503);
  assert.deepEqual(r.body, { error: "store_unreachable" });
});

test("android: Google 404 answers 402 not_valid", async () => {
  stubFetch(googleHandler({}, { status: 404 }));
  const r = await verify(env, makeUser(db), android());
  assert.equal(r.status, 402);
  assert.deepEqual(r.body, { error: "not_valid", reason: "not_found" }); // v2 and legacy both do not know it
  assert.equal(rows(db).length, 0);
});

test("android: purchaseState 1 (canceled) and 2 (pending) answer 402", async () => {
  stubFetch(googleHandler(goodPurchase({ purchaseState: 1 })));
  const r = await verify(env, makeUser(db), android());
  assert.equal(r.status, 402);
  assert.deepEqual(r.body, { error: "not_valid", reason: "not_purchased" });
  stubFetch(googleHandler(goodPurchase({ purchaseState: 2 })));
  const r2 = await verify(env, makeUser(db), android({ purchaseToken: "tok-2" }));
  assert.equal(r2.status, 402);
  assert.deepEqual(r2.body, { error: "not_valid", reason: "pending" });
  assert.equal(rows(db).length, 0);
});

test("android: transactionId that is neither orderId nor token answers 402", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const r = await verify(env, makeUser(db), android({ transactionId: "GPA.9999-0000" }));
  assert.equal(r.status, 402);
  assert.deepEqual(r.body, { error: "not_valid", reason: "transaction_id" });
  assert.equal(rows(db).length, 0);
});

test("android: missing or broken service account answers 503", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const me = makeUser(db);
  for (const val of [undefined, "", "not json", JSON.stringify({ client_email: "x" })]) {
    const e = { DB: db, GOOGLE_PLAY_SERVICE_ACCOUNT: val };
    const r = await verify(e, me, android());
    assert.equal(r.status, 503);
    assert.deepEqual(r.body, { error: "store_unreachable" });
  }
  assert.equal(calls.length, 0);
});

test("android: the access token is cached between calls", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const me = makeUser(db);
  await verify(env, me, android());
  await verify(env, me, android({ purchaseToken: "tok-2", productId: "dropolis.gems_s" }));
  assert.equal(calls.filter((c) => c.url === TOKEN_URI).length, 1);
});

// ---------- request validation ----------
test("bad requests answer 400 bad_request", async () => {
  const me = makeUser(db);
  const cases = {
    "unknown productId": android({ productId: "dropolis.nope" }),
    "__proto__ productId": android({ productId: "__proto__" }),
    "constructor productId": android({ productId: "constructor" }),
    "bad platform": android({ platform: "windows" }),
    "android without purchaseToken": android({ purchaseToken: undefined }),
    "ios without jws and receipt": { platform: "ios", productId: "dropolis.gems_s", transactionId: "1" },
    "missing transactionId": android({ transactionId: undefined }),
    "invalid JSON body": "{not json",
  };
  for (const [name, body] of Object.entries(cases)) {
    const r = await verify(env, me, body);
    assert.equal(r.status, 400, name);
    assert.deepEqual(r.body, { error: "bad_request" }, name);
  }
  assert.equal(calls.length, 0);
  assert.equal(rows(db).length, 0);
});

// A JSON body that is not an object (null, a number, an array) is a bad request, never a 500.
test("non object JSON body answers 400 bad_request", async () => {
  for (const raw of ["null", "123", "[]"]) {
    const r = await verify(env, makeUser(db), raw);
    assert.equal(r.status, 400, raw);
    assert.deepEqual(r.body, { error: "bad_request" }, raw);
  }
});

// ---------- one time items ----------
test("one time item: a second token for starter_pack is stored without gems and answered again", async () => {
  stubFetch((url) => {
    if (url === TOKEN_URI) return json({ access_token: "t", expires_in: 3600 });
    if (url.endsWith(":acknowledge")) return new Response(null, { status: 204 });
    const tok = decodeURIComponent(url.split("/tokens/")[1]);
    return json({ purchaseState: 0, orderId: `GPA.${tok}`, productId: productOfUrl(url) });
  });
  const me = makeUser(db);
  const body = (t) => ({ platform: "android", productId: "dropolis.starter_pack", transactionId: `GPA.${t}`, purchaseToken: t });
  const r1 = await verify(env, me, body("sp-1"));
  assert.equal(r1.status, 200);
  assert.equal(r1.body.again, false);
  assert.deepEqual(r1.body.grant, { gems: 150, skin: "sky", cityCard: false });
  const r2 = await verify(env, me, body("sp-2"));
  assert.equal(r2.status, 200);
  assert.equal(r2.body.again, true);
  // Z3: a 1.1 client reads grant.gems, so it is 0 when this account gets no gems
  assert.deepEqual(r2.body.grant, { ...r1.body.grant, gems: 0 });
  const all = rows(db, "select * from purchases order by id");
  assert.equal(all.length, 2);
  assert.equal(all[0].gems, 150);
  assert.equal(all[0].restored, 0);
  assert.equal(all[1].gems, 0);
  assert.equal(all[1].restored, 1);
  assert.equal(JSON.parse(all[0].items).starterPack, true);
});

// ---------- listPurchases ----------
test("listPurchases: items, gemsBought and transaction ids", async () => {
  stubFetch((url) => {
    if (url === TOKEN_URI) return json({ access_token: "t", expires_in: 3600 });
    if (url.endsWith(":acknowledge")) return new Response(null, { status: 204 });
    const tok = decodeURIComponent(url.split("/tokens/")[1]);
    return json({ purchaseState: 0, orderId: `GPA.${tok}`, productId: productOfUrl(url) });
  });
  const me = makeUser(db);
  const other = makeUser(db);
  const buy = (u, product, t) => verify(env, u, { platform: "android", productId: product, transactionId: `GPA.${t}`, purchaseToken: t });
  // Slightly different created_at so the order is stable.
  await buy(me, "dropolis.gems_s", "t1");
  await buy(other, "dropolis.gems_xl", "t-other");
  await buy(me, "dropolis.gems_m", "t2");
  await buy(me, "dropolis.city_card", "t3");
  db.raw.exec("update purchases set created_at = '2026-01-01T00:00:0' || id");
  const r = await list(env, me);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, {
    items: { starterPack: false, cityCard: true },
    gemsBought: 530,
    transactions: ["GPA.t1", "GPA.t2", "GPA.t3"],
    // N4 / L9: only one time items, always without gems (gem packs never come back to another city)
    purchases: [{ transactionId: "GPA.t3", productId: "dropolis.city_card", accountGems: 0 }],
    accountToken: me.id,
  });
  const fresh = makeUser(db);
  const empty = await list(env, fresh);
  assert.deepEqual(empty.body, { items: { starterPack: false, cityCard: false }, gemsBought: 0, transactions: [], purchases: [], accountToken: fresh.id });
});

// ---------- account deletion ----------
test("account deletion keeps anonymous totals and tombstones; a new account restores without gems", async () => {
  stubFetch((url) => {
    if (url === TOKEN_URI) return json({ access_token: "t", expires_in: 3600 });
    if (url.endsWith(":acknowledge")) return new Response(null, { status: 204 });
    const tok = decodeURIComponent(url.split("/tokens/")[1]);
    return json({ purchaseState: 0, orderId: `GPA.${tok}`, productId: productOfUrl(url) });
  });
  const me = makeUser(db);
  const buy = (u, product, t) => verify(env, u, { platform: "android", productId: product, transactionId: `GPA.${t}`, purchaseToken: t });
  await buy(me, "dropolis.gems_s", "d1");
  await buy(me, "dropolis.gems_m", "d2");
  await buy(me, "dropolis.city_card", "d3");

  await db.batch([
    ...await purchaseDeleteStatements(db, me),
    db.prepare("delete from users where id = ?").bind(me.id),
  ]);

  assert.equal(rows(db, "select * from purchases where user_id = ?", me.id).length, 0);
  assert.equal(rows(db, "select * from users where id = ?", me.id).length, 0);
  const tot = rows(db, "select sum(purchases) as n, sum(gems) as g from purchase_deleted_totals")[0];
  assert.equal(tot.n, 3);
  assert.equal(tot.g, 530);
  assert.equal(rows(db, "select * from purchase_deleted_totals where is_test = 1").length, 0);
  const tombs = rows(db, "select * from purchase_tombstones");
  assert.equal(tombs.length, 3);
  // The tombstone is a hash, never the raw token.
  const h = crypto.createHash("sha256").update("dropolis-purchase:android:d2").digest("hex");
  assert.ok(tombs.some((t) => t.tx_hash === h));

  const fresh = makeUser(db);
  const r = await buy(fresh, "dropolis.gems_m", "d2");
  assert.equal(r.status, 200);
  assert.equal(r.body.again, true);
  assert.deepEqual(r.body.grant, { gems: 0, skin: null, cityCard: false });
  const row = rows(db, "select * from purchases where user_id = ?", fresh.id)[0];
  assert.equal(row.gems, 0);
  assert.equal(row.restored, 1);
});

test("account deletion: restored rows are not counted in totals, test accounts are flagged", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const tester = makeUser(db, { isTest: 1 });
  await verify(env, tester, android());
  await db.batch([...await purchaseDeleteStatements(db, tester), db.prepare("delete from users where id = ?").bind(tester.id)]);
  const t = rows(db, "select * from purchase_deleted_totals");
  assert.equal(t.length, 1);
  assert.equal(t[0].is_test, 1);
  assert.equal(t[0].purchases, 1);
  assert.equal(t[0].usd, 4.99); // list price kept; the is_test flag keeps it out of revenue
  // A player with no purchases deletes cleanly.
  const nobody = makeUser(db);
  await db.batch([...await purchaseDeleteStatements(db, nobody), db.prepare("delete from users where id = ?").bind(nobody.id)]);
  assert.equal(rows(db, "select * from purchase_tombstones").length, 1);
});

// ---------- Apple JWS ----------
let tmp, chain;
const b64u = (buf) => Buffer.from(buf).toString("base64url");
const sh = (args, opts) => execFileSync("openssl", args, { cwd: tmp, stdio: ["ignore", "pipe", "pipe"], ...opts });

// Makes a certificate. kind: "ec384" | "ec256". signer null = self signed. ext: extension file text.
function makeCert(name, { curve, cn, signer, ext }) {
  sh(["ecparam", "-name", curve, "-genkey", "-noout", "-out", `${name}.key`]);
  writeFileSync(join(tmp, `${name}.ext`), ext);
  if (!signer) {
    writeFileSync(join(tmp, `${name}.cnf`), `[req]\ndistinguished_name=dn\nprompt=no\nx509_extensions=ext\n[dn]\nCN=${cn}\n[ext]\n${ext}\n`);
    sh(["req", "-x509", "-new", "-key", `${name}.key`, "-sha384", "-days", "3650", "-config", `${name}.cnf`, "-out", `${name}.pem`]);
  } else {
    sh(["req", "-new", "-key", `${name}.key`, "-subj", `/CN=${cn}`, "-out", `${name}.csr`]);
    sh(["x509", "-req", "-in", `${name}.csr`, "-CA", `${signer}.pem`, "-CAkey", `${signer}.key`, "-CAcreateserial",
      "-sha384", "-days", "3000", "-extfile", `${name}.ext`, "-out", `${name}.pem`]);
  }
  const der = sh(["x509", "-in", `${name}.pem`, "-outform", "DER"]);
  return { name, der, b64: der.toString("base64"), key: crypto.createPrivateKey(readFileSync(join(tmp, `${name}.key`))) };
}

const APPLE_LEAF = "1.2.840.113635.100.6.11.1=DER:05:00";
const APPLE_WWDR = "1.2.840.113635.100.6.2.1=DER:05:00";

before(() => {
  tmp = mkdtempSync(join(tmpdir(), "dropolis-iap-"));
  const root = makeCert("root", { curve: "secp384r1", cn: "Test Root CA", ext: "basicConstraints=critical,CA:TRUE" });
  const mid = makeCert("mid", { curve: "secp384r1", cn: "Test Intermediate", signer: "root", ext: `basicConstraints=critical,CA:TRUE\n${APPLE_WWDR}` });
  const leaf = makeCert("leaf", { curve: "prime256v1", cn: "Test Leaf", signer: "mid", ext: `basicConstraints=CA:FALSE\n${APPLE_LEAF}` });
  // Intermediate with the same name but no Apple marker.
  const midPlain = makeCert("midplain", { curve: "secp384r1", cn: "Test Intermediate", signer: "root", ext: "basicConstraints=critical,CA:TRUE" });
  const leafPlain = makeCert("leafplain", { curve: "prime256v1", cn: "Test Leaf", signer: "midplain", ext: `basicConstraints=CA:FALSE\n${APPLE_LEAF}` });
  // Rogue intermediate: same subject name and marker as the real one, different key, so only the signature differs.
  const rogue = makeCert("rogue", { curve: "secp384r1", cn: "Test Intermediate", signer: "root", ext: `basicConstraints=critical,CA:TRUE\n${APPLE_WWDR}` });
  const leafRogue = makeCert("leafrogue", { curve: "prime256v1", cn: "Test Leaf", signer: "rogue", ext: `basicConstraints=CA:FALSE\n${APPLE_LEAF}` });
  chain = {
    root, mid, leaf, midPlain, leafPlain, rogue, leafRogue,
    rootSha: crypto.createHash("sha256").update(root.der).digest("hex"),
  };
});
after(() => { if (tmp) rmSync(tmp, { recursive: true, force: true }); });

const goodTx = (over = {}) => ({
  transactionId: "2000000123", originalTransactionId: "2000000123", bundleId: BUNDLE_ID, productId: "dropolis.gems_l",
  environment: "Production", signedDate: Date.now(), purchaseDate: Date.now(), ...over,
});
// Builds a signed JWS. x5c is [leaf, mid, root] by default; key is the leaf key.
function makeJws(payload, { x5c, key } = {}) {
  x5c = x5c || [chain.leaf.b64, chain.mid.b64, chain.root.b64];
  const head = b64u(JSON.stringify({ alg: "ES256", x5c }));
  const body = b64u(JSON.stringify(payload));
  const sig = crypto.sign("sha256", Buffer.from(`${head}.${body}`), { key: key || chain.leaf.key, dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${b64u(sig)}`;
}
const ios = (jws, over = {}) => ({ platform: "ios", productId: "dropolis.gems_l", transactionId: "2000000123", jws, ...over });
const appleOpts = () => ({ appleOpts: { rootSha256: chain.rootSha } });

test("ios: valid JWS grants gems (and the store is not called)", async () => {
  const me = makeUser(db);
  const r = await verify(env, me, ios(makeJws(goodTx())), appleOpts());
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, {
    ok: true, transactionId: "2000000123", productId: "dropolis.gems_l", again: false,
    grant: { gems: 1000, skin: null, cityCard: false }, sandbox: false,
    accountGems: 1000, gemsGrantedNow: true, gemsAlreadyGranted: false, restored: false,
  });
  const row = rows(db)[0];
  assert.equal(row.platform, "ios");
  assert.equal(row.transaction_id, "2000000123");
  assert.equal(row.original_transaction_id, "2000000123");
  assert.equal(calls.length, 0);
});

test("ios: same JWS from another account answers 409", async () => {
  const jws = makeJws(goodTx());
  await verify(env, makeUser(db), ios(jws), appleOpts());
  const r = await verify(env, makeUser(db), ios(jws), appleOpts());
  assert.equal(r.status, 409);
  assert.deepEqual(r.body, { error: "owned_by_other" });
});

test("ios: a new transaction of the same original purchase for another player answers 409", async () => {
  await verify(env, makeUser(db), ios(makeJws(goodTx())), appleOpts());
  const jws2 = makeJws(goodTx({ transactionId: "2000000999" }));
  const r = await verify(env, makeUser(db), ios(jws2, { transactionId: "2000000999" }), appleOpts());
  assert.equal(r.status, 409);
  assert.deepEqual(r.body, { error: "owned_by_other" });
});

test("ios: default Apple root pin rejects the test chain (jws_root)", async () => {
  const r = await verify(env, makeUser(db), ios(makeJws(goodTx())));
  assert.equal(r.status, 402);
  assert.deepEqual(r.body, { error: "not_valid", reason: "jws_root" });
  assert.equal(rows(db).length, 0);
});

test("ios: tampered payload fails the signature", async () => {
  const jws = makeJws(goodTx());
  const [h, , s] = jws.split(".");
  const forged = `${h}.${b64u(JSON.stringify(goodTx({ productId: "dropolis.gems_xl" })))}.${s}`;
  const r = await verify(env, makeUser(db), ios(forged, { productId: "dropolis.gems_xl" }), appleOpts());
  assert.equal(r.status, 402);
  assert.deepEqual(r.body, { error: "not_valid", reason: "jws_signature" });
});

test("ios: wrong bundleId, product mismatch, revoked, bad environment", async () => {
  const me = makeUser(db);
  const cases = [
    [goodTx({ bundleId: "com.other.app" }), {}, "bundle_id"],
    [goodTx({ productId: "dropolis.gems_s" }), {}, "product_id"], // body says gems_l
    [goodTx({ revocationDate: Date.now() }), {}, "revoked"],
    [goodTx({ environment: "Xcode" }), {}, "environment"],
    [goodTx({ transactionId: "55" }), {}, "transaction_id"],
  ];
  for (const [tx, over, reason] of cases) {
    const r = await verify(env, me, ios(makeJws(tx), over), appleOpts());
    assert.equal(r.status, 402, reason);
    assert.deepEqual(r.body, { error: "not_valid", reason }, reason);
  }
  assert.equal(rows(db).length, 0);
});

test("ios: Sandbox environment is accepted and flagged", async () => {
  const r = await verify(env, makeUser(db), ios(makeJws(goodTx({ environment: "Sandbox" }))), appleOpts());
  assert.equal(r.status, 200);
  assert.equal(r.body.sandbox, true);
  assert.equal(rows(db)[0].sandbox, 1);
  assert.equal(rows(db)[0].price_usd, 0);
});

test("ios: intermediate without the Apple marker fails the chain", async () => {
  const jws = makeJws(goodTx(), { x5c: [chain.leafPlain.b64, chain.midPlain.b64, chain.root.b64], key: chain.leafPlain.key });
  const r = await verify(env, makeUser(db), ios(jws), appleOpts());
  assert.equal(r.status, 402);
  assert.deepEqual(r.body, { error: "not_valid", reason: "jws_chain" });
});

test("ios: leaf signed by an unrelated intermediate key fails the chain", async () => {
  // x5c carries the real intermediate, but the leaf was signed by the rogue one.
  const jws = makeJws(goodTx(), { x5c: [chain.leafRogue.b64, chain.mid.b64, chain.root.b64], key: chain.leafRogue.key });
  const r = await verify(env, makeUser(db), ios(jws), appleOpts());
  assert.equal(r.status, 402);
  assert.deepEqual(r.body, { error: "not_valid", reason: "jws_chain" });
});

test("ios: malformed JWS shapes", async () => {
  const me = makeUser(db);
  for (const [jws, reason] of [["a.b", "jws_shape"], ["a.b.c", "jws_shape"]]) {
    const r = await verify(env, me, ios(jws), appleOpts());
    assert.equal(r.status, 402);
    assert.equal(r.body.reason, reason);
  }
  const noX5c = `${b64u(JSON.stringify({ alg: "ES256" }))}.${b64u("{}")}.sig`;
  const r = await verify(env, me, ios(noX5c), appleOpts());
  assert.equal(r.body.reason, "jws_header");
});

test("verifyAppleJWS called directly returns the payload and rejects an old signedDate window", async () => {
  const tx = goodTx();
  const payload = await verifyAppleJWS(makeJws(tx), { rootSha256: chain.rootSha });
  assert.equal(payload.transactionId, "2000000123");
  assert.equal(payload.productId, "dropolis.gems_l");
  // Signed in the future relative to "now": rejected.
  await assert.rejects(
    verifyAppleJWS(makeJws(goodTx({ signedDate: Date.now() + 3600e3 })), { rootSha256: chain.rootSha }),
    (e) => e.kind === "invalid" && e.reason === "jws_date",
  );
  // Certificates not yet valid at the signed date: rejected.
  await assert.rejects(
    verifyAppleJWS(makeJws(goodTx({ signedDate: Date.now() - 365 * 86400e3 })), { rootSha256: chain.rootSha }),
    (e) => e.kind === "invalid" && e.reason === "jws_cert_expired",
  );
});

test("ios: receipt only path without Apple secrets answers 503", async () => {
  const r = await verify(env, makeUser(db), { platform: "ios", productId: "dropolis.gems_s", transactionId: "2000000555", receipt: "abc" });
  assert.equal(r.status, 503);
  assert.deepEqual(r.body, { error: "store_unreachable" });
  assert.equal(rows(db).length, 0);
  assert.equal(calls.length, 0);
});

// ---------- catalog ----------
test("catalog: grants and list prices match the owner approved table (2026-11-21)", () => {
  const want = {
    "dropolis.starter_pack": [150, 1.99], "dropolis.city_card": [0, 4.99], "dropolis.gems_s": [80, 0.99],
    "dropolis.gems_m": [450, 4.99], "dropolis.gems_l": [1000, 9.99], "dropolis.gems_xl": [2200, 19.99],
  };
  assert.deepEqual(Object.keys(PRODUCTS).sort(), Object.keys(want).sort());
  for (const [id, [gems, usd]] of Object.entries(want)) {
    assert.equal(PRODUCTS[id].gems, gems, id);
    assert.equal(PRODUCTS[id].usd, usd, id);
  }
  assert.equal(PRODUCTS["dropolis.starter_pack"].oneTime, true);
  // Skin keys must match the game's roviSkins catalog: only the Starter Pack has one ("sky").
  for (const [id, p] of Object.entries(PRODUCTS)) assert.equal(p.skin, id === "dropolis.starter_pack" ? "sky" : null, id);
  assert.equal(PRODUCTS["dropolis.city_card"].cityCard, true);
});

// ---------- iOS receipt path (App Store Server API, stubbed) ----------
// The signed transaction Apple returns must pass the same checks as a JWS from the phone: chain, bundle id, product.
const APPLE_PROD = "https://api.storekit.itunes.apple.com/inApps/v1/transactions/";
const APPLE_SANDBOX = "https://api.storekit-sandbox.itunes.apple.com/inApps/v1/transactions/";
function appleEnv() {
  const { privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  return {
    ...env, APPLE_IAP_KEY_ID: "TESTKEYID", APPLE_IAP_ISSUER_ID: "test-issuer",
    APPLE_IAP_PRIVATE_KEY: privateKey.export({ type: "pkcs8", format: "pem" }),
  };
}
const receiptBody = (over = {}) => ({ platform: "ios", productId: "dropolis.gems_l", transactionId: "2000000123", receipt: "base64receipt", ...over });
function appleApi(tx, { prodStatus = 200 } = {}) {
  return (url) => {
    if (url.startsWith(APPLE_PROD)) return prodStatus === 200 ? json({ signedTransactionInfo: makeJws(tx) }) : json({}, prodStatus);
    if (url.startsWith(APPLE_SANDBOX)) return json({ signedTransactionInfo: makeJws(tx) });
    throw new Error(`unexpected fetch ${url}`);
  };
}

test("ios receipt path: valid signed transaction from Apple grants, with a signed ES256 bearer", async () => {
  const e = appleEnv();
  const me = makeUser(db);
  stubFetch(appleApi(goodTx({ appAccountToken: me.id })));
  const r = await verify(e, me, receiptBody(), appleOpts());
  assert.equal(r.status, 200);
  assert.equal(r.body.grant.gems, 1000);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, APPLE_PROD + "2000000123");
  const bearer = calls[0].init.headers.Authorization.replace("Bearer ", "").split(".");
  const head = JSON.parse(Buffer.from(bearer[0], "base64url"));
  const claims = JSON.parse(Buffer.from(bearer[1], "base64url"));
  assert.deepEqual([head.alg, head.kid], ["ES256", "TESTKEYID"]);
  assert.deepEqual([claims.iss, claims.aud, claims.bid], ["test-issuer", "appstoreconnect-v1", BUNDLE_ID]);
});

test("ios receipt path: wrong bundle id or product in Apple's answer answers 402", async () => {
  const e = appleEnv();
  stubFetch(appleApi(goodTx({ bundleId: "com.other.app" })));
  let r = await verify(e, makeUser(db), receiptBody(), appleOpts());
  assert.equal(r.status, 402);
  assert.deepEqual(r.body, { error: "not_valid", reason: "bundle_id" });
  stubFetch(appleApi(goodTx({ productId: "dropolis.gems_s" })));
  r = await verify(e, makeUser(db), receiptBody(), appleOpts());
  assert.equal(r.status, 402);
  assert.deepEqual(r.body, { error: "not_valid", reason: "product_id" });
  assert.equal(rows(db).length, 0);
});

test("ios receipt path: not in production, found in sandbox; not found anywhere answers 402; Apple down answers 503", async () => {
  const e = appleEnv();
  const me = makeUser(db);
  stubFetch(appleApi(goodTx({ environment: "Sandbox", appAccountToken: me.id }), { prodStatus: 404 }));
  let r = await verify(e, me, receiptBody(), appleOpts());
  assert.equal(r.status, 200);
  assert.equal(r.body.sandbox, true);
  stubFetch(() => json({}, 404));
  r = await verify(e, makeUser(db), receiptBody({ transactionId: "2000000777" }), appleOpts());
  assert.equal(r.status, 402);
  stubFetch(() => json({}, 500));
  r = await verify(e, makeUser(db), receiptBody({ transactionId: "2000000778" }), appleOpts());
  assert.equal(r.status, 503);
});

// ---------- account binding (appAccountToken / obfuscatedAccountId) ----------
test("binding: receipt path without appAccountToken answers 402 account_token_required (unless optional)", async () => {
  const e = appleEnv();
  stubFetch(appleApi(goodTx()));
  let r = await verify(e, makeUser(db), receiptBody(), appleOpts());
  assert.equal(r.status, 402);
  assert.deepEqual(r.body, { error: "not_valid", reason: "account_token_required" });
  assert.equal(rows(db).length, 0);
  r = await verify({ ...e, IAP_RECEIPT_TOKEN: "optional" }, makeUser(db), receiptBody(), appleOpts());
  assert.equal(r.status, 200);
});

test("binding: receipt path with another player's appAccountToken answers 409 (guessed transaction id)", async () => {
  const e = appleEnv();
  const victim = makeUser(db), attacker = makeUser(db);
  stubFetch(appleApi(goodTx({ appAccountToken: victim.id })));
  const r = await verify(e, attacker, receiptBody(), appleOpts());
  assert.equal(r.status, 409);
  assert.deepEqual(r.body, { error: "owned_by_other" });
  assert.equal(rows(db).length, 0);
  // The real owner can still claim it afterwards.
  const ok = await verify(e, victim, receiptBody(), appleOpts());
  assert.equal(ok.status, 200);
  assert.equal(ok.body.again, false);
});

test("binding: JWS path checks the token when present (case insensitive), allows it absent", async () => {
  const me = makeUser(db), other = makeUser(db);
  let r = await verify(env, me, ios(makeJws(goodTx({ appAccountToken: me.id.toUpperCase() }))), appleOpts());
  assert.equal(r.status, 200);
  r = await verify(env, me, ios(makeJws(goodTx({ transactionId: "2000000201", originalTransactionId: "2000000201", appAccountToken: other.id })), { transactionId: "2000000201" }), appleOpts());
  assert.equal(r.status, 409);
  r = await verify(env, me, ios(makeJws(goodTx({ transactionId: "2000000202", originalTransactionId: "2000000202" })), { transactionId: "2000000202" }), appleOpts());
  assert.equal(r.status, 200);
});

test("binding: Android obfuscatedExternalAccountId must match the player", async () => {
  const me = makeUser(db), other = makeUser(db);
  stubFetch(googleHandler(goodPurchase({ obfuscatedExternalAccountId: other.id })));
  let r = await verify(env, me, android());
  assert.equal(r.status, 409);
  assert.deepEqual(r.body, { error: "owned_by_other" });
  stubFetch(googleHandler(goodPurchase({ obfuscatedExternalAccountId: me.id })));
  r = await verify(env, me, android());
  assert.equal(r.status, 200);
  assert.equal(r.body.again, false);
});

test("binding: after the first owner deletes the account, a new account restores the item without gems", async () => {
  const first = makeUser(db);
  stubFetch(googleHandler(goodPurchase({ obfuscatedExternalAccountId: first.id })));
  const body = android({ productId: "dropolis.starter_pack", purchaseToken: "sp-del", transactionId: "GPA.1234-5678" });
  assert.equal((await verify(env, first, body)).status, 200);
  await db.batch([...await purchaseDeleteStatements(db, first), db.prepare("delete from users where id = ?").bind(first.id)]);
  const next = makeUser(db);
  const r = await verify(env, next, body);
  assert.equal(r.status, 200);
  assert.equal(r.body.again, true);
  assert.equal(rows(db, "select gems, restored from purchases where user_id = ?", next.id)[0].gems, 0);
});

// ---------- fixes from the security review (2026-11-26) ----------
test("review: malformed JWS (null header or payload, bad signature base64) answers 402, never 503", async () => {
  const me = makeUser(db);
  const nullHead = `${b64u("null")}.${b64u("{}")}.x`;
  const nullBody = `${b64u(JSON.stringify({ alg: "ES256", x5c: [] }))}.${b64u("null")}.x`;
  for (const jws of [nullHead, nullBody]) {
    const r = await verify(env, me, ios(jws), appleOpts());
    assert.equal(r.status, 402, jws);
    assert.equal(r.body.error, "not_valid");
  }
  const good = makeJws(goodTx()).split(".");
  const r = await verify(env, me, ios(`${good[0]}.${good[1]}.%%%`), appleOpts());
  assert.equal(r.status, 402);
  assert.equal(rows(db).length, 0);
});

test("review: a transaction the store already reported as refunded is never granted", async () => {
  db.raw.prepare("insert into purchase_store_refunds (platform, transaction_id, at) values ('ios', '2000000123', ?)").run(new Date().toISOString());
  const r = await verify(env, makeUser(db), ios(makeJws(goodTx())), appleOpts());
  assert.equal(r.status, 402);
  assert.deepEqual(r.body, { error: "not_valid", reason: "refunded" });
  assert.equal(rows(db).length, 0);
});

test("review: Family Sharing gives the item without gems", async () => {
  const tx = goodTx({ productId: "dropolis.starter_pack", inAppOwnershipType: "FAMILY_SHARED" });
  const r = await verify(env, makeUser(db), ios(makeJws(tx), { productId: "dropolis.starter_pack" }), appleOpts());
  assert.equal(r.status, 200);
  assert.equal(r.body.again, true);
  assert.equal(rows(db)[0].gems, 0);
});

test("review: iOS one time item restored with a new id after deletion gets no gems (original id tombstone)", async () => {
  const first = makeUser(db);
  const sp = (id) => ios(makeJws(goodTx({ productId: "dropolis.starter_pack", transactionId: id, originalTransactionId: "2000000500" })), { productId: "dropolis.starter_pack", transactionId: id });
  assert.equal((await verify(env, first, sp("2000000500"), appleOpts())).status, 200);
  await db.batch([...await purchaseDeleteStatements(db, first), db.prepare("delete from users where id = ?").bind(first.id)]);
  assert.equal(rows(db, "select * from purchase_tombstones").length, 2); // transaction id and original id
  const next = makeUser(db);
  const r = await verify(env, next, sp("2000000501"), appleOpts());
  assert.equal(r.status, 200);
  assert.equal(r.body.again, true);
  assert.equal(rows(db, "select gems from purchases where user_id = ?", next.id)[0].gems, 0);
});

// ---------- Dropolis 1.2 (audit 2026-12-16): restores of one time items, exact gem fields ----------
// A reinstall or a new phone is a new guest. Showing the store's own record (Google token checked with Google, Apple's
// signed JWS) restores a one time item without gems; the original row and its gems stay with the first account.
const restoreRows = (sql = "select * from purchase_restores") => rows(db, sql);

test("1.2 restore: Android one time item reaches a new account without gems, the ledger owner is unchanged", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const old = makeUser(db), fresh = makeUser(db);
  const body = android({ productId: "dropolis.starter_pack", purchaseToken: "sp-r1" });
  const first = await verify(env, old, body);
  assert.equal(first.body.gemsGrantedNow, true);
  assert.equal(first.body.accountGems, 150);
  const r = await verify(env, fresh, body);
  assert.equal(r.status, 200);
  assert.equal(r.body.again, true);
  assert.equal(r.body.restored, true);
  assert.equal(r.body.accountGems, 0);
  assert.equal(r.body.gemsGrantedNow, false);
  assert.equal(r.body.gemsAlreadyGranted, false);
  assert.deepEqual(r.body.grant, { gems: 0, skin: "sky", cityCard: false }, "Z3: no gems in grant for a 1.1 client either");
  assert.equal(rows(db).length, 1);
  assert.equal(rows(db)[0].user_id, old.id, "the row and its gems stay with the buyer's first account");
  const [rr] = restoreRows();
  assert.deepEqual([rr.user_id, rr.product_id, rr.purchase_key, rr.times], [fresh.id, "dropolis.starter_pack", "sp-r1", 1]);
  // Both accounts list the item; only the first one counts the gems.
  assert.deepEqual((await list(env, fresh)).body.items, { starterPack: true, cityCard: false });
  assert.equal((await list(env, fresh)).body.gemsBought, 0);
  assert.equal((await list(env, old)).body.gemsBought, 150);
  // A repeat from the new account answers from the ledger, without asking the store, and logs it.
  const playBefore = playCalls().length;
  const again = await verify(env, fresh, body);
  assert.equal(again.status, 200);
  assert.equal(again.body.restored, true);
  assert.equal(playCalls().length, playBefore);
});

test("1.2 restore: iOS City Card by signed JWS, and a new id of the same original purchase", async () => {
  const old = makeUser(db), fresh = makeUser(db), third = makeUser(db);
  const cc = (id) => ios(makeJws(goodTx({ productId: "dropolis.city_card", transactionId: id, originalTransactionId: "2000000300" })), { productId: "dropolis.city_card", transactionId: id });
  assert.equal((await verify(env, old, cc("2000000300"), appleOpts())).status, 200);
  const r = await verify(env, fresh, cc("2000000300"), appleOpts());
  assert.equal(r.status, 200);
  assert.equal(r.body.restored, true);
  const r2 = await verify(env, third, cc("2000000301"), appleOpts());
  assert.equal(r2.status, 200);
  assert.equal(r2.body.restored, true);
  assert.equal(r2.body.accountGems, 0);
  assert.equal(rows(db).length, 1);
  assert.deepEqual(restoreRows("select purchase_key, user_id from purchase_restores order by created_at, user_id").map((x) => x.purchase_key), ["2000000300", "2000000300"]);
  assert.equal((await list(env, third)).body.items.cityCard, true);
});

test("1.2 restore: at most 5 different accounts per purchase (owner included), then 409 restore_limit", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const body = android({ productId: "dropolis.city_card", purchaseToken: "cc-cap" });
  const accounts = Array.from({ length: 6 }, () => makeUser(db));
  for (const [i, u] of accounts.entries()) {
    const r = await verify(env, u, body);
    if (i < 5) assert.equal(r.status, 200, `account ${i + 1}`);
    else { assert.equal(r.status, 409); assert.deepEqual(r.body, { error: "restore_limit" }); }
  }
  assert.equal(restoreRows().length, 4);
  // An account that already has it keeps working after the cap.
  assert.equal((await verify(env, accounts[2], body)).status, 200);
});

test("1.2 restore: never for refunded purchases, gem packs or the receipt path", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const a = makeUser(db), b = makeUser(db);
  const sp = android({ productId: "dropolis.starter_pack", purchaseToken: "sp-ref" });
  await verify(env, a, sp);
  db.raw.exec("update purchases set status = 'refunded' where transaction_id = 'sp-ref'");
  const r = await verify(env, b, sp);
  assert.equal(r.status, 402);
  // refunded after a restore: the restored account stops listing it
  const c = makeUser(db), d = makeUser(db);
  const sp2 = android({ productId: "dropolis.starter_pack", purchaseToken: "sp-ref2" });
  await verify(env, c, sp2);
  await verify(env, d, sp2);
  assert.equal((await list(env, d)).body.items.starterPack, true);
  db.raw.prepare("insert into purchase_store_refunds (platform, transaction_id, at) values ('android', 'sp-ref2', ?)").run(new Date().toISOString());
  assert.equal((await list(env, d)).body.items.starterPack, false);
  assert.equal((await verify(env, d, sp2)).status, 402);
  // gem packs stay with their first owner
  await verify(env, a, android({ purchaseToken: "gems-1" }));
  assert.equal((await verify(env, b, android({ purchaseToken: "gems-1" }))).status, 409);
  // receipt path: only a transaction id, never restores
  const e = appleEnv();
  const victim = makeUser(db), attacker = makeUser(db);
  stubFetch(appleApi(goodTx({ productId: "dropolis.city_card", appAccountToken: victim.id })));
  assert.equal((await verify(e, attacker, receiptBody({ productId: "dropolis.city_card" }), appleOpts())).status, 409);
});

test("1.2 restore: signed for another existing account that never checked it: restore only, the buyer still gets the gems later", async () => {
  const buyer = makeUser(db), fresh = makeUser(db);
  stubFetch(googleHandler(goodPurchase({ obfuscatedExternalAccountId: buyer.id })));
  const body = android({ productId: "dropolis.starter_pack", purchaseToken: "sp-unseen" });
  const r = await verify(env, fresh, body);
  assert.equal(r.status, 200);
  assert.equal(r.body.restored, true);
  assert.equal(rows(db).length, 0, "no ledger row: the gems still belong to the buyer");
  const own = await verify(env, buyer, body);
  assert.equal(own.status, 200);
  assert.equal(own.body.accountGems, 150);
  assert.equal(own.body.gemsGrantedNow, true);
  // signed for an account that no longer exists: the caller keeps a row without gems
  const ghost = "00000000-0000-4000-8000-000000000000";
  stubFetch(googleHandler(goodPurchase({ obfuscatedExternalAccountId: ghost })));
  const g = await verify(env, fresh, android({ productId: "dropolis.city_card", purchaseToken: "cc-ghost" }));
  assert.equal(g.status, 200);
  assert.equal(rows(db, "select gems, user_id from purchases where transaction_id = 'cc-ghost'")[0].user_id, fresh.id);
});

test("1.2 gems: a repeat for the same account says gemsAlreadyGranted with the same accountGems; one grant only", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const me = makeUser(db);
  const body = android({ productId: "dropolis.gems_xl", purchaseToken: "gx-1" });
  const [a, b] = await Promise.all([verify(env, me, body), verify(env, me, body)]);
  const now = [a, b].filter((r) => r.body.gemsGrantedNow);
  assert.equal(now.length, 1, "exactly one call grants");
  for (const r of [a, b]) assert.equal(r.body.accountGems, 2200);
  const later = await verify(env, me, body);
  assert.deepEqual([later.body.accountGems, later.body.gemsGrantedNow, later.body.gemsAlreadyGranted, later.body.again], [2200, false, true, true]);
  assert.equal(rows(db).length, 1);
});

test("1.2 deletion removes the account's restore rows", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const old = makeUser(db), fresh = makeUser(db);
  const body = android({ productId: "dropolis.city_card", purchaseToken: "cc-del" });
  await verify(env, old, body);
  await verify(env, fresh, body);
  await db.batch([...await purchaseDeleteStatements(db, fresh), db.prepare("delete from users where id = ?").bind(fresh.id)]);
  assert.equal(restoreRows().length, 0);
  assert.equal(rows(db).length, 1);
});

// ---------- audit Z3 and Z4 (2026-12-16) ----------
test("Z3: every answer with accountGems 0 also says grant.gems 0; the owner's repeat keeps the gems", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const owner = makeUser(db), other = makeUser(db);
  const body = android({ productId: "dropolis.starter_pack", purchaseToken: "z3" });
  const first = await verify(env, owner, body);
  assert.equal(first.body.grant.gems, 150);
  const repeat = await verify(env, owner, body);
  assert.deepEqual([repeat.body.grant.gems, repeat.body.accountGems], [150, 150]);
  const restored = await verify(env, other, body);
  assert.deepEqual([restored.body.grant.gems, restored.body.accountGems, restored.body.grant.skin], [0, 0, "sky"]);
  const fam = await verify(env, makeUser(db), ios(makeJws(goodTx({ productId: "dropolis.city_card", inAppOwnershipType: "FAMILY_SHARED" })), { productId: "dropolis.city_card" }), appleOpts());
  assert.deepEqual([fam.body.grant.gems, fam.body.grant.cityCard], [0, true]);
});

test("Z4: parallel restores from many accounts never pass the 5 account cap", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const body = android({ productId: "dropolis.city_card", purchaseToken: "z4" });
  await verify(env, makeUser(db), body);
  const crowd = Array.from({ length: 10 }, () => makeUser(db));
  const res = await Promise.all(crowd.map((u) => verify(env, u, body)));
  assert.equal(res.filter((r) => r.status === 200).length, 4);
  assert.equal(res.filter((r) => r.status === 409 && r.body.error === "restore_limit").length, 6);
  assert.equal(restoreRows().length, 4);
  // the same account twice in parallel: one row, both 200, times counts both
  const twice = makeUser(db);
  db.raw.exec("delete from purchase_restores where rowid = (select min(rowid) from purchase_restores)");
  const [a, b] = await Promise.all([verify(env, twice, body), verify(env, twice, body)]);
  assert.deepEqual([a.status, b.status], [200, 200]);
  assert.equal(restoreRows().filter((r) => r.user_id === twice.id).length, 1);
});

// ---------- re-audit N1, N5, N6, limits (2026-12-16) ----------
test("N1: Google says another product than the phone claims: 402 product_id, nothing granted", async () => {
  stubFetch(googleHandler(goodPurchase({ productId: "dropolis.gems_s" })));
  const r = await verify(env, makeUser(db), android({ productId: "dropolis.gems_xl", purchaseToken: "cheap" }));
  assert.equal(r.status, 402);
  assert.deepEqual(r.body, { error: "not_valid", reason: "product_id" });
  assert.equal(rows(db).length, 0);
  // the same product passes
  stubFetch(googleHandler(goodPurchase({ productId: "dropolis.gems_xl" })));
  assert.equal((await verify(env, makeUser(db), android({ productId: "dropolis.gems_xl", purchaseToken: "real" }))).status, 200);
});

test("N1: quantity gives gems per unit for packs, one for one time items; bad quantity 402", async () => {
  stubFetch(googleHandler(goodPurchase({ quantity: 3 })));
  const me = makeUser(db);
  const r = await verify(env, me, android({ purchaseToken: "q3" }));
  assert.deepEqual([r.body.accountGems, r.body.grant.gems], [1350, 1350]);
  assert.equal(rows(db, "select price_usd from purchases where transaction_id = 'q3'")[0].price_usd, 14.97);
  const sp = await verify(env, me, android({ productId: "dropolis.starter_pack", purchaseToken: "q3sp" }));
  assert.equal(sp.body.accountGems, 150);
  for (const q of [0, -1, 1.5, "x", 101]) {
    stubFetch(googleHandler(goodPurchase({ quantity: q })));
    assert.equal((await verify(env, me, android({ purchaseToken: `bad-${q}` }))).status, 402, String(q));
  }
});

test("N5: signed for an account that was deleted before it ever verified: the caller gets the normal grant", async () => {
  const gone = makeUser(db), me = makeUser(db);
  db.raw.prepare("delete from users where id = ?").run(gone.id);
  stubFetch(googleHandler(goodPurchase({ obfuscatedExternalAccountId: gone.id.toUpperCase() })));
  const r = await verify(env, me, android({ purchaseToken: "orphan" }));
  assert.equal(r.status, 200);
  assert.equal(r.body.accountGems, 450);
  // signed for an existing account: still 409 for gem packs
  const owner = makeUser(db);
  stubFetch(googleHandler(goodPurchase({ obfuscatedExternalAccountId: owner.id })));
  assert.equal((await verify(env, me, android({ purchaseToken: "theirs" }))).status, 409);
});

test("N6: no acknowledge call when Google says it is acknowledged; an acknowledge failure never blocks the grant", async () => {
  stubFetch(googleHandler(goodPurchase({ acknowledgementState: 1 })));
  await verify(env, makeUser(db), android({ purchaseToken: "acked" }));
  assert.equal(playCalls().filter((c) => c.url.endsWith(":acknowledge")).length, 0);
  stubFetch((url) => {
    if (url === TOKEN_URI) return json({ access_token: "t", expires_in: 3600 });
    if (url.endsWith(":acknowledge")) return json({ error: "boom" }, 500);
    return json({ ...goodPurchase(), productId: productOfUrl(url) });
  });
  const r = await verify(env, makeUser(db), android({ purchaseToken: "ackfail" }));
  assert.equal(r.status, 200);
  assert.equal(r.body.gemsGrantedNow, true);
});

test("limits: an Android transactionId equal to a long token (no order id) is accepted", async () => {
  const token = "t".repeat(1500);
  stubFetch(googleHandler(goodPurchase({ orderId: undefined })));
  const r = await verify(env, makeUser(db), android({ purchaseToken: token, transactionId: token }));
  assert.equal(r.status, 200);
});

// ---------- fifth audit (2026-12-16): acknowledge only one time items, retry on repeats ----------
const ackCalls = () => playCalls().filter((c) => c.url.endsWith(":acknowledge"));

test("M1/N6: every granted Android purchase is acknowledged and recorded, gem packs too", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const me = makeUser(db);
  await verify(env, me, android({ purchaseToken: "pack" }));
  assert.equal(ackCalls().length, 1);
  assert.equal(rows(db, "select count(*) as n from purchase_acks where transaction_id = 'pack'")[0].n, 1);
  stubFetch(googleHandler(goodPurchase()));
  await verify(env, me, android({ productId: "dropolis.city_card", purchaseToken: "card" }));
  assert.equal(ackCalls().length, 1);
  assert.equal(ackCalls()[0].url, playUrl("dropolis.city_card", "card") + ":acknowledge");
  assert.equal(rows(db, "select count(*) as n from purchase_acks where transaction_id = 'card'")[0].n, 1);
  // already acknowledged at Google: recorded, no call
  stubFetch(googleHandler(goodPurchase({ acknowledgementState: 1 })));
  await verify(env, makeUser(db), android({ productId: "dropolis.starter_pack", purchaseToken: "sp-acked" }));
  assert.equal(ackCalls().length, 0);
  assert.equal(rows(db, "select count(*) as n from purchase_acks where transaction_id = 'sp-acked'")[0].n, 1);
});

test("retry: a repeat of a one time item whose acknowledge failed tries again; stops once recorded", async () => {
  let ackOk = false;
  const handler = (url, init) => {
    if (url === TOKEN_URI) return json({ access_token: "t", expires_in: 3600 });
    if (url.endsWith(":acknowledge")) return ackOk ? new Response(null, { status: 204 }) : json({ error: "down" }, 503);
    return json({ ...goodPurchase(), productId: productOfUrl(url) });
  };
  stubFetch(handler);
  const me = makeUser(db);
  const body = android({ productId: "dropolis.city_card", purchaseToken: "retry" });
  assert.equal((await verify(env, me, body)).status, 200);
  assert.equal(rows(db, "select count(*) as n from purchase_acks")[0].n, 0);
  ackOk = true;
  stubFetch(handler);
  const again = await verify(env, me, body);
  assert.equal(again.status, 200);
  assert.equal(again.body.again, true);
  assert.equal(ackCalls().length, 1);
  assert.equal(rows(db, "select count(*) as n from purchase_acks")[0].n, 1);
  stubFetch(handler);
  await verify(env, me, body);
  assert.equal(playCalls().length, 0, "recorded: no more Google calls on repeats");
  // Google down on a repeat: the ledger still answers
  db.raw.exec("delete from purchase_acks");
  stubFetch(() => { throw new Error("network"); });
  assert.equal((await verify(env, me, body)).status, 200);
});

// ---------- sixth audit (2026-12-16) ----------
test("A7-1: a legacy answer without productId (Google's usual shape) is accepted; the URL is the product guard", async () => {
  stubFetch(googleHandler(goodPurchase({ productId: undefined })));
  const r = await verify(env, makeUser(db), android({ productId: "dropolis.gems_m", purchaseToken: "legacy-noprod" }));
  assert.equal(r.status, 200);
  assert.equal(r.body.accountGems, 450);
  // Google refuses a token of another product on the legacy URL: 400, so 402 not_found, nothing granted
  stubFetch(googleHandler(goodPurchase(), { status: 400 }));
  const bad = await verify(env, makeUser(db), android({ productId: "dropolis.gems_xl", purchaseToken: "legacy-other" }));
  assert.equal(bad.status, 402);
  assert.equal(rows(db, "select count(*) as n from purchases where transaction_id = 'legacy-other'")[0].n, 0);
});

test("L7: account deletion removes the raw purchase tokens kept in purchase_acks", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const me = makeUser(db), other = makeUser(db);
  await verify(env, me, android({ purchaseToken: "mine-ack" }));
  await verify(env, other, android({ purchaseToken: "other-ack" }));
  assert.equal(rows(db, "select count(*) as n from purchase_acks")[0].n, 2);
  await db.batch([...await purchaseDeleteStatements(db, me), db.prepare("delete from users where id = ?").bind(me.id)]);
  assert.deepEqual(rows(db, "select transaction_id from purchase_acks").map((r) => r.transaction_id), ["other-ack"]);
});

test("L5: the hourly job acknowledges recent Android purchases with no acknowledge on record, and skips the rest", async () => {
  let ackOk = false;
  stubFetch((url) => {
    if (url === TOKEN_URI) return json({ access_token: "t", expires_in: 3600 });
    if (url.endsWith(":acknowledge")) return ackOk ? new Response(null, { status: 204 }) : json({}, 503);
    return json({ ...goodPurchase(), productId: productOfUrl(url) });
  });
  const me = makeUser(db);
  await verify(env, me, android({ purchaseToken: "job-1" }));
  await verify(env, me, android({ productId: "dropolis.city_card", purchaseToken: "job-2" }));
  db.raw.exec("update purchases set created_at = '2020-01-01T00:00:00Z' where transaction_id = 'job-2'"); // too old
  assert.equal(rows(db, "select count(*) as n from purchase_acks")[0].n, 0);
  ackOk = true;
  assert.equal(await retryAcknowledgements(env), 1);
  assert.deepEqual(rows(db, "select transaction_id from purchase_acks").map((r) => r.transaction_id), ["job-1"]);
  assert.equal(await retryAcknowledgements(env), 0, "nothing left");
  assert.equal(await retryAcknowledgements({ ...env, GOOGLE_PLAY_SERVICE_ACCOUNT: "" }), 0, "no key, no job");
});

// ---------- seventh audit: purchases.productsv2 first (A7-1), A7-3, A7-5 ----------
// A v2 answer in the shape Google returns (field names as the owner's working Play integration reads them).
const v2Answer = (over = {}, line = {}) => ({
  kind: "androidpublisher#productPurchaseV2",
  productLineItem: [{ productId: "dropolis.gems_s", productOfferDetails: { quantity: 1, consumptionState: "CONSUMPTION_STATE_YET_TO_BE_CONSUMED", ...line } }],
  purchaseStateContext: { purchaseState: "PURCHASED" },
  orderId: "GPA.1234-5678",
  acknowledgementState: "ACKNOWLEDGEMENT_STATE_PENDING",
  regionCode: "US",
  ...over,
});
const legacyNever = () => { throw new Error("legacy read must not be used when v2 names the product"); };
const tokenAndAck = (url) => (url === TOKEN_URI ? json({ access_token: "t", expires_in: 3600 }) : url.endsWith(":acknowledge") ? new Response(null, { status: 204 }) : legacyNever());

test("A7-1 v2: a cheap pack's token claimed as an expensive one is refused (v2 names the real product)", async () => {
  stubFetch(tokenAndAck, { v2: () => json(v2Answer()) });
  const r = await verify(env, makeUser(db), android({ productId: "dropolis.gems_xl", purchaseToken: "v2-cheap" }));
  assert.equal(r.status, 402);
  assert.deepEqual(r.body, { error: "not_valid", reason: "product_id" });
  assert.equal(rows(db).length, 0);
});

test("A7-1 v2: the right product grants, quantity from productOfferDetails, test purchase is sandbox, then acknowledge", async () => {
  stubFetch(tokenAndAck, { v2: () => json(v2Answer({ testPurchaseContext: { fopType: "TEST" } }, { quantity: 2 })) });
  const r = await verify(env, makeUser(db), android({ productId: "dropolis.gems_s", purchaseToken: "v2-ok" }));
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.accountGems, r.body.sandbox], [160, true]);
  assert.equal(v2Calls().length, 1);
  assert.equal(v2Calls()[0].url, "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.promovote.dropolis/purchases/productsv2/tokens/v2-ok");
  assert.equal(playCalls().filter((c) => c.url.endsWith(":acknowledge")).length, 1);
});

test("A7-1 v2: pending, cancelled and unknown states never grant; acknowledged state is recorded without a call", async () => {
  for (const [st, reason] of [["PENDING", "pending"], ["CANCELLED", "not_purchased"], ["PURCHASE_STATE_UNSPECIFIED", "pending"]]) {
    stubFetch(tokenAndAck, { v2: () => json(v2Answer({ purchaseStateContext: { purchaseState: st } })) });
    const r = await verify(env, makeUser(db), android({ productId: "dropolis.gems_s", purchaseToken: `v2-${st}` }));
    assert.deepEqual([r.status, r.body.reason], [402, reason], st);
  }
  stubFetch(tokenAndAck, { v2: () => json(v2Answer({ acknowledgementState: "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED" })) });
  await verify(env, makeUser(db), android({ productId: "dropolis.gems_s", purchaseToken: "v2-acked" }));
  assert.equal(playCalls().filter((c) => c.url.endsWith(":acknowledge")).length, 0);
  assert.equal(rows(db, "select count(*) as n from purchase_acks where transaction_id = 'v2-acked'")[0].n, 1);
});

test("A7-1: v2 without product lines falls back to the legacy read; v2 down (500) is 503, never a guess", async () => {
  stubFetch(googleHandler(goodPurchase({ productId: undefined })), { v2: () => json({ purchaseStateContext: { purchaseState: "PURCHASED" } }) });
  const r = await verify(env, makeUser(db), android({ productId: "dropolis.gems_m", purchaseToken: "v2-empty" }));
  assert.equal(r.status, 200);
  assert.equal(playCalls().filter((c) => !c.url.endsWith(":acknowledge")).length, 1, "legacy read used");
  stubFetch(googleHandler(goodPurchase()), { v2: () => json({}, 500) });
  const down = await verify(env, makeUser(db), android({ productId: "dropolis.gems_m", purchaseToken: "v2-down" }));
  assert.equal(down.status, 503);
});

test("A7-3: a gem pack granted to another account over a day ago says grantedElsewhere; a fresh one does not", async () => {
  stubFetch(googleHandler(goodPurchase()));
  const a = makeUser(db), b = makeUser(db);
  await verify(env, a, android({ purchaseToken: "lost-guest" }));
  const fresh = await verify(env, b, android({ purchaseToken: "lost-guest" }));
  assert.deepEqual(fresh.body, { error: "owned_by_other" });
  db.raw.exec("update purchases set created_at = '2026-01-01T00:00:00Z' where transaction_id = 'lost-guest'");
  const old = await verify(env, b, android({ purchaseToken: "lost-guest" }));
  assert.equal(old.status, 409);
  assert.deepEqual(old.body, { error: "owned_by_other", grantedElsewhere: true });
});

test("A8-3: the job takes at most 12 a run, least tried first, so no row starves", async () => {
  stubFetch(googleHandler(goodPurchase({ acknowledgementState: 1 })));
  const me = makeUser(db);
  for (let i = 0; i < 14; i++) await verify(env, me, android({ purchaseToken: `many-${i}` }));
  db.raw.exec("delete from purchase_acks");
  db.raw.exec("update purchases set created_at = '2099-01-01T00:00:' || printf('%02d', id) || 'Z'");
  const oldestFirst = rows(db, "select transaction_id from purchases order by created_at").map((r) => r.transaction_id);
  // acknowledge keeps failing: nothing gets done, tries count up
  stubFetch((url) => {
    if (url === TOKEN_URI) return json({ access_token: "t", expires_in: 3600 });
    if (url.endsWith(":acknowledge")) return json({}, 503);
    return json({ ...goodPurchase(), productId: productOfUrl(url) });
  });
  assert.equal(await retryAcknowledgements(env), 12);
  const tried1 = new Set(rows(db, "select transaction_id from purchase_ack_tries").map((r) => r.transaction_id));
  assert.deepEqual(oldestFirst.slice(0, 12).every((t) => tried1.has(t)), true, "oldest twelve first");
  assert.equal(await retryAcknowledgements(env), 12);
  const t = Object.fromEntries(rows(db, "select transaction_id, tries from purchase_ack_tries").map((r) => [r.transaction_id, r.tries]));
  assert.equal(t[oldestFirst[13]], 1, "the two untried rows came first on the second run");
  assert.equal(t[oldestFirst[12]], 1);
});

test("A8-3: a purchase consumed or cancelled at Google counts as done and leaves the queue", async () => {
  stubFetch(googleHandler(goodPurchase({ acknowledgementState: 1 })));
  const me = makeUser(db);
  await verify(env, me, android({ purchaseToken: "gone-1" }));
  await verify(env, me, android({ purchaseToken: "gone-2" }));
  db.raw.exec("delete from purchase_acks");
  stubFetch((url) => {
    if (url === TOKEN_URI) return json({ access_token: "t", expires_in: 3600 });
    if (url.endsWith(":acknowledge")) throw new Error("must not acknowledge");
    const consumed = url.includes("gone-1");
    return json({ purchaseState: consumed ? 0 : 1, consumptionState: consumed ? 1 : 0, acknowledgementState: 0, productId: productOfUrl(url) });
  });
  assert.equal(await retryAcknowledgements(env), 2);
  assert.equal(rows(db, "select count(*) as n from purchase_acks")[0].n, 2);
  assert.equal(await retryAcknowledgements(env), 0);
});

// ---------- review 2026-12-21: a paid gem pack whose game account changed before the first check ----------
test("a gem pack signed for another account that never checked it: 409 on the first day, then the store buyer gets it once", async () => {
  const lost = makeUser(db), now = makeUser(db), third = makeUser(db);
  const day = 864e5;
  const at = (ms) => goodPurchase({ obfuscatedExternalAccountId: lost.id, purchaseTimeMillis: String(Date.now() - ms) });
  const body = android({ productId: "dropolis.gems_m", purchaseToken: "paid-unseen" });
  stubFetch(googleHandler(at(day / 2)));
  assert.equal((await verify(env, now, body)).status, 409, "the signed account has a day to check it first");
  assert.equal(rows(db).length, 0);
  stubFetch(googleHandler(at(2 * day)));
  const r = await verify(env, now, body);
  assert.equal(r.status, 200);
  assert.equal(r.body.gemsGrantedNow, true);
  assert.ok(r.body.accountGems > 0);
  assert.equal((await verify(env, lost, body)).status, 409, "never twice");
  assert.equal((await verify(env, third, body)).status, 409);
  assert.equal(rows(db).length, 1);
});
test("the same on iPhone with the signed purchase; a guessed transaction id (receipt path) never gets it", async () => {
  const lost = makeUser(db), now = makeUser(db);
  const tx = goodTx({ appAccountToken: lost.id, purchaseDate: Date.now() - 2 * 864e5 });
  const e = appleEnv();
  stubFetch(appleApi(tx));
  assert.equal((await verify(e, now, receiptBody(), appleOpts())).status, 409);
  const r = await verify(env, now, ios(makeJws(tx)), appleOpts());
  assert.equal(r.status, 200);
  assert.equal(r.body.accountGems, 1000);
  assert.equal(rows(db).length, 1);
});
test("no purchase time from the store: the old answer stays (409)", async () => {
  const lost = makeUser(db), now = makeUser(db);
  stubFetch(googleHandler(goodPurchase({ obfuscatedExternalAccountId: lost.id })));
  assert.equal((await verify(env, now, android({ purchaseToken: "no-time" }))).status, 409);
});
