// Office page in a real browser: what happens when new data comes at a bad moment (while a letter walks, while the owner
// types or an answer is on its way, while the camera walks), and that every picture shows the people where they are.
// The Worker's own page code runs in this process, the API is a small stand-in with invented rows.
// Run: node --test web/landing/tests/office-refresh.test.mjs   Port: OFFICE_REFRESH_PORT (any free one).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { extname, join, resolve } from "node:path";
import { createRequire } from "node:module";
import worker from "../src/index.js";

const PUB = resolve(import.meta.dirname, "../public");
const TYPES = { ".js": "text/javascript", ".json": "application/json", ".glb": "model/gltf-binary", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
// The page keeps its state in the module; the tests read it here.
const HOOK = `\n;window.__t={refresh,pollRoom,walk,tryMove,freeAt,scene,THREE,get people(){return people},get ROOMS(){return ROOMS},get MEET(){return MEET},get MTG(){return MTG},get current(){return current},get waiting(){return !!pendingRebuild},get renderer(){return renderer}};\n`;
let server, browser, WEB, data = {}, posts = [], gate = null, fail = 0;
// Answers of the API wait until the test opens the gate, so a slow machine changes nothing.
const shut = () => { let go; gate = new Promise((ok) => { go = ok; }); return () => { gate = null; go(); }; };
const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
const person = (id, status = "working", x = {}) => ({ id, role: id === "ceo" ? "Genel Müdür (Opus)" : `Örnek ${id}`, status, last_action: "Örnek iş", needs_owner: null, updated_at: ago(1), ...x });
const TEAM = ["ceo", "hauling-a", "hauling-b", "dropolis-a", "dropolis-b", "dovelet-a", "poleris-a", "promovote-a", "promovote-b", "social-a", "ortak-a", "panel-a"];
const card = (id, x = {}) => ({ id, title: "Örnek kart " + id, detail: "Ayrıntı", project: "hauling", assignee_id: "hauling-a", status: "waiting_owner", kind: "yes", priority: 1, created_at: ago(5), updated_at: ago(5), log: [], ...x });
const msg = (id, from, x = {}) => ({ id, from_id: from, to_id: "all", kind: "info", text: "Örnek " + id, reply_to: null, created_at: ago(2), ...x });
const set = (x = {}) => { data = { agents: TEAM.map((id) => person(id)), mail: [], tasks: [], notes: [], skill_use: [], messages: [], ...x }; };

before(async () => {
  const body = async (q) => { const b = []; for await (const x of q) b.push(x); return Buffer.concat(b).toString(); };
  server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, WEB);
      if (url.pathname.startsWith("/__api")) {
        res.setHeader("content-type", "application/json");
        if (req.method === "POST") {
          posts.push([url.pathname.slice(6), JSON.parse(await body(req))]);
          if (gate) await gate;
          res.statusCode = fail || 201; res.end("{}"); return;
        }
        res.end(JSON.stringify(url.pathname.endsWith("/messages") ? { messages: data.messages } : data)); return;
      }
      if (url.pathname.startsWith("/admin") && extname(url.pathname) !== ".js") {
        const h = new Headers({ Authorization: "Basic " + Buffer.from("admin:test-only").toString("base64") });
        for (const k of ["origin", "content-type"]) if (req.headers[k]) h.set(k, req.headers[k]);
        const r = await worker.fetch(new Request(url, { method: req.method, headers: h, body: req.method === "POST" ? await body(req) : undefined }), { ADMIN_PASSWORD: "test-only", ADMIN_API_TOKEN: "test-only", API_BASE_URL: WEB + "/__api" }, { waitUntil() {} });
        res.writeHead(r.status, Object.fromEntries([...r.headers].filter(([k]) => k !== "strict-transport-security")));
        res.end(Buffer.from(await r.arrayBuffer())); return;
      }
      let file = await readFile(join(PUB, url.pathname));
      if (url.pathname === "/admin-office.js") file = Buffer.from(file.toString() + HOOK);
      res.writeHead(200, { "content-type": TYPES[extname(url.pathname)] || "application/octet-stream" }); res.end(file);
    } catch (e) { res.writeHead(404); res.end(String(e.message)); }
  });
  await new Promise((ok) => server.listen(Number(process.env.OFFICE_REFRESH_PORT || 0), "127.0.0.1", ok));
  WEB = `http://127.0.0.1:${server.address().port}`;
  const req = createRequire(import.meta.url);
  let pw;
  try { pw = req("playwright"); } catch { pw = req(join(execFileSync("npm", ["root", "-g"]).toString().trim(), "playwright")); }
  browser = await pw.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
});
after(async () => { await browser?.close(); server?.closeAllConnections(); server?.close(); });

