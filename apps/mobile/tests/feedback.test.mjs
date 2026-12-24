// Run: node --test apps/mobile/tests/feedback.test.mjs (Node 22.18+ strips the TypeScript types itself)
// Geri bildirim (in-app feedback): checks before sending, error messages, unread answers, texts in 6 languages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import brand from "../src/lib/brand.js";
import { checkFeedback, counter, diagLine, FB_TEXTS, fbText, sendErrorKey, TEXT_MAX, unseenCount } from "../src/lib/feedback-text.ts";

test("checks before sending match the API rules", () => {
  assert.equal(checkFeedback(null, "Hello there"), "fb_err_category");
  assert.equal(checkFeedback("praise", "Hello there"), "fb_err_category");
  assert.equal(checkFeedback("bug", "   "), "fb_err_empty");
  assert.equal(checkFeedback("bug", "!!"), "fb_err_empty");
  assert.equal(checkFeedback("bug", "x".repeat(TEXT_MAX + 1)), "fb_err_too_long");
  assert.equal(checkFeedback("bug", "x".repeat(TEXT_MAX)), null);
  assert.equal(checkFeedback("idea", "https://spam.example/buy"), "fb_err_links");
  assert.equal(checkFeedback("idea", "a.com b.com c.com d.com look"), "fb_err_links");
  assert.equal(checkFeedback("question", "Why does https://promovote.com/duel freeze?"), null);
  assert.equal(checkFeedback("complaint", "ok"), null);
  assert.equal(checkFeedback("bug", "Çok yavaş açılıyor"), null, "letters of every language count");
});

test("a failed send gets the right message, offline keeps the text", () => {
  assert.equal(sendErrorKey(null, undefined), "fb_err_offline");
  assert.equal(sendErrorKey(429, "too_fast"), "fb_err_too_fast");
  assert.equal(sendErrorKey(429, "daily_limit"), "fb_err_daily");
  assert.equal(sendErrorKey(429, "busy"), "fb_err_busy");
  assert.equal(sendErrorKey(400, "links_only"), "fb_err_links");
  assert.equal(sendErrorKey(400, "too_many_links"), "fb_err_links");
  assert.equal(sendErrorKey(400, "too_long"), "fb_err_too_long");
  assert.equal(sendErrorKey(503, "feedback_not_ready"), "fb_err_generic");
  assert.equal(sendErrorKey(500, "error"), "fb_err_generic");
  assert.equal(fbText("fb_err_daily", "tr", { n: 5 }), "Bugün 5 mesaj gönderdin. Yarın tekrar dene.");
  assert.equal(fbText("fb_err_too_long", "en", { max: 2000 }), "Keep it under 2000 characters.");
});

test("unread answers make the dot", () => {
  assert.equal(unseenCount(null), 0);
  assert.equal(unseenCount([]), 0);
  assert.equal(unseenCount([{ reply: null, replySeen: false }, { reply: "Thanks", replySeen: false }, { reply: "Hi", replySeen: true }]), 1);
});

test("counter and diagnostics line", () => {
  assert.deepEqual(counter("hello", "en"), { label: "5 of 2000", over: false });
  assert.equal(counter("x".repeat(2001), "de").over, true);
  assert.equal(diagLine({ appVersion: "1.1.0", platform: "ios", osVersion: "18.2", deviceModel: "iPhone 15", lang: "tr" }), brand.APP_NAME + " 1.1.0 · iOS 18.2 · iPhone 15 · TR");
  assert.equal(diagLine({ appVersion: null, platform: "web", osVersion: null, deviceModel: null, lang: "en" }), brand.APP_NAME + " · Web · EN");
});

test("6 languages, every key, no dashes, French marks never start a line", () => {
  const keys = Object.keys(FB_TEXTS.en);
  assert.deepEqual(Object.keys(FB_TEXTS).sort(), ["de", "en", "es", "fr", "pt", "tr"]);
  for (const [l, d] of Object.entries(FB_TEXTS)) {
    assert.deepEqual(Object.keys(d).sort(), [...keys].sort(), l);
    for (const [k, v] of Object.entries(d)) {
      assert.ok(v && v.trim() === v, `${l}.${k} empty or padded`);
      assert.ok(!/[\u2013\u2014]/.test(v), `${l}.${k} has a dash`);
      if (k.startsWith("fb_err_daily")) assert.match(v, /\{n\}/, `${l}.${k}`);
      if (k === "fb_err_too_long") assert.match(v, /\{max\}/, `${l}.${k}`);
    }
    if (l !== "en") assert.notEqual(d.fb_intro, FB_TEXTS.en.fb_intro, `${l} intro is translated`);
  }
  for (const v of Object.values(FB_TEXTS.fr)) assert.ok(!/ [?!:]/.test(v), `French uses a no break space: ${v}`);
  assert.equal(fbText("fb_send", "xx"), "Send", "unknown language falls back to English");
});

test("the screen shows people's text as plain Text, never as HTML", () => {
  const src = readFileSync(new URL("../src/app/feedback.tsx", import.meta.url), "utf8");
  assert.ok(!/dangerouslySetInnerHTML|WebView|innerHTML/.test(src));
  assert.match(src, /<Text style=\{styles\.msgText\}>\{item\.text\}<\/Text>/);
  assert.match(src, /<Text style=\{styles\.msgText\}>\{item\.reply\}<\/Text>/);
  const layout = readFileSync(new URL("../src/app/_layout.tsx", import.meta.url), "utf8");
  assert.match(layout, /name="feedback"/);
  const me = readFileSync(new URL("../src/app/(tabs)/me.tsx", import.meta.url), "utf8");
  assert.match(me, /<FeedbackEntry \/>/, "the Profile tab has the row for everyone");
});
