// Run: node --test tests/zincir-live-e2e.test.mjs
// End to end, signed out, against the REAL api.promovote.com (added after the 2026-12-13 live bug: the CSP blocked the
// API and the page fell back to sample data; mocked tests could not see it). The landing Worker runs locally
// (wrangler dev, CHAINS_ON=1); the browser asks for https://promovote.com/... and gets the local Worker's answer with
// its real headers, so the CSP and CORS are the ones visitors get. Skips when the API cannot be reached.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const DIR = fileURLToPath(new URL("..", import.meta.url));
const PORT = 8799;
let proc, browser, apiUp = false;

before(async () => {
  apiUp = await fetch("https://api.promovote.com/v1/chains/leaderboard").then((r) => r.ok, () => false);
  if (!apiUp) return;
  proc = spawn("npx", ["wrangler", "dev", "--local", "--ip", "127.0.0.1", "--port", String(PORT), "--inspector-port", "0", "--var", "CHAINS_ON:1"], { cwd: DIR, detached: true, stdio: ["ignore", "pipe", "pipe"] });
  await new Promise((ok, bad) => {
    let log = ""; const t = setTimeout(() => bad(new Error("worker did not start: " + log.slice(-600))), 90000);
    const on = (b) => { log += b; if (/Ready on/.test(log)) { clearTimeout(t); ok(); } };
    proc.stdout.on("data", on); proc.stderr.on("data", on);
  });
  const { chromium } = createRequire(import.meta.url)("playwright");
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); if (proc) try { process.kill(-proc.pid); } catch {} });