async function open(path = "/admin/office?saat=13", { init, ready = true, ...opts } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 }, ...opts });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  if (init) await page.addInitScript(init);
  await page.goto(WEB + path);
  if (ready) await page.waitForSelector('#of-stage[data-ready="1"] canvas', { timeout: 60000, state: "attached" });
  return page;
}
const done = async (page) => { assert.deepEqual(page.errors, []); await page.context().close(); };
const refresh = (page) => page.evaluate(() => window.__t.refresh());
const house = (page) => page.evaluate(() => [document.getElementById("of-stage").dataset.rooms, window.__t.ROOMS.map((r) => r.key).join(",")]);

test("two refreshes while a letter walks: the house is built for the last room plan", { timeout: 120000 }, async () => {
  set();
  const page = await open();
  data.mail = [{ id: "posta-ornek-1", from_id: "hauling-a", to_id: "ceo", label: "Örnek", created_at: ago(0) }];
  await refresh(page);
  await page.waitForFunction(() => !!window.__t.current);
  data.agents = [...data.agents, person("salesforce-a"), person("salesforce-b")];
  await refresh(page);
  data.agents = data.agents.map((a) => (a.id === "ceo" ? { ...a, last_action: "Başka metin" } : a));
  await refresh(page);
  assert.ok(await page.evaluate(() => window.__t.waiting), "the new house waits for the letter");
  await page.waitForFunction(() => !window.__t.current && !window.__t.waiting, null, { timeout: 60000 });
  const [built, plan] = await house(page);
  assert.match(plan, /salesforce/);
  assert.equal(built, plan);
  await done(page);
});

test("360 walk: after a new house the camera is never stuck", { timeout: 120000 }, async () => {
  set({ agents: [...TEAM, ...["c", "d", "e", "f", "g", "h"].flatMap((x) => ["hauling-" + x, "dropolis-" + x, "dovelet-" + x])].map((id) => person(id)) });
  const page = await open("/admin/office?saat=13", { reducedMotion: "reduce" });
  await page.click("#of-walk");
  const spots = await page.evaluate(() => { const r = []; for (let x = 0.6; x < 40; x += 2.3) for (let z = 0.6; z < 30; z += 2.3) if (window.__t.freeAt(x, z)) r.push([x, z]); return r; });
  // Spots that are free in the big house and blocked in the small one.
  const many = data.agents, few = TEAM.map((id) => person(id));
  data.agents = few; await refresh(page);
  const blocked = await page.evaluate((list) => list.filter(([x, z]) => !window.__t.freeAt(x, z)), spots);
  assert.ok(blocked.length > 3, "blocked spots: " + blocked.length);
  for (const [x, z] of blocked.filter((_, i) => i % Math.ceil(blocked.length / 5) === 0)) {
    data.agents = many; await refresh(page);
    await page.evaluate(([a, b]) => Object.assign(window.__t.walk, { x: a, z: b }), [x, z]);
    data.agents = few; await refresh(page);
    const r = await page.evaluate(() => {
      const { walk, tryMove, freeAt } = window.__t, a = walk.x, b = walk.z; let far = 0;
      for (let q = 0; q < 16; q++) { walk.x = a; walk.z = b; for (let k = 0; k < 40; k++) tryMove(Math.cos((q / 16) * 6.283) * 0.08, Math.sin((q / 16) * 6.283) * 0.08); far = Math.max(far, Math.hypot(walk.x - a, walk.z - b)); }
      walk.x = a; walk.z = b;
      return { free: freeAt(a, b), far, a, b };
    });
    assert.ok(r.free && r.far > 0.5, `stuck: ${JSON.stringify(r)} from ${x}, ${z}`);
  }
  await done(page);
});

