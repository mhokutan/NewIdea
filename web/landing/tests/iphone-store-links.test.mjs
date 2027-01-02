// Run: node --test tests/iphone-store-links.test.mjs   Account pages: an iPhone never gets the Google Play link, others do.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker from "../src/index.js";
const PLAY = 'a[href^="https://play.google.com/"]';
globalThis.HTMLRewriter = class { on(sel) { (this.s ||= []).push(sel); return this; } transform(r) { if (!this.s?.some((x) => x.includes(PLAY))) return r; return new Response(r.body.pipeThrough(new TextDecoderStream()).pipeThrough(new TransformStream({ start() { this.t = ""; }, transform(c) { this.t += c; }, flush(k) { k.enqueue(this.t.replace(/<a [^>]*href="https:\/\/play\.google\.com\/[\s\S]*?<\/a>/g, "")); } })).pipeThrough(new TextEncoderStream()), r); } };
const ASSETS = { fetch: async (r) => new Response(readFileSync(new URL("../public" + new URL(r.url).pathname + ".html", import.meta.url)), { headers: { "Content-Type": "text/html" } }) };
const get = async (path, ua) => (await worker.fetch(new Request("https://promovote.com" + path, { headers: { "User-Agent": ua } }), { ASSETS }, { waitUntil() {}, passThroughOnException() {} })).text();
test("account pages", async () => {
  for (const g of ["otherleft", "sneakymug", "cakelane", "slidelow", "dropolis"]) {
    for (const ua of ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)"]) assert.doesNotMatch(await get("/creators/" + g, ua), /play\.google\.com/, g);
    assert.match(await get("/creators/" + g, "Mozilla/5.0 (Linux; Android 16; Pixel 10)"), /play\.google\.com/, g);
  }
});
