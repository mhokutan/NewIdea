// Run: node --test tests/admin-links.test.mjs
// Extra admin menu buttons from the secret ADMIN_EXTRA_LINKS: shown last, escaped, only /admin/ paths; anything wrong
// leaves the menu exactly as it is. Public pages never see it. Sample names only.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { extraLinks } from "../src/admin-links.js";

globalThis.HTMLRewriter = class { on() { return this; } transform(r) { return r; } };
const assets = { fetch: async (req) => new Response("asset:" + new URL(req.url).pathname, { headers: { "Content-Type": "text/html" } }) };
const AUTH = { Authorization: "Basic " + btoa("admin:pw-test-123") };
const get = async (path, links, headers = AUTH) => {
  const r = await worker.fetch(new Request("https://promovote.com" + path, { headers }), { ASSETS: assets, ADMIN_PASSWORD: "pw-test-123", ...(links === undefined ? {} : { ADMIN_EXTRA_LINKS: links }) }, { waitUntil() {}, passThroughOnException() {} });
  return { status: r.status, html: await r.text() };
};
const PAGE = "/admin/dropolis/oyun", GOOD = JSON.stringify([["Ornek", "Alt satir", "/admin/ornek"]]);

test("one extra button, last in the row, same look; nothing else on the page changes", async () => {
  const before = (await get(PAGE)).html, after = (await get(PAGE, GOOD)).html;
  const button = '<a href="/admin/ornek" class="grp"><b>Ornek</b><span>Alt satir</span></a>';
  assert.ok(after.includes(button + "</nav>"));
  assert.equal(after.replace(button, ""), before);
});

test("missing, broken or foreign values leave the menu as it is", async () => {
  const before = (await get(PAGE)).html;
  for (const x of ["", "{", "null", "5", '"x"', "{}", "[]", "[1]", "[[]]", '[["A","b","https://example.test"]]', '[["A","b","//example.test"]]', '[["A","b","/admin//example.test"]]', '[["A","b","/admin/../x"]]', '[["A","b","/admin"]]', '[["A","b","/other"]]', '[["A","b","javascript:alert(1)"]]', '[["","b","/admin/x"]]', '[["A","b","/admin/x\\" onclick=\\"y"]]', '[[1,2,3]]'])
    assert.equal((await get(PAGE, x)).html, before, x);
});

test("texts are escaped; the good ones of a mixed list stay", async () => {
  const html = (await get(PAGE, JSON.stringify([["<b>A&B", '"x"', "/admin/a?p=1&q=2"], ["Bad", "", "/x"], ["C", null, "/admin/c"]]))).html;
  assert.ok(html.includes('<a href="/admin/a?p=1&amp;q=2" class="grp"><b>&lt;b&gt;A&amp;B</b><span>&quot;x&quot;</span></a><a href="/admin/c" class="grp"><b>C</b><span></span></a></nav>'));
  assert.ok(!html.includes("Bad"));
  assert.equal(extraLinks(JSON.stringify(Array(20).fill(["A", "b", "/admin/a"]))).length, 6);
});

test("nobody without the login sees it, and public pages do not change", async () => {
  const out = await get(PAGE, GOOD, {});
  assert.equal(out.status, 401); assert.ok(!out.html.includes("Ornek"));
  for (const p of ["/", "/duel", "/terms"]) assert.equal((await get(p, GOOD, {})).html, (await get(p, undefined, {})).html, p);
});
