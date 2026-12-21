// Sign in with Apple revoke on account delete (src/appleRevoke.js). Apple is faked; the key is made here. Run from the
// repo root:   node --test services/dropolis/test/apple-revoke.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { appleClientSecret, revokeApple } from "../src/appleRevoke.js";

const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const der = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...der))}\n-----END PRIVATE KEY-----`;
const env = { APPLE_AUDIENCES: "com.promovote.dropolis", APPLE_SIWA_TEAM_ID: "TEAM123456", APPLE_SIWA_KEY_ID: "KEY1234567", APPLE_SIWA_PRIVATE_KEY: pem };
const enc = (o) => btoa(JSON.stringify(o)).replace(/=+$/, "");
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));

// a fake Apple: records each call, answers the token swap with the given subject
function fakeApple({ sub = "apple-sub-1", tokenStatus = 200, revokeStatus = 200 } = {}) {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url, form: Object.fromEntries(new URLSearchParams(init.body)) });
    if (url.endsWith("/auth/token")) return new Response(JSON.stringify({ refresh_token: "r-1", access_token: "a-1", id_token: `h.${enc({ sub })}.s` }), { status: tokenStatus });
    return new Response("", { status: revokeStatus });
  };
  return { calls, fetchFn };
}

test("client secret is an ES256 JWT for the bundle id, signed by the key", async () => {
  const jwt = await appleClientSecret(env, "com.promovote.dropolis", 1000);
  const [h, c, s] = jwt.split(".");
  assert.deepEqual(JSON.parse(new TextDecoder().decode(fromB64url(h))), { alg: "ES256", kid: "KEY1234567" });
  assert.deepEqual(JSON.parse(new TextDecoder().decode(fromB64url(c))), { iss: "TEAM123456", iat: 1000, exp: 1300, aud: "https://appleid.apple.com", sub: "com.promovote.dropolis" });
  assert.ok(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pair.publicKey, fromB64url(s), new TextEncoder().encode(`${h}.${c}`)));
});

test("a good code is swapped for a refresh token and that token is revoked", async () => {
  const a = fakeApple();
  assert.equal(await revokeApple(env, "code-1", "apple-sub-1", a.fetchFn), "revoked");
  assert.deepEqual(a.calls.map((x) => x.url), ["https://appleid.apple.com/auth/token", "https://appleid.apple.com/auth/revoke"]);
  assert.equal(a.calls[0].form.code, "code-1");
  assert.equal(a.calls[0].form.grant_type, "authorization_code");
  assert.equal(a.calls[0].form.client_id, "com.promovote.dropolis");
  assert.deepEqual({ token: a.calls[1].form.token, hint: a.calls[1].form.token_type_hint }, { token: "r-1", hint: "refresh_token" });
});

test("a code from another Apple ID is not revoked", async () => {
  const a = fakeApple({ sub: "someone-else" });
  assert.equal(await revokeApple(env, "code-1", "apple-sub-1", a.fetchFn), "other_account");
  assert.equal(a.calls.length, 1);
});

test("no code, no key, or Apple saying no: one word, never a throw", async () => {
  const a = fakeApple();
  assert.equal(await revokeApple(env, undefined, "apple-sub-1", a.fetchFn), "no_code");
  assert.equal(await revokeApple(env, 42, "apple-sub-1", a.fetchFn), "no_code");
  assert.equal(await revokeApple({ APPLE_AUDIENCES: "com.promovote.dropolis" }, "code-1", "apple-sub-1", a.fetchFn), "not_configured");
  assert.equal(await revokeApple({ ...env, APPLE_SIWA_PRIVATE_KEY: "not a key" }, "code-1", "apple-sub-1", a.fetchFn), "not_configured");
  assert.equal(a.calls.length, 0);
  assert.equal(await revokeApple(env, "code-1", "apple-sub-1", fakeApple({ tokenStatus: 400 }).fetchFn), "exchange_failed");
  assert.equal(await revokeApple(env, "code-1", "apple-sub-1", fakeApple({ revokeStatus: 500 }).fetchFn), "revoke_failed");
  assert.equal(await revokeApple(env, "code-1", "apple-sub-1", async () => { throw new Error("offline"); }), "exchange_failed");
});
