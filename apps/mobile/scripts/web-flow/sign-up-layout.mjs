// The one screen sign up in 6 languages, 320x568 and 390x844, text 100% and 200% (README): nothing cut or outside the
// screen, no English left, touch targets, the button reachable with nothing over it. `node sign-up-layout.mjs 100|200`.
// 200% is an imitation: the web build has no system text size, so the bundle's fontScale is set to 2 and every text is
// made twice as big (big titles 1.3 times and the call on the ticket 1.6 times, their caps in the app). Real phones still have to be checked.
import { chromium, serve, open, vis, S, site } from "./lib.mjs";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"; import { join } from "node:path";
const scale = Number(process.argv[2] || 100) / 100, API = process.env.API || "http://localhost:8788";
const MEDIA = new URL("../../../../web/landing/public", import.meta.url).pathname;
mkdirSync(S + "/flow", { recursive: true });
if (scale > 1) {
  const to = S + "/web-big"; cpSync(site.dist + "/", to, { recursive: true, dereference: true }); site.dist = to;
  const dir = to + "/_expo/static/js/web"; let hits = 0;
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".js"))) { const p = join(dir, f), a = readFileSync(p, "utf8"), n = a.replace(/fontScale:1\b/g, () => (hits++, "fontScale:" + scale)); if (n !== a) writeFileSync(p, n); }
  console.log("fontScale replaced", hits);
}
const i18n = readFileSync(new URL("../../src/lib/i18n.ts", import.meta.url), "utf8");
const dict = (l) => { const i = i18n.indexOf(`const ${l}${l === "en" ? " = {" : ": Partial"}`), body = i18n.slice(i, i18n.indexOf("\n};", i)); return (k) => JSON.parse('"' + (body.match(new RegExp(`[\\s,{]${k}: (?:"((?:[^"\\\\]|\\\\.)*)"|'((?:[^'\\\\]|\\\\.)*)')`)) || []).slice(1).find((x) => x !== undefined).replace(/"/g, '\\"') + '"'); };
// One account without a profile, made through the API like the app does.
const mail = `layout${Date.now().toString(36)}@example.test`, H = { "Content-Type": "application/json", Origin: "http://localhost:8081" };
await fetch(API + "/api/auth/email-otp/send-verification-otp", { method: "POST", headers: H, body: JSON.stringify({ email: mail, type: "sign-in" }) }).then((r) => { if (!r.ok) throw new Error("otp " + r.status); });
await new Promise((r) => setTimeout(r, 700)); const { otp } = await import("./lib.mjs");
const r = await fetch(API + "/api/auth/sign-in/email-otp", { method: "POST", headers: H, body: JSON.stringify({ email: mail, otp: otp(mail) }) }); if (!r.ok) throw new Error("sign in " + r.status);
const signedIn = await r.json(), CORS = { "Access-Control-Allow-Origin": "http://localhost:8081", "Access-Control-Allow-Credentials": "true" };
const cookies = r.headers.getSetCookie().map((c) => { const [n, ...v] = c.split(";")[0].split("="); return { name: n, value: v.join("="), domain: "localhost", path: "/" }; });
const srv = await serve(), b = await chromium.launch(), bad = [], L = { en: "en-US", es: "es-ES", tr: "tr-TR", pt: "pt-BR", de: "de-DE", fr: "fr-FR" }; let screens = 0;
const grow = (k) => { if (k <= 1) return; for (const e of document.querySelectorAll("[role=tabpanel] *, [aria-modal=true] *")) { const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if ((!own && e.tagName !== "INPUT") || e.dataset.big) continue; const c = getComputedStyle(e), f = parseFloat(c.fontSize), m = e.textContent === "!" ? 1 : f >= 24 ? 1.3 : f === 18 ? 1.6 : k; e.dataset.big = 1; const lh = parseFloat(c.lineHeight); e.style.setProperty("font-size", f * m + "px", "important"); if (lh) e.style.setProperty("line-height", lh * m + "px", "important"); } };
const check = () => { const W = innerWidth, out = []; for (const e of document.querySelectorAll("[role=tabpanel] *, [aria-modal=true] *")) { const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (!r.width || !r.height || /symbols/i.test(c.fontFamily)) continue; const s = (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 40);
  if (e.childElementCount === 0 && s) { const g = document.createRange(); g.selectNodeContents(e); const t = g.getBoundingClientRect(); if (Math.max(r.right, t.right) > W - 8 || Math.min(r.left, t.left || 99) < 8) out.push("outside: " + s); if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) out.push("cut: " + s); }
  const role = e.getAttribute("role"); if ((role === "button" || role === "checkbox") && r.height < 43.5) out.push(`small target ${Math.round(r.width)}x${Math.round(r.height)}: ` + s); } return [...new Set(out)]; };
await Promise.all(Object.entries(L).map(async ([l, locale]) => { const t = dict(l), en = dict("en"); for (const [width, height] of [[320, 568], [390, 844]]) {
  const p = await open(b, { width, height, ctx: await b.newContext({ viewport: { width, height }, locale, colorScheme: width === 390 ? "dark" : "light" }) }), note = async (n, need = []) => { await p.evaluate(grow, scale); await p.waitForTimeout(250); await p.evaluate(grow, scale); screens++; const all = (await p.evaluate(() => document.body.innerText)); for (const x of await p.evaluate(check)) bad.push([l, width, n, x]);
    for (const k of need) if (!all.includes(t(k))) bad.push([l, width, n, "no text " + k]); if (l !== "en") for (const k of ["onb_ticket_t", "onb_ticket_p", "onb_ticket_24", "onb_keep", "onb_biz", "onb_need_birth", "onb_need_terms", "onb_need_sum", "not_now", "birth", "terms"]) if (all.includes(en(k))) bad.push([l, width, n, "english " + k]);
    await p.screenshot({ path: `${S}/flow/lay-${n}-${l}-${width}-${scale * 100}.png` }); };
  await p.route(/https:\/\/promovote\.com\/media\/.*\.(jpg|png|webp)/, (q) => { const f = MEDIA + new URL(q.request().url()).pathname; return existsSync(f) ? q.fulfill({ path: f }) : q.abort(); });
  try {
    await p.goto("http://localhost:8081/"); const yes = p.getByRole("button", { name: t("will_blow_up"), exact: true }).first(); await yes.waitFor({ timeout: 15000 }); await yes.click(); await p.waitForTimeout(500);
    // Signing in: the account above, through the app's own form (the code itself is not sent again for every language).
    await p.route("**/api/auth/email-otp/send-verification-otp", (q) => (q.request().method() === "OPTIONS" ? q.fallback() : q.fulfill({ json: { success: true }, headers: CORS })));
    await p.route("**/api/auth/sign-in/email-otp", async (q) => { if (q.request().method() === "OPTIONS") return q.fallback(); await p.context().addCookies(cookies); return q.fulfill({ json: signedIn, headers: CORS }); });
    await p.getByRole("tab", { name: t("tab_me"), exact: true }).last().click({ timeout: 3000 }).catch(() => p.getByText(t("tab_me"), { exact: true }).last().click());
    await p.getByRole("button", { name: t("sign_in"), exact: true }).last().click(); await p.getByLabel(t("email"), { exact: true }).fill(mail); await p.getByRole("button", { name: t("send_code"), exact: true }).click(); await p.getByLabel(t("code"), { exact: true }).fill("123456"); await p.getByRole("button", { name: t("verify"), exact: true }).click();
    const save = p.getByRole("button", { name: t("onb_keep"), exact: true }); await save.waitFor({ timeout: 9000 }); await p.waitForTimeout(700); await note("start", ["onb_last", "onb_ticket_t", "onb_ticket_p", "onb_ticket_24", "not_now", "onb_biz"]);
    await p.getByLabel(t("name"), { exact: true }).fill("Deniz"); await p.getByLabel(t("handle"), { exact: true }).fill("layoutfree"); await p.waitForTimeout(900); await note("free", ["onb_free"]);
    await save.scrollIntoViewIfNeeded(); const bx = await save.boundingBox(); const top = await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("[role=button]")?.innerText, [bx.x + bx.width / 2, bx.y + bx.height / 2]); if (top !== t("onb_keep")) bad.push([l, width, "save", "covered by " + top]);
    await save.click(); await p.waitForTimeout(900); await note("missing", ["onb_need_birth", "onb_need_terms", "onb_need_sum"]);
    const m = await p.getByText(t("onb_need_birth"), { exact: true }).last().boundingBox(); if (!m || m.y < 0 || m.y + 10 > height) bad.push([l, width, "missing", "first missing part is not in view " + JSON.stringify(m)]);
    await p.getByLabel(t("handle"), { exact: true }).fill("appreview"); await p.waitForTimeout(1300); await p.getByText(t("handle_taken")).last().scrollIntoViewIfNeeded(); await note("taken", ["handle_taken"]); if (!(await p.getByText(/@appreview_\d/).count())) bad.push([l, width, "taken", "no suggestion"]);
    await p.getByRole("button", { name: t("onb_biz"), exact: true }).click(); await p.waitForTimeout(600); await note("creator", ["onb_basics_creator_t"]);
  } catch (e) { bad.push([l, width, "stopped", e.message.split("\n")[0]]); await p.screenshot({ path: `${S}/flow/lay-err-${l}-${width}.png` }); }
  for (const e of p.errs) if (!/supported source/.test(e)) bad.push([l, width, "page error", e]); await p.context().close(); } }));
for (const x of bad.sort()) console.log(...x); console.log("screens", screens, "problems", bad.length); await b.close(); srv.close(); process.exit(bad.length ? 1 : 0);
