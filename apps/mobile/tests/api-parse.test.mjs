// Run: node --test apps/mobile/tests/api-parse.test.mjs
// Mac mini test 6 (2026-12-11, docs/review/2026-12-mac-test-zincir-6/REPORT.md, finding 4): a server that answered 200
// with an empty body crashed the app on Explore ("Cannot read property 'map' of undefined", r.hashtags.map).
// Every API answer now goes through a parser in src/lib/api-parse.ts. These tests feed each parser the broken answers
// a server, a proxy or a captive portal can give and check it never throws anything but BadResponse and always gives
// the shape the screens read.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as P from "../src/lib/api-parse.ts";

const HTML = "<!doctype html><html><body><h1>502 Bad Gateway</h1></body></html>";
// What readJson gives for each raw body, plus parsed values of the wrong type.
const BROKEN = [
  undefined, null, {}, [], "", "null", HTML, 0, 42, true, "text",
  P.readJson(""), P.readJson(HTML), P.readJson("null"), P.readJson("{"), P.readJson("[1,2]"),
  { promos: null, hashtags: "x", creators: 5, items: {}, profile: [], user: "me", chain: "c", invite: 1 },
  { promos: [null, 1, "x", {}, { id: 5 }], hashtags: [null, { tag: 3 }], creators: [{}], items: [{ kind: "result" }], nodes: "n", edges: [{}] },
];

// parser name -> what must always hold for the result (or "strict": BadResponse is the allowed answer to junk)
const SHAPES = {
  parseFeed: (r) => Array.isArray(r.promos),
  parseExplore: (r) => Array.isArray(r.promos),
  parseDrop: (r) => Array.isArray(r.promos) && typeof r.size === "number" && typeof r.day === "string",
  parseHome: (r) => Array.isArray(r.promos),
  parseHashtags: (r) => Array.isArray(r.hashtags) && r.hashtags.every((h) => typeof h.tag === "string"),
  parseCreators: (r) => Array.isArray(r.creators),
  parseState: (r) => r.calls && typeof r.calls === "object" && [r.saves, r.following, r.blocked].every(Array.isArray),
  parseScout: (r) => [r.open, r.results, r.saved, r.following].every(Array.isArray) && typeof r.score === "number",
  parseStudio: (r) => Array.isArray(r.links) && Array.isArray(r.promos) && typeof r.stats.d7.views === "number" && typeof r.profile.name === "string" && Array.isArray(r.profile.secondaryCategories),
  parseCreatorPerk: (r) => r.perk === null,
  parseMyPerks: (r) => Array.isArray(r.wallet) && Array.isArray(r.own),
  parseMyPromos: (r) => Array.isArray(r.promos) && typeof r.quota.left === "number",
  parseActivity: (r) => Array.isArray(r.items),
  parseMyChain: (r) => r.chain === null || typeof r.chain.id === "string",
  parseChainTree: (r) => r.root === null && Array.isArray(r.nodes) && Array.isArray(r.edges),
  parseChainBoard: (r) => Array.isArray(r.chains) && typeof r.finish === "number",
  parseFollow: (r) => typeof r.following === "boolean",
  parseHandle: (r) => r.available === false,
  parseFbMine: (r) => Array.isArray(r.items) && typeof r.unseen === "number",
  parseLinks: (r) => Array.isArray(r.links),
  parseDuel: (r) => typeof r.counted === "boolean",
  parseSubmit: (r) => typeof r.status === "string",
  parseStartChain: (r) => typeof r.chain.id === "string",
  parseOk: (r) => r.ok === true,
  // Writes that already happened on a 2xx: never reported as failed.
  parseOnboarding: (r) => r.ok === true && typeof r.handle === "string",
  parseFbSend: (r) => r.ok === true && r.item === null,
  // An answer that is useless as a whole: BadResponse (the screen's error state), never a crash later.
  parseProfile: "strict", parseMe: "strict", parseInvite: "strict", parseChainInvite: "strict", parseVote: "strict",
  parseClaimPerk: "strict", parseUploaded: "strict",
};

// List answers (UI review 1.1.2, PV-16): without their list the answer is broken, not empty, so BadResponse (the
// screen's error view) is allowed too; a real answer still always has the shape.
const MAY_REFUSE = new Set(["parseFeed", "parseExplore", "parseDrop", "parseHome", "parseHashtags", "parseCreators", "parseMyChain"]);