async function open(path, lang = "en-US", viewport) {
  const ctx = await browser.newContext({ locale: lang, extraHTTPHeaders: { "Accept-Language": lang }, ...(viewport ? { viewport } : {}) });
  const page = await ctx.newPage();
  const problems = [];
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  await page.route("https://promovote.com/**", async (route) => {
    const u = new URL(route.request().url());
    const r = await fetch(`http://127.0.0.1:${PORT}${u.pathname}${u.search}`, { headers: route.request().headers() });
    await route.fulfill({ status: r.status, headers: Object.fromEntries(r.headers), body: Buffer.from(await r.arrayBuffer()) });
  });
  // Third party scripts (analytics, Turnstile) are not part of this check and may be unreachable here.
  await page.route(/^https:\/\/(static\.cloudflareinsights\.com|challenges\.cloudflare\.com|cloudflareinsights\.com)\//, (r) => r.abort());
  await page.goto("https://promovote.com" + path, { waitUntil: "domcontentloaded" });
  if (path.startsWith("/zincir")) await page.waitForFunction(() => document.body.dataset.mode && document.body.dataset.mode !== "loading", null, { timeout: 30000 });
  return { page, ctx, problems };
}

test("/zincir signed out: guest race page with the real ranking, no error, no sample data, no CSP block", async (t) => {
  if (!apiUp) return t.skip("api.promovote.com not reachable");
  const { page, ctx, problems } = await open("/zincir");
  const text = await page.locator("body").innerText();
  assert.doesNotMatch(text, /did not load/i);
  assert.match(text, /chain race, season one/i);
  assert.match(text, /Start a chain\./);
  for (const w of ["Pixel Scouts", "Night Haulers", "Cozy Callers", "Etsy Hunters", "Mars Crew"]) assert.ok(!text.includes(w), w);
  assert.ok(!problems.some((p) => /Content Security Policy|CSP|blocked/i.test(p)), problems.join("\n"));
  // The ranking section of the guest page shows what the API has: chains or the honest empty line.
  const board = await (await fetch("https://api.promovote.com/v1/chains/leaderboard")).json();
  const race = await page.locator("#g-race").innerText();
  assert.doesNotMatch(race, /\bnull\b|undefined/);
  if (!board.chains.length) assert.match(race, /No chains yet/); else assert.match(race, new RegExp(board.chains[0].name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  await ctx.close();
});

test("home page banner in Turkish for a Turkish browser", async (t) => {
  if (!apiUp) return t.skip("api.promovote.com not reachable");
  const { page, ctx } = await open("/", "tr-TR");
  assert.match(await page.locator("[data-chain-banner]").innerText(), /Zincir yarışı başladı/i);
  await ctx.close();
});

test("/zincir and an invite page speak Turkish for ?lang=tr", async (t) => {
  if (!apiUp) return t.skip("api.promovote.com not reachable");
  let { page, ctx } = await open("/zincir?lang=tr", "en-US");
  assert.match(await page.locator("body").innerText(), /Zincirini kur\./);
  await ctx.close();
  ({ page, ctx } = await open("/z/ABCDEFGH2?lang=tr", "en-US"));
  await page.waitForFunction(() => !/aranıyor/i.test(document.getElementById("title").textContent), null, { timeout: 20000 });
  assert.match(await page.locator("#title").textContent(), /Davet bulunamadı|Davet yüklenemedi/);
  await ctx.close();
});

// Design hand-off 2026-12-14 (TASARIM.md "zincir"): at 1440 the guest page has two columns (join path left, the
// drawing and the season goal right) and a row of three steps; nothing is cut and nothing scrolls sideways.
for (const [lang, h1, goal] of [["en", /Start a chain\.\s*Win together\./, "1,000"], ["de", /Starte eine Kette\.\s*Gewinnt gemeinsam\./, "1.000"]]) {
  test(`/zincir?lang=${lang} at 1440: two columns, three steps, real goal, store choice, nothing cut`, async (t) => {
    if (!apiUp) return t.skip("api.promovote.com not reachable");
    const { page, ctx, problems } = await open(`/zincir?lang=${lang}`, "en-US", { width: 1440, height: 900 });
    assert.equal(await page.evaluate(() => document.body.dataset.mode), "signin");
    assert.ok(await page.isHidden("#phone"), "the app screens stay hidden for a guest");
    assert.match(await page.locator("#g-h1").innerText(), h1);
    const box = async (s) => page.locator(s).boundingBox();
    const copy = await box(".g-copy"), art = await box(".g-art");
    assert.ok(art.x >= copy.x + copy.width, "drawing sits right of the text");
    assert.ok(Math.abs(art.y + art.height / 2 - (copy.y + copy.height / 2)) < 200, "same row");
    const steps = await page.locator(".g-steps li").evaluateAll((li) => li.map((x) => Math.round(x.getBoundingClientRect().top)));
    assert.equal(steps.length, 3); assert.equal(new Set(steps).size, 1, "three steps in one row");
    const board = await (await fetch("https://api.promovote.com/v1/chains/leaderboard")).json();
    const want = (board.finish || 1000).toLocaleString(lang === "de" ? "de-DE" : "en-US");
    assert.equal(want, goal);
    assert.equal(await page.locator("#g-target").innerText(), want);
    assert.ok((await page.locator("#g-p").innerText()).includes(want), "the rule line carries the season goal");
    const cut = await page.evaluate(() => {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth) out.push("sideways scroll");
      for (const s of document.querySelectorAll("#g-h1 span")) if (s.scrollWidth > document.getElementById("g-h1").clientWidth + 1) out.push("headline " + s.textContent);
      for (const el of document.querySelectorAll("#guest h1,#guest h2,#guest p,#guest a")) { const r = el.getBoundingClientRect(); if (el.offsetParent && (r.right > innerWidth || r.left < 0)) out.push(el.textContent.slice(0, 30)); }
      return out;
    });
    assert.deepEqual(cut, []);
    // A computer has no store of its own: "Open in the app" shows both stores.
    assert.ok(await page.isHidden("#g-stores"));
    await page.click("#g-open");
    assert.ok(await page.isVisible("#g-ios")); assert.ok(await page.isVisible("#g-android"));
    assert.match(await page.getAttribute("#g-rules", "href"), new RegExp(`lang=${lang}$`));
    const text = await page.locator("body").innerText();
    if (lang !== "en") for (const w of ["Start a chain", "How it works", "Season goal", "Race rules", "Open in the app"]) assert.ok(!text.includes(w), `English left: ${w}`);
    assert.ok(!problems.some((p) => /Content Security Policy|CSP|blocked/i.test(p)), problems.join("\n"));
    await ctx.close();
  });
}
