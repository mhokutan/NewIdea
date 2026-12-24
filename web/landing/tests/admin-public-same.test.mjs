// The panel work must not change the public site: every public answer of the old code (BASE_DIR, default ../base) and
// of this code is byte for byte the same, headers included. Skipped when the old copy is not there.
import { test } from "node:test"; import assert from "node:assert/strict"; import { existsSync } from "node:fs"; import { pathToFileURL } from "node:url"; import { resolve } from "node:path";
import { env } from "../yerel/veri.mjs"; import now from "../src/index.js";
const dir = process.env.BASE_DIR || resolve(import.meta.dirname, "../base");
test("public pages and APIs are unchanged", { skip: !existsSync(dir) }, async () => {
  const old = (await import(pathToFileURL(dir + "/src/index.js"))).default, H = "https://promovote.com";
  const reqs = ["/", "/?lang=tr", "/index.html", "/explore", "/duel", "/privacy", "/zincir", "/zincir-kurallar", "/zincir-kurallar?lang=tr", "/z/ABC123", "/styles.css", "/office-track.js", "/yok", "/.well-known/assetlinks.json", "/.well-known/apple-app-site-association", "/.well-known/security.txt", "/creators/x", "/@x", "/media/yok.mp4", "/api/v", "/api/duel", "/api/waitlist", "/api/sv", "/administrator", "/robots.txt", "/sitemap.xml"].map((p) => [H + p, {}]);
  reqs.push(["https://www.promovote.com/x", {}], ["https://developer.promovote.com/", {}], [H + "/api/waitlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"email":"bozuk"}' }], [H + "/api/duel", { method: "POST", body: "{}" }]);
  for (const [u, i] of reqs) {
    const f = async (w) => { try { const r = await w.fetch(new Request(u, i), env(), { waitUntil() {}, passThroughOnException() {} }); return [r.status, [...r.headers], Buffer.from(await r.arrayBuffer()).toString("base64")]; } catch (e) { return ["hata", e.message]; } };
    assert.deepEqual(await f(now), await f(old), u);
  }
});
