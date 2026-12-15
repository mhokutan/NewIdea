// Run: node --test apps/mobile/tests/i18n-keys.test.mjs
// Every text key in the English dictionary is used somewhere in src (cleanup 2026-12-15, 22 unused keys removed).
// A key counts as used when it appears quoted ('key', "key" or `key`) outside the dictionaries, when it is the `_one`
// plural form of a used key (lib/i18n tn), or when it starts with a prefix that code builds at run time (DYNAMIC).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";

const root = new URL("../", import.meta.url);
const files = (dir = "src") => readdirSync(new URL(`${dir}/`, root)).flatMap((n) => {
  const p = `${dir}/${n}`;
  return statSync(new URL(p, root)).isDirectory() ? files(p) : /\.tsx?$/.test(n) ? [p] : [];
});

// Built at run time: me.tsx t(`st_${u.status}`) for the upload status (draft, in_review, live, rejected).
const DYNAMIC = ["st_"];

const i18n = readFileSync(new URL("src/lib/i18n.ts", root), "utf8");
const enStart = i18n.indexOf("const en = {");
const en = i18n.slice(enStart, i18n.indexOf("\n};", enStart));
const keys = [...new Set([...en.matchAll(/(?:^|[\s,{])([a-z][a-z0-9_]*):\s*["']/gm)].map((m) => m[1]))];
const corpus = [i18n.slice(i18n.indexOf("const DICTS")), ...files().filter((f) => f !== "src/lib/i18n.ts").map((f) => readFileSync(new URL(f, root), "utf8"))].join("\n");
const esc = (k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function used(k) {
  if (DYNAMIC.some((p) => k.startsWith(p))) return true;
  if (new RegExp(`['"\`]${esc(k)}['"\`]`).test(corpus)) return true;
  return k.endsWith("_one") && used(k.slice(0, -4));
}

test("the English dictionary was read", () => {
  assert.ok(keys.length > 400, `${keys.length} keys`);
  assert.ok(keys.includes("will_blow_up") && keys.includes("call_after_one"));
});

test("every text key is used in src (add a run time prefix to DYNAMIC if code builds keys)", () => {
  const unused = keys.filter((k) => !used(k));
  assert.deepEqual(unused, []);
});

test("the dynamic prefixes still match real keys", () => {
  for (const p of DYNAMIC) assert.ok(keys.some((k) => k.startsWith(p)), p);
  assert.match(readFileSync(new URL("src/app/(tabs)/me.tsx", root), "utf8"), /t\(`st_\$\{u\.status\}`/);
});
