import { chromium, serve, open, vis, S, sql, tap, see, ok, signIn, profile, res } from "./lib.mjs";
const srv = await serve(), b = await chromium.launch(); const run = Date.now().toString(36).slice(-5);
const page = await open(b); const shot = (n) => page.screenshot({ path: `${S}/flow/e2-${n}.png` });
try {
  await page.goto("http://localhost:8081/");
  ok("ilk ekranda misafir satiri", await see(page, /Will this promo blow up\? Make your call/));
  ok("ilk acilista yaris penceresi yok", !/chain race is on/i.test(await vis(page)));
  await tap(page, "Will blow up"); ok("1. tahmin telefonda", await see(page, /Call kept on this phone/));
  await tap(page, /^Next promo/); await page.waitForTimeout(900);
  ok("satir ilk tahminden sonra yok", !/Will this promo blow up/.test(await vis(page)));
  await tap(page, "Not for me"); await page.waitForTimeout(400); await tap(page, /^Next promo/); await page.waitForTimeout(900);
  await tap(page, "Will blow up"); ok("3. tahminden sonra Sakla penceresi", await see(page, /See your results/)); await shot("keep");
  await tap(page, "Sign in"); await signIn(page, `ann${run}@example.test`);
  ok("giristen hemen sonra Profilini bitir", await see(page, /Finish your profile/, 8000)); await shot("onb");
  await tap(page, "Finish profile"); await profile(page, "Ayşe Yılmaz");
  ok("profil olustu", await see(page, /@ayse/i, 9000) || sql(`select handle from profiles where handle like 'ayse%'`).length > 0); await shot("me");
  await page.waitForTimeout(2500);
  const u = sql(`select p.id, p.handle from profiles p join user u on u.id = p.owner_user_id where u.email = 'ann${run}@example.test'`)[0];
  ok("3 misafir tahmini hesaba gecti", sql(`select count(*) n from calls where scout_profile_id = '${u?.id}'`)[0].n === 3, `@${u?.handle}`);
  // Chain: start one, send an invite.
  await tap(page, "Chain", { role: "tab" }).catch(() => tap(page, "Chain")); await page.waitForTimeout(700);
  if (/chain race is on/i.test(await vis(page))) { ok("yaris penceresi 3 tahminden sonra", true); await tap(page, "Later"); }
  const nm = page.getByLabel("Chain name", { exact: true }); await nm.waitFor(); ok("zincir yok ekraninda kod alani", /Have an invite code/.test(await vis(page)));
  await nm.fill("Kuzey " + run); await tap(page, /Start a chain/i);
  ok("zincir kuruldu", await see(page, new RegExp("Kuzey " + run, "i"), 8000)); await shot("chain");
  await tap(page, /Send an invite|Invite/i).catch(() => {}); await page.waitForTimeout(1200);
  await tap(page, "Race", { role: "tab", ms: 2500 }).catch(() => tap(page, "Race")); ok("yaris ekrani", await see(page, /First to one thousand/i)); await shot("race");
  let code = sql(`select code from chain_invites where inviter_profile_id = '${u.id}'`)[0]?.code; ok("davet olustu", !!code);
  // A new person opens the link in small letters, as a guest without an account.
  const p2 = await open(b); await p2.goto(`http://localhost:8081/z/${code.toLowerCase()}`);
  ok("kucuk harfli davet acildi", await see(p2, /Take the seat/i, 9000)); await p2.screenshot({ path: S + "/flow/e2-inv.png" });
  await tap(p2, /Take the seat/i); await signIn(p2, `bob${run}@example.test`);
  ok("profil yoksa anlasilir yazi", await see(p2, /Finish your profile first/, 9000)); await p2.screenshot({ path: S + "/flow/e2-inv2.png" });
  await tap(p2, /Finish my profile/i); await profile(p2, "Bob Test", "bob" + run);
  ok("profilden sonra koltuk kendiliginden alindi", await see(p2, /You are in/, 9000));
  ok("koltuk dogru hesapta", sql(`select p.handle from chain_members m join profiles p on p.id = m.profile_id where m.inviter_profile_id = '${u.id}'`).map((r) => r.handle).join() === "bob" + run);
  console.log("hatalar", [...new Set([...page.errs, ...p2.errs])].filter((e) => !/supported source/.test(e)));
} catch (e) { ok("akis durdu", false, e.message.split("\n")[0]); await shot("err"); for (const p of b.contexts().flatMap((c) => c.pages())) console.log(p.url(), (await vis(p)).slice(0, 500)); }
await page.context().storageState({ path: S + "/flow/ann.json" }); await b.close(); srv.close();