test("every picture draws the bodies where the bones are, also without a new shadow map", { timeout: 120000 }, async () => {
  set();
  const page = await open("/admin/office?saat=13&basit=0", { viewport: { width: 700, height: 480 } });
  const r = await page.evaluate(() => new Promise((ok) => {
    const { people, renderer, THREE, scene } = window.__t, p = people.find((q) => q.actor), out = [];
    const M = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(), draw = renderer.render.bind(renderer);
    renderer.render = (s, c) => {
      const shadow = renderer.shadowMap.needsUpdate;
      draw(s, c);
      const sk = p.mesh.skeleton, i = sk.bones.findIndex((b) => /^forearm-right/.test(b.name));
      A.setFromMatrixPosition(M.fromArray(sk.boneMatrices, i * 16).multiply(M.clone().copy(sk.boneInverses[i]).invert()));
      B.setFromMatrixPosition(sk.bones[i].matrixWorld);
      out.push([shadow, A.distanceTo(B)]);
      p.at.x += 0.05; // the person walks on
      if (out.length > 24) { renderer.render = draw; ok({ out, auto: scene.matrixWorldAutoUpdate }); }
    };
  }));
  const still = r.out.filter(([shadow]) => !shadow);
  assert.ok(still.length > 4, "pictures without a new shadow map");
  assert.ok(Math.max(...r.out.map(([, d]) => d)) < 0.002, "the body is at the bones: " + JSON.stringify(r.out.map(([s, d]) => [s, +d.toFixed(3)])));
  await done(page);
});

test("reduced motion: a letter is only said, nobody walks", { timeout: 60000 }, async () => {
  set();
  const page = await open("/admin/office?saat=13", { reducedMotion: "reduce" });
  data.mail = [{ id: "posta-ornek-2", from_id: "hauling-a", to_id: "ceo", label: "Örnek etiket", created_at: ago(0) }];
  await refresh(page);
  assert.equal(await page.evaluate(() => !!window.__t.current), false);
  assert.match(await page.locator(".of-pop").textContent(), /Yeni posta: Örnek etiket/);
  await done(page);
});

test("more than 16 unknown people: everybody has a desk and can sit at the meeting table", { timeout: 60000 }, async () => {
  const ids = Array.from({ length: 40 }, (_, i) => "bilinmez-" + i);
  set({ agents: ["ceo", ...ids].map((id) => person(id)), messages: [msg("m-1", "bilinmez-39"), msg("m-2", "bilinmez-3")] });
  const page = await open("/admin/office?saat=13", { reducedMotion: "reduce" });
  const r = await page.evaluate(() => { const t = window.__t, s = document.getElementById("of-stage").dataset; return { people: t.people.length, bodies: t.people.filter((p) => p.actor).length, table: t.MTG.ids, bad: s.badSpots, off: s.offDesk }; });
  assert.deepEqual(r, { people: 41, bodies: 41, table: r.table, bad: "0", off: "0" });
  assert.deepEqual([...r.table].sort(), ["bilinmez-3", "bilinmez-39"]);
  await done(page);
});

test("the owner types while new data comes: focus and text stay, the filter stays off", { timeout: 60000 }, async () => {
  set({ tasks: [card("t-ornek-0001"), card("t-ornek-0002", { assignee_id: "dropolis-a" })] });
  const page = await open(undefined, { reducedMotion: "reduce" });
  await page.click('[data-task="t-ornek-0001"]');
  await page.click("#of-d-note");
  await page.keyboard.type("yarım");
  data.tasks = data.tasks.map((t) => ({ ...t, stage: "2/3 Yeni aşama" }));
  await refresh(page);
  await page.keyboard.type(" kaldı");
  assert.equal(await page.inputValue("#of-d-note"), "yarım kaldı");
  assert.match(await page.locator("#of-d-meta").textContent(), /2\/3 Yeni aşama/, "the details above are new");
  // Somebody else answered the card: the box says so, the typing goes on.
  data.tasks = data.tasks.map((t) => ({ ...t, owner_answer: "yes", answered_at: ago(0) }));
  await refresh(page);
  await page.keyboard.type("!");
  assert.equal(await page.inputValue("#of-d-note"), "yarım kaldı!");
  assert.match(await page.locator("#of-d-answer").textContent(), /Cevabını değiştirebilirsin/);
  await page.click("#of-d-back");
  await page.evaluate(() => document.querySelector('#of-list [data-id="hauling-a"]').click());
  assert.equal(await page.locator("[data-task]").count(), 1);
  await page.click("#of-b-filter button");
  data.agents = data.agents.map((a) => ({ ...a, last_action: "Yeni metin" }));
  await refresh(page);
  assert.equal(await page.locator("[data-task]").count(), 2, "the filter does not come back by itself");
  assert.match(await page.locator("#of-p-body").textContent(), /Yeni metin/, "the open panel is new");
  assert.doesNotMatch(await page.locator("#of-flow").innerText(), /mağaza|app store|google play|sürüm/i);
  await done(page);
});

