// Run: node --test apps/mobile/tests/error-text.test.mjs
// Server answers are shown in the reader's language; chain words and the age rule are right (translation check 2026-12-22).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { errorKey } from "../src/lib/error-text.ts";

const root = new URL("../", import.meta.url), read = (p) => readFileSync(new URL(p, root), "utf8");
const i18n = read("src/lib/i18n.ts"), LANGS = ["en", "es", "tr", "pt", "de", "fr"];
const block = (l) => { const a = i18n.indexOf(l === "en" ? "const en = {" : `const ${l}: Partial`); return i18n.slice(a, i18n.indexOf("\n};", a)); };
const val = (l, k) => { const m = new RegExp(`(?:^|[\\s,{])${k}:\\s*("(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*')`).exec(block(l)); return m && m[1].slice(1, -1); };
const tsx = (dir = "src") => readdirSync(new URL(`${dir}/`, root)).flatMap((n) => { const p = `${dir}/${n}`; return statSync(new URL(p, root)).isDirectory() ? tsx(p) : /\.tsx$/.test(n) ? [p] : []; });

test("a code picks its text; no answer is a connection problem; unknown codes are plain, never English", () => {
  assert.equal(errorKey({ status: 400, code: "bio_links" }), "err_bio_links");
  assert.equal(errorKey({ status: 409, code: "no_free_seat" }), "z_no_free");
  assert.equal(errorKey({ status: 500, code: "server_error" }), "error");
  assert.equal(errorKey({ status: 400, code: "toString" }), "error");
  assert.equal(errorKey({ status: 0, code: "error" }), "net_err_p");
  assert.equal(errorKey(null), "net_err_p");
});

test("every error text exists in all 6 languages and is translated", () => {
  const keys = [...new Set([...read("src/lib/error-text.ts").matchAll(/(?:: |return )'([a-z0-9_]+)'/g)].map((m) => m[1]))].filter((k) => k !== "chain");
  assert.ok(keys.length > 18);
  for (const k of keys) for (const l of LANGS) {
    assert.ok(val(l, k), `${l} ${k}`);
    if (l !== "en") assert.notEqual(val(l, k), val("en", k), `${l} ${k} is English`);
  }
});

test("no screen shows the server's English sentence", () => {
  for (const f of tsx()) assert.doesNotMatch(read(f), /instanceof ApiError \? e\.message|: e\.message\)/, f);
});

test("a chain is made of links in the chain sense, not web links", () => {
  const bad = { es: /enlaces?/i, pt: /\blinks?\b/i, fr: /\bliens?\b/i, de: /\blinks?\b/i };
  const keys = ["z_live_links", "z_live_links_one", "z_start", "z_branch_p", "z_race_p", "z_behind", "z_behind_one", "z_climb_p", "z_links_to", "z_links_to_one", "z_loading_t", "z_inv_p", "z_inv_p_one"];
  for (const [l, re] of Object.entries(bad)) for (const k of keys) assert.doesNotMatch(val(l, k), re, `${l} ${k}`);
  assert.doesNotMatch(block("es"), /cazatalentos|Scout Score/);
});

test("Turkish: 18 year olds are included and hours are not seconds", () => {
  assert.match(val("tr", "terms"), /18 yaşında veya daha büyüğüm/);
  assert.match(val("tr", "legal_note"), /18 yaş ve üstü/);
  assert.match(val("tr", "onb_birth_note"), /18 yaş ve üstü/);
  assert.equal(val("tr", "z_hours_left"), "{n} sa");
});

test("one word for one thing: a call and a scout have the same name on every screen", () => {
  const other = { es: /pron[oó]stico|cazatalento/i, de: /Einschätzung|Ketten-Rennen/, fr: /\bavis pour|\b3 avis|dernier avis|un avis|pronostic|dénicheur/i, pt: /olheiro/i };
  for (const [l, re] of Object.entries(other)) assert.doesNotMatch(block(l), re, l);
});

test("a count of one never breaks the grammar: neutral wording or a singular form", () => {
  for (const l of ["en", "es", "pt", "de", "fr"]) {
    assert.match(val(l, "streak_weeks_one"), /\{n\}/, l);
    for (const k of ["drop_fresh", "act_week_followers", "act_week_calls", "reveal_right_t"].slice(0, l === "en" ? 3 : 4)) assert.match(val(l, k), /: \{n\}$/, `${l} ${k}`);
  }
  assert.equal((read("src/app/(tabs)/me.tsx").match(/tn\('streak_weeks', data\.streak\.weeks\)/g) || []).length, 2);
});

test("the last day counts: 'by' a date is not 'before' it", () => {
  assert.doesNotMatch(val("es", "outcome_wait"), /antes del/); assert.doesNotMatch(val("fr", "outcome_wait"), /avant le/);
});

test("yellow is never a text color: it cannot be read on the light theme (C.accent turns navy there)", () => {
  for (const f of tsx()) assert.doesNotMatch(read(f), /[^a-zA-Z]color: [^,}]*C\.lime/, f);
});

test("a refused chain name gets its own reason; a promo that was already sent is not a connection problem", () => {
  assert.equal(errorKey({ status: 400, code: "reserved_name" }, "chain"), "err_chain_name");
  assert.equal(errorKey({ status: 400, code: "bad_name" }, "chain"), "err_chain_name");
  assert.equal(errorKey({ status: 400, code: "reserved_name" }), "err_reserved");
  assert.equal(errorKey({ status: 409, code: "not_editable" }), "err_sent");
  assert.match(read("src/app/upload.tsx"), /e\.code === 'not_editable' && draftId && !fixId && submitted\.current === now\) \{ setDone\(true\)/);
});
