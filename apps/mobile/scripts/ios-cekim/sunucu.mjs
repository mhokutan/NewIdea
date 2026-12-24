// The helper the simulator test talks to (GitHub's Mac, one run). Local only: app strings, sign in codes from the local
// API log, sample scenes for the local database, the video files, and the pictures the test sends back.
import http from "node:http"; import { readFileSync, readdirSync, writeFileSync, appendFileSync, mkdirSync, existsSync, statSync } from "node:fs";
import { join, dirname, extname, normalize } from "node:path"; import { execFileSync } from "node:child_process"; import { DatabaseSync } from "node:sqlite"; import { createRequire } from "node:module";
const HERE = import.meta.dirname, APP = join(HERE, "../.."), { DB_DIR, API_LOG, MEDIA_DIR, SITE_DIR, OUT, SEED } = process.env;
const API = "http://localhost:8788", require = createRequire(join(APP, "package.json")), ts = require("typescript");
mkdirSync(OUT, { recursive: true });
const say = (line) => { console.log(line); appendFileSync(join(OUT, "sonuc.txt"), line + "\n"); };

const D1 = join(DB_DIR, "v3/d1/miniflare-D1DatabaseObject");
const file = readdirSync(D1).filter((f) => f.endsWith(".sqlite")).map((f) => join(D1, f)).find((f) => { const d = new DatabaseSync(f); const r = d.prepare("select 1 from sqlite_master where name = 'promos'").get(); d.close(); return r; });
const sql = (text) => { const d = new DatabaseSync(file); try { d.exec("pragma busy_timeout = 8000"); d.exec(text); } finally { d.close(); } };
const one = (text) => { const d = new DatabaseSync(file); try { return d.prepare(text).get(); } finally { d.close(); } };

// The app's own texts, so the test taps the words a person sees.
const load = (path, stubs) => { const m = { exports: {} }; new Function("module", "exports", "require", ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: { module: "commonjs", target: "es2022" } }).outputText)(m, m.exports, (n) => stubs[n] ?? require(n)); return m.exports; };
const texts = {};
const strings = (lang) => (texts[lang] ??= load(join(APP, "src/lib/i18n.ts"), { "expo-localization": { getLocales: () => [{ languageCode: lang }] }, "./brand.js": require("./src/lib/brand.js"), "./chain-text": load(join(APP, "src/lib/chain-text.ts"), {}) })).t;

const otp = (email) => readFileSync(API_LOG, "utf8").split("\n").filter((l) => l.includes(`OTP for ${email}:`)).pop()?.match(/: (\d{6})/)?.[1] || "";
async function person(email, handle, name) { // an account that is ready before the app signs in
  let cookie = "";
  const call = async (method, path, body) => { const r = await fetch(API + path, { method, headers: { "content-type": "application/json", origin: "https://promovote.com", cookie }, body: body && JSON.stringify(body) }); const c = r.headers.getSetCookie().map((x) => x.split(";")[0]); if (c.length) cookie = c.join("; "); return r.json().catch(() => ({})); };
  await call("POST", "/api/auth/email-otp/send-verification-otp", { email, type: "sign-in" });
  await new Promise((ok) => setTimeout(ok, 700));
  await call("POST", "/api/auth/sign-in/email-otp", { email, otp: otp(email) });
  await call("POST", "/v1/onboarding", { accountType: "scout", birthYear: 1990, birthMonth: 6, birthDay: 5, acceptTerms: true, language: "en", interests: ["games"], handle, displayName: name });
  return call;
}
const localMedia = () => sql(`update promo_videos set mp4_url = replace(mp4_url, 'https://promovote.com/media/', 'http://localhost:8789/site/'), webm_url = null, poster_url = replace(poster_url, 'https://promovote.com/media/', 'http://localhost:8789/site/');
  update promo_videos set mp4_url = replace(mp4_url, 'https://api.promovote.com/media/', 'http://localhost:8789/yok/'), poster_url = replace(poster_url, 'https://api.promovote.com/media/', 'http://localhost:8789/yok/');
  update profiles set avatar_url = replace(avatar_url, 'https://promovote.com/media/', 'http://localhost:8789/site/'), banner_url = replace(banner_url, 'https://promovote.com/media/', 'http://localhost:8789/site/');`);

