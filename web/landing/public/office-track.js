// Tracking part of the office page (promovote.com/admin/office, 2026-12-22): who does what now, how fresh that is,
// what waits for the owner, what finished today and which app version is live. One file for both sides: the Worker
// (src/index.js) renders the first HTML with it and public/admin-office.js renders the same views in the browser, so
// the numbers and words can never differ. No three.js here, so it is fast on a phone.
// Views are small trees [tag, attributes, ...children]; toHtml() escapes every text, toDom() uses text nodes.

// The one boundary: information older than this is "bilgi eski", never counted as working, neutral in 3D.
export const INFO_STALE_MS = 6 * 60 * 60 * 1000;
const FUTURE_MS = 10 * 60 * 1000; // a time further ahead than this is a wrong clock
const PHONE = "(max-width:699px)";

// ---------- departments: from the id prefix (founder 2026-11-13), so new rows need no code change ----------
export const DEPTS = [
  { key: "hauling", name: "HAULING EMPIRE", color: "#f97316", match: (id) => /^hauling-/.test(id) || id === "empire-desktop" },
  { key: "dropolis", name: "DROPOLIS", color: "#3b82f6", match: (id) => /^dropolis-/.test(id) || id === "robo-works" },
  { key: "dovelet", name: "DOVELET", color: "#ec4899", match: (id) => /^dovelet-/.test(id) },
  { key: "poleris", name: "POLERIS", color: "#06b6d4", match: (id) => /^poleris-/.test(id) },
  { key: "promovote", name: "PROMOVOTE", color: "#8b5cf6", match: (id) => /^promovote-/.test(id) },
  { key: "salesforce", name: "SALESFORCE", color: "#14b8c4", match: (id) => /^salesforce-/.test(id) },
  { key: "store", name: "MAĞAZA VE BÜYÜME", color: "#f59e0b", match: (id) => /^store-/.test(id) },
  { key: "social", name: "SOSYAL MEDYA", color: "#e11d74", match: (id) => /^social-/.test(id) },
  { key: "panel", name: "TEST PANELİ", color: "#6366f1", match: (id) => /^panel-/.test(id) },
  { key: "ortak", name: "ORTAK BİRİMLER", color: "#22c55e", match: (id) => /^ortak-/.test(id) || id === "analyst" || id === "mac-mini-test" },
  { key: "dopazon", name: "DOPAZON", color: "#f05a4f", match: (id) => /^dopazon-/.test(id) },
  { key: "diger", name: "DİĞER", color: "#64748b", match: () => true },
];
export const CEO_DEPT = { key: "ceo", name: "GENEL MÜDÜR", color: "#facc15" };
export const deptOf = (id) => (id === "ceo" ? "ceo" : DEPTS.find((d) => d.match(id)).key);
export const deptByKey = (key) => (key === "ceo" ? CEO_DEPT : DEPTS.find((d) => d.key === key)) || null;
// Role text holds the model in brackets, for example "QA (Haiku)" (founder 2026-11-13).
export const MODEL_RE = /\s*\((Opus|Sonnet|Haiku|Fable)\)\s*$/i;
export const modelOf = (role) => (String(role || "").match(MODEL_RE)?.[1] || "").replace(/^./, (c) => c.toUpperCase());
export const shortName = (role) => String(role || "").replace(MODEL_RE, "");

// ---------- time ----------
export function timeOf(value) {
  const s = String(value ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return null;
  const t = Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(s.slice(10)) ? s : s.replace(" ", "T") + (s.length > 10 ? "Z" : ""));
  return Number.isFinite(t) ? t : null;
}
export const isOld = (t, now) => t === null || now - t > INFO_STALE_MS || t - now > FUTURE_MS;
export function ageText(t, now) {
  if (t === null || t - now > FUTURE_MS) return "zamanı bilinmiyor";
  const min = Math.max(0, Math.floor((now - t) / 60000));
  if (min < 1) return "az önce";
  if (min < 60) return `${min} dk önce`;
  if (min < 48 * 60) return `${Math.floor(min / 60)} saat önce`;
  return `${Math.floor(min / 1440)} gün önce`;
}
const nyDate = (t) => new Intl.DateTimeFormat("tr-TR", { timeZone: "America/New_York", day: "numeric", month: "short" }).format(new Date(t));

