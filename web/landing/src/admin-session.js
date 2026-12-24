// The higher request limit of the admin panel. Not a login: every page still asks for the password (isAdmin).
// Only a request that passed the strict limit (20 a minute per IP) AND had the right password gets this signed cookie;
// requests that carry it are counted apart (120 a minute per session). Whoever guesses passwords never has the cookie, so
// guessing stays at 20 a minute, and a right guess after that is refused like a wrong one.
export const COOKIE = "__Secure-pv_admin", HOURS = 12;
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
// Both secrets: a new password or a new token ends every session, and the cookie says nothing about the password.
const keyOf = async (env, use) => crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", enc.encode(`pv-admin-session\n${env.ADMIN_API_TOKEN}\n${env.ADMIN_PASSWORD}`)), { name: "HMAC", hash: "SHA-256" }, false, [use]);
const ready = (env) => !!(env.LIMIT_ADMIN && env.ADMIN_API_TOKEN && env.ADMIN_PASSWORD);

/** The session id of a valid cookie, else null. */
export async function sessionOf(request, env, now = Date.now()) {
  if (!ready(env)) return null;
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d{13})\\.([a-f0-9]{32})\\.([a-f0-9]{64})(?:;|$)`).exec(request.headers.get("Cookie") || "");
  if (!m || Number(m[1]) <= now || Number(m[1]) > now + HOURS * 36e5) return null;
  const sig = Uint8Array.from(m[3].match(/../g), (x) => parseInt(x, 16));
  return (await crypto.subtle.verify("HMAC", await keyOf(env, "verify"), sig, enc.encode(`${m[1]}.${m[2]}`))) ? m[2] : null;
}
export async function newSession(env, now = Date.now()) {
  if (!ready(env)) return null;
  const body = `${now + HOURS * 36e5}.${hex(crypto.getRandomValues(new Uint8Array(16)))}`;
  return `${COOKIE}=${body}.${hex(await crypto.subtle.sign("HMAC", await keyOf(env, "sign"), enc.encode(body)))}; Path=/admin; Max-Age=${HOURS * 3600}; Secure; HttpOnly; SameSite=Lax`;
}
