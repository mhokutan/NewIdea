// Onboarding flow in a browser against a mocked API (no live data, no network). Build the web app first:
//   npx expo export -p web --output-dir /tmp/web-x   then   node scripts/web-flow/onboarding-flow.mjs /tmp/web-x <scenario> [shot.png]
// Scenarios: ok, turkish, noname, flaky (first 3 username checks lose the connection), down; add "-full" to press "Create profile", "-double-full" for a double tap,
// "-taken409-full" for a username taken at Create.
// 2026-12-22: the scout sign up is one screen (sign-up.mjs runs it against the real API); its button is always on.
// Proof 2026-12-21 (docs/release/1.2.0/KOK-NEDEN-ANDROID-KAYIT.md): 1.1.1 + flaky = Next stays off with no text forever; 1.2.0 = retries, then on.
import http from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const [dist, scenario, shot] = process.argv.slice(2);
const types = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".png": "image/png", ".ttf": "font/ttf", ".json": "application/json", ".ico": "image/x-icon" };
const srv = http.createServer((req, res) => {
  let p = join(dist, decodeURIComponent(req.url.split("?")[0]));
  if (!existsSync(p) || statSync(p).isDirectory()) p = existsSync(p + ".html") ? p + ".html" : join(dist, "index.html");
  res.writeHead(200, { "Content-Type": types[extname(p)] || "application/octet-stream" });
  res.end(readFileSync(p));
}).listen(0);
const port = srv.address().port;

const NAME = scenario.includes("turkish") ? "Şükrü Öz" : scenario.includes("noname") ? "" : "Alex Rivera";
const me = { user: { id: "u1", email: "x@example.test", name: NAME }, account: null, profile: null, needsOnboarding: true };
let handleCalls = 0, onboardingPosted = 0;
const b = await chromium.launch();
const page = await b.newPage({ viewport: { width: 390, height: 844 }, locale: "en-US" });
page.setDefaultTimeout(4000);
if (process.env.DBG) { page.on("request", (r) => console.log("REQ", r.method(), r.url().slice(0, 100))); page.on("console", (m) => console.log("CON", m.type(), m.text().slice(0, 160))); }
await page.route(/(api\.promovote\.com|localhost:87\d\d)\//, async (route) => {
  const u = new URL(route.request().url());
  const p = u.pathname;
  const cors = { "Access-Control-Allow-Origin": `http://localhost:${port}`, "Access-Control-Allow-Credentials": "true", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS" };
  if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
  const realFulfill = route.fulfill.bind(route);
  route.fulfill = (o) => realFulfill({ ...o, headers: { ...cors, ...(o.headers || {}) } });
  if (p === "/v1/app/flags") return route.fulfill({ json: { chainIntro: false, chainRace: false } });
  if (p.startsWith("/v1/handles/")) {
    handleCalls++;
    // flaky: the first 3 handle checks fail at the network level (a lost connection), then the API answers.
    if (scenario.includes("flaky") && handleCalls <= 3) return route.abort("failed");
    if (scenario.includes("down")) return route.abort("failed");
    return route.fulfill({ json: { handle: p.split("/").pop(), available: true, reason: null } });
  }
  if (p === "/v1/me") return route.fulfill({ json: me });
  if (p === "/v1/onboarding" || p === "/v1/me/onboarding") {
    onboardingPosted++; (globalThis.postTimes ||= []).push(Date.now() % 100000);
    if (scenario.includes("taken409") && onboardingPosted === 1) return route.fulfill({ status: 409, json: { error: { code: "handle_unavailable", message: "That handle is not available." } } });
    await new Promise((r) => setTimeout(r, scenario.includes("double") ? 3000 : 600));
    // The account now has a profile, as on the live API.
    me.needsOnboarding = false; me.profile = { handle: "alexrivera", name: NAME || "Alex", type: "scout", status: "active" };
    return route.fulfill({ json: { ok: true, handle: "alexrivera" } });
  }
  if (p.startsWith("/api/auth/get-session")) return route.fulfill({ json: { session: { id: "s1", userId: "u1", expiresAt: "2099-01-01T00:00:00Z" }, user: { id: "u1", name: NAME, email: "x@example.test" } } });
  if (p === "/v1/drop") return route.fulfill({ json: { day: "2026-12-21", size: 7, promos: [] } });
  if (p.startsWith("/v1/feed") || p.startsWith("/v1/home") || p.startsWith("/v1/explore")) return route.fulfill({ json: { promos: [] } });
  if (p === "/v1/flags") return route.fulfill({ json: { chainIntro: false, chainRace: false } });
  return route.fulfill({ json: {} });
});
await page.goto(`http://localhost:${port}/me`);
await page.waitForTimeout(2500);
const out = { scenario, name: NAME };
for (const [label, v] of [["Day", "05"], ["Month", "06"], ["Year", "1990"]]) await page.getByLabel(label, { exact: true }).fill(v).catch(() => {});
await page.waitForTimeout(scenario.includes("flaky") ? 30000 : 2500);
const handleBox = page.getByLabel("Username", { exact: true });
out.handle = await handleBox.inputValue().catch(() => null);
out.text = (await page.locator("body").innerText()).split("\n").filter((l) => /username|link|connect|check|letters|taken|Retry|Try again/i.test(l)).slice(0, 6);
out.handleCalls = handleCalls;
if (scenario.includes("full")) {
  await page.getByRole("checkbox").first().click().catch(() => {});
  const finish = page.getByRole("button", { name: /^(Create profile|Save my ticket)$/ }).last();
  await finish.scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
  if (scenario.includes("double")) {
    // Two real taps on the same spot 120 ms apart, no waiting for the button (a double tap on a phone).
    const bx = await finish.boundingBox();
    await page.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2);
    await page.waitForTimeout(120);
    await page.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2);
    await page.waitForTimeout(3500);
  }
  else await finish.click().catch(() => {});
  await page.waitForTimeout(1500);
  out.onboardingPosted = onboardingPosted; out.postTimes = globalThis.postTimes;
  out.after = (await page.locator("body").innerText()).split("\n").filter((l) => /taken|missing|Username|alex/i.test(l)).slice(0, 6);
  out.handleAfter = await page.getByLabel("Username", { exact: true }).inputValue().catch(() => null);
  out.nameAfter = await page.getByLabel("Display name", { exact: true }).inputValue().catch(() => null);
}
if (shot) await page.screenshot({ path: shot });
console.log(JSON.stringify(out));
await b.close(); srv.close();
