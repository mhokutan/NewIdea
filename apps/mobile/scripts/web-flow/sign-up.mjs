// The one screen sign up against the real API code and a local database (README): guest call to ticket to profile, missing
// parts, taken username, under 18, the creator path, the interests question. Pictures of each state go to $E2E_DIR/flow.
import { chromium, serve, open, vis, S, sql, tap, see, ok, signIn, profile, birth, save, res } from "./lib.mjs";
import { existsSync, mkdirSync } from "node:fs";
mkdirSync(S + "/flow", { recursive: true });
const MEDIA = new URL("../../../../web/landing/public", import.meta.url).pathname;
const srv = await serve(), b = await chromium.launch(), run = Date.now().toString(36).slice(-6);
const only = process.argv[2];
async function start(email, { call = true, width = 390, height = 844 } = {}) {
  const page = await open(b, { width, height });
  // Posters of our own promos from the repository, never from the live site.
  await page.route(/https:\/\/promovote\.com\/media\/.*\.(jpg|png|webp)/, (r) => { const f = MEDIA + new URL(r.request().url()).pathname; return existsSync(f) ? r.fulfill({ path: f }) : r.abort(); });
  page.sent = []; page.on("request", (r) => { const u = new URL(r.url()); if (r.method() === "OPTIONS") return; if (u.pathname === "/v1/events/app") page.sent.push(JSON.parse(r.postData()).name); if (["/v1/onboarding", "/v1/me"].includes(u.pathname) && r.method() !== "GET") page.sent.push([r.method(), u.pathname, r.postData()]); });
  await page.goto("http://localhost:8081/"); await see(page, /Will blow up/, 9000);
  if (call) { await tap(page, call === "no" ? "Not for me" : "Will blow up"); await see(page, /kept on this phone/); }
  await tap(page, "Profile", { role: "tab", ms: 1500 }).catch(() => tap(page, "Profile"));
  await tap(page, "Sign in"); await signIn(page, email); await see(page, /Last step/, 9000);
  page.shot = (n) => page.screenshot({ path: `${S}/flow/su-${n}.png` });
  return page;
}
const user = (e) => sql(`select count(*) n from user where email = '${e}'`)[0].n;
const count = (p, e) => p.sent.filter((x) => x === e).length;
const post = (p) => p.sent.filter((x) => x[1] === "/v1/onboarding").map((x) => JSON.parse(x[2]));
const jobs = {
  async main() {
    const e = `main${run}@example.test`, p = await start(e); await p.waitForTimeout(900);
    ok("ticket of the guest call", await see(p, /Put your name on the ticket.*WILL BLOW UP.*Save it within 24 hours of your call/)); await p.shot("ticket");
    ok("no interests, no bio, no account type", !/What are you into|Short bio|How will you use/.test(await vis(p)));
    await save(p); await p.waitForTimeout(700); await p.shot("missing");
    const t = await vis(p);
    ok("missing parts said in words", /Check the name/.test(t) && /Choose your date of birth to continue/.test(t) && /Tick this box to continue/.test(t) && /Something is missing above/.test(t));
    ok("nothing sent yet", post(p).length === 0 && count(p, "onb_submit") === 0);
    await p.getByLabel("Display name", { exact: true }).fill("Deniz " + run); ok("fixed part loses its message", !/Check the name/.test(await vis(p)));
    ok("username is free", await see(p, /\| Free \|/));
    await birth(p, "31", "02", "1990"); ok("a date that does not exist", await see(p, /Enter a valid birth date/));
    await birth(p, "05", "06", "1990"); await p.getByRole("checkbox").first().click();
    ok("all messages gone", !/missing above|to continue/.test(await vis(p))); await p.shot("filled");
    const bx = await p.getByRole("button", { name: "Save my ticket" }).last(); await bx.scrollIntoViewIfNeeded(); const r = await bx.boundingBox();
    await p.mouse.click(r.x + 60, r.y + 20); await p.mouse.click(r.x + 60, r.y + 20); // a double tap
    ok("profile made", await see(p, new RegExp("@ \\| deniz" + run + ".* 1 \\| Open calls"), 9000)); await p.waitForTimeout(2500);
    const body = post(p); ok("sent once, without bio, links, interests", body.length === 1 && !("bio" in body[0]) && !("links" in body[0]) && !("interests" in body[0]), JSON.stringify(body));
    ok("guest call is on the account", sql(`select count(*) n from calls c join profiles p on p.id = c.scout_profile_id where p.handle = 'deniz${run}'`)[0].n === 1);
    ok("funnel events once each", ["onb_view", "onb_step_basics", "onb_submit", "onboarding_done"].every((x) => count(p, x) === 1) && count(p, "onb_fail") === 0, JSON.stringify(p.sent.filter((x) => /^onb/.test(x))));
    // The interests question after the drop.
    await tap(p, "Feed", { role: "tab", ms: 1500 }).catch(() => tap(p, "Feed")); await p.waitForTimeout(800);
    const toEnd = async () => { for (let i = 0; i < 12 && !/Keep watching/.test(await vis(p)); i++) { await p.mouse.move(195, 420); await p.mouse.wheel(0, 844); await p.waitForTimeout(500); } };
    await toEnd(); await tap(p, "Keep watching"); ok("interests asked once", await see(p, /What are you into/)); await p.waitForTimeout(400); await p.shot("interests");
    await tap(p, "Games"); await tap(p, "Keep watching"); await p.waitForTimeout(1800); await p.shot("watching");
    ok("watching goes on", !/What are you into|Keep watching/.test(await vis(p)) && /Will blow up/.test(await vis(p)));
    ok("interests saved", sql(`select interests from profiles where handle = 'deniz${run}'`)[0].interests === '["games"]');
  },
  async skip() {
    const e = `skip${run}@example.test`, p = await start(e, { call: false });
    ok("no call: no ticket, plain words", /About you/.test(await vis(p)) && !/ticket|WILL BLOW UP/i.test(await vis(p))); await p.shot("noticket");
    await profile(p, "Skip " + run); await see(p, /@ \| skip/, 9000);
    await p.route("**/v1/me?*", (r) => (r.request().method() === "PATCH" ? r.abort() : r.fallback()));
    await tap(p, "Feed", { role: "tab", ms: 1500 }).catch(() => tap(p, "Feed")); await p.waitForTimeout(800);
    const toEnd = async () => { for (let i = 0; i < 12 && !/Keep watching/.test(await vis(p)); i++) { await p.mouse.move(195, 420); await p.mouse.wheel(0, 844); await p.waitForTimeout(500); } };
    await toEnd(); await tap(p, "Keep watching"); await see(p, /What are you into/); await tap(p, "Not now"); await p.waitForTimeout(1500);
    ok("skip goes on watching", !/What are you into|Keep watching/.test(await vis(p)));
    await p.mouse.move(195, 420); await p.mouse.wheel(0, -844); await p.waitForTimeout(700); await toEnd(); await p.waitForTimeout(500);
    await tap(p, "Keep watching"); await p.waitForTimeout(1300); ok("never asked again on this phone", !/What are you into|Keep watching/.test(await vis(p)));
  },
  async taken() {
    const [h, h2] = sql("select handle from profiles limit 2").map((x) => x.handle), e = `taken${run}@example.test`, p = await start(e, { call: "no" });
    ok("the other answer on the ticket", /NOT FOR ME/.test(await vis(p)));
    await p.getByLabel("Display name", { exact: true }).fill("Taken"); await p.getByLabel("Username", { exact: true }).fill(h);
    ok("taken, with one suggestion", await see(p, new RegExp(`That username is taken.*Use @${h.slice(0, 19)}_\\d+`))); await p.shot("taken");
    await tap(p, new RegExp(`^Use @${h.slice(0, 19)}`)); const v = await p.getByLabel("Username", { exact: true }).inputValue();
    ok("one tap takes it, checked free", v.startsWith(h.slice(0, 19) + "_") && await see(p, /\| Free \|/), v);
    // The check cannot run: no suggestion, and the server's 409 brings the person back with everything kept.
    await p.route("**/v1/handles/**", (r) => r.abort()); await p.getByLabel("Username", { exact: true }).fill(h2); await birth(p, "05", "06", "1990"); await p.getByRole("checkbox").first().click(); await p.waitForTimeout(700);
    await save(p); ok("409: taken said at the field", await see(p, /That username is taken/)); await p.waitForTimeout(800);
    ok("no suggestion without a check", !/Use @/.test(await vis(p)));
    ok("everything kept", (await p.getByLabel("Display name", { exact: true }).inputValue()) === "Taken" && (await p.getByLabel("Year", { exact: true }).inputValue()) === "1990" && count(p, "onb_fail") === 1);
    await p.unroute("**/v1/handles/**"); await p.getByLabel("Username", { exact: true }).fill("t" + run); await save(p); ok("then the profile is made", await see(p, new RegExp("@ \\| t" + run), 9000));
  },
  async young() {
    const e = `young${run}@example.test`, p = await start(e); ok("user row before", user(e) === 1);
    await p.getByLabel("Display name", { exact: true }).fill("Young " + run); await birth(p, "05", "06", String(new Date().getFullYear() - 15)); await p.getByRole("checkbox").first().click(); await save(p);
    ok("calm end screen", await see(p, /PromoVote is for people 18 and older\..*No profile was made and your email address was not kept/, 9000)); await p.waitForTimeout(1500); await p.shot("young");
    const t = await vis(p); ok("no way back to the date, no account buttons", !/Date of birth|Sign out|Delete account|Try again/.test(t));
    ok("nothing about the person is left in the database", user(e) === 0 && ["account", "session"].every((x) => sql(`select count(*) n from ${x} where userId not in (select id from user)`)[0].n === 0) && sql(`select count(*) n from verification where identifier like '%${e}%'`)[0].n === 0);
    const session = await p.evaluate(async () => (await fetch("http://localhost:8798/v1/me", { credentials: "include" })).status); ok("signed out", session === 401, session);
    await tap(p, "OK"); ok("goes on as a guest", await see(p, /Will blow up/, 6000)); await tap(p, "Profile", { role: "tab", ms: 1500 }).catch(() => tap(p, "Profile")); ok("guest card", await see(p, /Sign in/));
  },
  // Refused, left by the tab bar (not OK); then an adult signs in on the same phone and signs out: never told "under 18".
  async young2() {
    const e = `yo${run}@example.test`, e2 = `adult${run}@example.test`, p = await start(e, { call: false }), tab = (n) => tap(p, n, { role: "tab", ms: 1500 }).catch(() => tap(p, n));
    await p.getByLabel("Display name", { exact: true }).fill("Yo " + run); await birth(p, "05", "06", String(new Date().getFullYear() - 15)); await p.getByRole("checkbox").first().click(); await save(p);
    await see(p, /18 and older\./, 9000); await tab("Feed"); await see(p, /Will blow up/); await tab("Profile"); ok("the end screen waits for OK", await see(p, /No profile was made/)); await tab("Feed");
    const swipe = async () => { await p.mouse.move(195, 420); await p.mouse.wheel(0, 844); await p.waitForTimeout(800); };
    for (let i = 0; i < 3; i++) { await tap(p, "Will blow up"); await p.waitForTimeout(500); if (i < 2) await swipe(); }
    await see(p, /See your results|Keep your calls|Sign in/); await tap(p, /^(Sign in|See your results|Keep my calls)/); await signIn(p, e2); await p.waitForTimeout(2000);
    if (!/Last step/.test(await vis(p))) await tap(p, "Finish profile", { ms: 2000 }).catch(() => tab("Profile"));
    ok("the second account gets the form", await see(p, /Last step/, 9000)); await tap(p, "Sign out"); await p.waitForTimeout(1500);
    const t = await vis(p); ok("signed out: a guest, no under 18 words", !/18 and older|No profile was made/.test(t) && /Sign in/.test(t), t.slice(0, 160));
  },
  // Create overtakes the username check on a slow network: the field ends with an answer about the name it shows.
  async slow() {
    const e = `slow${run}@example.test`, p = await start(e, { call: false }), h = p.getByLabel("Username", { exact: true });
    await p.getByLabel("Display name", { exact: true }).fill("Slow"); await birth(p, "05", "06", "1990"); await p.getByRole("checkbox").first().click(); await p.waitForTimeout(900);
    await p.route("**/v1/handles/**", async (r) => { await p.waitForTimeout(700); await r.fallback(); }); await p.route("**/v1/onboarding?*", async (r) => { if (r.request().method() === "POST") await p.waitForTimeout(3000); await r.fallback(); });
    await p.getByLabel("Display name", { exact: true }).fill("App Review"); await save(p); await p.waitForTimeout(2200); // "appreview" is taken, and written by the app itself
    ok("the name does not change while it is sent", (await h.inputValue()) === "appreview" && !/taken/.test(await vis(p)));
    ok("then taken, with a suggestion", await see(p, /That username is taken.*Use @appreview_\d+/, 9000)); await p.waitForTimeout(1500);
    ok("the name still stands, nothing hangs", (await h.inputValue()) === "appreview" && !/Checking this username/.test(await vis(p))); await p.shot("slow");
    // The person types another name while the taken one is on its way.
    await h.fill("haulingempire"); await save(p); await p.waitForTimeout(500); await h.fill("s" + run); await p.waitForTimeout(6000);
    ok("the refused name was sent", post(p).at(-1).handle === "haulingempire" && post(p).length === 2);
    const t = await vis(p); ok("the new name keeps its own answer, and the old one is named", /\| Free \|/.test(t) && /@haulingempire: That username is taken/.test(t) && !/Checking this/.test(t), t.slice(-300));
  },
  async creator() {
    const e = `biz${run}@example.test`, p = await start(e);
    await p.getByLabel("Display name", { exact: true }).fill("Fox " + run); await birth(p, "05", "06", "1990");
    await tap(p, "Not now"); ok("Not now goes to the feed", await see(p, /Today's Drop/)); await tap(p, "Profile", { role: "tab", ms: 1500 }).catch(() => tap(p, "Profile"));
    ok("typed values wait", (await p.getByLabel("Display name", { exact: true }).inputValue()) === "Fox " + run);
    await p.getByRole("button", { name: /Open a Creator account/ }).click(); ok("creator steps", await see(p, /Step 1 of 3.*Your business/)); await p.waitForTimeout(400); await p.shot("creator");
    await tap(p, "Back"); ok("back keeps the values", await see(p, /Last step/) && (await p.getByLabel("Year", { exact: true }).inputValue()) === "1990");
    await p.getByRole("button", { name: /Open a Creator account/ }).click(); await p.waitForTimeout(600); await tap(p, "Next"); await see(p, /Step 2 of 3/); await tap(p, "Games");
    ok("bio is required", await p.getByRole("button", { name: "Next", exact: true }).isDisabled());
    await p.getByLabel("Description", { exact: true }).first().fill("A small puzzle game about foxes."); await tap(p, "Next"); await see(p, /Step 3 of 3/); await p.getByRole("checkbox").first().click();
    ok("a link is required", await p.getByRole("button", { name: "Create profile" }).isDisabled());
    await p.getByLabel("Links 1", { exact: true }).fill("example.com/fox"); await save(p); await p.waitForTimeout(2500); await p.shot("creator-done");
    ok("creator made with bio and link", sql(`select p.type, p.bio, (select count(*) from profile_links l where l.profile_id = p.id) links from profiles p join user u on u.id = p.owner_user_id where u.email = '${e}'`).map((x) => `${x.type} ${x.links} ${!!x.bio}`).join() === "creator 1 true");
    ok("steps counted once", ["onb_step_basics", "onb_step_about", "onb_step_links"].every((x) => count(p, x) === 1));
  },
};
for (const [n, f] of Object.entries(jobs)) { if (only && !only.split(",").includes(n)) continue; console.log("--", n); try { await f(); } catch (e) { ok(n + " stopped", false, e.message.split("\n")[0]); const p = b.contexts().at(-1).pages()[0]; await p.screenshot({ path: S + "/flow/su-err.png" }); console.log((await vis(p)).slice(0, 500)); } const er = [...new Set(b.contexts().flatMap((c) => c.pages()).flatMap((p) => p.errs))].filter((x) => !/supported source/.test(x)); if (er.length) console.log("page errors", er); for (const c of b.contexts()) await c.close(); }
console.log(res.filter((r) => r[1]).length, "of", res.length); await b.close(); srv.close(); process.exit(res.every((r) => r[1]) ? 0 : 1);