// ---------- people ----------
export const LABELS = {
  working: ["Çalışıyor", "chip-g"], idle: ["Boşta", "chip-n"], waiting_owner: ["Senden evet bekliyor", "chip-y"],
  blocked: ["Takıldı", "chip-r"], offline: ["Kapalı", "chip-n"], stale: ["Bilgi eski", "chip-n"],
};
const RANK = { waiting_owner: 0, blocked: 1, working: 2, idle: 3, offline: 4, stale: 5 };
// Label and color of a person's state. Two states are not a status of their own: "working" that only a refresh of the
// whole table says (no proof, neutral in 3D like old information), and a request that got its answer.
export function stateLabel(a) {
  if (a.unproven) return ["Tabloda çalışıyor", "chip-n"];
  if (a.ask_closed && a.status === "idle") return ["İsteği cevaplandı", "chip-n"];
  return LABELS[a.status] || [a.status, "chip-n"];
}
const KIND_PREFIX = { question: "Soru: ", answer: "Cevap: " };

// The API rows as the page uses them. status = what the person really shows now: the newer of row and own message,
// and "stale" when that is older than INFO_STALE_MS (a closed session stays "offline"). row_status keeps the row's own
// value, asks says if the person waits for the owner. Works with the older API answer too (the row alone).
// unproven: the only sign of work is a refresh of the whole table (row_bulk), so the person is not counted as working.
export function normalizeAgents(rows, now, tasks) {
  return closeAsks((Array.isArray(rows) ? rows : []).map((a) => {
    const byMessage = a.now_source === "message" && !!a.message;
    const base = a.now_status || a.status;
    const at = timeOf(a.now_at === undefined ? a.updated_at : a.now_at);
    const old = isOld(at, now);
    const text = a.now_text === undefined ? a.last_action : a.now_text;
    const msgAsk = byMessage && a.message.kind === "owner" ? text : null;
    const unproven = !byMessage && !!a.row_bulk && base === "working" && !old;
    // An old message does not reopen a session that the table closed later.
    const closed = base === "offline" || (old && a.status === "offline" && timeOf(a.row_at) > at);
    return {
      ...a, row_status: a.status, row_needs: a.needs_owner || null, status: closed ? "offline" : old || unproven ? "stale" : base, stale: old, unproven,
      asks: a.status === "waiting_owner" || !!a.needs_owner || !!msgAsk,
      needs_owner: msgAsk || a.needs_owner || null, needs_row: msgAsk && a.needs_owner !== msgAsk ? a.needs_owner || null : null,
      now_text: text || null, now_at: at === null ? null : new Date(at).toISOString(),
      now_kind: byMessage ? a.message.kind : null, now_source: byMessage ? "message" : "row",
    };
  }), tasks);
}
// A request that came as a message is closed when the owner answered a card of the same person after it, or when a card
// opened after it is finished (cards that left the board: message.closed from the API). A request on the row itself
// stays until the CEO clears the row. Used again when the owner answers here, before the next refresh.
export function closeAsks(agents, tasks) {
  return agents.map((a) => {
    if (a.now_kind !== "owner" || a.ask_closed) return a;
    const at = timeOf(a.now_at);
    const closed = a.message?.closed || (tasks || []).some((t) => t.assignee_id === a.id && at !== null
      && (t.owner_answer ? timeOf(t.answered_at || t.updated_at) > at : t.status === "done" && timeOf(t.created_at) > at));
    if (!closed) return a;
    const rowAsks = a.row_status === "waiting_owner" || !!a.row_needs;
    return { ...a, ask_closed: true, asks: rowAsks, needs_owner: a.row_needs, needs_row: null, status: rowAsks || a.status !== "waiting_owner" ? a.status : "idle" };
  });
}
export function nowLabel(a) {
  if (a.now_kind === "done") return "Son biten";
  if (a.ask_closed) return "Son isteği";
  if (a.unproven) return "Tabloda";
  return a.stale ? "Son bilinen" : "Şu an";
}
export const nowText = (a) => (a.now_text ? (KIND_PREFIX[a.now_kind] || "") + a.now_text : "bilgi yok");
export const sourceText = (a) => (a.now_source === "message" ? "kendi mesajı" : a.row_bulk ? "CEO tablosu, toplu güncelleme" : "CEO tablosu");
export const ageLine = (a, now) => ageText(timeOf(a.now_at), now) + (a.stale ? " · bilgi eski" : "") + " · " + sourceText(a);

