// Chain race screens (Zincir Yarışı), direction 1 "Scoreboard" (founder pick 2026-12-08). Drawings follow the design
// studio's preview (nakliye-patronu wip/tasarim-studyo, docs/tasarim/promovote/kaynak-yon-1.html) and run on the API
// data: GET /v1/me/chain (links, seats, lately, race), GET /v1/me/chain/tree (nodes and edges) and
// GET /v1/chains/leaderboard (lanes). No sample data: signed out, the race explains itself and shows the real ranking.
// Every text from data goes in through textContent, never HTML. ?play=1 plays the signature moment once.
(() => {
  const API = "https://api.promovote.com";
  const TIERS = [100, 1000, 10000, 100000, 1000000];
  const NS = "http://www.w3.org/2000/svg";
  const R = window.PV_RACE || { t: (k) => k, num: (n) => String(n), rulesHref: "/zincir-kurallar", lang: "en" }, RACE = R;
  const tr = R.t;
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
  // Short form for the small facts row once numbers get long (640K, 1.2M); the big counter keeps every digit.
  const short = (n) => (n >= 1e6 ? `${+(n / 1e6).toFixed(n < 1e7 ? 1 : 0)}M` : n >= 1e5 ? `${Math.round(n / 1e3)}K` : fmt(n));
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tierOf = (live) => ({ reached: TIERS.filter((t) => live >= t).at(-1) || 0, next: TIERS.find((t) => live < t) || null });
  const days = (iso) => (iso ? Math.floor((Date.now() - Date.parse(iso)) / 864e5) : null);
  const ago = (iso) => { const d = days(iso); return d === null ? "" : d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`; };
  const hoursLeft = (iso) => Math.max(0, Math.round((Date.parse(iso) - Date.now()) / 3600e3));
  const arrows = () => { const v = s("svg", { width: 26, height: 18, viewBox: "0 0 26 18", fill: "none", stroke: "currentColor", "stroke-width": 3.2, "aria-hidden": "true" }); s("path", { d: "M3 3l7 6-7 6M13 3l7 6-7 6" }, v); return v; };
  function toast(t) { const n = h("div", { class: "toast", role: "status" }, t); document.body.append(n); setTimeout(() => n.remove(), 2000); }

  // No sample data on the live page (2026-12-13): every number and name comes from the API. Before it answers, and
  // when it cannot, the page shows an honest state, never a made up chain or ranking.
  const EMPTY = { chain: null, me: null, drawing: null, seats: null, branch: { members: 0, live: 0 }, lately: [], race: null, tree: null, board: { finish: 1000, chains: [] } };
  let data = EMPTY, demo = false, mode = "loading";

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
  const UNITS = [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000];
  // The path: one curve in from the top right that makes an S and leaves at the bottom right. On a short stage
  // (under 300 px, small phones) a curve that stays on the right, so it never runs under the score block.
  function chainPath(svg, W, H) {
    const d = H < 330
      ? `M ${W * .72} -10 C ${W * .99} ${H * .18}, ${W * .99} ${H * .45}, ${W * .8} ${H * .6} S ${W * .4} ${H * .8}, ${W * .5} ${H * 1.04}`
      : `M ${W * .66} -10 C ${W * .97} ${H * .1}, ${W * .99} ${H * .34}, ${W * .7} ${H * .44} S ${W * .28} ${H * .58}, ${W * .36} ${H * .76} S ${W * .7} ${H * .93}, ${W * .93} ${H * .82}`;
    return s("path", { d, fill: "none" }, svg);
  }
  const at = (path, l) => { const p = path.getPointAtLength(l), p2 = path.getPointAtLength(l + 1); return { p, ang: Math.atan2(p2.y - p.y, p2.x - p.x) * 180 / Math.PI }; };
  // Spread the body states over its small links evenly (e.g. every fifth link faded when a fifth of the body is).
  function spread(nb, b) {
    const out = [];
    for (const k of ["live", "wait", "fade"]) { const n = Math.round(nb * (b[k] || 0) / Math.max(1, b.count)); for (let j = 0; j < n; j++) out.push([(j + .5) / n, k]); }
    out.sort((x, y) => x[0] - y[0]);
    return Array.from({ length: nb }, (_, i) => out[i]?.[1] || "live");
  }
  // Drawing data (design studio handoff, TESLIM.md section 6): `near` one link per member, `body` summed up in small
  // links of `unit` members each before it. A new chain is one link and five dashed empty seats.
  function drawChain() {
    const svg = $("#chain"); if (!svg) return;
    const r = svg.getBoundingClientRect(), W = r.width, H = r.height; svg.replaceChildren(); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const path = chainPath(svg, W, H), len = path.getTotalLength(), g = s("g", {}, svg); chainG = g;
    const STEP = 21, SMALL = 9.5;
    // Links never pile up at the end of the path: what does not fit one to one moves into the summed up body
    // (oldest first, never my own link).
    const D = { ...data.drawing, near: data.drawing.near.slice(), body: { ...data.drawing.body } };
    const cap = Math.floor((len - 30) / STEP) - (D.members === 1 ? 5 : 0);
    while (D.near.length > Math.max(3, cap - (D.body.count || D.near.length > cap ? 5 : 0))) {
      const k = D.near[0].me ? 1 : 0, [x] = D.near.splice(k, 1);
      D.body.count++; D.body[x.state] = (D.body[x.state] || 0) + 1;
    }
    // The body is drawn one to one at full size while it fits on the path; only then is it summed up in small links.
    const empty = D.members === 1 ? 5 : 0;
    const full = (D.body.count + D.near.length + empty) * STEP <= len - 30;
    let unit = 1, nb = 0;
    if (D.body.count && !full) {
      const room = Math.max(40, len - 30 - D.near.length * STEP);
      unit = UNITS.find((u) => Math.ceil(D.body.count / u) * SMALL <= room) || UNITS.at(-1);
      nb = Math.ceil(D.body.count / unit);
    }
    const need = full ? (D.body.count + D.near.length + empty) * STEP : nb * SMALL + (D.near.length + empty) * STEP;
    let l = Math.max(8, Math.min(len * .45, (len - need) / 2)), meAt = null, last = null;
    if (full) spread(D.body.count, D.body).forEach((k, i) => { const { p, ang } = at(path, l); link(g, p.x, p.y, ang, i, k, false); l += STEP; });
    else spread(nb, D.body).forEach((k) => {
      const { p, ang } = at(path, l), q = s("g", { transform: `translate(${p.x} ${p.y}) rotate(${ang}) scale(.44)` }, g);
      link(q, 0, 0, 0, Math.round(l / SMALL), k, false); l += SMALL;
    });
    if (nb && !full) l += STEP - SMALL;
    D.near.forEach((it, i) => {
      const { p, ang } = at(path, l);
      link(g, p.x, p.y, ang, full ? D.body.count + i : i, it.state, it.me);
      if (it.me) meAt = p;
      last = { l, ang, i }; l += STEP;
    });
    for (let i = 0; i < empty; i++) {
      const { p, ang } = at(path, l), k = s("g", { transform: `translate(${p.x} ${p.y}) rotate(${ang})` }, g), face = (D.near.length + i) % 2 === 0;
      s("rect", { x: face ? -15 : -9, y: face ? -9 : -3.5, width: face ? 30 : 18, height: face ? 18 : 7, rx: face ? 9 : 3.5, fill: "none", stroke: "var(--dim)", "stroke-width": 3, "stroke-dasharray": "4 4" }, k);
      l += STEP;
    }
    const end = at(path, last ? last.l + STEP : l);
    chainEnd = { p: end.p, ang: end.ang, i: (last?.i ?? -1) + 1 };
    if (meAt) { const edge = meAt.x > W - 50, t = s("text", { x: edge ? meAt.x - 20 : meAt.x - 24, y: edge ? meAt.y + 4 : meAt.y + 30, "text-anchor": edge ? "end" : "start", fill: "var(--accent)", style: "font:700 12px var(--body)" }, svg); t.textContent = "you"; }
    const u = $("#unit");
    if (u) { u.hidden = !nb || full || unit === 1; $("b", u).textContent = `= ${fmt(unit)} ${unit === 1 ? "member" : "members"}`; }
  }
  // Signature moment: a friend counts, a link spins in and hooks onto the end of the chain (1.2 s).
  function signature() {
    if (!chainEnd) return;
    const n = $("#live"), m = $("#mine"), { p, ang, i } = chainEnd, svg = $("#chain");
    const bump = () => { const nl = +n.textContent.replace(/,/g, "") + 1, tn = tierOf(nl); n.textContent = fmt(nl); $("#tonext").textContent = tn.next ? `${fmt(tn.next - nl)} to the ${fmt(tn.next)} mark` : "one million reached"; if (m) m.textContent = fmt(+m.textContent.replace(/,/g, "") + 1); };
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

  // Big number: 132 px, smaller as it gets longer (TESLIM.md section 2), 104 on narrow and 84 on short phones.
  function bigSize(text) {
    const ph = $("#phone").getBoundingClientRect(), base = ph.height < 600 ? 84 : ph.width <= 340 ? 104 : 132;
    return Math.round(Math.min(base, (ph.width * .56) / (text.length * .47)));
  }

  /* ---- views ---- */
  function chainView() {
    const v = $("#v-1"), c = data.chain, t = tierOf(c.live);
    const svg = s("svg", { class: "chain", id: "chain", role: "img", "aria-label": `Your chain: ${fmt(c.live)} live links. Live links are solid, links waiting to count are half, faded links are outlines.` });
    const lately = (data.lately || []).map((e) => {
      const what = e.kind === "counted" ? "counts now" : e.via === "you" ? "took one of your seats" : `joined through ${e.via || "your branch"}`;
      return h("div", {}, avatar(e.name, 40, true), h("p", {}, h("b", {}, e.name), ` ${what}`, h("br"), h("span", {}, ago(e.at))));
    });
    const invite = h("button", { class: "btn", type: "button" }, "Send an invite ", arrows());
    invite.addEventListener("click", () => show(2));
    v.replaceChildren(
      h("div", { class: "hero" }, svg,
        h("div", { class: "score" }, h("h1", { class: "d" }, c.name), h("div", { class: "big num", id: "live", style: `font-size:${bigSize(fmt(c.live))}px` }, fmt(c.live)),
          h("p", {}, h("b", {}, "live links, "), h("span", { id: "tonext" }, t.next ? `${fmt(t.next - c.live)} to the ${fmt(t.next)} mark` : "one million reached")),
          c.members === 1 ? h("p", { class: "start" }, "Your chain starts with you. Fill a seat to add the second link.") : null)),
      h("div", { class: "foot" },
        h("div", { class: "legend", "aria-hidden": "true" }, h("span", {}, h("i", { class: "live" }), "live"), h("span", {}, h("i", { class: "wait" }), "waiting"), h("span", {}, h("i", { class: "fade" }), "faded"), h("span", { id: "unit", hidden: "" }, h("i", { class: "small" }), h("b", {}))),
        h("div", { class: "rank" }, "Rank", h("b", { class: "num" }, String(c.rank)), `of ${fmt(data.race?.chains || c.rank)}`),
        h("p", { class: "facts" }, h("span", {}, h("b", { class: "num" }, short(c.members)), "joined"), h("span", {}, h("b", { class: "num" }, short(c.counted)), "counted"),
          h("span", {}, h("b", { class: "num", id: "mine" }, fmt(data.branch.live)), "live through you")),
        invite),
      h("div", { class: "more" }, h("h2", {}, "Lately in your branch"),
        lately.length ? h("div", { class: "feed" }, ...lately) : h("p", { class: "empty-note" }, c.members === 1 ? "Your chain starts with you. Fill a seat to add the second link." : "Nothing yet. Your first invite starts your branch.")),
    );
    v.onscroll = () => { const pr = Math.min(1, v.scrollTop / 220), ch = $("#chain"); ch.style.transform = `translateY(${-18 * pr}px) scale(${1 - .1 * pr})`; ch.style.opacity = 1 - .65 * pr; $(".score", v).style.opacity = 1 - .8 * pr; };
  }

  function seatsView() {
    const v = $("#v-2"), S = data.seats, used = S.total - S.free;
    const tix = []; let no = 0;
    for (const p of S.people) {
      no++;
      const counted = p.status === "counted", review = p.status === "review";
      const sub = review ? "Being checked" : counted ? (p.live ? `Live, called ${ago(p.lastCallAt)}` : "Faded, one call back") : `${3 - (p.calls || 0)} calls to count`;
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
      const right = t.x > W - 70, beside = t.label;
      const tx = s("text", !par ? { y: 36, "text-anchor": "middle" } : beside ? { x: right ? -R - 7 : R + 7, y: 4, "text-anchor": right ? "end" : "start" } : { y: R + 15, "text-anchor": "middle" }, g);
      // Below the node there is room for about one short name; longer names are cut with an ellipsis.
      tx.textContent = !par ? "You" : beside || t.name.length <= 6 ? t.name : t.name.slice(0, 5) + "…"; if (x === "fade") tx.setAttribute("fill", "#8FA0C2");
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
    const guest = mode !== "ok", v = guest ? $("#g-race") : $("#v-4"), B = data.board, me = B.chains.find((x) => x.mine), R = data.race || {};
    (guest ? $("#v-4") : $("#g-race")).replaceChildren();
    if (mode === "closed") return v.replaceChildren();
    const gap = R.ahead ? h("p", { class: "gap" }, h("b", { class: "num" }, fmt(R.ahead.gap)), `links behind ${R.ahead.name}. `, R.behind ? h("em", {}, `${fmt(R.behind.gap)} ahead of ${R.behind.name}.`) : null)
      : me ? h("p", { class: "gap" }, h("b", { class: "num" }, "1"), "You lead the race. ", R.behind ? h("em", {}, `${fmt(R.behind.gap)} ahead of ${R.behind.name}.`) : null) : null;
    const goal = B.finish === 1000 ? tr("one_thousand") : RACE.num(B.finish);
    const head = guest ? h("div", { class: "h" }, h("h2", {}, `${tr("first_to")} ${goal}`), h("p", {}, tr("season_line")))
      : h("div", { class: "h" }, h("h1", { class: "d" }, tr("first_to"), h("br"), goal), h("p", {}, tr("season_line")));
    if (!B.chains.length) {
      let more = null;
      if (mode === "error") { more = h("button", { class: guest ? "g-btn" : "btn", type: "button" }, tr("try_again")); more.addEventListener("click", load); }
      else if (!guest) more = storeButtons();
      v.replaceChildren(head, h("div", { class: "state" }, h("p", {}, mode === "loading" ? tr("race_loading") : mode === "error" ? tr("race_error") : tr("race_empty")), more));
      return;
    }
    v.replaceChildren(head,
      h("div", { class: "lanes", id: "lanes" }, h("div", { class: "finish", "aria-hidden": "true" }, h("span", {}, fmt(B.finish)))),
      ...(gap ? [gap] : []));
  }
  function drawRace() {
    const host = $("#lanes"); if (!host) return;
    $$(".lane", host).forEach((x) => x.remove());
    const W = host.getBoundingClientRect().width - 16 - 38 - 30 - 48;
    // Early in the season the lanes zoom to the leader; the finish column then says how far the target is.
    const B = data.board, top = B.chains[0]?.live || 1, scale = Math.min(B.finish, Math.max(top * 1.25, 20));
    $(".finish span", host).textContent = scale < B.finish ? tr("to_finish", { n: R.num(B.finish) }) : R.num(B.finish);
    data.board.chains.slice(0, 8).forEach((c, i) => {
      const d = h("div", { class: "lane" + (i === 0 ? " first" : "") + (c.mine ? " me" : "") });
      const w = Math.max(24, W * Math.min(1, c.live / scale)), links = Math.max(2, Math.round(w / 13)), col = i === 0 ? "var(--accent)" : c.mine ? "#fff" : "#8FA0C2";
      const svg = s("svg", { width: links * 13 + 6, viewBox: `0 0 ${links * 13 + 6} 22`, "aria-hidden": "true" });
      for (let k = 0; k < links; k++) k % 2 === 0 ? s("rect", { x: k * 13 + 1, y: 5, width: 20, height: 12, rx: 6, fill: "none", stroke: col, "stroke-width": 3.5 }, svg) : s("rect", { x: k * 13 + 4, y: 9, width: 12, height: 4, rx: 2, fill: col }, svg);
      d.append(h("span", { class: "pos num" }, String(c.rank)),
        h("div", { "aria-label": tr("lane_label", { rank: c.rank, name: c.name, n: R.num(c.live) }) }, h("div", { class: "nm" }, h("b", {}, c.name), h("span", {}, c.mine ? tr("your_chain") : c.flag ? `@${c.flag}` : "")),
          h("div", { class: "run" }, svg, h("span", { class: "sc num" }, R.num(c.live)))));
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

  // Store buttons for the signed in race tab when it has no chains (the guest page has its own in the hero).
  function storeButtons() {
    const ua = navigator.userAgent || "", ios = /iPhone|iPad|iPod/.test(ua), android = /Android/.test(ua);
    const ap = h("a", { class: "btn", href: "https://apps.apple.com/app/id6819894584" }, tr("app_store"));
    const gp = h("a", { class: "btn", href: "https://play.google.com/store/apps/details?id=com.miapera.promovote" }, tr("google_play"));
    return h("div", { class: "stores" }, ...(ios ? [ap] : android ? [gp] : [ap, gp]));
  }
  /* ---- guest page (signed out, loading, no chain, error, race closed) ---- */
  // Static texts in the visitor's language; numbers from the API go in later (the season goal).
  $$("#guest [data-t]").forEach((el) => { el.textContent = tr(el.dataset.t); });
  $("#g-rules").href = R.rulesHref;
  $("#g-stores").setAttribute("aria-label", tr("g_pick"));
  $("#g-langs").setAttribute("aria-label", tr("g_lang"));
  for (const l of ["tr", "en", "de", "fr", "es", "pt"]) {
    const a = h("a", { href: `/zincir?lang=${l}`, lang: l === "pt" ? "pt-BR" : l, hreflang: l }, l.toUpperCase());
    if (l === R.lang) a.setAttribute("aria-current", "true");
    $("#g-langs").append(a);
  }
  // "Open in the app": iPhone goes to the App Store page (it says Open when the app is there), Android asks the app
  // first and falls back to Google Play, a computer gets both store buttons.
  {
    const ua = navigator.userAgent || "", ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
    const open = $("#g-open"), play = "https://play.google.com/store/apps/details?id=com.miapera.promovote";
    if (android) open.href = `intent://chain#Intent;scheme=promovote;package=com.miapera.promovote;S.browser_fallback_url=${encodeURIComponent(play)};end`;
    else if (!ios) {
      open.href = "#g-stores"; open.setAttribute("aria-expanded", "false"); open.setAttribute("aria-controls", "g-stores");
      open.addEventListener("click", (e) => { e.preventDefault(); const st = $("#g-stores"); st.hidden = !st.hidden; open.setAttribute("aria-expanded", String(!st.hidden)); if (!st.hidden) $("a", st).focus(); });
    }
  }
  // The headline is as big as the design allows (77 px on a computer, 43 on a phone) and steps down until both lines
  // fit; only below the floor does it wrap, so no language is ever cut.
  function fitHeadline() {
    const el = $("#g-h1"); if (!el || $("#guest").hidden || mode === "closed") return;
    const phone = innerWidth <= 860, max = phone ? 43 : 77, min = phone ? 30 : 46;
    el.classList.remove("wrap");
    let size = max; el.style.fontSize = size + "px";
    const fits = () => [...el.children].every((sp) => sp.scrollWidth <= el.clientWidth + 1);
    while (size > min && !fits()) { size -= 1; el.style.fontSize = size + "px"; }
    if (!fits()) el.classList.add("wrap");
  }
  function guestView() {
    const closed = mode === "closed", n = RACE.num(data.board.finish || 1000);
    $("#guest").classList.toggle("closed", closed);
    $("#g-eye").hidden = closed;
    const [l1, l2] = $$("#g-h1 span");
    l1.textContent = closed ? tr("closed_t") : tr("g_h1"); l2.textContent = closed ? "" : tr("g_h2"); l2.hidden = closed;
    $("#g-h1").classList.toggle("wrap", closed);
    if (closed) $("#g-h1").style.fontSize = "";
    $("#g-p").textContent = closed ? tr("closed_p") : tr("g_p", { n });
    $("#g-target").textContent = n;
    // Until the API answers nobody is asked to join (the race could be closed); the space is kept so nothing jumps.
    $("#g-cta").hidden = closed; $("#g-cta").classList.toggle("wait", mode === "loading");
    if (!closed) requestAnimationFrame(fitHeadline);
  }

  // Tab labels in the visitor's language.
  $$("#tabs button").forEach((b) => { b.textContent = tr(["", "tab_chain", "tab_seats", "tab_branch", "tab_race", "tab_climb"][+b.dataset.v]); });
  const pager = $("#pager"); let cur = 1;
  function mark(v) { cur = v; $$("#tabs button").forEach((b) => (+b.dataset.v === v ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"))); }
  function show(v) { v = +v; pager.scrollTo({ left: (v - 1) * pager.clientWidth, behavior: calm() || Math.abs(v - cur) > 1 ? "auto" : "smooth" }); if (v !== cur && v === 4) drawRace(); mark(v); }
  pager.addEventListener("scroll", () => requestAnimationFrame(() => { const v = Math.round(pager.scrollLeft / pager.clientWidth) + 1; if (v !== cur) { if (v === 4) drawRace(); mark(v); } }), { passive: true });
  $$("#tabs button").forEach((b) => b.addEventListener("click", () => show(b.dataset.v)));
  function drawAll() { if (mode === "ok") { drawChain(); drawTree(); } else fitHeadline(); drawRace(); pager.scrollLeft = (cur - 1) * pager.clientWidth; }
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(drawAll, 120); });

  function render() {
    document.body.dataset.mode = mode; // for tests and styles: loading, signin, none, ok, error
    $("#demo-chip").hidden = !demo || q.get("shot") === "1"; // shot=1: store and doc screenshots without the chip
    // Signed in with a chain: the five screens of the app. Everyone else: the guest page.
    const app = mode === "ok";
    document.body.classList.toggle("app", app); $("#phone").hidden = !app; $("#guest").hidden = app;
    if (app) { chainView(); seatsView(); treeView(); climbView(); } else { for (const id of ["#v-1", "#v-2", "#v-3", "#v-5"]) $(id).replaceChildren(); guestView(); }
    raceView();
    // Signed out or no chain: Chain and Race only. Loading and error keep all five tabs in place.
    $$("#tabs button").forEach((b) => (b.hidden = (mode === "signin" || mode === "none") && b.dataset.v !== "1" && b.dataset.v !== "4"));
    requestAnimationFrame(() => { drawAll(); const v = { chain: 1, seats: 2, branch: 3, race: 4, climb: 5 }[q.get("v")]; if (v) { cur = v; pager.scrollLeft = (v - 1) * pager.clientWidth; mark(v); if (v === 4) drawRace(); } maybePlay(); });
  }
  // The moment plays when a friend in my branch started to count since my last visit (or with ?play=1).
  function maybePlay() {
    if (mode !== "ok") return;
    let last = null; try { last = Number(localStorage.getItem("pv_chain_seen")); } catch {}
    const now = data.branch ? data.branch.live : 0;
    if (q.get("play") === "1" || (!demo && last !== null && !Number.isNaN(last) && now > last)) setTimeout(signature, 500);
    try { if (!demo) localStorage.setItem("pv_chain_seen", String(now)); } catch {}
  }

  async function load() {
    mode = "loading"; render();
    // The public ranking first: it needs no sign in, so a guest always sees the real race.
    const lb = await fetch(API + "/v1/chains/leaderboard").catch(() => null);
    // The race is switched off on the API (404): no call to join, only the rules.
    if (lb && lb.status === 404) { mode = "closed"; return render(); }
    const board = lb && lb.ok ? await lb.json().catch(() => null) : null;
    if (board) data = { ...EMPTY, board: { finish: board.finish || 1000, chains: board.chains || [] } };
    try {
      const me = await fetch(API + "/v1/me/chain", { credentials: "include" });
      // Not signed in (or the race is closed for this person): the guest page, not an error.
      if (me.status === 401 || me.status === 403 || me.status === 404) { mode = "signin"; return render(); }
      if (!me.ok) throw new Error("me");
      const m = await me.json();
      if (!m.chain) { mode = "none"; return render(); }
      const tr = await fetch(API + "/v1/me/chain/tree", { credentials: "include" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      data = { ...m, tree: tr, board: { finish: data.board.finish, chains: data.board.chains.map((c) => ({ ...c, mine: c.id === m.chain.id })) } };
      mode = "ok"; render();
    } catch { mode = board ? "signin" : "error"; render(); }
  }
  load();
})();
