// A page that says "no scripts" in its text is served without the visit counter; the marker is the only way in.
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { isApplePhone, noScriptPage } from "../src/index.js";
const pub = new URL("../public/", import.meta.url);
test("only the exact marker turns the counter off", () => {
  assert.equal(noScriptPage('<head><meta name="page-scripts" content="none"></head>'), true);
  assert.equal(noScriptPage("<head></head><p>no scripts</p>"), false);
});
test("a page that promises no scripts has the marker and no script", () => {
  for (const d of readdirSync(pub, { withFileTypes: true }).filter((x) => x.isDirectory()))
    for (const f of ["privacy.html", "support.html"]) {
      const p = new URL(`${d.name}/${f}`, pub);
      if (!existsSync(p)) continue;
      const h = readFileSync(p, "utf8");
      if (/This page has no scripts/.test(h)) assert.ok(noScriptPage(h), `${d.name}/${f}`);
      if (noScriptPage(h)) assert.ok(!/<script/i.test(h), `${d.name}/${f}`);
    }
});
test("only iPhone and iPad lose the Google Play link", () => {
  assert.equal(isApplePhone("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), true);
  assert.equal(isApplePhone("Mozilla/5.0 (Linux; Android 15; Pixel 8)"), false);
  assert.equal(isApplePhone(null), false);
});
