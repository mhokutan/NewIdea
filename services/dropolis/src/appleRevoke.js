// Sign in with Apple revoke when a player deletes the account (App Store rule 5.1.1(v), Apple asks apps to revoke the
// user's tokens through the REST API since 2022-06-30). The game (next version) asks the iPhone for Apple's one time
// authorization code right before the delete and sends it as `appleCode` in the DELETE /v1/me body. Here the code is
// swapped for a refresh token at Apple and that token is revoked, so the app is gone from the player's
// "Apps Using Apple ID" list.
//
// Owner steps (not secrets in the repo): a Sign in with Apple key in Apple Developer (Keys, "Sign in with Apple" on,
// primary App ID com.promovote.dropolis), then in this folder:
//   npx wrangler secret put APPLE_SIWA_TEAM_ID, APPLE_SIWA_KEY_ID, APPLE_SIWA_PRIVATE_KEY (the .p8 file contents)
// Without them the delete still works and answers apple: "not_configured" (the revoke is best effort; deleting the
// account is the rule that must never fail because of Apple).

const APPLE = "https://appleid.apple.com";

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlText = (s) => b64url(new TextEncoder().encode(s));
const pemToDer = (pem) => Uint8Array.from(atob(String(pem).replace(/-----[^-]+-----/g, "").replace(/\\n|\s/g, "")), (c) => c.charCodeAt(0));
const payloadOf = (jwt) => {
  try {
    const p = String(jwt || "").split(".")[1] || "";
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(p.length / 4) * 4, "=")), (c) => c.charCodeAt(0))));
  } catch { return {}; }
};

// The client secret Apple wants: an ES256 JWT signed with the Sign in with Apple key, at most 6 months valid (5 min here).
export async function appleClientSecret(env, clientId, nowSec = Math.floor(Date.now() / 1000)) {
  const key = await crypto.subtle.importKey("pkcs8", pemToDer(env.APPLE_SIWA_PRIVATE_KEY), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const head = b64urlText(JSON.stringify({ alg: "ES256", kid: env.APPLE_SIWA_KEY_ID }));
  const claims = b64urlText(JSON.stringify({ iss: env.APPLE_SIWA_TEAM_ID, iat: nowSec, exp: nowSec + 300, aud: APPLE, sub: clientId }));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(`${head}.${claims}`));
  return `${head}.${claims}.${b64url(sig)}`;
}

const form = (fields) => new URLSearchParams(fields).toString();
const post = (fetchFn, path, fields) => fetchFn(`${APPLE}${path}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: form(fields) });

// Returns one word for the delete answer and the log: revoked, no_code, not_configured, other_account,
// exchange_failed or revoke_failed. `subject` is the Apple user id linked to this player (identities.subject): a code
// from a different Apple ID is not revoked and the caller keeps the account (other_account).
export async function revokeApple(env, code, subject, fetchFn = fetch) {
  if (!code || typeof code !== "string" || code.length > 2048) return "no_code";
  if (!env.APPLE_SIWA_TEAM_ID || !env.APPLE_SIWA_KEY_ID || !env.APPLE_SIWA_PRIVATE_KEY) return "not_configured";
  const clientId = String(env.APPLE_AUDIENCES || "").split(",")[0].trim();
  if (!clientId) return "not_configured";
  let secret;
  try { secret = await appleClientSecret(env, clientId); } catch { return "not_configured"; }
  let tokens;
  try {
    const res = await post(fetchFn, "/auth/token", { client_id: clientId, client_secret: secret, code, grant_type: "authorization_code" });
    if (!res.ok) return "exchange_failed";
    tokens = await res.json();
  } catch { return "exchange_failed"; }
  // the id_token came straight from Apple over TLS in this answer, so its subject can be read without a new check
  if (subject && payloadOf(tokens.id_token).sub !== subject) return "other_account";
  const token = tokens.refresh_token || tokens.access_token;
  if (!token) return "exchange_failed";
  try {
    const res = await post(fetchFn, "/auth/revoke", { client_id: clientId, client_secret: secret, token, token_type_hint: tokens.refresh_token ? "refresh_token" : "access_token" });
    return res.ok ? "revoked" : "revoke_failed";
  } catch { return "revoke_failed"; }
}
