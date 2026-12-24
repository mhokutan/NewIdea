// An invite that survives the install from Google Play (Android): the real module over a fake Play and a fake phone storage.
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import { stripTypeScriptTypes } from "node:module";
import { cleanInviteCode } from "../src/lib/invite-code.ts";
const src = (p) => readFileSync(new URL("../src/" + p, import.meta.url), "utf8");
const js = stripTypeScriptTypes(src("lib/install-source.ts").replace(/^import .*$/gm, "")).replace(/^export /gm, "");
function phone({ referrer = "", os = "android", failPlay = false, failSave = false } = {}) {
  const kept = new Map(), events = []; const s = { referrer, failPlay, failSave };
  const m = new Function("Application", "SecureStore", "Platform", "api", "cleanInviteCode", js + "; return { reportInstallSource, inviteFromReferrer };")(
    { getInstallReferrerAsync: async () => { if (s.failPlay) throw new Error("x"); return s.referrer; } },
    { getItemAsync: async (k) => kept.get(k) ?? null, setItemAsync: async (k, v) => { if (s.failSave) throw new Error("x"); kept.set(k, v); } }, { OS: os }, { event: (n) => events.push(n) }, cleanInviteCode);
  return { ...m, events, s };
}
// Exactly what the invite page puts in the Google Play link.
const FROM_PAGE = "utm_source=invite&utm_medium=chain&z=K7QX4M2PZA";
test("the first open after an install from an invite page gives the code, once", async () => {
  const p = phone({ referrer: FROM_PAGE });
  assert.equal(await p.reportInstallSource(), "K7QX4M2PZA"); assert.deepEqual(p.events, ["install_from_other"]);
  assert.equal(await p.reportInstallSource(), null, "never again"); assert.equal(p.events.length, 1);
});
test("no invite: other sources, broken codes, iPhone, Play without an answer", async () => {
  for (const referrer of ["", "utm_source=google-play&utm_medium=organic", "utm_source=hauling_empire&z=K7QX4M2PZA", "utm_source=invite", "utm_source=invite&z=..%2Fme", "utm_source=invite&z=short"]) assert.equal(await phone({ referrer }).reportInstallSource(), null, referrer);
  assert.equal(await phone({ referrer: FROM_PAGE, os: "ios" }).reportInstallSource(), null);
  const p = phone({ referrer: FROM_PAGE, failPlay: true }); assert.equal(await p.reportInstallSource(), null);
  p.s.failPlay = false; assert.equal(await p.reportInstallSource(), "K7QX4M2PZA", "asked again on the next open");
  assert.equal(await phone({ referrer: FROM_PAGE, failSave: true }).reportInstallSource(), null, "not remembered: not shown, so it can never come back at every start");
});
test("the app opens that invite only when no link opened one", () => {
  assert.match(src("app/_layout.tsx"), /fromStore\.current\?\.then\(\(code\) => \{ if \(code && !pendingInvite\.code\) setTimeout\(\(\) => router\.push\(\{ pathname: '\/z\/\[code\]', params: \{ code \} \}\), 50\); \}\)/);
});
