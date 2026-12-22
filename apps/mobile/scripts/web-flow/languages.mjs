// Six languages, 320 and 390 wide: guest feed, sign in, chain, invite, profile guest card, explore, profile steps.
import { chromium, serve, open, vis, S, sql } from "./lib.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
const srv = await serve(), b = await chromium.launch(); mkdirSync("lang", { recursive: true });
const code = sql("select code from chain_invites where used_by is null and revoked_at is null order by created_at desc")[0].code;
const EN = ["Will blow up", "Not for me", "Will it blow up", "Sign in", "Take the seat", "Have an invite code", "Race rules"];
const L = { en: "en-US", es: "es-ES", tr: "tr-TR", pt: "pt-BR", de: "de-DE", fr: "fr-FR" }; const out = [];
const paths = { feed: "/", signin: "/sign-in", explore: "/explore", chain: "/chain", me: "/me", invite: "/z/" + code };
await Promise.all(Object.entries(L).map(async ([l, locale]) => { for (const width of [320, 390]) {
  const p = await open(b, { locale, width, height: width === 320 ? 640 : 844 });
  for (const [n, path] of Object.entries(paths)) {
    await p.goto("http://localhost:8081" + path); await p.waitForTimeout(1800);
    const r = await p.evaluate(() => { const W = innerWidth, bad = []; for (const e of document.querySelectorAll("*")) { if (e.childElementCount || !e.textContent.trim()) continue; const r = e.getBoundingClientRect(), c = getComputedStyle(e); if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue; const t = e.textContent.trim().slice(0, 40);
      let s = e.parentElement, scr = false; while (s) { const o = getComputedStyle(s).overflowX; if (o === "auto" || o === "scroll") { scr = s.scrollWidth > s.clientWidth + 1; if (scr) break; } s = s.parentElement; }
      if (!scr && (r.right > W + 1 || r.left < -1)) bad.push("tasma: " + t); if (e.scrollWidth > e.clientWidth + 1 && c.textOverflow === "ellipsis") bad.push("kesik: " + t); if (e.scrollHeight > e.clientHeight + 3 && c.webkitLineClamp !== "none") bad.push("satir kesik: " + t); } return bad; });
    const t = await vis(p); if (l !== "en") for (const w of EN) if (t.includes(w)) r.push("ingilizce: " + w);
    out.push([l, width, n, [...new Set(r)]]); await p.screenshot({ path: `lang/${n}-${l}-${width}.png` });
  } await p.close(); } }));
for (const o of out.sort()) if (o[3].length) console.log(o[0], o[1], o[2], JSON.stringify(o[3])); console.log("ekran", out.length, "sorunlu", out.filter((o) => o[3].length).length);
await b.close(); srv.close();