test("every parser survives empty, null, {}, wrong types and an HTML page", () => {
  for (const [name, shape] of Object.entries(SHAPES)) {
    const f = P[name];
    assert.equal(typeof f, "function", name);
    for (const b of BROKEN) {
      let r;
      try { r = f(b); } catch (e) {
        assert.ok((shape === "strict" || MAY_REFUSE.has(name)) && e instanceof P.BadResponse, `${name}(${JSON.stringify(b)}) threw ${e}`);
        continue;
      }
      if (shape !== "strict") assert.ok(shape(r), `${name}(${JSON.stringify(b)}) gave ${JSON.stringify(r)}`);
    }
  }
});

test("withId needs the id", () => {
  for (const b of BROKEN) assert.throws(() => P.withId("promo")(b), P.BadResponse);
  assert.deepEqual(P.withId("promo")({ ok: true, id: "p1" }), { ok: true, id: "p1" });
});

test("readJson: only JSON text is JSON", () => {
  assert.equal(P.readJson(""), undefined);
  assert.equal(P.readJson("   "), undefined);
  assert.equal(P.readJson(HTML), undefined);
  assert.equal(P.readJson(null), undefined);
  assert.equal(P.readJson(undefined), undefined);
  assert.equal(P.readJson("{"), undefined);
  assert.deepEqual(P.readJson('{"a":1}'), { a: 1 });
  assert.equal(P.readJson("null"), null);
});

test("errorOf: any failed body gives a code and a message", () => {
  for (const b of [...BROKEN, { error: "x" }, { error: { code: 5 } }]) {
    const e = P.errorOf(b);
    assert.equal(typeof e.code, "string"); assert.ok(e.code);
    assert.equal(typeof e.message, "string"); assert.ok(e.message);
  }
  assert.deepEqual(P.errorOf({ error: { code: "rate_limited", message: "Slow down" } }), { code: "rate_limited", message: "Slow down" });
});

const goodPromo = {
  id: "p1", slug: "p1", lang: "en", title: "T", description: null, tags: ["a", 3], extra: "dropped",
  video: { mp4: "https://x/v.mp4", webm: null, poster: null, hls: null, durationMs: 15000 },
  cta: { kind: "appstore", url: "https://apps.apple.com/x" }, hasPerk: false, liveAt: "2026-12-01",
  creator: { handle: "fox", name: "Fox", avatar: null, mono: "F", kind: "game", category: "games", verified: true },
};

test("good answers keep their data, unknown fields are dropped, bad items are left out", () => {
  const r = P.parseFeed({ promos: [goodPromo, { id: "no-creator" }, null, { ...goodPromo, id: "p2", video: "x", tags: null, creator: { handle: "c2" } }] });
  assert.equal(r.promos.length, 2);
  assert.equal(r.promos[0].title, "T");
  assert.deepEqual(r.promos[0].tags, ["a"]);
  assert.equal("extra" in r.promos[0], false);
  assert.equal(r.promos[1].video.mp4, null);
  assert.deepEqual(r.promos[1].tags, []);
  assert.equal(r.promos[1].creator.name, "c2");

  const h = P.parseHashtags({ hashtags: [{ tag: "cozy", count: 3 }, { tag: "" }, { count: 2 }, "x"] });
  assert.deepEqual(h.hashtags, [{ tag: "cozy", count: 3 }]);

  const me = P.parseMe({ user: { id: "u1", email: "a@b" }, account: { type: "creator", language: "tr" }, profile: { handle: "fox", name: "Fox", type: "creator", status: "active" }, needsOnboarding: false });
  assert.equal(me.user.id, "u1"); assert.equal(me.profile.handle, "fox"); assert.equal(me.account.type, "creator");
  assert.equal(P.parseMe({ user: { id: "u2" }, profile: "x" }).profile, null);
});

test("chain: an answer with a chain always has drawing and seats (ChainView reads them without a check)", () => {
  for (const extra of [{}, { drawing: null, seats: "x" }, { drawing: { near: [{ state: "live" }, { state: "bogus" }] }, seats: { people: [{}, { handle: "gul" }] } }]) {
    const r = P.parseMyChain({ chain: { id: "c1", name: "Fox" }, ...extra });
    assert.equal(r.chain.id, "c1");
    assert.ok(Array.isArray(r.drawing.near) && typeof r.drawing.body.count === "number" && typeof r.drawing.you.index === "number");
    assert.ok(Array.isArray(r.seats.people) && Array.isArray(r.seats.open) && typeof r.seats.total === "number");
    assert.ok(Array.isArray(r.lately));
    assert.equal(typeof r.chain.tier.reached, "number");
  }
  const t = P.parseChainTree({ root: { id: "me", name: "x" }, nodes: [{ id: "a" }, {}], edges: [{ from: "me", to: "a" }, { from: 1 }] });
  assert.equal(t.root.id, "me"); assert.equal(t.nodes.length, 1); assert.equal(t.edges.length, 1);
});

