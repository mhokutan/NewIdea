// Chain race screens (Zincir Yarışı), direction 1 "Scoreboard" (founder pick 2026-12-08). Drawings follow the design
// studio's preview (nakliye-patronu wip/tasarim-studyo, docs/tasarim/promovote/kaynak-yon-1.html) and run on the API
// data: GET /v1/me/chain (links, seats, lately, race), GET /v1/me/chain/tree (nodes and edges) and
// GET /v1/chains/leaderboard (lanes). With ?demo=1, or when the race is off, it shows clearly marked sample data.
// Every text from data goes in through textContent, never HTML. ?play=1 plays the signature moment once.
(() => {
  const API = "https://api.promovote.com";
  const TIERS = [100, 1000, 10000, 100000, 1000000];
  const NS = "http://www.w3.org/2000/svg";
  const q = new URLSearchParams(location.search);
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const h = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    for (const k of kids) if (k !== null && k !== undefined && k !== false) n.append(k);
    return n;
  };
  const s = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.append(e); return e; };
  const fmt = (n) => Number(n || 0).toLocaleString("en-US");
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tierOf = (live) => ({ reached: TIERS.filter((t) => live >= t).at(-1) || 0, next: TIERS.find((t) => live < t) || null });
  const days = (iso) => (iso ? Math.floor((Date.now() - Date.parse(iso)) / 864e5) : null);
  const ago = (iso) => { const d = days(iso); return d === null ? "" : d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`; };
  const hoursLeft = (iso) => Math.max(0, Math.round((Date.parse(iso) - Date.now()) / 3600e3));
  const arrows = () => { const v = s("svg", { width: 26, height: 18, viewBox: "0 0 26 18", fill: "none", stroke: "currentColor", "stroke-width": 3.2, "aria-hidden": "true" }); s("path", { d: "M3 3l7 6-7 6M13 3l7 6-7 6" }, v); return v; };
  function toast(t) { const n = h("div", { class: "toast", role: "status" }, t); document.body.append(n); setTimeout(() => n.remove(), 2000); }

  // Sample data in the API's shape (not real people).
  const L = (st, n) => Array.from({ length: n }, () => ({ status: st, me: false }));
  const demoLinks = [...L("live", 7), ...L("faded", 1), ...L("live", 7), ...L("faded", 1), ...L("live", 2), { status: "live", me: true }, ...L("live", 3), ...L("waiting", 1), ...L("live", 4), ...L("waiting", 1), ...L("live", 2)];
  const DEMO = {
    chain: { name: "Night Haulers", owner: true, members: 64, counted: 41, live: 37, rank: 2 },
    me: { status: "counted", live: true, memberNo: 1 },
    links: { total: demoLinks.length, per: 1, me: demoLinks.findIndex((x) => x.me), items: demoLinks },
    seats: { total: 5, free: 1,
      people: [
        { handle: "mira", name: "Mira", status: "counted", live: true, calls: 3, lastCallAt: new Date().toISOString() },
        { handle: "devon", name: "Devon", status: "counted", live: true, calls: 3, lastCallAt: new Date(Date.now() - 864e5).toISOString() },
        { handle: "kai", name: "Kai", status: "pending", live: false, calls: 1 },
      ],
      open: [{ code: "K7QX4M2PZA", url: "https://promovote.com/z/K7QX4M2PZA", expiresAt: new Date(Date.now() + 31 * 3600e3).toISOString() }] },
    branch: { members: 11, live: 7 },
    lately: [
      { name: "Kai", kind: "joined", at: new Date(Date.now() - 3 * 3600e3).toISOString(), via: "you" },
      { name: "Max", kind: "joined", at: new Date(Date.now() - 864e5).toISOString(), via: "lee" },
      { name: "Ana", kind: "counted", at: new Date(Date.now() - 2 * 864e5).toISOString(), via: "mira" },
    ],
    race: { ahead: { name: "Pixel Scouts", gap: 15 }, behind: { name: "Cozy Callers", gap: 8 }, chains: 5 },
    tree: (() => {
      const N = (id, name, depth, status, live, d) => ({ id, name, depth, status, live, lastCallAt: new Date(Date.now() - (d ?? 0) * 864e5).toISOString() });
      return { root: { id: "you", name: "You", depth: 0, status: "counted", live: true },
        nodes: [N("mira", "Mira", 1, "counted", true), N("devon", "Devon", 1, "counted", true, 1), N("kai", "Kai", 1, "pending", false),
          N("sol", "Sol", 2, "counted", true, 1), N("ana", "Ana", 2, "counted", true), N("rui", "Rui", 2, "pending", false),
          N("lee", "Lee", 2, "counted", true, 3), N("joss", "Joss", 2, "counted", false, 9),
          N("ines", "Ines", 3, "counted", true, 2), N("theo", "Theo", 3, "counted", false, 9), N("max", "Max", 3, "counted", true)],
        edges: [["you", "mira"], ["you", "devon"], ["you", "kai"], ["mira", "sol"], ["mira", "ana"], ["mira", "rui"], ["devon", "lee"], ["devon", "joss"], ["sol", "ines"], ["sol", "theo"], ["lee", "max"]].map(([from, to]) => ({ from, to })),
        truncated: false };
    })(),
    board: { finish: 100, chains: [
      { rank: 1, name: "Pixel Scouts", flag: "haulingempire", live: 52, lane: 0.52 },
      { rank: 2, name: "Night Haulers", flag: null, live: 37, lane: 0.37, mine: true },
      { rank: 3, name: "Cozy Callers", flag: "poleris", live: 29, lane: 0.29 },
      { rank: 4, name: "Etsy Hunters", flag: "nicheable", live: 18, lane: 0.18 },
      { rank: 5, name: "Mars Crew", flag: "dropolis", live: 11, lane: 0.11 },
    ] },
  };
  let data = DEMO, demo = true, mode = "ok";

  // A drawn face from the name (no photo): hair and tone change with a small hash. Markup holds no data text.
  function avatar(name, size, onNavy) {
    let k = 0; for (const c of String(name)) k = (k * 31 + c.charCodeAt(0)) % 997;
    const bg = onNavy ? ["#284777", "#3A527F", "#1D3B7A"][k % 3] : ["var(--soft)", "var(--line)", "var(--surface2)"][k % 3], ink = onNavy ? "#fff" : "var(--text)", hair = onNavy ? "#0B1B3A" : "var(--muted)";
    const hairs = ["", `<path d="M12 16a8 8 0 0 1 16 0c-4-4-12-4-16 0z" fill="${hair}"/>`, `<path d="M11 24V15a9 9 0 0 1 18 0v9h-3v-8a6 6 0 0 0-12 0v8z" fill="${hair}"/>`, `<circle cx="20" cy="6.5" r="4" fill="${hair}"/><path d="M12.5 15a7.5 7.5 0 0 1 15 0c-4-3-11-3-15 0z" fill="${hair}"/>`];
    const w = document.createElement("span");
    w.innerHTML = `<svg class="av" viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true"><clipPath id="a${k}"><circle cx="20" cy="20" r="20"/></clipPath><g clip-path="url(#a${k})"><rect width="40" height="40" fill="${bg}"/><path d="M5 42c0-10 6.5-15 15-15s15 5 15 15z" fill="${ink}"/><circle cx="20" cy="16.5" r="7.5" fill="${ink}"/>${hairs[k % 4]}</g></svg>`;
    return w.firstChild;
  }

  /* ---- one chain link: face on (long) and side on (thin) links alternate ---- */
  const st3 = (x) => (x === "live" ? "live" : x === "waiting" ? "wait" : "fade");
  function link(g, x, y, ang, i, state, me) {
    const face = i % 2 === 0, w = face ? 30 : 18, hh = face ? 18 : 7, col = state === "fade" ? "var(--dim)" : "#fff";
    const k = s("g", { transform: `translate(${x} ${y}) rotate(${ang})` }, g);
    if (state === "wait") {
      const id = "c" + Math.random().toString(36).slice(2, 8), cp = s("clipPath", { id }, k);
      s("rect", { x: -w / 2 - 3, y: -hh / 2 - 3, width: w / 2 + 3, height: hh + 6 }, cp);
      s("rect", { x: -w / 2, y: -hh / 2, width: w, height: hh, rx: hh / 2, fill: "#fff", "clip-path": `url(#${id})` }, k);
    }
    s("rect", { x: -w / 2, y: -hh / 2, width: w, height: hh, rx: hh / 2, fill: state === "live" ? (face ? "var(--page)" : col) : "none", stroke: me ? "var(--accent)" : col, "stroke-width": face ? 5 : 4 }, k);
    if (state === "live" && face) s("rect", { x: -w / 2 + 5.5, y: -hh / 2 + 5.5, width: w - 11, height: hh - 11, rx: 3, fill: col }, k);
    return k;
  }
  let chainEnd = null, chainG = null;
  function drawChain() {
    const svg = $("#chain"); if (!svg) return;
    const r = svg.getBoundingClientRect(), W = r.width, H = r.height; svg.replaceChildren(); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const path = s("path", { d: `M ${W * .66} -10 C ${W * .97} ${H * .1}, ${W * .99} ${H * .34}, ${W * .7} ${H * .44} S ${W * .28} ${H * .58}, ${W * .36} ${H * .76} S ${W * .7} ${H * .93}, ${W * .93} ${H * .82}`, fill: "none" }, svg);
    const items = data.links.items, n = Math.max(items.length, 1), len = path.getTotalLength(), step = Math.min(24, (len - 30) / (n + 1));
    // A short chain hangs in the middle of the curve, a long one fills it from the top.
    const o = Math.max(8, (len - (n + 1) * step) / 2);
    const g = s("g", {}, svg); chainG = g;
    items.forEach((it, i) => {
      const p = path.getPointAtLength(o + i * step), p2 = path.getPointAtLength(o + 1 + i * step), ang = Math.atan2(p2.y - p.y, p2.x - p.x) * 180 / Math.PI;
      link(g, p.x, p.y, ang, i, st3(it.status), it.me);
      chainEnd = { p: path.getPointAtLength(o + (i + 1) * step), ang, i: i + 1 };
    });
    if (data.links.me >= 0) {
      const p = path.getPointAtLength(o + data.links.me * step), t = s("text", { x: p.x - 24, y: p.y + 30, fill: "var(--accent)", style: "font:700 12px var(--body)" }, svg);
      t.textContent = "you";
    }
  }
  // Signature moment: a friend counts, a link spins in and hooks onto the end of the chain (1.2 s).
  function signature() {
    if (!chainEnd) return;
    const n = $("#live"), m = $("#mine"), { p, ang, i } = chainEnd, svg = $("#chain");
    const bump = () => { const nl = +n.textContent.replace(/,/g, "") + 1, tn = tierOf(nl); n.textContent = fmt(nl); $("#tonext").textContent = tn.next ? `${fmt(tn.next - nl)} to the next mark` : "one million reached"; if (m) m.textContent = fmt(+m.textContent.replace(/,/g, "") + 1); };
    if (calm()) { link(chainG, p.x, p.y, ang, i, "live"); return bump(); }
    const k = link(chainG, p.x, p.y, ang, i, "live");
    k.animate([{ transform: `translate(${p.x - 60}px,-40px) rotate(${ang - 200}deg) scale(1.6)`, opacity: 0 }, { transform: `translate(${p.x - 18}px,${p.y - 46}px) rotate(${ang - 50}deg) scale(1.25)`, opacity: 1, offset: .62 }, { transform: `translate(${p.x + 3}px,${p.y + 2}px) rotate(${ang + 8}deg) scale(.94)`, offset: .86 }, { transform: `translate(${p.x}px,${p.y}px) rotate(${ang}deg) scale(1)` }], { duration: 750, easing: "cubic-bezier(.3,0,.2,1)" });
    setTimeout(() => {
      const ring = s("circle", { cx: p.x, cy: p.y, r: 10, fill: "none", stroke: "var(--accent)", "stroke-width": 4 }, svg);
      ring.animate([{ r: 8, opacity: 1 }, { r: 46, opacity: 0 }], { duration: 450, easing: "cubic-bezier(.16,1,.3,1)" }).onfinish = () => ring.remove();
      if (navigator.vibrate) navigator.vibrate(14);
      bump(); n.animate([{ transform: "scale(1)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }], { duration: 300, easing: "cubic-bezier(.2,1.4,.4,1)" });
    }, 750);
  }

  /* ---- views ---- */
  function chainView() {
    const v = $("#v-1"), c = data.chain, t = tierOf(c.live), per = data.links.per;
    const svg = s("svg", { class: "chain", id: "chain", role: "img", "aria-label": `Your chain: ${fmt(c.live)} live links. Live links are solid, links waiting to count are half, faded links are outlines.` });
    const lately = (data.lately || []).map((e) => {
      const what = e.kind === "counted" ? "counts now" : e.via === "you" ? "took one of your seats" : `joined through ${e.via || "your branch"}`;
      return h("div", {}, avatar(e.name, 40, true), h("p", {}, h("b", {}, e.name), ` ${what}`, h("br"), h("span", {}, ago(e.at))));
    });
    const invite = h("button", { class: "btn", type: "button" }, "Send an invite ", arrows());
    invite.addEventListener("click", () => show(2));
    v.replaceChildren(
      h("div", { class: "hero" }, svg,
        h("div", { class: "score" }, h("h1", { class: "d" }, c.name), h("div", { class: "big num", id: "live" }, fmt(c.live)),
          h("p", {}, h("b", {}, "live links, "), h("span", { id: "tonext" }, t.next ? `${fmt(t.next - c.live)} to the next mark` : "one million reached"))),
        per > 1 ? h("p", { class: "per" }, `Each link is about ${fmt(per)} members`) : null),
      h("div", { class: "foot" },
        h("div", { class: "legend", "aria-hidden": "true" }, h("span", {}, h("i", { class: "live" }), "live"), h("span", {}, h("i", { class: "wait" }), "waiting"), h("span", {}, h("i", { class: "fade" }), "faded")),
        h("div", { class: "rank" }, "Rank", h("b", { class: "num" }, String(c.rank)), `of ${fmt(data.race?.chains || c.rank)}`),
        h("p", { class: "facts" }, h("span", {}, h("b", { class: "num" }, fmt(c.members)), "joined"), h("span", {}, h("b", { class: "num" }, fmt(c.counted)), "counted"),
          h("span", {}, h("b", { class: "num", id: "mine" }, fmt(data.branch.live)), "live through you")),
        invite),
      h("div", { class: "more" }, h("h2", {}, "Lately in your branch"),
        lately.length ? h("div", { class: "feed" }, ...lately) : h("p", { class: "empty-note" }, "Nothing yet. Your first invite starts your branch.")),
    );
    v.onscroll = () => { const pr = Math.min(1, v.scrollTop / 220), ch = $("#chain"); ch.style.transform = `translateY(${-18 * pr}px) scale(${1 - .1 * pr})`; ch.style.opacity = 1 - .65 * pr; $(".score", v).style.opacity = 1 - .8 * pr; };
  }

  function seatsView() {
    const v = $("#v-2"), S = data.seats, used = S.total - S.free;
    const tix = []; let no = 0;
    for (const p of S.people) {
      no++;
      const counted = p.status === "counted", review = p.status === "review";
      const sub = review ? "Being checked, not counted for now" : counted ? (p.live ? `Live, last call ${ago(p.lastCallAt)}` : "Faded, one call brings them back") : `Joined, ${3 - (p.calls || 0)} calls to count`;
      const punch = !counted && !review ? h("span", { class: "punch", role: "img", "aria-label": `${p.calls || 0} of 3 calls` }, ...[0, 1, 2].map((k) => h("i", { class: k < (p.calls || 0) ? "on" : "" }))) : null;
      tix.push(h("div", { class: "tk " + (counted ? "counted" : "joined") }, h("span", { class: "no num" }, String(no)),
        h("div", { class: "who" }, avatar(p.name, 36, counted), h("div", {}, h("b", {}, p.name), h("span", {}, sub), punch ? h("br") : null, punch)),
        h("span", { class: "st" }, review ? "Check" : counted ? (p.live ? "Counted" : "Faded") : "Waiting")));
    }
    for (const o of S.open) {
      no++;
      const copy = h("button", { class: "st num", type: "button", "aria-label": `Copy invite link, ${hoursLeft(o.expiresAt)} hours left` }, `${hoursLeft(o.expiresAt)}h`, h("small", {}, "copy link"));
      copy.addEventListener("click", async () => { try { await navigator.clipboard.writeText(o.url); toast("Link copied"); } catch { toast(o.url); } });
      tix.push(h("div", { class: "tk sent" }, h("span", { class: "no num" }, String(no)), h("div", { class: "who" }, h("div", {}, h("b", {}, "Invite out"), h("span", {}, "the seat comes back if unused"))), copy));
    }
    for (let i = 0; i < S.free; i++) {
      no++;
      const b = h("button", { class: "st", type: "button" }, "Invite");
      b.addEventListener("click", makeInvite);
      tix.push(h("div", { class: "tk empty" }, h("span", { class: "no num" }, String(no)), h("div", { class: "who" }, h("div", {}, h("b", {}, "Free seat"), h("span", {}, "one friend, one personal link"))), b));
    }
    const words = ["None", "One", "Two", "Three", "Four", "All five"];
    v.replaceChildren(
      h("div", { class: "h" }, h("h1", { class: "d" }, "Five seats.", h("br"), "That is all."), h("p", {}, `${words[used]} ${used === 1 ? "is" : "are"} taken. A friend counts after 3 calls on 2 days.`)),
      h("div", { class: "sheet" }, h("div", { class: "tix" }, ...tix),
        h("p", { class: "note" }, "An unused invite comes back after 48 hours. Nobody is deleted; a friend who fades can come back with one call.")));
  }
  async function makeInvite() {
    if (demo) return toast("Preview: an invite link would be made here");
    try {
      const r = await fetch(API + "/v1/chains/invites", { method: "POST", credentials: "include" });
      const b = await r.json();
      if (!r.ok) return toast(b.message || "Could not make a link");
      try { await navigator.clipboard.writeText(b.invite.url); toast("Link copied. It works for 48 hours."); } catch { toast(b.invite.url); }
      load();
    } catch { toast("Could not make a link. Check your connection."); }
  }

  function treeView() {
    const v = $("#v-3"), T = data.tree, b = data.branch;
    v.replaceChildren(
      h("div", { class: "h" }, h("h1", { class: "d" }, h("span", { class: "num" }, fmt(b.live)), " live of ", h("span", { class: "num" }, fmt(b.members))),
        h("p", {}, b.members ? "Everyone who came in through you. Tap a link." : "Nobody came in through you yet. Your first invite starts it.")),
      h("div", { class: "tree" }, s("svg", { id: "tree", role: "group", "aria-label": "Your branch" })),
      h("div", { class: "who3", "aria-live": "polite" }, h("span", { id: "pa" }, avatar("You", 40, true)), h("b", { id: "pn" }, "You"), h("span", { id: "ps" }, `${5 - data.seats.free} of your five seats are filled`)));
    if (T?.truncated) $(".h p", v).textContent += ` Showing the nearest ${fmt(T.nodes.length)}.`;
  }
  // Up to 4 levels and 24 people are drawn; deeper or wider parts are counted in the header line.
  function drawTree() {
    const svg = $("#tree"); if (!svg || !data.tree) return;
    const r = svg.getBoundingClientRect(), W = r.width, H = r.height; svg.replaceChildren(); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const T = data.tree, byId = new Map(), MAXD = 3, MAXN = 24;
    const root = { ...T.root, c: [] }; byId.set(root.id, root);
    let shown = 0;
    for (const n of T.nodes) { if (n.depth > MAXD || shown >= MAXN) continue; byId.set(n.id, { ...n, c: [] }); shown++; }
    for (const e of T.edges) { const p = byId.get(e.from), k = byId.get(e.to); if (p && k) p.c.push(k); }
    const st = (n) => (n.status === "counted" ? (n.live ? "live" : "fade") : n.status === "review" ? "fade" : "wait");
    const leaves = (t) => (t.c.length ? t.c.reduce((a, c) => a + leaves(c), 0) : 1), NL = leaves(root);
    const depth = (t) => 1 + (t.c.length ? Math.max(...t.c.map(depth)) : 0), D = depth(root);
    let leaf = 0;
    const place = (t, d) => { t.y = H - 46 - (D > 1 ? d * ((H - 70) / (D - 1)) : 0); if (t.c.length) { t.c.forEach((c) => place(c, d + 1)); t.x = (t.c[0].x + t.c.at(-1).x) / 2; } else t.x = NL > 1 ? 26 + (leaf++) * ((W - 96) / (NL - 1)) : W / 2; };
    place(root, 0);
    // Labels only where they fit: a name is drawn when the next person on the same level is far enough away;
    // tapping any link shows the name below the drawing.
    const rows = new Map(); const walk = (t, d) => { (rows.get(d) || rows.set(d, []).get(d)).push(t); t.c.forEach((c) => walk(c, d + 1)); }; walk(root, 0);
    for (const row of rows.values()) { row.sort((a, b) => a.x - b.x); row.forEach((t, i) => { const right = t.x > W - 70; t.label = right ? !row[i - 1] || t.x - row[i - 1].x >= 70 : !row[i + 1] || row[i + 1].x - t.x >= 70; }); }
    const gL = s("g", {}, svg), gN = s("g", {}, svg);
    const desc = (t) => { const x = st(t); return x === "live" ? `last call ${ago(t.lastCallAt)}` : x === "wait" ? "joined, counts after 3 calls on 2 days" : t.status === "review" ? "being checked, not counted for now" : "faded, one call brings them back"; };
    const draw = (t, par) => {
      const x = st(t);
      if (par) s("path", { d: `M${par.x} ${par.y} C ${par.x} ${(par.y + t.y) / 2}, ${t.x} ${(par.y + t.y) / 2}, ${t.x} ${t.y}`, fill: "none", stroke: x === "fade" ? "var(--dim)" : "#fff", "stroke-width": x === "live" ? 4 : 2.5, "stroke-dasharray": x === "wait" ? "2 7" : "", "stroke-linecap": "round" }, gL);
      const g = s("g", { class: "n", transform: `translate(${t.x} ${t.y})`, tabindex: 0, role: "button", "aria-label": par ? `${t.name}, ${desc(t)}` : "You" }, gN);
      s("circle", { r: 22, fill: "transparent" }, g);
      const R = par ? 12 : 17;
      if (par && x === "wait") { s("circle", { r: R, fill: "var(--page)", stroke: "#fff", "stroke-width": 3.5 }, g); s("path", { d: `M0 ${-R} A${R} ${R} 0 0 0 0 ${R}Z`, fill: "#fff" }, g); }
      else s("circle", { r: R, fill: par ? (x === "live" ? "#fff" : "var(--page)") : "#fff", stroke: par ? (x === "fade" ? "var(--dim)" : "#fff") : "var(--accent)", "stroke-width": par ? 3.5 : 5 }, g);
      if (!par) s("path", { d: "M-7 1l7-7 7 7M-7 8l7-7 7 7", fill: "none", stroke: "var(--page)", "stroke-width": 3 }, g);
      const right = t.x > W - 70, tx = s("text", par ? { x: right ? -R - 7 : R + 7, y: 4, "text-anchor": right ? "end" : "start" } : { y: 36, "text-anchor": "middle" }, g);
      tx.textContent = par ? (t.label ? t.name : "") : "You"; if (x === "fade") tx.setAttribute("fill", "#8FA0C2");
      const pick = () => {
        $("#pn").textContent = par ? t.name : "You";
        $("#ps").textContent = par ? desc(t) : `${5 - data.seats.free} of your five seats are filled`;
        $("#pa").replaceChildren(avatar(par ? t.name : "You", 40, true));
        if (!calm()) g.animate([{ transform: `translate(${t.x}px,${t.y}px) scale(1)` }, { transform: `translate(${t.x}px,${t.y}px) scale(1.25)` }, { transform: `translate(${t.x}px,${t.y}px) scale(1)` }], { duration: 240, easing: "cubic-bezier(.2,1.4,.4,1)" });
      };
      g.addEventListener("click", pick); g.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && pick());
      t.c.forEach((c) => draw(c, t));
    };
    draw(root, null);
  }

  function raceView() {
    const v = $("#v-4"), B = data.board, me = B.chains.find((x) => x.mine), R = data.race || {};
    const gap = R.ahead ? h("p", { class: "gap" }, h("b", { class: "num" }, fmt(R.ahead.gap)), `links behind ${R.ahead.name}. `, R.behind ? h("em", {}, `${fmt(R.behind.gap)} ahead of ${R.behind.name}.`) : null)
      : me ? h("p", { class: "gap" }, h("b", { class: "num" }, "1"), "You lead the race. ", R.behind ? h("em", {}, `${fmt(R.behind.gap)} ahead of ${R.behind.name}.`) : null) : null;
    v.replaceChildren(
      h("div", { class: "h" }, h("h1", { class: "d" }, "First to", h("br"), B.finish === 100 ? "one hundred" : fmt(B.finish)), h("p", {}, "Season one, ranked by live links")),
      h("div", { class: "lanes", id: "lanes" }, h("div", { class: "finish", "aria-hidden": "true" }, h("span", {}, fmt(B.finish)))),
      gap);
  }
  function drawRace() {
    const host = $("#lanes"); if (!host) return;
    $$(".lane", host).forEach((x) => x.remove());
    const W = host.getBoundingClientRect().width - 16 - 38 - 30 - 48;
    data.board.chains.slice(0, 8).forEach((c, i) => {
      const d = h("div", { class: "lane" + (i === 0 ? " first" : "") + (c.mine ? " me" : "") });
      const w = Math.max(24, W * Math.min(1, c.lane)), links = Math.max(2, Math.round(w / 13)), col = i === 0 ? "var(--accent)" : c.mine ? "#fff" : "#8FA0C2";
      const svg = s("svg", { width: links * 13 + 6, viewBox: `0 0 ${links * 13 + 6} 22`, "aria-hidden": "true" });
      for (let k = 0; k < links; k++) k % 2 === 0 ? s("rect", { x: k * 13 + 1, y: 5, width: 20, height: 12, rx: 6, fill: "none", stroke: col, "stroke-width": 3.5 }, svg) : s("rect", { x: k * 13 + 4, y: 9, width: 12, height: 4, rx: 2, fill: col }, svg);
      d.append(h("span", { class: "pos num" }, String(c.rank)),
        h("div", { "aria-label": `${c.rank}. ${c.name}, ${fmt(c.live)} live links` }, h("div", { class: "nm" }, h("b", {}, c.name), h("span", {}, c.mine ? "your chain" : c.flag ? `@${c.flag}` : "")),
          h("div", { class: "run" }, svg, h("span", { class: "sc num" }, fmt(c.live)))));
      host.append(d);
      if (!calm()) svg.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 500 + Math.min(60, c.live) * 8, delay: i * 60, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
    });
  }

  function climbView() {
    const v = $("#v-5"), live = data.chain.live, t = tierOf(live);
    const text = ["a permanent badge for every member", "badge, second stripe", "badge, third stripe", "badge, fourth stripe", "The First Million wall, your name if you want"];
    const ladder = h("div", { class: "ladder" }, h("div", { class: "rung now" }, h("span", { class: "n num" }, fmt(live)), h("p", {}, `${data.chain.name} is here`)));
    TIERS.forEach((n, i) => {
      const svg = s("svg", { viewBox: "0 0 42 38", "aria-hidden": "true" });
      for (let k = 0; k <= i; k++) s("path", { d: `M6 ${30 - k * 7}l15-13 15 13`, fill: "none", stroke: live >= n || i === 4 ? "var(--accent)" : "#fff", "stroke-width": 4 }, svg);
      ladder.append(h("div", { class: "rung" + (live >= n ? " done" : "") }, svg, h("span", { class: "n num" }, fmt(n)), h("p", {}, live >= n ? `Reached. ${text[i]}` : text[i])));
    });
    v.replaceChildren(h("div", { class: "h" }, h("h1", { class: "d" }, "The climb"), h("p", {}, "No money, nothing to buy. Badges and the wall. Only live links count.")),
      ladder, h("p", { class: "gap", style: "margin-top:8px" }, t.next ? h("b", { class: "num" }, fmt(t.next - live)) : null, t.next ? `links to ${fmt(t.next)}.` : "Every mark reached."));
  }

  // Empty, signed out, loading and error states fill the chain screen; the race still shows.
  function stateView(kind) {
    const v = $("#v-1");
    const T = { loading: ["Loading", "Getting your chain."], signin: ["Sign in first", "Open PromoVote and sign in as a scout to see your chain."], none: ["No chain yet", "Start a chain in the app, or ask a friend for an invite link."], error: ["Could not load", "Check your connection and try again."] }[kind];
    const kids = [h("h1", { class: "d" }, T[0]), h("p", {}, T[1])];
    if (kind === "error") { const b = h("button", { class: "btn", type: "button" }, "Try again ", arrows()); b.addEventListener("click", load); kids.push(b); }
    v.replaceChildren(h("div", { class: "state", "aria-live": "polite" }, ...kids));
  }

  const pager = $("#pager"); let cur = 1;
  function mark(v) { cur = v; $$("#tabs button").forEach((b) => (+b.dataset.v === v ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"))); }
  function show(v) { v = +v; pager.scrollTo({ left: (v - 1) * pager.clientWidth, behavior: calm() || Math.abs(v - cur) > 1 ? "auto" : "smooth" }); if (v !== cur && v === 4) drawRace(); mark(v); }
  pager.addEventListener("scroll", () => requestAnimationFrame(() => { const v = Math.round(pager.scrollLeft / pager.clientWidth) + 1; if (v !== cur) { if (v === 4) drawRace(); mark(v); } }), { passive: true });
  $$("#tabs button").forEach((b) => b.addEventListener("click", () => show(b.dataset.v)));
  function drawAll() { if (mode === "ok") { drawChain(); drawTree(); } drawRace(); pager.scrollLeft = (cur - 1) * pager.clientWidth; }
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(drawAll, 120); });

  function render() {
    $("#demo-chip").hidden = !demo;
    if (mode === "ok") { chainView(); seatsView(); treeView(); climbView(); } else { stateView(mode); for (const id of ["#v-2", "#v-3", "#v-5"]) $(id).replaceChildren(); }
    raceView();
    $$("#tabs button").forEach((b) => (b.hidden = mode !== "ok" && b.dataset.v !== "1" && b.dataset.v !== "4"));
    requestAnimationFrame(() => { drawAll(); const v = { chain: 1, seats: 2, branch: 3, race: 4, climb: 5 }[q.get("v")]; if (v) { cur = v; pager.scrollLeft = (v - 1) * pager.clientWidth; mark(v); if (v === 4) drawRace(); } maybePlay(); });
  }
  // The moment plays when a friend in my branch started to count since my last visit (or with ?play=1).
  function maybePlay() {
    if (mode !== "ok") return;
    let last = null; try { last = Number(localStorage.getItem("pv_chain_seen")); } catch {}
    const now = data.branch.live;
    if (q.get("play") === "1" || (!demo && last !== null && !Number.isNaN(last) && now > last)) setTimeout(signature, 500);
    try { if (!demo) localStorage.setItem("pv_chain_seen", String(now)); } catch {}
  }

  async function load() {
    if (q.get("demo") === "1") { data = DEMO; demo = true; mode = "ok"; return render(); }
    mode = "loading"; demo = false; render();
    try {
      const [me, lb] = await Promise.all([fetch(API + "/v1/me/chain", { credentials: "include" }), fetch(API + "/v1/chains/leaderboard")]);
      if (me.status === 404 || lb.status === 404) { data = DEMO; demo = true; mode = "ok"; return render(); }
      const board = lb.ok ? await lb.json() : { finish: 100, chains: [] };
      if (me.status === 401 || me.status === 403) { data = { ...DEMO, board: { finish: board.finish, chains: board.chains } }; mode = "signin"; return render(); }
      if (!me.ok) throw new Error("me");
      const m = await me.json();
      if (!m.chain) { data = { ...DEMO, board: { finish: board.finish, chains: board.chains } }; mode = "none"; return render(); }
      const tr = await fetch(API + "/v1/me/chain/tree", { credentials: "include" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      data = { ...m, tree: tr, board: { finish: board.finish, chains: board.chains.map((c) => ({ ...c, mine: c.id === m.chain.id })) } };
      mode = "ok"; render();
    } catch { mode = "error"; render(); }
  }
  load();
})();
