// Chain race screens (Zincir Yarışı, first version). Reads GET /v1/me/chain and /v1/chains/leaderboard on
// api.promovote.com; with ?demo=1, or when the race is off (404), it shows clearly marked sample data.
// Every text from data goes in through textContent, never HTML.
(() => {
  const API = "https://api.promovote.com";
  const TIERS = [100, 1000, 10000, 100000, 1000000];
  const q = new URLSearchParams(location.search);
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    for (const k of kids) if (k !== null && k !== undefined && k !== false) n.append(k);
    return n;
  };
  const fmt = (n) => Number(n || 0).toLocaleString("en-US");
  const tierOf = (live) => ({ reached: TIERS.filter((t) => live >= t).at(-1) || 0, next: TIERS.find((t) => live < t) || null });

  // Sample data for the preview (not real people).
  const DEMO = {
    chain: { id: "demo", name: "Night Haulers", owner: true, members: 64, counted: 41, live: 37, rank: 2 },
    me: { status: "counted", live: true, memberNo: 1 },
    seats: {
      total: 5, free: 1,
      people: [
        { handle: "mira", name: "Mira", status: "counted", live: true },
        { handle: "devon", name: "Devon", status: "counted", live: true },
        { handle: "kai", name: "Kai", status: "pending", live: false },
      ],
      open: [{ code: "K7QX4M2PZA", url: "https://promovote.com/z/K7QX4M2PZA", expiresAt: new Date(Date.now() + 31 * 3600e3).toISOString() }],
    },
    branch: { members: 22, live: 14 },
    tree: { name: "You", live: true, kids: [
      { name: "Mira", live: true, kids: [{ name: "Sol", live: true, kids: [{ name: "Ines", live: true }, { name: "Theo", live: false }] }, { name: "Ana", live: true }, { name: "Rui", pend: true }] },
      { name: "Devon", live: true, kids: [{ name: "Lee", live: true, kids: [{ name: "Max", live: true }] }, { name: "Joss", live: false }] },
      { name: "Kai", pend: true },
    ] },
    race: [
      { rank: 1, name: "Pixel Scouts", flag: "haulingempire", live: 52, members: 80 },
      { rank: 2, name: "Night Haulers", flag: null, live: 37, members: 64, mine: true },
      { rank: 3, name: "Cozy Callers", flag: "poleris", live: 29, members: 41 },
      { rank: 4, name: "Etsy Hunters", flag: "nicheable", live: 18, members: 30 },
      { rank: 5, name: "Mars Crew", flag: "dropolis", live: 11, members: 19 },
    ],
    invite: { chain: "Night Haulers", inviter: "Mira", live: 37, open: true },
  };

  let data = DEMO, demo = true;
  const view = document.getElementById("view");
  const tabs = [...document.querySelectorAll("[role=tab]")];

  function toast(t) { const n = el("div", { class: "toast", role: "status" }, t); document.body.append(n); setTimeout(() => n.remove(), 1800); }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast("Link copied"); } catch { toast(text); }
  }
  const status = (p) => (p.live ? el("span", { class: "chip live" }, "Live") : p.status === "counted" ? el("span", { class: "chip off" }, "Faded") : el("span", { class: "chip pend" }, "3 calls to count"));
  const hoursLeft = (iso) => Math.max(0, Math.round((Date.parse(iso) - Date.now()) / 3600e3));

  function chainView() {
    const c = data.chain, t = tierOf(c.live);
    const pct = t.next ? Math.round(((c.live - t.reached) / (t.next - t.reached)) * 100) : 100;
    const seats = [];
    data.seats.people.forEach((p, i) => seats.push(el("div", { class: "seat" }, el("span", { class: "n" }, String(i + 1)), el("span", { class: "who" }, el("b", {}, p.name), el("span", { class: "dim" }, "@" + p.handle)), status(p))));
    data.seats.open.forEach((o) => {
      const b = el("button", { class: "btn ghost small", type: "button" }, "Copy link");
      b.addEventListener("click", () => copy(o.url));
      seats.push(el("div", { class: "seat" }, el("span", { class: "n" }, String(seats.length + 1)), el("span", { class: "who" }, el("b", {}, "Invite sent"), el("span", { class: "dim" }, `${hoursLeft(o.expiresAt)} h left, then the seat comes back`)), el("span", { class: "chip open" }, "Open"), b));
    });
    for (let i = 0; i < data.seats.free; i++) {
      const b = el("button", { class: "btn small", type: "button" }, "Invite");
      b.addEventListener("click", () => toast(demo ? "Preview: an invite link would be made here" : "Making a link..."));
      seats.push(el("div", { class: "seat" }, el("span", { class: "n" }, String(seats.length + 1)), el("span", { class: "who" }, el("b", {}, "Free seat"), el("span", { class: "dim" }, "One friend, one personal link")), b));
    }
    view.replaceChildren(
      el("section", { class: "card", "aria-label": "Your chain" },
        el("p", { class: "eyebrow" }, `Rank ${c.rank} in the race`),
        el("h1", {}, c.name),
        el("div", { class: "row" }, el("span", { class: "big" }, fmt(c.live)), el("span", { class: "dim" }, "live members")),
        el("div", { class: "bar", role: "progressbar", "aria-valuenow": String(pct), "aria-valuemin": "0", "aria-valuemax": "100", "aria-label": "To the next tier" }, el("i", { style: `width:${pct}%` })),
        el("p", { class: "dim", style: "margin:0" }, t.next ? `${fmt(t.next - c.live)} more to reach ${fmt(t.next)}` : "One million reached"),
        el("div", { class: "stats" },
          el("div", { class: "stat" }, el("b", {}, fmt(c.members)), el("span", {}, "joined")),
          el("div", { class: "stat" }, el("b", {}, fmt(c.counted)), el("span", {}, "counted")),
          el("div", { class: "stat" }, el("b", {}, fmt(data.branch.live)), el("span", {}, "live in your branch"))),
        data.me.memberNo ? el("p", { style: "margin:12px 0 0" }, el("span", { class: "badge" }, `Founder #${data.me.memberNo}`)) : null),
      el("section", { class: "card", "aria-label": "Your seats" },
        el("h2", {}, `Your seats (${data.seats.total - data.seats.free} of ${data.seats.total} used)`),
        el("div", { class: "seats" }, ...seats),
        el("p", { class: "note" }, "A friend counts after 3 calls on 2 different days. An unused invite comes back after 48 hours.")),
    );
  }
  function treeNode(n) {
    const cls = n.live ? "dot live" : n.pend ? "dot pend" : "dot";
    return el("li", {}, el("span", { class: "node" }, el("i", { class: cls, "aria-hidden": "true" }), n.name, n.pend ? el("span", { class: "dim" }, " (not counted yet)") : !n.live ? el("span", { class: "dim" }, " (faded)") : null),
      n.kids?.length ? el("ul", {}, ...n.kids.map(treeNode)) : null);
  }
  function treeView() {
    view.replaceChildren(el("section", { class: "card" },
      el("p", { class: "eyebrow" }, "Everyone who came in through you"),
      el("div", { class: "row" }, el("span", { class: "big" }, fmt(data.branch.live)), el("span", { class: "dim" }, `live of ${fmt(data.branch.members)}`)),
      el("ul", { class: "tree", style: "margin-top:14px" }, treeNode(data.tree || { name: "You", live: true })),
      el("p", { class: "note" }, "Green: live (a call in the last 7 days). Amber: joined, not counted yet. Grey: faded. A friend who fades can come back with one call.")));
  }
  function tiersView() {
    const live = data.chain.live;
    view.replaceChildren(el("section", { class: "card" },
      el("h2", {}, "Tiers"),
      el("div", { class: "tiers" }, ...TIERS.map((t) => el("div", { class: "tier" + (live >= t ? " done" : "") }, el("span", { class: "t" }, fmt(t)),
        el("span", { class: "dim" }, t === 1000000 ? "The First Million wall. Every member's name (if they want) stays on it." : `A permanent badge for every member of the chain`),
        live >= t ? el("span", { class: "chip live" }, "Reached") : null))),
      el("p", { class: "note" }, "No money and nothing to buy. Rewards are badges, the wall and lifetime Pro for the winning chain. Only live members count.")));
  }
  function raceView() {
    view.replaceChildren(el("section", { class: "card" },
      el("h2", {}, "The race to one million"),
      el("ol", { class: "lb" }, ...data.race.map((r) => el("li", { class: r.mine ? "mine" : "" }, el("span", { class: "r" }, String(r.rank)),
        el("span", { class: "nm" }, el("b", {}, r.name), el("span", { class: "dim" }, r.flag ? `Flag: @${r.flag}` : `${fmt(r.members)} joined`)),
        el("span", { class: "v" }, fmt(r.live))))),
      el("p", { class: "note" }, "Ranked by live members. Suspicious branches are checked and left out of the count; nobody is deleted.")));
  }
  function inviteView() {
    const i = data.invite;
    view.replaceChildren(el("section", { class: "card", style: "text-align:center;padding:28px 18px" },
      el("p", { class: "eyebrow" }, "You are invited"),
      el("h1", {}, `${i.inviter} saved you a seat in ${i.chain}`),
      el("p", { class: "dim" }, `${fmt(i.live)} live members so far. Which chain reaches one million first?`),
      el("div", { style: "display:grid;gap:10px;margin:18px 0 6px" }, el("a", { class: "btn", href: "https://apps.apple.com/app/id6819894584" }, "Get PromoVote"),
        el("span", { class: "dim" }, "Open the app with this link to take the seat. It is yours for 48 hours.")),
      el("p", { class: "note" }, "18 and over. Free, no purchase needed. Official rules: promovote.com/zincir-kurallar")));
  }
  const VIEWS = { chain: chainView, tree: treeView, tiers: tiersView, race: raceView, invite: inviteView };
  function show(v) {
    tabs.forEach((t) => t.setAttribute("aria-selected", String(t.dataset.v === v)));
    (VIEWS[v] || chainView)();
  }
  tabs.forEach((t) => t.addEventListener("click", () => show(t.dataset.v)));

  async function load() {
    if (q.get("demo") !== "1") {
      try {
        const [me, lb] = await Promise.all([fetch(API + "/v1/me/chain", { credentials: "include" }), fetch(API + "/v1/chains/leaderboard")]);
        if (me.ok && lb.ok) {
          const m = await me.json(), l = await lb.json();
          if (m.chain) {
            data = { ...DEMO, ...m, tree: null, race: l.chains.map((r) => ({ ...r, mine: r.id === m.chain.id })) };
            demo = false;
          }
        }
      } catch { /* sample data */ }
    }
    document.getElementById("demo-chip").hidden = !demo;
    show(q.get("v") || "chain");
  }
  load();
})();