// Departments with their people. Order inside: waiting for the owner, blocked, working, idle, closed, old information;
// the department with the most urgent person comes first.
export function groupPeople(agents) {
  const rank = (a) => (a.stale ? RANK.stale : a.unproven ? RANK.idle + 0.5 : RANK[a.status] ?? RANK.idle);
  const groups = new Map();
  for (const a of agents) { const k = deptOf(a.id); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(a); }
  const fixed = ["ceo", ...DEPTS.map((d) => d.key)];
  return [...groups].map(([key, people]) => ({ key, dept: deptByKey(key), people: people.sort((x, y) => rank(x) - rank(y) || shortName(x.role).localeCompare(shortName(y.role), "tr")) }))
    .sort((x, y) => rank(x.people[0]) - rank(y.people[0]) || fixed.indexOf(x.key) - fixed.indexOf(y.key));
}

// ---------- what waits for the owner: the single rule for the counter, the board and the phone section ----------
// Unanswered waiting cards, plus people who ask on their own (row or message) and have no such card.
const openCards = (tasks) => (tasks || []).filter((t) => t.status === "waiting_owner" && !t.owner_answer);
export function peopleAsking(agents, tasks) {
  const covered = new Set(openCards(tasks).map((t) => t.assignee_id));
  return closeAsks(agents, tasks).filter((a) => a.asks && !covered.has(a.id));
}
export const askTitle = (a) => a.needs_owner || "Senden evet bekliyor";
export function askDetail(a) {
  return [a.needs_row ? "Önceki istek: " + a.needs_row : "", a.last_action || ""].filter(Boolean).join("\n");
}
// answered: { "id|ask": ... } of this browser (asks answered as a note have no card to change).
export const askKey = (a) => a.id + "|" + (a.needs_owner || "");
export function waitingItems(agents, tasks, answered = {}) {
  const name = (id) => { const a = agents.find((x) => x.id === id); return a ? shortName(a.role) : id || "-"; };
  return [
    ...openCards(tasks).map((t) => ({ id: t.id, title: t.title, project: t.project, who: name(t.assignee_id), priority: t.priority ?? 3, at: t.created_at })),
    ...peopleAsking(agents, tasks).filter((a) => !answered[askKey(a)]).map((a) => ({ id: "ask:" + a.id, title: askTitle(a), project: deptOf(a.id), who: shortName(a.role), priority: 2, at: a.now_at })),
  ].sort((x, y) => x.priority - y.priority || String(x.at).localeCompare(String(y.at)));
}

// ---------- the summary ----------
// data: { ok, agents (normalized), tasks, done_today, unknown_senders }
export function summaryOf(data, now, answered) {
  const agents = data.agents || [], tasks = data.tasks || [];
  const times = [...agents.map((a) => (a.unproven ? null : a.now_at)), ...tasks.flatMap((t) => [t.updated_at, ...(t.log || []).map((l) => l.at)])]
    .map(timeOf).filter((t) => t !== null && t - now <= FUTURE_MS);
  return {
    ok: data.ok !== false, people: agents.length, working: agents.filter((a) => a.status === "working").length, old: agents.filter((a) => a.stale).length,
    unproven: agents.filter((a) => a.unproven).length,
    waiting: waitingItems(agents, tasks, answered).length, done: data.done_today || null, last: times.length ? Math.max(...times) : null,
  };
}

