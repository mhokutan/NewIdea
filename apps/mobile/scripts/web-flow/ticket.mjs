// Call ticket (release after 1.2.0): both answers as a guest and signed in, menu, next promo, six languages, large text.
// E2E_DIR as in README; API_PORT of the local API; WEB_DIR the web export; MEDIA the site's media folder (served locally,
// never from the live site). BIG=1 runs the large text part: it needs an export made with scripts/web-flow/large-text.sh.
import { chromium, serve, open, vis, S, sql, tap, see, ok, signIn, profile, res, site } from "./lib.mjs";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, extname } from "node:path";
site.dist = process.env.WEB_DIR || site.dist;
const OUT = process.env.OUT || S + "/shots"; mkdirSync(OUT, { recursive: true });
const MEDIA = process.env.MEDIA, only = process.env.PART;
const T = { ".webm": "video/webm", ".mp4": "video/mp4", ".jpg": "image/jpeg", ".png": "image/png" };
const LANGS = { en: "en-US", es: "es-ES", tr: "tr-TR", pt: "pt-BR", de: "de-DE", fr: "fr-FR" };
const srv = await serve(), b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
async function page(o = {}) {
  const p = await open(b, o);
  if (MEDIA) await p.route(/https:\/\/promovote\.com\/media\//, (r) => {
    const f = join(MEDIA, new URL(r.request().url()).pathname.replace("/media/", ""));
    return existsSync(f) ? r.fulfill({ body: readFileSync(f), contentType: T[extname(f)] || "application/octet-stream", headers: { "Access-Control-Allow-Origin": "*" } }) : r.abort();
  });
  if (o.scale) await p.addInitScript((s) => { globalThis.__fontScale = s; }, o.scale);
  return p;
}
// Text cut or outside the screen, and buttons smaller than 44, on the page in view.
export const problems = (p) => p.evaluate(() => {
  const W = innerWidth, H = innerHeight, bad = [];
  const seen = (r) => r.width && r.height && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W;
  for (const e of document.querySelectorAll("*")) {
    if (e.childElementCount || !e.textContent.trim()) continue;
    const r = e.getBoundingClientRect(); if (!seen(r) || e.closest("[role=tablist]") || getComputedStyle(e).fontFamily.includes("Material")) continue;
    const t = e.textContent.trim().slice(0, 40);
    if (r.right > W + 1 || r.left < -1) bad.push("off screen: " + t);
    // A long title on a small phone ends in "..." with "more" next to it: not cut by accident.
    if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).textOverflow !== "ellipsis") bad.push("cut: " + t);
  }
  for (const e of document.querySelectorAll("[role=button],[role=radio],[role=link],a,button")) {
    const r = e.getBoundingClientRect(); if (!seen(r) || e.closest("[role=tablist]") || r.width > W * 0.9 && r.height > H * 0.3) continue;
    if (r.height < 43.5 && r.top >= 0 && r.bottom <= H) bad.push(`small ${Math.round(r.width)}x${Math.round(r.height)}: ${(e.getAttribute("aria-label") || e.textContent).slice(0, 30)}`);
  }
  return [...new Set(bad)];
});
// The two answer buttons in view: same size, same text style, inside the screen.
const keys = (p, no, yes) => p.evaluate(([no, yes]) => {
  const f = (l) => [...document.querySelectorAll("[role=button]")].filter((e) => e.getAttribute("aria-label") === l).map((e) => ({ e, r: e.getBoundingClientRect() })).find((x) => x.r.top > 0 && x.r.bottom <= innerHeight + 1);
  const a = f(no), c = f(yes); if (!a || !c) return null;
  const st = (x) => { const t = [...x.e.querySelectorAll("*")].find((y) => !y.childElementCount && y.textContent.trim()), s = getComputedStyle(t); return [s.fontSize, s.fontFamily, s.fontWeight, s.color, x.e.querySelectorAll("svg").length].join(); };
  const ic = (x) => { const g = x.e.querySelector("svg"); return g ? Math.round(g.getBoundingClientRect().width * 10) / 10 : 0; };
  return { icons: `${ic(a)}/${ic(c)}`, same: Math.abs(ic(a) - ic(c)) < 0.2 && Math.abs(a.r.width - c.r.width) < 1 && Math.abs(a.r.height - c.r.height) < 1 && st(a) === st(c), size: `${Math.round(a.r.width)}x${Math.round(a.r.height)}`, style: st(a) };
}, [no, yes]);
const words = (l) => { const s = readFileSync(new URL("../../src/lib/i18n.ts", import.meta.url), "utf8").split(/^const (?:en|es|tr|pt|de|fr)\b/m)[Object.keys(LANGS).indexOf(l) + 1]; return (k) => s.match(new RegExp(`[ {]${k}: (?:"([^"]+)"|'([^']+)')`)).slice(1).find(Boolean); };
const run = Date.now().toString(36).slice(-5);
const home = async (p) => { await p.goto("http://localhost:8081/"); await p.waitForTimeout(2600); };