const TYPES = { ".mp4": "video/mp4", ".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
function media(q, r, root, path) {
  const f = join(root, normalize("/" + path)); if (!existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); return r.end(); }
  const b = readFileSync(f), m = /bytes=(\d*)-(\d*)/.exec(q.headers.range || ""), head = { "content-type": TYPES[extname(f)] || "application/octet-stream", "accept-ranges": "bytes" };
  if (!m) { r.writeHead(200, { ...head, "content-length": b.length }); return r.end(q.method === "HEAD" ? undefined : b); }
  const from = m[1] ? +m[1] : b.length - +m[2], to = m[1] && m[2] ? Math.min(+m[2], b.length - 1) : b.length - 1;
  r.writeHead(206, { ...head, "content-range": `bytes ${from}-${to}/${b.length}`, "content-length": to - from + 1 }); r.end(b.subarray(from, to + 1));
}
let friend;
const routes = {
  "/strings": (p) => { const t = strings(p.get("lang")); return Object.fromEntries(p.get("keys").split(",").map((k) => { try { return [k, t(k)]; } catch { return [k, ""]; } })); },
  "/otp": (p) => ({ code: otp(p.get("email")) }),
  "/ready": async () => { localMedia(); friend = await person("arkadas@example.test", "cekim_friend", "Riley"); await person("nova@example.test", "nova", "Nova"); return { ok: true }; },
  "/results": () => { sql(readFileSync(SEED, "utf8").replaceAll("TESTHANDLE", "nova")); return { ok: true }; },
  "/scene": (p) => { sql(execFileSync("node", [join(HERE, "cekim.mjs"), p.get("name"), p.get("lang"), "nova"], { encoding: "utf8" })); return { ok: true }; },
  "/invite": async () => { await friend("POST", "/v1/chains", { name: "Early Birds" }); const r = await friend("POST", "/v1/chains/invites", {}); return { code: r.code || r.invite?.code || "", raw: JSON.stringify(r).slice(0, 200) }; },
  "/count": (p) => ({ n: p.get("what") === "duel" ? one("select count(*) n from duel_picks").n : one("select count(*) n from chain_members m join profiles p on p.id = m.profile_id where p.handle = 'smoketest'").n }),
  "/log": (p) => { say(p.get("m")); return { ok: true }; },
};
http.createServer(async (q, r) => {
  const u = new URL(q.url, "http://x"), p = u.searchParams;
  try {
    if (u.pathname.startsWith("/daily/")) return media(q, r, MEDIA_DIR, u.pathname.slice(7));
    if (u.pathname.startsWith("/site/")) return media(q, r, SITE_DIR, decodeURIComponent(u.pathname.slice(6)));
    if (u.pathname === "/shot" && q.method === "POST") { const parts = []; for await (const c of q) parts.push(c); const f = join(OUT, normalize("/" + p.get("name")) + (p.get("ext") === "txt" ? ".txt" : ".png")); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, Buffer.concat(parts)); r.writeHead(200); return r.end("{}"); }
    const h = routes[u.pathname]; if (!h) { r.writeHead(404); return r.end("{}"); }
    const out = await h(p); r.writeHead(200, { "content-type": "application/json" }); r.end(JSON.stringify(out));
  } catch (e) { say(`YARDIMCI HATA ${u.pathname}: ${String(e?.message || e).slice(0, 300)}`); r.writeHead(500); r.end("{}"); }
}).listen(8789, "127.0.0.1", () => console.log("yardimci hazir"));
