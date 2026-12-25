// The app's name lives in one place (src/lib/brand.js). Nothing a person reads may carry a name written by hand.
import { test } from "node:test"; import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs"; import { fileURLToPath } from "node:url";
import brand from "../src/lib/brand.js"; import { FB_TEXTS, diagLine, fbText } from "../src/lib/feedback-text.ts";
const ROOT = fileURLToPath(new URL("../", import.meta.url));
const files = (d) => readdirSync(d).flatMap((f) => (statSync(d + f).isDirectory() ? files(d + f + "/") : /\.(ts|tsx|js)$/.test(f) ? [d + f] : []));
const plain = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((l) => l.replace(/(^|\s)\/\/.*$/, "")).join("\n");

// Kept on purpose: these are addresses and technical names, not the app's name.
const KEPT = [
  /https:\/\/(api\.)?promovote\.com/g, // the site and the API keep their address (links, terms, privacy, guidelines)
  /(support|hello)@promovote\.com/g, // support mail
  /promovote\.com\/@/g, // the profile link shown at sign up
  /promovote:(\\?\/)?/gi, // the app's link scheme (and its pattern in lib/scheme-link.ts)
  /(scheme|storagePrefix): 'promovote'/g, // sign in: scheme and storage keys (a change would sign everyone out)
  /'promovote_(cookie|session_data)'/g, // the same storage keys, read by lib/name-card
  /X-PromoVote-Test/g, // header the server knows
];
test("no name is written by hand in the app's code: only addresses and technical names stay", () => {
  for (const f of files(ROOT + "src/")) {
    if (f.endsWith("lib/brand.js")) continue;
    let s = plain(readFileSync(f, "utf8")); for (const k of KEPT) s = s.replace(k, "");
    assert.doesNotMatch(s, /promo ?vote/i, f.slice(ROOT.length));
  }
});
test("whatever the name is, only lib/brand.js has it", () => {
  for (const f of files(ROOT + "src/")) {
    if (f.endsWith("lib/brand.js")) continue;
    let s = plain(readFileSync(f, "utf8")); for (const k of KEPT) s = s.replace(k, "");
    assert.ok(!s.includes(brand.APP_NAME), f.slice(ROOT.length));
  }
  assert.ok(!readFileSync(ROOT + "app.json", "utf8").includes(brand.APP_NAME));
});
test("app.json: the shown texts take the name from lib/brand.js, the ids stay", () => {
  const raw = JSON.parse(readFileSync(ROOT + "app.json", "utf8")).expo, c = JSON.parse(brand.withName(JSON.stringify(raw)));
  assert.equal(raw.name, "{app}"); assert.equal(c.name, brand.APP_NAME); assert.ok(!JSON.stringify(c).includes("{app}"));
  assert.ok(!/PromoVote/.test(JSON.stringify(raw))); assert.ok(JSON.stringify(c).includes(`${brand.APP_NAME} uses your photos`));
  assert.deepEqual([c.slug, c.scheme, c.ios.bundleIdentifier, c.android.package], ["promovote", "promovote", "com.miapera.promovote", "com.miapera.promovote"]);
  assert.match(readFileSync(ROOT + "app.config.ts", "utf8"), /JSON\.parse\(withName\(JSON\.stringify\(ctx\.config\)\)\)/);
});
test("every way to a text fills the name in; Turkish puts no ending on it", () => {
  const s = readFileSync(ROOT + "src/lib/i18n.ts", "utf8");
  assert.match(s, /=> withName\(DICTS\[lang\]\[key\] \|\| en\[key\]\)/); assert.match(s, /return d\[k\] \? withName\(d\[k\]\) : t\(key\)/);
  assert.equal((s.match(/DICTS\[/g) || []).length, 2, "no other read of the dictionaries");
  assert.doesNotMatch(s, /\{app\}['’](?=\p{L})/u);
  for (const l of Object.keys(FB_TEXTS)) for (const k of Object.keys(FB_TEXTS[l])) { assert.doesNotMatch(FB_TEXTS[l][k], /PromoVote/); assert.doesNotMatch(fbText(k, l), /\{app\}/, `${l} ${k}`); }
  assert.ok(fbText("fb_reply_from", "tr").startsWith(brand.APP_NAME));
  assert.ok(diagLine({ appVersion: "1.3.0", platform: "ios", osVersion: "27.0", deviceModel: null, lang: "en" }).startsWith(brand.APP_NAME + " 1.3.0"));
});
test("the iPhone's permission texts carry the name in all six languages", () => {
  const { locales } = JSON.parse(readFileSync(ROOT + "app.json", "utf8")).expo;
  assert.equal(Object.keys(locales).length, 6);
  for (const f of Object.values(locales)) { const s = readFileSync(ROOT + f, "utf8"); assert.match(s, /\{app\}/, f); assert.doesNotMatch(s, /PromoVote|\{app\}['’]\p{L}/u, f); }
  assert.match(readFileSync(ROOT + "app.config.ts", "utf8"), /config\.locales = [\s\S]*withName\(JSON\.stringify\(require\(String\(file\)\)\)\)/);
});