test("a yes on its way: a refresh keeps the sending state, a closed card stays closed, a failed one comes back", { timeout: 60000 }, async () => {
  set({ tasks: [card("t-ornek-0001"), card("t-ornek-0002"), card("t-ornek-0003")] });
  const page = await open(undefined, { reducedMotion: "reduce" });
  const say = () => page.locator("#of-d-msg").textContent();
  posts = [];
  let letGo = shut();
  await page.click('[data-task="t-ornek-0001"]');
  await page.click("#of-d-answer .of-yes");
  await refresh(page);
  assert.equal(await say(), "Gönderiliyor...");
  assert.ok(await page.locator("#of-d-answer .of-yes").isDisabled());
  letGo();
  await page.waitForFunction(() => /Evet kaydedildi/.test(document.getElementById("of-d-msg").textContent));
  assert.match(await page.locator('[data-task="t-ornek-0001"]').textContent(), /Cevabın: Evet/);
  assert.match(await page.locator("#of-ask").textContent(), /2 evet/);
  await page.click("#of-d-back");
  await page.click('[data-task="t-ornek-0002"]');
  letGo = shut();
  await page.click("#of-d-answer .of-no");
  await page.click("#of-d-back");
  letGo();
  await page.waitForFunction(() => /Cevabın: Hayır/.test(document.querySelector('[data-task="t-ornek-0002"]').textContent));
  assert.ok(await page.locator("#of-drawer").isHidden(), "the closed card does not open again");
  fail = 500;
  await page.click('[data-task="t-ornek-0003"]');
  await page.fill("#of-d-note", "Örnek not");
  letGo = shut();
  await page.click("#of-d-answer .of-yes");
  await page.click("#of-d-back");
  letGo();
  await page.waitForFunction(() => /kaydedilemedi/.test(document.getElementById("of-d-msg")?.textContent || ""));
  assert.ok(await page.locator("#of-drawer").isVisible());
  assert.equal(await page.inputValue("#of-d-note"), "Örnek not");
  assert.ok(await page.locator("#of-d-answer .of-yes").isEnabled());
  fail = 0;
  assert.equal(posts.length, 3);
  await done(page);
});

test("meeting room: replies to replies show, one tap sends once, a reply can be called off", { timeout: 60000 }, async () => {
  const one = msg("m-ornek-1", "hauling-a", { text: "BIR", created_at: ago(9) }), two = msg("m-ornek-2", "ceo", { text: "IKI", reply_to: "m-ornek-1", created_at: ago(8) });
  set({ messages: [two, one] });
  const page = await open(undefined, { reducedMotion: "reduce" });
  const line = page.locator("#of-room-reply"), field = page.locator("#of-room-text"), send = () => page.evaluate(() => { const b = document.querySelector("#of-room-form button"); b.click(); b.click(); });
  const sent = () => page.waitForFunction(() => document.getElementById("of-room-msg").textContent === "Gönderildi.");
  posts = []; const release = shut();
  await page.locator("#of-room-list li", { hasText: "IKI" }).locator("button").click();
  assert.match(await line.textContent(), /Genel Müdür kişisine cevap/);
  await field.fill("UC"); await send();
  assert.equal(await page.locator("#of-room-msg").textContent(), "Gönderiliyor...");
  await field.fill("UC ve sonrası");
  release();
  await sent();
  assert.deepEqual(posts.map((p) => p[1]), [{ text: "UC", to: "all", replyTo: "m-ornek-2" }]);
  assert.equal(await field.inputValue(), "UC ve sonrası", "what was typed meanwhile stays");
  assert.ok(await line.isHidden());
  data.messages = [msg("m-ornek-3", "owner", { text: "UC", kind: "owner", reply_to: "m-ornek-2", created_at: ago(7) }), two, one];
  await page.evaluate(() => window.__t.pollRoom());
  assert.deepEqual(await page.locator("#of-room-list li p").allTextContents(), ["BIR", "IKI", "UC"]);
  // Called off with Esc, then with the × button.
  for (const off of [() => field.press("Escape"), () => line.locator("button").click()]) {
    await page.locator("#of-room-list li button").first().click();
    assert.ok(await line.isVisible());
    await off();
    assert.ok(await line.isHidden());
  }
  posts = [];
  await field.fill("herkese"); await send(); await sent();
  assert.ok(!posts[0][1].replyTo, "a message for everybody");
  await done(page);
});

