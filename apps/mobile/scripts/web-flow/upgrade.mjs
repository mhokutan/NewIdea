// Upgrade: sign up, call and start a chain on 1.1.1, then open 1.2.0 on the same browser storage.
import { chromium, serve, open, vis, S, sql, tap, see, ok, signIn, site } from "./lib.mjs";
// The old build still has the sign up in three steps.
async function profile(page, name, handle) {
  await tap(page, /Scout/); await page.getByLabel("Display name", { exact: true }).fill(name); await page.getByLabel("Username", { exact: true }).fill(handle);
  for (const [l, v] of [["Day", "05"], ["Month", "06"], ["Year", "1990"]]) await page.getByLabel(l, { exact: true }).fill(v);
  await page.waitForTimeout(900); await tap(page, "Next"); await tap(page, "Games"); await page.getByRole("checkbox").first().click(); await tap(page, "Create profile");
}
site.dist = S + "/web-e2e-old"; const srv = await serve(), b = await chromium.launch(), run = Date.now().toString(36).slice(-5);
const p = await open(b); await p.addInitScript(() => 0);
try {
  await p.goto("http://localhost:8081/sign-in"); await p.waitForTimeout(2500);
  if (/chain race is on/i.test(await vis(p))) { console.log("not: 1.1.1'de yaris penceresi giris ekraninin ustunde"); await tap(p, "Later"); }
  await signIn(p, `up${run}@example.test`); await p.waitForTimeout(1500);
  await p.goto("http://localhost:8081/me"); await p.waitForTimeout(2500); if (/chain race is on/i.test(await vis(p))) await tap(p, "Later");
  await profile(p, "Uma Upgrade", "uma" + run); await p.waitForTimeout(2500);
  ok("1.1.1'de hesap kuruldu", sql(`select 1 from profiles where handle = 'uma${run}'`).length);
  const keys = await p.evaluate(() => Object.keys(localStorage));
  site.dist = S + "/web-e2e-new"; await p.goto("http://localhost:8081/me"); 
  ok("1.2.0 ayni hesapla acildi", await see(p, new RegExp("uma" + run, "i"), 9000)); await p.screenshot({ path: "e4-me.png" });
  await p.goto("http://localhost:8081/"); await p.waitForTimeout(3000);
  if (/chain race is on/i.test(await vis(p))) await tap(p, "Later");
  ok("kasifte misafir satiri yok", !/Will this promo blow up\?/.test(await vis(p)));
  await tap(p, "Will blow up"); ok("yukseltmeden sonra tahmin kaydedildi", await see(p, /Call saved/)); await p.screenshot({ path: "e4-call.png" });
  await p.waitForTimeout(600); ok("sunucuda 1 tahmin", sql(`select count(*) n from calls c join profiles p on p.id = c.scout_profile_id where p.handle = 'uma${run}'`)[0].n === 1);
  console.log("1.1.1 anahtarlari", keys.join(","), "hatalar", [...new Set(p.errs)].filter((e) => !/supported source/.test(e)));
} catch (e) { ok("durdu", false, e.message.split("\n")[0]); console.log(p.url(), (await vis(p)).slice(0, 500)); }
await b.close(); srv.close();