// ---------- views ----------
export const askView = (s) => ["span", {}, ["span", {}, "Senden beklenen: "], ["b", {}, s.ok ? String(s.waiting) : "?"], " evet"];
export function summaryView(s, now, unknown = [], offline = false) {
  if (!s.ok) return [["p", { class: "of-sum-c wide" }, ["b", {}, "Bilinmiyor"], "Ofis verisi okunamadı, sayılar gösterilemiyor."]];
  const n = (v) => (v === null || v === undefined ? "?" : String(v));
  return [
    ["p", { class: "of-sum-c" }, ["span", {}, "Şu an çalışan"], ["b", {}, String(s.working)], ` / ${s.people} kişi`, s.old ? ["small", {}, `${s.old} kişinin bilgisi eski`] : null,
      s.unproven ? ["small", {}, `${s.unproven} kişi teyitsiz, yalnız tabloda`] : null],
    ["p", { class: "of-sum-c" }, ["span", {}, "Bugün biten"], ["span", { class: "of-sum-two" }, ["span", {}, ["b", {}, n(s.done?.cards)], " kart"], ["span", {}, ["b", {}, n(s.done?.messages)], " \"bitti\" mesajı"]],
      ["small", {}, "Kart: bugün güncellenen"]],
    ["p", { class: "of-sum-c" + (isOld(s.last, now) ? " old" : "") }, ["span", {}, "Son bilgi:"], ["b", {}, s.last === null ? "yok" : ageText(s.last, now)]],
    offline ? ["p", { class: "of-sum-note warn" }, "Sayfa yeni bilgi alamadı. Gördüğün son alınan bilgi, tekrar deneniyor."] : null,
    unknown.length ? ["p", { class: "of-sum-note" }, "Listede olmayan gönderen: " + unknown.join(", ")] : null,
  ];
}
export function personView(a, now, selected) {
  const [label, css] = stateLabel(a);
  const model = a.model || modelOf(a.role);
  return ["li", { class: "of-item" + (a.stale ? " old" : "") + (a.id === selected ? " sel" : ""), "data-id": a.id, tabindex: "0", role: "button" },
    ["div", { class: "of-item-h" }, ["b", {}, shortName(a.role), model ? ["span", { class: "of-model" }, model] : null], ["span", { class: "chip " + css }, label]],
    ["p", { class: "of-now" }, ["b", {}, nowLabel(a) + ":"], " " + nowText(a)],
    a.asks ? ["p", { class: "of-need" }, ["b", {}, "Senden beklenen:"], " " + (askTitle(a) === a.now_text ? "yukarıdaki istek" : askTitle(a))] : null,
    ["p", { class: "of-age" }, ageLine(a, now)]];
}
export function peopleView(agents, now, selected) {
  return groupPeople(agents).map((g) => ["li", { class: "of-group", "data-dept": g.key },
    ["h3", {}, ["i", { style: `--c:${g.dept.color}` }], g.dept.name, ["small", {}, `${g.people.length} kişi`]],
    ["ul", {}, ...g.people.map((a) => personView(a, now, selected))]]);
}
const WAIT_SHOWN = 5;
export function waitView(items, now) {
  if (!items.length) return [["p", { class: "of-age" }, "Senden bekleyen iş yok."]];
  const row = (t) => ["li", {}, ["button", { type: "button", class: "of-card", "data-wait": t.id }, ["span", { class: "of-card-t" }, t.title],
    ["span", { class: "of-card-m" }, ["i", { style: `--c:${deptByKey(t.project)?.color || "#94a3b8"}` }], `${deptByKey(t.project)?.name || t.project || "-"} · ${t.who} · ${ageText(timeOf(t.at), now)}`,
      t.priority === 1 ? ["span", { class: "of-pri" }, "Öncelikli"] : null]]];
  const rest = items.slice(WAIT_SHOWN);
  return [["ul", { class: "of-cards" }, ...items.slice(0, WAIT_SHOWN).map(row)],
    rest.length ? ["details", { class: "of-more" }, ["summary", {}, `${rest.length} iş daha`], ["ul", { class: "of-cards" }, ...rest.map(row)]] : null];
}
// One line per app; iOS and Android apart. Nothing is guessed: what our own data cannot prove says "bilinmiyor", and
// the line under the list says where each number comes from and where to look.
export function appsView(apps) {
  if (!apps?.length) return [["li", { class: "of-app" }, "Sürüm bilgisi okunamadı."]];
  const on = (t) => (timeOf(t) === null ? null : nyDate(timeOf(t)));
  const side = (os, known, big, small) => ["span", { class: "of-app-s" + (known ? "" : " unk") }, ["small", {}, os], ["b", {}, big], small ? ["small", {}, small] : null];
  const ios = (x) => (x?.state === "live" ? side("iOS", true, x.version, on(x.at) ? "yayın " + on(x.at) : null)
    : x?.state === "none" ? side("iOS", false, "kayıt yok", "kimliği bizde yok")
    : x?.state === "missing" ? side("iOS", false, "görünmüyor", "ABD App Store'da yok")
    : side("iOS", false, "bilinmiyor", x?.listed ? "yayında, sürüm okunamadı" : "App Store cevap vermedi"));
  const android = (x) => (x?.state === "review" ? side("Android", true, "en az " + x.version, on(x.at) ? "yorum " + on(x.at) : null)
    : side("Android", false, "bilinmiyor", x?.seen ? `${x.seen} görüldü, test olabilir` : null));
  return apps.map((a) => ["li", { class: "of-app", "data-app": a.key }, ["strong", {}, a.name], ios(a.ios), android(a.android)]);
}

