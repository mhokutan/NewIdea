import http from "node:http"; import { readFileSync, existsSync, statSync } from "node:fs"; import { join, extname } from "node:path";
import { createRequire } from "node:module";
export const { chromium } = createRequire(import.meta.url)("playwright");
// Folder with web-e2e-new, web-e2e-old (expo web exports), e2e-db-1 (wrangler --persist-to) and api-dev.log.
export const S = process.env.E2E_DIR;
const types = { ".js": "text/javascript", ".html": "text/html", ".ttf": "font/ttf", ".png": "image/png", ".css": "text/css" };
// The web build's tab container has no height (native tabs on web); phones are not affected. Test page only.
const FIX = `<style>div:has(> [role=tablist]){height:100vh!important;overflow:hidden} [role=tabpanel][data-state=active]{height:100vh!important;overflow:hidden}</style>`;
export const site = { dist: S + "/web-e2e-new" };
export const serve = () => new Promise((ok) => { const srv = http.createServer((q, r) => { let p = join(site.dist, decodeURIComponent(q.url.split("?")[0])); if (!existsSync(p) || statSync(p).isDirectory()) p = join(site.dist, "index.html"); r.writeHead(200, { "Content-Type": types[extname(p)] || "application/octet-stream", "Cache-Control": "no-store" }); const b = readFileSync(p); r.end(p.endsWith("index.html") ? String(b).replace("</head>", FIX + "</head>") : b); }).listen(8081, () => ok(srv)); });
export async function open(b, { locale = "en-US", width = 390, height = 844, ctx } = {}) {
  ctx ||= await b.newContext({ viewport: { width, height }, locale });
  const page = await ctx.newPage(); page.setDefaultTimeout(5000);
  page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message.slice(0, 140)));
  // No media from the live site: posters and videos are not needed here.
  await page.route(/https:\/\/(api\.)?promovote\.com/, (r) => r.abort());
  return page;
}
export const vis = async (page) => (await page.evaluate(() => { const o = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode, t = n.textContent.trim(); if (!t) continue; const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect(); if (r.width && r.height && r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0) o.push(t); } return o; })).join(" | ");
import { DatabaseSync } from "node:sqlite"; import { readdirSync } from "node:fs";
const D = S + "/e2e-db-1/v3/d1/miniflare-D1DatabaseObject/";
// Reads the local test database directly (the one with our tables).
const file = readdirSync(D).filter((f) => f.endsWith(".sqlite")).map((f) => D + f).find((f) => { const d = new DatabaseSync(f, { readOnly: true }); const r = d.prepare("select 1 from sqlite_master where name = 'promos'").get(); d.close(); return r; });
export const sql = (q) => { const d = new DatabaseSync(file, { readOnly: true }); try { return d.prepare(q).all(); } finally { d.close(); } };
// Tap the visible element with this text or label (the last one drawn wins, like a sheet on top).
export async function tap(page, name, { role = "button", ms = 5000 } = {}) {
  const end = Date.now() + ms;
  for (;;) {
    const l = page.getByRole(role, { name, exact: typeof name === "string" });
    for (let i = (await l.count()) - 1; i >= 0; i--) { const e = l.nth(i), bx = await e.boundingBox().catch(() => null); if (!bx || !(await e.isVisible()) || bx.y < 0 || bx.y > page.viewportSize().height - 5) continue; try { await e.click({ timeout: 700 }); await page.waitForTimeout(350); return true; } catch { /* covered */ } }
    if (Date.now() > end) throw new Error("no tap: " + name);
    await page.waitForTimeout(150);
  }
}
export const see = async (page, re, ms = 6000) => { const end = Date.now() + ms; for (;;) { const t = await vis(page); if (re.test(t)) return true; if (Date.now() > end) { console.log("   ekran:", t.slice(0, 420)); return false; } await page.waitForTimeout(200); } };
export const res = []; export const ok = (name, v, extra = "") => { res.push([name, !!v]); console.log(v ? "GECTI" : "KALDI", name, extra); };
export function otp(email) { const l = readFileSync(S + "/api-dev.log", "utf8").split("\n").filter((x) => x.includes(`OTP for ${email}:`)).pop(); return l?.match(/: (\d{6})/)?.[1]; }
export async function signIn(page, email) {
  const box = page.getByLabel("Email", { exact: true }); await box.waitFor(); await box.fill(email); await tap(page, "Send code");
  const code = page.getByLabel("6 digit code", { exact: true }); await code.waitFor(); await page.waitForTimeout(300);
  await code.fill(otp(email) || ""); await tap(page, "Sign in");
}
/** The one screen sign up of a scout (sign-up.mjs tests the screen itself). */
export async function profile(page, name, handle) {
  await page.getByLabel("Display name", { exact: true }).fill(name);
  if (handle) await page.getByLabel("Username", { exact: true }).fill(handle);
  await birth(page, "05", "06", "1990");
  await page.waitForTimeout(900); await page.getByRole("checkbox").first().click(); await save(page);
}
export async function birth(page, d, m, y) { for (const [l, v] of [["Day", d], ["Month", m], ["Year", y]]) await page.getByLabel(l, { exact: true }).fill(v); }
export async function save(page) { const b = page.getByRole("button", { name: /^(Save my ticket|Create profile)$/ }).last(); await b.scrollIntoViewIfNeeded(); await b.click(); }
