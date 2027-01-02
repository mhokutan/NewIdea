// Run: node --test tests/games.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { GAMES, LANGS, RATINGS, gamesList } from "../src/games.js";
import worker from "../src/index.js";

const ASSETS = { fetch: async (r) => { const f = new URL("../public" + new URL(r.url).pathname, import.meta.url); return existsSync(f) ? new Response(readFileSync(f)) : new Response("", { status: 404 }); } };
const get = (path, init = {}, env = {}) => worker.fetch(new Request("https://promovote.com" + path, init), { ASSETS, ...env }, {});

test("the file: small, readable from inside a game, short cache, no cookie", async () => {
  const r = await get("/games/v1.json", { headers: { Origin: "capacitor://localhost" } }), body = await r.text();
  assert.equal(r.status, 200); assert.equal(r.headers.get("Access-Control-Allow-Origin"), "*"); assert.match(r.headers.get("Content-Type"), /application\/json; charset=utf-8/);
  assert.equal(r.headers.get("Cache-Control"), "public, max-age=300"); assert.equal(r.headers.get("Set-Cookie"), null);
  assert.ok(new TextEncoder().encode(body).length < 6000, "under 6 KB"); assert.deepEqual(JSON.parse(body), JSON.parse(JSON.stringify(gamesList())));
  assert.equal((await get("/games/v1.json", { method: "OPTIONS" })).status, 204); assert.equal((await get("/games/v1.json", { method: "POST", body: "x" })).status, 405);
  assert.equal(await (await get("/games/v1.json", { method: "HEAD" })).text(), "");
});

test("every game has what the format promises", () => {
  const l = gamesList(); assert.equal(l.v, 1); assert.equal(l.on, true); assert.equal(new Set(l.games.map((g) => g.id)).size, l.games.length);
  l.games.forEach((g, i) => {
    assert.equal(g.order, i + 1); assert.match(g.id, /^[a-z]{3,20}$/); assert.ok(g.name && g.name.length <= 20); assert.ok(g.ios || g.android, g.id + " is in a store");
    assert.deepEqual(Object.keys(g.line).sort(), [...LANGS].sort()); for (const [k, v] of Object.entries(g.line)) assert.ok(v.length > 5 && v.length <= 34 && !/[\u2013\u2014]/.test(v), `${g.id} ${k}`);
    if (g.ios) assert.match(g.ios.url, /^https:\/\/apps\.apple\.com\/app\/id\d{9,10}$/);
    if (g.android) assert.match(g.android.url, /^https:\/\/play\.google\.com\/store\/apps\/details\?id=com\.[a-z.]+&referrer=utm_source%3D\{from\}%26/);
  });
});

test("every store entry has its age, so a game can hide what is rated above it", () => {
  for (const g of gamesList().games) { if (g.ios) assert.ok([4, 9, 13, 16, 18].includes(g.ios.age), g.id); if (g.android) assert.ok(RATINGS.includes(g.android.rating), g.id); }
  const seen = (own) => gamesList().games.filter((g) => g.ios && Number.isInteger(g.ios.age) && g.ios.age <= own).map((g) => g.id);
  assert.ok(!seen(4).includes("haulingempire")); assert.ok(seen(13).includes("dropolis"));
});

test("ages as read in the stores on 2026-12-31 to 2027-01-02; a store where the game is not out is null, a game in no store is not in the file", () => {
  assert.deepEqual(gamesList().games.map((g) => [g.id, g.ios && g.ios.age, g.android && g.android.rating]), [["haulingempire", 13, "everyone"], ["dropolis", 4, "everyone"], ["cakelane", null, "everyone"], ["slidelow", null, "everyone10"], ["otherleft", null, "everyone10"], ["sneakymug", null, "everyone"]]);
  for (const id of ["cakelane", "slidelow", "otherleft", "sneakymug"]) assert.equal(gamesList().games.find((g) => g.id === id).ios, null);
});

test("any origin may read the list, also when it is off or asked without an origin", async () => {
  for (const Origin of ["https://localhost", "capacitor://localhost", "https://example.com", "null", null]) for (const env of [{}, { GAMES_LIST: "off" }]) assert.equal((await get("/games/v1.json", Origin ? { headers: { Origin } } : {}, env)).headers.get("Access-Control-Allow-Origin"), "*");
});

test("the source id fits both stores", () => {
  for (const from of GAMES.map((g) => g.id)) for (const g of gamesList().games) {
    if (g.ios) assert.equal(new URL(g.ios.url.replace("{from}", from)).search, "", "no unchecked campaign number");
    if (g.android) assert.equal(new URL(g.android.url.replace("{from}", from)).searchParams.get("referrer"), `utm_source=${from}&utm_medium=game&utm_campaign=our-games`);
  }
});

test("main switch: the list is empty, whatever the case of the word", async () => {
  for (const v of ["off", " OFF "]) assert.deepEqual(await (await get("/games/v1.json", {}, { GAMES_LIST: v })).json(), { v: 1, on: false, games: [] });
  assert.equal((await (await get("/games/v1.json", {}, { GAMES_LIST: "" })).json()).on, true);
});

test("icons: small, readable from inside a game; nothing else under /games answers", async () => {
  for (const g of gamesList().games) { const r = await get(new URL(g.icon).pathname); assert.equal(r.status, 200, g.icon); assert.equal(r.headers.get("Access-Control-Allow-Origin"), "*"); assert.ok((await r.arrayBuffer()).byteLength < 15000); }
  assert.equal((await get("/games/icons/none-1.jpg")).status, 404);
});

test("the example in the document is the real file", () => {
  assert.deepEqual(JSON.parse(readFileSync(new URL("../../../docs/games-list.example.json", import.meta.url), "utf8")), JSON.parse(JSON.stringify(gamesList())));
});
