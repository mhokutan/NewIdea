import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { codeFailKey } from "../src/lib/sign-in-text.ts"; import { searchCreators } from "../src/lib/creator-search.ts";
const src = (p) => readFileSync(new URL("../src/" + p, import.meta.url), "utf8");
test("a wrong or old code says what to do, in the app language", () => {
  assert.equal(codeFailKey({ code: "INVALID_OTP", status: 400 }), "code_wrong");
  for (const code of ["OTP_EXPIRED", "TOO_MANY_ATTEMPTS"]) assert.equal(codeFailKey({ code, status: 400 }), "code_old");
  assert.equal(codeFailKey({ code: "INVALID_EMAIL", status: 400 }), "email_wrong"); assert.equal(codeFailKey({ code: "EMAIL_LOGIN_SOON", status: 403 }), "email_soon");
  assert.equal(codeFailKey({ status: 429 }), "err_wait"); assert.equal(codeFailKey({ status: 500 }), "error");
  const i = src("lib/i18n.ts"); for (const k of ["email_wrong", "code_wrong", "code_old"]) assert.equal((i.match(new RegExp(k + ': "', "g")) || []).length, 6, k);
  assert.doesNotMatch(src("app/sign-in.tsx"), /r\.error\.message/);
});
test("the text for an old code names the button that is on screen", () => {
  const i = src("lib/i18n.ts"), blocks = i.split(/\nconst (?=(?:en|es|tr|pt|de|fr)\b[^\n]*\{)/).slice(1, 7); assert.equal(blocks.length, 6);
  for (const b of blocks) { const send = b.match(/send_code: ["']([^"']+)["']/)[1], old = b.match(/code_old: "([^"]+)"/)[1]; assert.ok(old.includes(send), old); }
});
test("searching also narrows the creators: by name, or by a promo in the answer", () => {
  const all = [{ handle: "haulingempire", name: "Hauling Empire" }, { handle: "poleris", name: "Poleris" }];
  const names = (q, p = []) => searchCreators(all, q, p).map((c) => c.handle);
  assert.deepEqual(names("  "), ["haulingempire", "poleris"]); assert.deepEqual(names("POLE"), ["poleris"]); assert.deepEqual(names("@hauling emp"), ["haulingempire"]);
  assert.deepEqual(names("truck", [{ creator: { handle: "haulingempire" } }]), ["haulingempire"]); assert.deepEqual(names("zzz", null), []);
});