try {
  if (!only || only === "guest") {
    const p = await page(); await home(p);
    ok("the question and the wait line", await see(p, /Will it blow up\?.*Result in 7 days at the earliest/));
    ok("founder line on the reel", /Made by the PromoVote founder/.test(await vis(p)));
    const k = await keys(p, "Not for me", "Will blow up"); ok("both answers the same size", k?.same, JSON.stringify(k));
    await p.screenshot({ path: `${OUT}/a-en-390.png` });
    await tap(p, "Will blow up"); ok("guest: kept on this phone", await see(p, /Call kept on this phone/)); await p.waitForTimeout(900);
    let t = await vis(p); ok("guest: no scout number, no date, no split", !/You are scout|at the earliest|crowd split/.test(t) && /Sign in as a Scout and it counts/.test(t));
    await p.screenshot({ path: `${OUT}/b-guest-yes.png` });
    await tap(p, "Next promo"); await p.waitForTimeout(900); ok("next promo", /2 \/ 7/.test(await vis(p)));
    await tap(p, "Not for me"); await see(p, /Call kept/); await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/b-guest-no.png` });
    await tap(p, "Next promo"); await p.waitForTimeout(900); await tap(p, "Will blow up"); ok("after the 3rd call the keep sheet", await see(p, /See your results/));
    await tap(p, "Not now"); await tap(p, "Next promo"); await p.waitForTimeout(900); await tap(p, "Will blow up"); await p.waitForTimeout(600);
    ok("the 4th asks for sign in, no call saved", !/Call kept on this phone/.test((await vis(p)).split("|").slice(-12).join("|")) && /Sign in/.test(await vis(p))); await p.screenshot({ path: `${OUT}/guest-4th.png` });
    await tap(p, "Not now");
    // Menu
    await tap(p, "Today's Drop"); ok("menu rows", await see(p, /7 promos a day.*Following.*Nobody yet\. Tap Follow on a promo\..*New.*Newest promos first.*Team picks/)); await p.waitForTimeout(500);
    ok("menu progress is the calls made", /3 \/ 7/.test(await vis(p))); await p.screenshot({ path: `${OUT}/menu-en.png` });
    const st = await p.getByRole("radio").evaluateAll((r) => r.map((e) => [e.getAttribute("aria-label"), e.getAttribute("aria-checked"), document.activeElement === e]));
    ok("current row marked and focused", st.length === 4 && st[0][1] === "true" && st[0][2] && st.slice(1).every((x) => x[1] === "false"), JSON.stringify(st.map((x) => x.slice(1))));
    await p.keyboard.press("Escape"); await p.waitForTimeout(500); ok("Escape closes, still on the 4th promo", (await p.getByRole("radio").count()) === 0 && /4 \/ 7/.test(await vis(p)));
    ok("focus back on the title", await p.evaluate(() => /Today's Drop/.test(document.activeElement?.textContent || "")));
    await tap(p, "Today's Drop"); await tap(p, /Today's Drop, 7 promos/, { role: "radio" }); await p.waitForTimeout(500); ok("the current row only closes", /4 \/ 7/.test(await vis(p)));
    for (const [row, re, title] of [[/^Following,/, /Sign in and follow creators/, "Following"], [/^New,/, /Will it blow up\?|Called/, "New"], [/^Team picks,/, /Picked by the PromoVote team\. Never paid|No picks yet/, "Team picks"]]) {
      await tap(p, /^(Today's Drop|Following|New|Team picks)$/); await tap(p, row, { role: "radio" });
      ok(`list ${title}`, await see(p, re)); await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/list-${title.replace(" ", "")}.png` });
    }
    await tap(p, /^Sound on$/); ok("sound", (await p.getByRole("button", { name: "Sound off" }).count()) === 1);
    await tap(p, "Duel", { role: "link" }); await p.waitForTimeout(800); ok("duel opens", /duel/.test(p.url()));
    const slug = sql("select slug from promos where status = 'live' order by slug desc limit 1")[0].slug;
    await p.goto(`http://localhost:8081/?v=${slug}`); await p.waitForTimeout(2600);
    const title = sql(`select title from promos where slug = '${slug}'`)[0].title; ok("deep link plays first", (await vis(p)).includes(title), title);
    const v = await p.evaluate(() => [...document.querySelectorAll("video")].filter((e) => !e.paused).length); ok("one video plays", v === 1, v);
    console.log("errors", [...new Set(p.errs)]);
  }
  if (!only || only === "scout") {
    const p = await page(); await p.goto("http://localhost:8081/sign-in"); await p.waitForTimeout(1500); await signIn(p, `cem${run}@example.test`); await p.waitForTimeout(1500);
    await p.goto("http://localhost:8081/me"); await p.waitForTimeout(2000); await profile(p, "Cem Test", "cem" + run); await p.waitForTimeout(2500);
    await home(p); await tap(p, "Will blow up"); ok("saved", await see(p, /Call saved/)); await p.waitForTimeout(900);
    let t = await vis(p); const rank = sql(`select c.voter_ordinal n from calls c join profiles p on p.id = c.scout_profile_id where p.handle = 'cem${run}'`)[0].n;
    ok("scout number from the server", t.includes(`You are scout #${rank} on this promo.`), rank);
    const want = new Date(Date.now() + 7 * 864e5).toLocaleDateString("en", { day: "numeric", month: "long" });
    ok("earliest date only (the answer has no latest date)", t.includes(`Result ${want} at the earliest`) && !/at the latest/.test(t), want);
    const n = sql(`select count(*) n from calls where promo_id = (select c.promo_id from calls c join profiles p on p.id = c.scout_profile_id where p.handle = 'cem${run}')`)[0].n;
    ok("split only from 5 calls", n < 5 ? /The crowd split shows from 5 calls/.test(t) && !/Made the same call/.test(t) : /Made the same call/.test(t), n); await p.screenshot({ path: `${OUT}/b-scout-yes.png` });
    await tap(p, "Next promo"); await p.waitForTimeout(900); await tap(p, "Not for me"); await see(p, /Call saved/); await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/b-scout-no.png` });
    // Same call, an answer that also carries the latest date and a split from 5 (the app side is ready for both).
    await p.route(/\/v1\/calls/, async (r) => { const a = await r.fetch(), j = await a.json(); j.call.finalBy = new Date(Date.parse(j.call.resolvesAt) + 14 * 864e5).toISOString(); j.call.split = { total: 8, blowUpPct: 64 }; await r.fulfill({ response: a, json: j }); });
    await tap(p, "Next promo"); await p.waitForTimeout(900); await tap(p, "Will blow up"); ok("both dates", await see(p, /Opens .* at the earliest, .* at the latest\./)); ok("split from 5", await see(p, /Made the same call \| 64%/)); await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/b-scout-range.png` });
    await p.unroute(/\/v1\/calls/); await p.route(/\/v1\/calls/, (r) => r.abort());
    await tap(p, "Next promo"); await p.waitForTimeout(900); await tap(p, "Will blow up"); ok("a failed save is never a ticket", await see(p, /Your call was not saved\./)); await p.screenshot({ path: `${OUT}/b-failed.png` });
    await p.unroute(/\/v1\/calls/); await tap(p, "Try again"); ok("retry saves", await see(p, /Call saved/));
    await tap(p, "Follow", { ms: 800 }).catch(() => {});
    // An earlier call after a reload: scout number, both dates (/v1/me/state sends them).
    const slug = sql(`select pr.slug from calls c join profiles p on p.id = c.scout_profile_id join promos pr on pr.id = c.promo_id where p.handle = 'cem${run}' order by c.created_at limit 1`)[0].slug;
    await p.goto(`http://localhost:8081/?v=${slug}`); ok("earlier call", await see(p, /Called.*Will blow up.*Opens .* at the earliest, .* at the latest[\s\S]*You are scout #/)); await p.waitForTimeout(800); await p.screenshot({ path: `${OUT}/ticket-earlier.png` });
    console.log("errors", [...new Set(p.errs)]);
  }
  // Needs the large text export (WEB_DIR): the "..." button after a call, focus, block and the progress, the chain strip.
  if (only === "edges") {
    const strip = (p) => { p.strips = 0; p.on("request", (r) => { if (/chain_strip_view/.test(r.postData() || "")) p.strips += 1; }); return p; };
    const g = await page({ scale: 1.3 }); await g.goto("http://localhost:8081/play/dovelet"); await g.waitForTimeout(2600);
    await tap(g, "Will blow up"); await see(g, /Call kept/); await g.waitForTimeout(900); await g.screenshot({ path: `${OUT}/edge-play.png` });
    await tap(g, "More"); await g.waitForTimeout(600); await g.screenshot({ path: `${OUT}/edge-more.png` });
    for (const x of ["Save", "Share", "Report"]) ok(`large text ticket: ${x} in the sheet`, await g.getByRole("dialog").getByRole("button", { name: x, exact: true }).count());
    const f = await page(); await home(f); const more = f.getByRole("button", { name: /more$/ }).first(); await more.focus(); await f.keyboard.press("Enter"); await f.waitForTimeout(400);
    ok("focus stays when the details open", await f.evaluate(() => /less$/.test(document.activeElement?.textContent || ""))); await f.screenshot({ path: `${OUT}/edge-open.png` });
    await f.keyboard.press("Enter"); await f.waitForTimeout(400); ok("and when they close", await f.evaluate(() => /more$/.test(document.activeElement?.textContent || "")));
    const p = strip(await page({ width: 320, height: 568, scale: 1.3 })); await p.goto("http://localhost:8081/sign-in"); await p.waitForTimeout(1500); await signIn(p, `ece${run}@example.test`); await p.waitForTimeout(1500);
    await p.goto("http://localhost:8081/me"); await p.waitForTimeout(2000); await profile(p, "Ece Test", "ece" + run); await p.waitForTimeout(2500);
    p.strips = 0; await home(p); await p.waitForTimeout(1500); ok("no room: the chain strip is not counted", p.strips === 0 && !/friend/i.test((await vis(p)).split("Will it")[0]), p.strips);
    const q = strip(await open(b, { ctx: p.context() })); await q.addInitScript(() => { globalThis.__fontScale = 1; }); await q.setViewportSize({ width: 390, height: 844 }); await home(q); await q.waitForTimeout(1500);
    ok("with room it shows and counts once", q.strips === 1, q.strips); await q.screenshot({ path: `${OUT}/edge-strip.png` });
    await tap(q, "More"); await tap(q, /^Block @/); await q.waitForTimeout(1500); await tap(q, "Will blow up"); await see(q, /Call saved/); await q.waitForTimeout(900);
    const t = await vis(q); const [, at, size] = t.match(/(\d) \/ (\d)/) || []; ok("after a block the counter starts at the promo in view", at === "1" && +size < 7, `${at} / ${size}`); await q.screenshot({ path: `${OUT}/edge-block.png` });
  }
  // SIZES=360x700x1.15,320x568x1.25 checks other sizes and text scales (with the large text export).
  const sizes = process.env.SIZES ? process.env.SIZES.split(",").map((x) => x.split("x").map(Number)) : process.env.BIG ? [[390, 844, 1.3], [390, 844, 2], [320, 568, 1.3], [320, 568, 2]] : [[390, 844, 0], [320, 568, 0]];
  if (!only || only === "langs") await Promise.all(Object.entries(LANGS).map(async ([l, locale]) => {
    const w = words(l);
    for (const [width, height, scale] of sizes) {
      const id = `${l}-${width}${scale ? "-" + Math.round(scale * 100) : ""}`;
      try {
        const p = await page({ locale, width, height, scale }); await home(p);
        const note = async (n) => { const x = await problems(p); if (!(await vis(p)).replace(/\s+/g, " ").includes(w("founder_made"))) x.push("no founder line"); ok(`${id} ${n}`, !x.length, x.length ? JSON.stringify(x) : ""); };
        const k = await keys(p, w("not_for_me"), w("will_blow_up")); ok(`${id} equal answers on screen`, k?.same, JSON.stringify(k));
        await p.screenshot({ path: `${OUT}/a-${id}.png` }); await note("feed");
        await tap(p, w("home_drop")); await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/menu-${id}.png` }); await note("menu"); await p.keyboard.press("Escape"); await p.waitForTimeout(600);
        if (scale === 2 || width === 320) { await tap(p, w("more_actions")); await p.waitForTimeout(700); await p.screenshot({ path: `${OUT}/more-${id}.png` }); ok(`${id} hidden lines in the sheet`, await p.getByRole("dialog").getByText(w("call_safe")).count()); await p.keyboard.press("Escape"); await p.waitForTimeout(600); }
        await tap(p, w(l < "f" ? "will_blow_up" : "not_for_me")); await p.waitForTimeout(1500); await p.screenshot({ path: `${OUT}/b-${id}.png` }); await note("ticket");
        await tap(p, w("call_next")); await p.waitForTimeout(700); await p.close();
      } catch (e) { ok(`${id} stopped`, false, e.message.split("\n")[0]); }
    }
  }));
} catch (e) { ok("stopped", false, e.message.split("\n")[0]); for (const q of b.contexts().flatMap((c) => c.pages())) { console.log(q.url(), (await vis(q)).slice(0, 400)); await q.screenshot({ path: `${OUT}/err.png` }); } }
console.log(`${res.filter((r) => r[1]).length} passed, ${res.filter((r) => !r[1]).length} failed`);
await b.close(); srv.close();