test("times without a zone are UTC, and an empty table says so", { timeout: 60000 }, async () => {
  const plain = ago(3).slice(0, 19).replace("T", " ");
  set({ messages: [msg("m-ornek-1", "hauling-a", { created_at: plain })] });
  const page = await open(undefined, { reducedMotion: "reduce", timezoneId: "America/New_York" });
  assert.deepEqual(await page.evaluate(() => window.__t.MTG.ids), ["hauling-a"]);
  const want = new Intl.DateTimeFormat("tr-TR", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit" }).format(new Date(plain.replace(" ", "T") + "Z"));
  assert.match(await page.locator("#of-room-list .meta").textContent(), new RegExp(want));
  set({ agents: [] });
  await refresh(page);
  assert.equal(await page.locator("#of-list [data-id]").count(), 0);
  assert.match(await page.locator("#of-list").textContent(), /Henüz kimse yok/);
  await done(page);
});

test("phone: labels are whole and clear of the clock, the strip is a full touch target", { timeout: 120000 }, async () => {
  set({ messages: [msg("m-ornek-1", "hauling-a"), msg("m-ornek-2", "ceo")] });
  const page = await open("/admin/office?saat=13", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce", ready: false });
  await page.evaluate(() => document.getElementById("of-3d-spot").scrollIntoView({ behavior: "instant", block: "center" }));
  await page.waitForSelector('#of-stage[data-ready="1"] canvas', { timeout: 60000 });
  await page.waitForTimeout(800);
  const r = await page.evaluate(() => {
    const box = (e) => e.getBoundingClientRect(), S = box(document.getElementById("of-stage")), clock = box(document.querySelector(".of-clock")), strip = box(document.querySelector(".of-mstrip"));
    const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const labels = [...document.querySelectorAll(".of-dept, .of-name")].filter((e) => e.style.display !== "none" && !e.classList.contains("nospot")).map((e) => [e.textContent, box(e)]);
    return { n: labels.length, strip: strip.height, cut: labels.filter(([, b]) => b.left < S.left || b.right > S.right || b.top < S.top || b.bottom > S.bottom).map((x) => x[0]), under: labels.filter(([, b]) => hit(b, clock) || hit(b, strip)).map((x) => x[0]) };
  });
  assert.ok(r.n >= 2, "room labels");
  assert.ok(r.strip >= 44, "strip height " + r.strip);
  assert.deepEqual([r.cut, r.under], [[], []]);
  await page.tap("#of-walk");
  assert.ok(await page.evaluate(() => document.querySelector(".of-mstrip").getBoundingClientRect().bottom < document.querySelector(".of-stick").getBoundingClientRect().top), "the strip stands over the stick");
  await done(page);
});

test("the words of the page itself name no store and no app version", async () => {
  // Names of teams come from the id of a session and stay ("MAĞAZA VE BÜYÜME").
  const js = (await readFile(join(PUB, "admin-office.js"), "utf8")).split("\n").filter((l) => !/^\s*\/\/|\.test\(r\)|^\s*\["tester", \//.test(l)).join("\n");
  for (const [name, s] of [["admin-office.js", js], ["personas.json", await readFile(join(PUB, "office/personas.json"), "utf8")]]) assert.doesNotMatch(s, /mağaza|sürüm|app store|google play|play console/i, name);
});

test("full page without WebGL: goes to the normal page, which says it and has the list", { timeout: 60000 }, async () => {
  set();
  const page = await open("/admin/office/full", { ready: false, init: () => { HTMLCanvasElement.prototype.getContext = () => null; } });
  await page.waitForURL(WEB + "/admin/office");
  await page.waitForFunction(() => /açılamadı/.test(document.getElementById("of-3d-text")?.textContent || ""));
  assert.ok(await page.locator('#of-list [data-id="hauling-a"]').isVisible());
  await done(page);
});