test("every API call in the app goes through a parser (except fire and forget calls)", () => {
  const api = readFileSync(fileURLToPath(new URL("../src/lib/api.ts", import.meta.url)), "utf8");
  const fb = readFileSync(fileURLToPath(new URL("../src/lib/feedback-api.ts", import.meta.url)), "utf8");
  // Calls whose answer is never read: events, view counts, saves, blocks, reports, deletes, flags (read by readFlags).
  const FREE = ["/v1/events/", "/v1/saves/", "/v1/blocks/", "/v1/reports", "/v1/me', { method: 'DELETE'", "/v1/app/flags", "/v1/me/perks/' + id"];
  for (const src of [api, fb]) {
    for (const m of src.matchAll(/\bcall(<[^>]*>)?\(([^\n]*)/g)) {
      if (m[0].startsWith("call<T>")) continue;
      const line = m[2];
      if (FREE.some((f) => line.includes(f))) continue;
      assert.match(line, /, (P\.)?(parse\w+|withId\([^)]*\))\)/, `call without a parser: ${line.slice(0, 80)}`);
    }
  }
  // The answer is read as text: an empty body or an HTML page is never res.json()'d into a throw.
  assert.doesNotMatch(api, /res\.json\(\)/);
});

test("PV-16: a broken list answer is an error, a real empty list is empty", () => {
  const BAD = [undefined, null, {}, "", { promos: "x", hashtags: { tag: 1 }, creators: 5, chain: "c" }];
  for (const b of BAD) {
    for (const f of [P.parseFeed, P.parseExplore, P.parseDrop, P.parseHome, P.parseHashtags, P.parseCreators, P.parseMyChain]) {
      assert.throws(() => f(b), P.BadResponse, `${f.name}(${JSON.stringify(b)})`);
    }
  }
  assert.deepEqual(P.parseFeed({ promos: [] }), { promos: [] });
  assert.deepEqual(P.parseExplore({ promos: [] }).promos, []);
  assert.deepEqual(P.parseDrop({ day: "2026-12-14", size: 7, promos: [] }), { day: "2026-12-14", size: 7, promos: [] });
  assert.deepEqual(P.parseHome({ tab: "new", promos: [] }).promos, []);
  assert.deepEqual(P.parseHashtags({ hashtags: [] }), { hashtags: [] });
  assert.deepEqual(P.parseCreators({ creators: [] }), { creators: [] });
  // The server's "no chain" answer stays "no chain".
  assert.equal(P.parseMyChain({ chain: null, seats: { total: 5 } }).chain, null);
  assert.equal(P.parseMyChain({ chain: { id: "c1", name: "Fox" } }).chain.id, "c1");
});

// Mac test 1.2.0, Y1: the scout's own avatar comes from /v1/me and must reach the Profile tab.
test("parseMe keeps the profile avatar (null when missing)", async () => {
  const { parseMe } = await import("../src/lib/api-parse.ts");
  const base = { user: { id: "u1", email: "a@b.test" }, profile: { handle: "scouty", name: "Scouty", type: "scout", status: "active" } };
  assert.equal(parseMe({ ...base, profile: { ...base.profile, avatar: "https://api.promovote.com/media/profiles/p/avatar-x.jpg" } }).profile.avatar, "https://api.promovote.com/media/profiles/p/avatar-x.jpg");
  assert.ok(!parseMe(base).profile.avatar);
  const src = (await import("node:fs")).readFileSync(new URL("../src/app/(tabs)/me.tsx", import.meta.url), "utf8");
  assert.match(src, /<Header name=\{p\.name\} handle=\{p\.handle\} avatar=\{p\.avatar \?\? null\} sub=\{t\('scout'\)\}/);
  assert.match((await import("node:fs")).readFileSync(new URL("../src/app/edit-profile.tsx", import.meta.url), "utf8"), /setBanner\(up\.url\);\n\s*\/\/[^\n]*\n\s*refreshMe\(\)\.catch/);
});