// ---------- trees to HTML (Worker) and to DOM (browser) ----------
const escText = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const isTree = (v) => Array.isArray(v) && typeof v[0] === "string";
export function toHtml(v) {
  if (v === null || v === undefined || v === false) return "";
  if (!Array.isArray(v)) return escText(v);
  if (!isTree(v) || (v.length > 1 && (Array.isArray(v[1]) || typeof v[1] !== "object"))) return v.map(toHtml).join("");
  const [tag, attrs = {}, ...kids] = v;
  return `<${tag}${Object.entries(attrs).map(([k, x]) => ` ${k}="${escText(x)}"`).join("")}>${kids.map(toHtml).join("")}</${tag}>`;
}
export function toDom(v) {
  const [tag, attrs = {}, ...kids] = v;
  const n = document.createElement(tag);
  for (const [k, x] of Object.entries(attrs)) n.setAttribute(k, x);
  for (const k of kids) if (k !== null && k !== undefined && k !== false) n.append(isTree(k) ? toDom(k) : document.createTextNode(String(k)));
  return n;
}
// Replaces the children only when something changed; keyboard focus and an open "daha" list survive.
const lastHtml = new WeakMap();
export function render(box, views) {
  if (!box) return;
  const list = views.filter(Boolean), html = toHtml(list);
  if (lastHtml.get(box) === html) return;
  lastHtml.set(box, html);
  const f = box.contains(document.activeElement) ? document.activeElement : null;
  const key = f && ["data-id", "data-wait"].map((k) => (f.hasAttribute(k) ? `[${k}="${CSS.escape(f.getAttribute(k))}"]` : "")).find(Boolean);
  const open = !!box.querySelector("details[open]");
  box.replaceChildren(...list.map(toDom));
  if (open) box.querySelector("details")?.setAttribute("open", "");
  if (key) box.querySelector(key)?.focus({ preventScroll: true });
}

// ---------- browser only ----------
const byId = (id) => document.getElementById(id);
const isPhone = () => matchMedia(PHONE).matches;
// The page around the board and the 3D: summary, apps, waiting section, people list.
export function renderTracking(d) {
  const now = Date.now(), s = summaryOf(d, now, d.answered);
  render(byId("of-ask"), [askView(s)]);
  render(byId("of-sum-rest"), summaryView(s, now, d.unknown_senders || [], d.offline));
  render(byId("of-wait-list"), waitView(waitingItems(d.agents, d.tasks, d.answered), now));
  if (d.apps) render(byId("of-apps-list"), appsView(d.apps));
  if (d.agents.length) render(byId("of-list"), peopleView(closeAsks(d.agents, d.tasks), now, d.selected));
}
// On a phone the people list sits before the 3D office, on a wide screen at the end of the page (as before). The HTML
// has the phone order and CSS shows the wide order at once; here the element itself moves, so Tab follows the eye.
export function placeList() {
  const flow = byId("of-flow"), list = byId("of-people"), spot = byId("of-list-spot");
  if (!flow || !list || !spot) return;
  const mq = matchMedia(PHONE);
  const move = () => { if (mq.matches) spot.after(list); else flow.append(list); };
  mq.addEventListener("change", move);
  move();
}
// Resolves when the 3D code may load: at once on a wide screen and on the full page, on a phone when the office comes
// near the viewport (or its button is tapped).
export function near3d() {
  const spot = byId("of-3d-spot");
  if (!spot || !isPhone() || typeof IntersectionObserver !== "function") return Promise.resolve();
  return new Promise((ok) => {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) go(); }, { rootMargin: "200px 0px" });
    const go = () => { io.disconnect(); spot3d("3D ofis açılıyor..."); ok(); };
    io.observe(spot);
  });
}
export function spot3d(text) { const p = byId("of-3d-text"); if (p) p.textContent = text; }
// The side panel lives inside the 3D stage. When the stage is not on screen (list tapped, no WebGL) it opens as a sheet
// at the bottom of the window instead.
export function placePanel(panel, stage) {
  if (!panel || !stage) return;
  const r = stage.getBoundingClientRect();
  const seen = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
  const inside = stage.classList.contains("on") && (document.fullscreenElement === stage || stage.classList.contains("of-max") || !byId("of-flow") || seen > Math.min(r.height, innerHeight) * 0.6);
  panel.classList.toggle("sheet", !inside);
  const home = inside ? stage : document.body;
  if (panel.parentElement !== home) home.append(panel);
}
// A card opened from the phone's waiting section covers the window, and closing goes back to the same place.
let backTo = null;
export function sheetCard(open, main) {
  if (!main) return;
  if (open) {
    if (isPhone() && byId("of-flow") && !main.classList.contains("board") && !main.classList.contains("sheet")) {
      backTo = document.activeElement?.getAttribute?.("data-wait") || null;
      main.classList.add("sheet");
      byId("of-d-back")?.focus({ preventScroll: true });
    }
  } else if (main.classList.contains("sheet")) {
    main.classList.remove("sheet");
    if (backTo) document.querySelector(`[data-wait="${CSS.escape(backTo)}"]`)?.focus({ preventScroll: true });
  }
}
