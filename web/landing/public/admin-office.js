// Office page (promovote.com/admin/office). An office house seen from above at an angle, no roof: white outer walls with
// black framed windows, a warm oak floor, glass rooms per department with thin black frames, a color panel and a rug in
// the department color, a kitchen, a living room, a meeting room, a terrace with a pool. Realistic look since
// 2026-12-22 (our own furniture models, sun and soft shadows; SIMPLE devices draw the same house without shadows).
// Every Claude session is a person at a desk with a name bubble. Mail rows from office_mail (last 10 minutes)
// play as a walk with an envelope from one desk to another.
// Data: /admin/office.json (same admin login). Models: public/office/models (credits in web/landing/CREDITS.md).
// If WebGL or the models fail, the page keeps the plain list the server rendered.
// Every text from the data goes in through textContent or a canvas, never HTML.
// three.js loads later, with await import() under "3D office", so a phone shows the list and the board first. Never add
// a static import of a three file here: it would load everything at once again.
import { DEPTS, CEO_DEPT, deptOf, modelOf, shortName, normalizeAgents, timeOf, closeAsks, stateLabel, peopleAsking, askTitle, askDetail, askKey, nowLabel, nowText, ageLine,
  renderTracking, placeList, near3d, spot3d, placePanel, sheetCard } from "/office-track.js?v=6";
import { byAge, isKarakter, meetingPlan, threads } from "/office-meeting.js?v=6";

const STATUS = {
  working: { label: "Çalışıyor", css: "chip-g", dot: "#22c55e" },
  idle: { label: "Boşta", css: "chip-n", dot: "#9ca3af" },
  waiting_owner: { label: "Senden evet bekliyor", css: "chip-y", dot: "#facc15" },
  blocked: { label: "Takıldı", css: "chip-r", dot: "#ef4444" },
  offline: { label: "Kapalı", css: "chip-n", dot: "#d4d4d8" },
  stale: { label: "Bilgi eski", css: "chip-n", dot: "#9ca3af" }, // older than INFO_STALE_MS (office-track.js): neutral, sits still
};
const st = (s) => STATUS[s] || STATUS.idle;

// Departments (founder 2026-11-13): an agent's department comes from its id PREFIX, so new rows need no code change.
// Villa 2 (founder 2026-12-09, "hepsi önerin gibi olsun"): the office is a house. Every department with at least one
// person is a room of the house (a department with nobody gets no room), sized by its member count. Rooms sit in rows
// along a hall; the rows end at the foyer (antre) on the east side, where the entrance door opens onto the terrace and
// the pool. The CEO room is next to the entrance, the living room (SALON), the kitchen (MUTFAK) and the meeting room
// (TOPLANTI ODASI) are rooms of the house too. World meters: x to the right, z toward the viewer.
const WALL_H = 2.7, HALL = 2.4, FOYER = 2.8, WALL_T = 0.2;
// DEPTS, CEO_DEPT, deptOf, modelOf and shortName live in office-track.js (the Worker renders the list with them too).
const MAX_DESKS = 16; // in one room; whoever finds no desk there sits in DİĞER, which grows with its people
let W = 40, D = 30, RX = 36, ROOMS = [], DOORS = [], layoutKey = "";
// Rooms of the house that are not departments.
const PLACE = {
  toplanti: { key: "toplanti", name: "TOPLANTI ODASI", color: "#ffd60a", place: "toplanti", w: 7.4 },
  mutfak: { key: "mutfak", name: "MUTFAK", color: "#a8a29e", place: "mutfak", w: 6.4 },
  salon: { key: "salon", name: "SALON", color: "#a8a29e", place: "salon", w: 10.8 },
};
// Room door: on the hall side, near the west corner (place rooms: in the middle of the wall).
const doorX = (r) => (r.place ? r.x + r.w / 2 : r.x + 1.3);
const doorZ = (r) => (r.door === "s" ? r.z + r.d : r.z);
function layout() {
  const count = {};
  for (const a of agents) { const k = deptOf(a.id); count[k] = (count[k] || 0) + 1; }
  for (const d of DEPTS) if (d.key !== "diger" && count[d.key] > MAX_DESKS) { count.diger = (count.diger || 0) + count[d.key] - MAX_DESKS; count[d.key] = MAX_DESKS; }
  const depts = [];
  for (const d of DEPTS) {
    const n = count[d.key] || 0;
    if (!n) continue; // a department with nobody gets no room
    const cols = n <= 3 ? n : n === 4 ? 2 : n <= 9 ? 3 : n <= MAX_DESKS ? 4 : Math.ceil(Math.sqrt(n * 1.2));
    const rowsN = Math.ceil(n / cols);
    depts.push({ ...d, desks: n, cols, w: Math.max(5.4, cols * 2.4 + 1.6), d: rowsN * 2.6 + 1.6 });
  }
  const ceo = { ...CEO_DEPT, ceo: true, desks: 1, cols: 1, w: 6.6, d: 6.4 };
  const fixedW = PLACE.toplanti.w + PLACE.mutfak.w + PLACE.salon.w + ceo.w;
  const total = fixedW + depts.reduce((s, r) => s + r.w, 0);
  // A long house is hard to see from the corner, so a bigger team gets four rows (two halls) instead of two.
  const R = total > 62 ? 4 : 2;
  const rows = Array.from({ length: R }, () => ({ rooms: [], fixed: [], w: 0 }));
  rows[0].fixed.push({ ...PLACE.toplanti, desks: 0, d: 5.6 });
  rows[R - 1].fixed.push({ ...PLACE.mutfak, desks: 0, d: 6.4 }, { ...PLACE.salon, desks: 0, d: 6.4 }, ceo);
  for (const row of rows) row.w = row.fixed.reduce((s, r) => s + r.w, 0);
  for (const r of depts) { const row = rows.reduce((a, b) => (b.w < a.w ? b : a)); row.rooms.push(r); row.w += r.w; }
  RX = Math.max(...rows.map((r) => r.w));
  let z = 0;
  const halls = [];
  rows.forEach((row, i) => {
    const list = [...row.rooms, ...row.fixed];
    // Every row ends at the foyer: the last department room (or the first room) takes the spare width.
    const grow = row.rooms.at(-1) || list[0];
    grow.w += RX - row.w;
    let x = 0;
    row.d = Math.max(6.4, ...list.map((r) => r.d));
    row.z = z;
    for (const r of list) { r.x = x; x += r.w; r.z = z; r.d = row.d; r.door = i % 2 ? "n" : "s"; r.row = i; }
    row.list = list;
    z += row.d;
    if (i % 2 === 0) { halls.push({ z0: z, z1: z + HALL }); z += HALL; }
  });
  D = z;
  W = RX + FOYER;
  ROOMS = rows.flatMap((r) => r.list);
  // Doors: every room opens onto its hall; the kitchen opens into the living room, the living room onto the terrace,
  // the CEO room onto the foyer; the halls open into the foyer; the entrance is the foyer's south wall.
  DOORS = [];
  const door = (line, at, a, b, extra = {}) => DOORS.push({ line, at, a, b, ...extra });
  for (const r of ROOMS) door("h", doorZ(r), doorX(r) - 0.65, doorX(r) + 0.65, { color: r.color, room: r });
  const sal = ROOMS.find((r) => r.place === "salon"), mut = ROOMS.find((r) => r.place === "mutfak"), boss = ROOMS.find((r) => r.ceo);
  door("h", D, sal.x + sal.w / 2 - 1.3, sal.x + sal.w / 2 + 1.3, { glass: true });
  door("v", sal.x, mut.z + mut.d / 2 - 0.65, mut.z + mut.d / 2 + 0.65, { color: "#a8a29e" });
  door("v", RX, boss.z + boss.d / 2 - 0.65, boss.z + boss.d / 2 + 0.65, { color: boss.color });
  for (const h of halls) door("v", RX, h.z0, h.z1, { open: true });
  door("h", D, RX + 0.45, W - 0.45, { entrance: true, color: "#ffd60a" });
  return { rows, halls };
}
let plan = { rows: [], halls: [] };

const ny = (iso) => {
  const d = timeOf(iso);
  if (d === null) return "-";
  return new Intl.DateTimeFormat("tr-TR", { timeZone: "America/New_York", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d) + " (New York)";
};
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  for (const k of kids) if (k !== null && k !== undefined) n.append(k);
  return n;
};
const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

let agents = [], mail = [], tasks = null, notes = [], skillUse = []; // tasks: null until the office_tasks table exists
let messages = []; // office_messages, newest first ("Toplantı Odası" and the meeting table)
let track = {}; // { ok, agents (as the API sent them), done_today, unknown_senders, offline } for office-track.js
let ready3d = false; // true once the 3D part of this file ran (on a phone only when the office is near the screen)
try {
  const j = JSON.parse(document.getElementById("of-data").textContent || "{}");
  track = Array.isArray(j) ? { agents: j } : j;
  agents = normalizeAgents(track.agents, Date.now(), j.tasks);
  mail = Array.isArray(j.mail) ? j.mail : [];
  messages = Array.isArray(j.messages) ? j.messages : [];
  tasks = Array.isArray(j.tasks) ? j.tasks : null;
  notes = Array.isArray(j.notes) ? j.notes : [];
  skillUse = Array.isArray(j.skill_use) ? j.skill_use : [];
} catch { agents = []; }
// Skills and models (founder 2026-11-14): comma separated skill names on a session, a card and a timeline line.
const splitSkills = (str) => [...new Set(String(str || "").split(",").map((x) => x.trim()).filter(Boolean))];
const agentModel = (a) => a?.model || modelOf(a?.role) || "";
const chips = (list, model) => (list.length || model ? el("span", { class: "of-chips" }, ...(model ? [el("span", { class: "of-chip m" }, model)] : []), ...list.map((k) => el("span", { class: "of-chip" }, k))) : null);
// "Senden beklenen" counts task cards that wait for the owner's answer; before the board exists, the agents' asks.
// Asks written on a session itself (office_agents.status waiting_owner or needs_owner) also show on the board, as
// "Senden bekleyen" cards, so the board and the list below never disagree (founder 2026-11-13). Such a card is not a
// row in office_tasks: its Evet / Hayır goes to the CEO as a note (office_notes), and this browser remembers it.
// A session that already has an unanswered waiting task card shows only that card.
const ASKED_KEY = "office-asks-answered";
let answeredAsks = {};
try { answeredAsks = JSON.parse(localStorage.getItem(ASKED_KEY) || "{}") || {}; } catch { answeredAsks = {}; }
function agentAsks() {
  return peopleAsking(agents, tasks).map((a) => {
    const done = answeredAsks[askKey(a)];
    return {
      id: "ask:" + a.id, fromAgent: true, agent: a, title: askTitle(a), detail: askDetail(a),
      project: deptOf(a.id), assignee_id: a.id, status: "waiting_owner", kind: "yes", priority: 2, created_at: a.now_at,
      owner_answer: done?.answer || null, owner_note: done?.note || null, answered_at: done?.at || null,
    };
  });
}
const boardItems = () => [...(tasks || []), ...agentAsks()];
const ownerCount = () => boardItems().filter((t) => t.status === "waiting_owner" && !t.owner_answer).length;
let selected = null; // agent id

// ---------- desk plan: which agent sits where ----------
function deskSlots(r) {
  if (!r.desks) return [];
  const cols = r.cols || 1;
  const rows = Math.ceil(r.desks / cols);
  const out = [];
  // Desks centered in the room; a wide room keeps them to the west and gets a seating corner in the east.
  const free = r.w - cols * 2.4 - 1.6, x0 = r.x + 2.0 + (free > 4 ? 0.3 : free / 2);
  for (let i = 0; i < r.desks; i++) {
    const c = i % cols, row = Math.floor(i / cols);
    const x = r.ceo ? r.x + r.w - 1.9 : x0 + c * 2.4;
    const z = r.door === "s" ? r.z + 1.7 + row * 2.6 : r.z + r.d - 1.9 - (rows - 1 - row) * 2.6;
    out.push({ room: r, x, z, agent: null });
  }
  return out;
}
let slots = [];
function makePlan() {
  plan = layout();
  layoutKey = ROOMS.map((r) => r.key + r.desks + ":" + r.w.toFixed(1)).join(",");
  slots = ROOMS.flatMap(deskSlots);
  const free = (key) => slots.find((s) => s.room.key === key && !s.agent);
  for (const a of agents) {
    const s = free(deptOf(a.id)) || free("diger");
    if (s) s.agent = a;
  }
}
const slotOf = (id) => slots.find((s) => s.agent?.id === id) || null;
const roomLabel = (r) => r.name;

// ---------- plain list and side panel (work with or without 3D) ----------
// The meeting table: who sits there (newest writer first), on which chair, and the newest message ("the meeting room").
const MTG = { ids: [], shown: null, seat: new Map(), top: null, rect: null };
const listEl = document.getElementById("of-list");
const panel = document.getElementById("of-panel");
const pTitle = document.getElementById("of-p-title");
const pBody = document.getElementById("of-p-body");

function renderList() {
  // Until the 3D office runs (a phone far above it, or no WebGL) the list works out who sits at the table on its own.
  if (!ready3d) MTG.ids = meetingPlan({ messages, known: new Set(agents.map((a) => a.id)), max: matchMedia("(max-width:599px)").matches ? 6 : 8, seated: MTG.ids }).ids;
  renderTracking({ ...track, agents, tasks, answered: answeredAsks, selected, meeting: MTG.ids });
}
// again: only new data for an open panel; the board filter is set by a tap, never by a refresh.
function openPanel(id, again = false) {
  const a = closeAsks(agents, tasks).find((x) => x.id === id);
  if (!a || !panel) return;
  selected = id;
  if (tasks && !again) { boardFilter = id; renderBoard(); } // a click on a person filters the board to that person's cards
  const s = slotOf(id);
  pTitle.replaceChildren(shortName(a.role), agentModel(a) ? el("span", { class: "of-model" }, agentModel(a)) : "");
  const row = (k, v) => [el("dt", {}, k), el("dd", {}, v || "-")];
  const p3 = ready3d ? people.find((p) => p.agent.id === id) : null;
  pBody.replaceChildren(...row(nowLabel(a), nowText(a)), ...row("Bilgi zamanı", ageLine(a, Date.now())),
    ...row("Birim", s ? roomLabel(s.room) : projectOf(deptOf(id)).name), ...row("Durum", stateLabel(a)[0]),
    ...row("Model", agentModel(a) ? chips([], agentModel(a)) : null), ...row("Beceriler", chips(splitSkills(a.skills))),
    ...(ready3d ? [...row("Kim", personaLine(a)), ...row("Ofiste", doingText(p3)), ...row("Son tartışma", lastTalk(p3))] : []),
    ...row("Senden beklenen", a.asks ? askTitle(a) : null),
    ...row("CEO tablosu", (a.last_action ? a.last_action + ", " : "") + ny(a.updated_at)),
    ...(a.message ? row("Kendi son mesajı", a.message.text + ", " + ny(a.message.created_at)) : []));
  if (!panel.classList.contains("on")) placePanel(panel, document.getElementById("of-stage"));
  panel.classList.add("on");
  renderList();
  syncBubbles();
}
// A department label opens the same side panel with the department's people and its main skills.
function deptSkills(key) {
  const count = new Map();
  for (const a of agents) if ((key === "ceo" ? a.id === "ceo" : deptOf(a.id) === key && a.id !== "ceo")) for (const k of splitSkills(a.skills)) count.set(k, (count.get(k) || 0) + 1);
  return [...count.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).map(([k]) => k);
}
function openDeptPanel(room) {
  if (!panel) return;
  selected = null;
  const people = slots.filter((x) => x.room === room && x.agent).map((x) => x.agent);
  const row = (k, v) => [el("dt", {}, k), el("dd", {}, v || "-")];
  pTitle.replaceChildren(roomLabel(room));
  pBody.replaceChildren(...row("Kişi", String(people.length)), ...row("Ana beceriler", chips(deptSkills(room.key).slice(0, 8))),
    ...row("Ekip", people.length ? el("span", { class: "of-chips" }, ...people.map((a) => el("span", { class: "of-chip" }, shortName(a.role)))) : null));
  panel.classList.add("on");
  syncBubbles();
}
// Persona and last talk for the side panel.
function personaLine(a) {
  const ps = personaOf(a);
  if (!ps) return null;
  return el("span", { class: "of-persona" }, el("b", {}, ps.name), ps.style ? ` · ${ps.style}` : "", ps.bio ? el("small", {}, ps.bio) : null,
    ps.likes || ps.dislikes ? el("small", {}, [ps.expertise ? `Uzmanlık: ${ps.expertise}.` : "", ps.likes ? ` Sever: ${ps.likes}.` : "", ps.dislikes ? ` Sevmez: ${ps.dislikes}.` : ""].join("").trim()) : null,
    ps.desk ? el("small", {}, `Masasında: ${ps.desk}.`) : null);
}
function lastTalk(p) {
  const t = p?.lastTopic;
  if (!t) return null;
  return `${t.text}${t.with?.length ? " (" + t.with.join(", ") + " ile)" : ""}, ${ny(t.at)}`;
}
function closePanel() { selected = null; panel?.classList.remove("on"); renderList(); syncBubbles(); }
document.getElementById("of-close")?.addEventListener("click", closePanel);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePanel(); });
listEl.addEventListener("click", (e) => { const li = e.target.closest?.("[data-id]"); if (li) openPanel(li.getAttribute("data-id")); });
listEl.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const li = e.target.closest?.("[data-id]");
  if (li) { e.preventDefault(); openPanel(li.getAttribute("data-id")); }
});

// ---------- task board ("Görevler", founder 2026-11-13) ----------
// Columns of cards from office_tasks. The CEO session writes the cards; the owner reads them here and answers the
// cards that wait for a yes. Every text goes in through textContent.
const COLS = [
  ["waiting_owner", "Senden bekleyen", "wait"], ["doing", "Yapılıyor", "doing"], ["done", "Bitti", "done"], ["blocked", "Takıldı", "blocked"],
];
const KIND = { yes: "Evet istiyor", info: "Bilgi", question: "Soru" };
const TASK_STATUS = { waiting_owner: "Senden bekleyen", doing: "Yapılıyor", done: "Bitti", blocked: "Takıldı" };
const colsEl = document.getElementById("of-b-cols");
const filterEl = document.getElementById("of-b-filter");
const drawer = document.getElementById("of-drawer");
const tabCount = document.getElementById("of-tab-count");
let boardFilter = null, openTaskId = null;
const projectOf = (key) => (key === "ceo" ? CEO_DEPT : DEPTS.find((d) => d.key === key)) || { name: String(key || "-").toLocaleUpperCase("tr"), color: "#94a3b8" };
const agentName = (id) => { const a = agents.find((x) => x.id === id); return a ? shortName(a.role) : id || "-"; };
// Stage and timeline (founder 2026-11-14). A card in "Yapılıyor" untouched for 2 hours gets an "eski" tag.
const STALE_MS = 2 * 60 * 60 * 1000;
const lastTouch = (t) => Math.max(timeOf(t.updated_at) || 0, ...(t.log || []).map((l) => timeOf(l.at) || 0));
const isStale = (t) => t.status === "doing" && lastTouch(t) > 0 && Date.now() - lastTouch(t) > STALE_MS;
const pct = (t) => (Number.isFinite(Number(t.progress)) && t.progress !== null && t.progress !== "" ? Math.max(0, Math.min(100, Math.round(Number(t.progress)))) : null);
const byPriority = (x, y) => (x.priority ?? 3) - (y.priority ?? 3) || String(x.created_at).localeCompare(String(y.created_at));
function renderBoard() {
  if (!colsEl) return;
  if (tabCount) tabCount.textContent = tasks ? `(${ownerCount()})` : "";
  renderList();

  filterEl.hidden = !boardFilter;
  if (boardFilter) {
    const clear = el("button", { type: "button" }, "× Filtreyi kaldır");
    clear.addEventListener("click", () => { boardFilter = null; renderBoard(); });
    filterEl.replaceChildren("Sadece: ", el("b", {}, agentName(boardFilter)), " ", clear);
  }
  const shown = boardItems().filter((t) => !boardFilter || t.assignee_id === boardFilter);
  colsEl.replaceChildren(...COLS.map(([status, label, cls]) => {
    const cards = shown.filter((t) => t.status === status).sort(byPriority);
    const ul = el("ul", { class: "of-cards" }, ...cards.map((t) => {
      const p = projectOf(t.project);
      const b = el("button", { type: "button", class: "of-card", "data-task": t.id },
        el("span", { class: "of-card-t" }, t.title),
        t.stage ? el("span", { class: "of-card-s" }, t.stage + (pct(t) !== null ? ` · %${pct(t)}` : "")) : null,
        chips(splitSkills(t.skills_used), t.model_used || ""),
        pct(t) !== null ? el("span", { class: "of-prog", role: "progressbar", "aria-valuenow": String(pct(t)), "aria-valuemin": "0", "aria-valuemax": "100", "aria-label": "İlerleme" }, el("i", { style: `width:${pct(t)}%` })) : null,
        el("span", { class: "of-card-m" }, el("i", { style: `--c:${p.color}` }), p.name, " · ", agentName(t.assignee_id),
          (t.priority ?? 3) === 1 ? el("span", { class: "of-pri" }, "Öncelikli") : null,
          t.fromAgent ? el("span", { class: "of-ans" }, "Oturumdan") : null,
          isStale(t) ? el("span", { class: "of-old", title: "2 saattir güncelleme yok" }, "eski") : null,
          t.owner_answer ? el("span", { class: "of-ans" }, t.owner_answer === "yes" ? "Cevabın: Evet" : "Cevabın: Hayır") : null));
      b.addEventListener("click", () => openTask(t.id));
      return el("li", {}, b);
    }));
    return el("section", { class: "of-col " + cls, "data-col": status }, el("h3", {}, label, el("b", {}, String(cards.length))),
      cards.length ? ul : el("p", { class: "dim", style: "margin:0;font-size:13px" }, "Kart yok."));
  }));
}
const sending = new Set(); // cards whose answer is on its way
// again: new data for the card that is already open. Its answer box stays as it is, so typing goes on.
function openTask(id, again) {
  const t = boardItems().find((x) => x.id === id);
  if (!t || !drawer) { closeTask(); return; }
  openTaskId = id;
  sheetCard(true, mainEl);
  const p = projectOf(t.project);
  document.getElementById("of-d-title").textContent = t.title;
  const row = (k, v) => [el("dt", {}, k), el("dd", {}, v || "-")];
  document.getElementById("of-d-meta").replaceChildren(...row("Proje", p.name), ...row("Kimde", agentName(t.assignee_id)),
    ...row("Durum", TASK_STATUS[t.status] || t.status), ...row("Tür", KIND[t.kind] || t.kind), ...row("Öncelik", String(t.priority ?? 3)),
    ...(t.model_used ? row("Model", chips([], t.model_used)) : []), ...(splitSkills(t.skills_used).length ? row("Beceriler", chips(splitSkills(t.skills_used))) : []),
    ...(t.stage ? row("Aşama", t.stage) : []), ...(pct(t) !== null ? row("İlerleme", "%" + pct(t)) : []),
    ...row("Son hareket", ((ms) => (ms ? ny(new Date(ms).toISOString()) : "-"))(lastTouch(t) || timeOf(t.created_at) || 0) + (isStale(t) ? " (2 saattir güncelleme yok)" : "")),
    ...row("Açıldı", ny(t.created_at)), ...(t.owner_answer ? row("Cevabın", (t.owner_answer === "yes" ? "Evet" : "Hayır") + (t.owner_note ? ": " + t.owner_note : "") + " (" + ny(t.answered_at) + ")") : []));
  document.getElementById("of-d-detail").textContent = t.detail || "";
  // Timeline, newest first, New York time.
  const hist = document.getElementById("of-d-hist"), log = t.log || [];
  if (hist) {
    hist.hidden = !log.length;
    document.getElementById("of-d-log").replaceChildren(...[...log].sort((a, b) => String(b.at).localeCompare(String(a.at)))
      .map((l) => el("li", {}, el("time", { datetime: l.at }, ny(l.at)), l.text, l.skill ? chips([l.skill]) : null)));
  }
  const box = document.getElementById("of-d-answer");
  // Another request of the same person is another box: an answer never goes to the one that stood here before.
  const req = id + "|" + (t.fromAgent ? askKey(t.agent) + "|" : "");
  const kind = t.status === "waiting_owner" ? req + (t.owner_answer || "") : "", old = document.getElementById("of-d-note");
  if (again && kind && old && box.dataset.card?.startsWith(req) && (box.dataset.card === kind || sending.has(id))) return;
  const typed = again && old && box.dataset.card?.startsWith(req) ? { text: old.value, at: [old.selectionStart, old.selectionEnd], focus: old === document.activeElement } : null;
  box.dataset.card = kind;
  if (kind) {
    const note = el("textarea", { id: "of-d-note", maxlength: "1000", rows: "3", placeholder: "Not (isteğe bağlı)", "aria-label": "Not" });
    note.value = typed?.text ?? "";
    const yes = el("button", { type: "button", class: "of-yes" }, "Evet"), no = el("button", { type: "button", class: "of-no" }, "Hayır");
    const msg = el("p", { class: "of-d-small", "aria-live": "polite", id: "of-d-msg" });
    // The card can be closed, opened again or filled with new data while the answer is on its way.
    const show = (text2) => {
      const line = document.getElementById("of-d-msg");
      if (openTaskId !== id || !line) return; // closed, or the CEO moved the card on
      line.textContent = text2;
      for (const b of box.querySelectorAll(".of-d-btns button")) b.disabled = sending.has(id);
    };
    const send = async (answer) => {
      const text = note.value.trim();
      if (text.length > 1000) { msg.textContent = "Not en fazla 1000 karakter olabilir."; return; }
      sending.add(id);
      show("Gönderiliyor...");
      let error = "Cevap kaydedilemedi. Biraz sonra tekrar dene.";
      try {
        // A session's own ask has no task row: the answer goes to the CEO as a note instead.
        const r = t.fromAgent
          ? await fetch("/admin/office/note", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: `${answer === "yes" ? "EVET" : "HAYIR"} (${t.agent.id}, ${shortName(t.agent.role)}): ${t.title.slice(0, 400)}${t.agent.ask_id ? `\nİstek no: ${t.agent.ask_id}` : ""}${text ? "\nNot: " + text : ""}`.slice(0, 1000) }) })
          : await fetch(`/admin/office/task/${encodeURIComponent(t.id)}/answer`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answer, note: text }) });
        if (r.ok) {
          const at = new Date().toISOString();
          if (t.fromAgent) {
            answeredAsks[askKey(t.agent)] = { answer, note: text || null, at };
            try { localStorage.setItem(ASKED_KEY, JSON.stringify(answeredAsks)); } catch { /* private mode */ }
          } else for (const c of [t, (tasks || []).find((x) => x.id === id)]) if (c) Object.assign(c, { owner_answer: answer, owner_note: text || null, answered_at: at });
          sending.delete(id);
          renderBoard();
          if (openTaskId === id) openTask(id);
          show(answer === "yes" ? "Evet kaydedildi. CEO görecek." : "Hayır kaydedildi. CEO görecek.");
          return;
        }
        if (r.status === 409) error = "Bu kart artık cevap beklemiyor.";
      } catch { error = "Cevap kaydedilemedi. Bağlantını kontrol et."; }
      sending.delete(id);
      // Not saved, and the card was closed meanwhile: open it again with the note, or the owner would never know.
      if (!openTaskId) { openTask(id); const n = document.getElementById("of-d-note"); if (n) n.value = text; }
      show(error);
    };
    yes.addEventListener("click", () => send("yes"));
    no.addEventListener("click", () => send("no"));
    box.replaceChildren(...[
      t.fromAgent ? el("p", { class: "of-d-small" }, "Bu istek oturumun kendi durumundan geliyor. Cevabın CEO'ya not olarak gider; CEO oturuma iletir ve isteği kapatır.") : null,
      t.owner_answer ? el("p", { class: "of-d-small" }, t.fromAgent ? "Cevabını gönderdin. İstersen yeniden gönderebilirsin." : "Cevabını değiştirebilirsin, CEO kartı taşıyana kadar.") : null,
      note, el("div", { class: "of-d-btns" }, yes, no), msg,
      el("p", { class: "of-d-small" }, "Yayın, bütçe ve canlı veri işlerinde CEO sohbette bir kez daha teyit ister."),
    ].filter(Boolean));
    if (sending.has(id)) show("Gönderiliyor...");
    if (typed?.focus) { note.focus({ preventScroll: true }); note.setSelectionRange(...typed.at); }
  } else box.replaceChildren();
  drawer.hidden = false;
}
function closeTask() { openTaskId = null; if (drawer) drawer.hidden = true; sheetCard(false, mainEl); }
document.getElementById("of-d-back")?.addEventListener("click", closeTask);
// Phone and narrow screens: the board is a tab next to the office.
const mainEl = document.getElementById("of-main");
for (const [id, board] of [["of-tab-office", false], ["of-tab-board", true]]) {
  document.getElementById(id)?.addEventListener("click", () => {
    mainEl.classList.toggle("board", board);
    document.getElementById("of-tab-office").setAttribute("aria-selected", String(!board));
    document.getElementById("of-tab-board").setAttribute("aria-selected", String(board));
  });
}
document.getElementById("of-wait-list")?.addEventListener("click", (e) => { const b = e.target.closest?.("[data-wait]"); if (b) openTask(b.getAttribute("data-wait")); });
placeList();
renderBoard();

// ---------- "Beceriler" (founder 2026-11-14): skills x departments, and when each skill last ran on which task ----------
const skillsEl = document.getElementById("of-skills");
const WEEK_MS = 7 * 864e5;
function renderSkills() {
  if (!skillsEl) return;
  const cols = [CEO_DEPT, ...DEPTS].filter((d) => agents.some((a) => (d.key === "ceo" ? a.id === "ceo" : a.id !== "ceo" && deptOf(a.id) === d.key)));
  const rows = new Map(); // lower name -> { name, per: {dept: n}, total, use }
  const keyOf = (n) => n.toLocaleLowerCase("tr");
  for (const a of agents) {
    const d = a.id === "ceo" ? "ceo" : deptOf(a.id);
    for (const k of splitSkills(a.skills)) {
      const r = rows.get(keyOf(k)) || { name: k, per: {}, total: 0, use: null };
      r.per[d] = (r.per[d] || 0) + 1; r.total += 1;
      rows.set(keyOf(k), r);
    }
  }
  for (const u of skillUse) {
    const r = rows.get(keyOf(u.name)) || { name: u.name, per: {}, total: 0, use: null };
    r.use = u; rows.set(keyOf(u.name), r);
  }
  if (!rows.size) {
    skillsEl.replaceChildren(el("p", { class: "dim" }, "Henüz beceri yazılmadı. CEO oturumların beceri listesini doldurunca bu tablo dolar."));
    return;
  }
  const list = [...rows.values()].sort((x, y) => String(y.use?.last_at || "").localeCompare(String(x.use?.last_at || "")) || y.total - x.total || x.name.localeCompare(y.name));
  const used = list.filter((r) => r.use && Date.now() - (timeOf(r.use.last_at) || 0) < WEEK_MS).length;
  // Only departments where someone holds a skill get a column; the last use sits under the skill name, so the table
  // fits the side panel.
  const shown = cols.filter((d) => list.some((r) => r.per[d.key]));
  const head = el("tr", {}, el("th", {}, "Beceri ve son kullanım"), ...shown.map((d) => el("th", { title: d.name }, el("i", { style: `--c:${d.color}` }), d.name.split(" ")[0])));
  const body = list.map((r) => el("tr", { "data-skill": r.name },
    el("td", { class: "last" }, el("b", {}, r.name), el("br"), ...(r.use
      ? [ny(r.use.last_at), " · ", r.use.task_title || "-", ` (${r.use.uses} kez)`, Date.now() - (timeOf(r.use.last_at) || 0) >= WEEK_MS ? el("span", { class: "of-idle", style: "margin-left:6px" }, "7 gündür boşta") : null]
      : [el("span", { class: "of-idle" }, "Kullanılmadı")])),
    ...shown.map((d) => (r.per[d.key] ? el("td", { class: "n", title: `${d.name}: ${r.per[d.key]} kişi` }, String(r.per[d.key])) : el("td", { class: "z" }, "·")))));
  skillsEl.replaceChildren(
    el("p", { class: "dim", style: "margin:0 0 8px;font-size:13px" }, `${list.length} beceri, son 7 günde ${used} tanesi kullanıldı. Sayılar: o birimde bu beceriye sahip kişi.`),
    el("div", { class: "of-skill-wrap" }, el("table", { class: "of-skill-t" }, el("thead", {}, head), el("tbody", {}, ...body))));
}
const segTasks = document.getElementById("of-seg-tasks"), segSkills = document.getElementById("of-seg-skills");
function showSkills(on) {
  segTasks?.setAttribute("aria-selected", String(!on)); segSkills?.setAttribute("aria-selected", String(on));
  if (colsEl) colsEl.hidden = on;
  if (skillsEl) skillsEl.hidden = !on;
  if (on) { closeTask(); renderSkills(); }
}
segTasks?.addEventListener("click", () => showSkills(false));
segSkills?.addEventListener("click", () => showSkills(true));

// ---------- "Notların": the founder's notes, their status and the CEO's answer (read only, 2026-11-13) ----------
const NOTE_STATUS = { new: ["Yeni", "chip-y"], read: ["Okundu", "chip-n"], answered: ["Cevaplandı", "chip-g"] };
const notesEl = document.getElementById("of-notes-list");
function renderNotes() {
  if (!notesEl) return;
  if (!notes.length) { notesEl.replaceChildren(el("li", { class: "dim" }, "Henüz not yok.")); return; }
  notesEl.replaceChildren(...notes.map((n) => {
    const [label, css] = NOTE_STATUS[n.status] || [n.status, "chip-n"];
    return el("li", { class: "of-note-item", "data-note": n.id },
      el("div", { class: "of-note-head" }, el("span", {}, ny(n.created_at)), el("span", { class: "chip " + css }, label)),
      el("p", {}, n.text),
      n.answer ? el("p", { class: "of-note-ans" }, el("b", {}, "CEO: "), n.answer) : null);
  }));
}
renderNotes();

// ---------- note to the CEO (the page's only write) ----------
const noteForm = document.getElementById("of-note");
const noteMsg = document.getElementById("of-note-msg");
noteForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const ta = noteForm.querySelector("textarea"), btn = noteForm.querySelector("button");
  const text = ta.value.trim();
  if (!text) return;
  if (text.length > 1000) { noteMsg.textContent = "Not en fazla 1000 karakter olabilir."; return; }
  btn.disabled = true;
  noteMsg.textContent = "Gönderiliyor...";
  try {
    const r = await fetch("/admin/office/note", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
    if (r.ok) { ta.value = ""; noteMsg.textContent = "Not CEO'ya bırakıldı. Durumunu aşağıda görürsün."; refresh(); } else noteMsg.textContent = "Not gönderilemedi. Biraz sonra tekrar dene.";
  } catch { noteMsg.textContent = "Not gönderilemedi. Bağlantını kontrol et."; }
  btn.disabled = false;
});

// ---------- refresh every 30 s ----------
async function refresh() {
  if (document.hidden) return;
  // When the answer does not come, the last one stays, ages on and the summary says so.
  let j = null;
  try {
    const r = await fetch("/admin/office.json", { credentials: "same-origin", cache: "no-store" });
    if (r.ok) j = await r.json();
  } catch { /* offline */ }
  const fresh = !!j && j.ok !== false && Array.isArray(j.agents);
  track = fresh ? j : { ...track, offline: true };
  if (!fresh) j = { agents: track.agents || [] };
  try {
    const next = normalizeAgents(j.agents, Date.now(), j.tasks === undefined ? tasks : j.tasks);
    const same = JSON.stringify(next) === JSON.stringify(agents);
    agents = next;
    if (Array.isArray(j.notes)) { notes = j.notes; renderNotes(); }
    if (Array.isArray(j.skill_use)) skillUse = j.skill_use;
    if (skillsEl && !skillsEl.hidden) renderSkills();
    if (Array.isArray(j.tasks) || j.tasks === null) { tasks = j.tasks; renderBoard(); if (openTaskId) openTask(openTaskId, true); }
    if (!same) {
      makePlan();
      if (ready3d) mtgSync(); // whoever left the office leaves the table at once
      if (ready3d && renderer && peopleGroup) {
        const rebuild = () => { if (layoutKey !== builtKey) buildOffice(); buildPeople(); };
        if (current) pendingRebuild = rebuild; else rebuild();
      }
    }
    renderList();
    if (selected) { if (agents.some((x) => x.id === selected)) openPanel(selected, true); else closePanel(); }
    if (ready3d && renderer && peopleGroup && Array.isArray(j.mail)) { enqueueMail(j.mail); startNextMail(); }
  } catch { /* keep the last data */ }
}
setInterval(refresh, 30000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });

// ---------- "Toplantı Odası" (founder 2026-12-08): the sessions and the founder write to each other; live every 10 s ----------
// Messages come from office_messages (newest first from the API). Text always goes in through textContent (el()).
const roomList = document.getElementById("of-room-list");
const roomMine = document.getElementById("of-room-mine");
let replyTo = null;
const KIND_TR = { info: "bilgi", done: "bitti", question: "soru", answer: "cevap", blocked: "takıldı", owner: "sahip" };
const who = (id) => (id === "owner" ? "Sen" : id === "all" ? "herkes" : (agents.find((a) => a.id === id)?.role || id).split(/[([]/)[0].trim());
function renderRoom() {
  if (!roomList) return;
  const mine = roomMine?.checked;
  const list = messages.filter((m) => !mine || m.to_id === "owner" || m.kind === "owner");
  if (!list.length) { roomList.replaceChildren(el("li", { class: "dim" }, mine ? "Sana sorulan mesaj yok." : "Henüz mesaj yok.")); return; }
  // Oldest at the top of each thread: every reply sits under the message its thread began with (see threads()).
  const row = (m, isReply) => {
    const btn = el("button", { type: "button" }, "Cevapla");
    btn.addEventListener("click", () => { setReply(m); document.getElementById("of-room-text").focus(); });
    return el("li", { class: `of-msg k-${m.kind}${isReply ? " reply" : ""}` },
      el("div", { class: "meta" }, el("span", {}, ny(m.created_at)), el("b", {}, who(m.from_id)), el("span", {}, "→ " + who(m.to_id)), el("span", { class: "kind" }, KIND_TR[m.kind] || m.kind)),
      el("p", {}, m.text), btn);
  };
  const out = [];
  for (const t of threads(list)) { out.push(row(t.root, false)); for (const k of t.replies) out.push(row(k, true)); }
  roomList.replaceChildren(...out);
}
// Whom the next message answers: said above the field, × or Esc goes back to a message for everybody.
function setReply(m) {
  replyTo = m?.id || null;
  const line = document.getElementById("of-room-reply");
  line.hidden = !m;
  line.firstElementChild.textContent = m ? `${who(m.from_id)} kişisine cevap` : "";
}
document.querySelector("#of-room-reply button")?.addEventListener("click", () => { setReply(null); document.getElementById("of-room-text").focus(); });
document.getElementById("of-room-text")?.addEventListener("keydown", (e) => { if (e.key === "Escape" && replyTo) { e.stopPropagation(); setReply(null); } });
roomMine?.addEventListener("change", renderRoom);
document.getElementById("of-room-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const t = document.getElementById("of-room-text"), msg = document.getElementById("of-room-msg"), btn = e.currentTarget.querySelector("button");
  const text = t.value.trim(), answers = replyTo;
  if (!text || btn.disabled) return;
  btn.disabled = true;
  msg.textContent = "Gönderiliyor...";
  try {
    const r = await fetch("/admin/office/message", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, replyTo: answers }) });
    if (!r.ok) throw new Error(String(r.status));
    if (t.value.trim() === text) t.value = ""; // text typed while it was on its way stays
    if (replyTo === answers) setReply(null);
    msg.textContent = "Gönderildi."; pollRoom();
  } catch { msg.textContent = "Gönderilemedi, tekrar dene."; }
  btn.disabled = false;
});
async function pollRoom() {
  if (document.hidden) return;
  try {
    const r = await fetch("/admin/office/messages.json", { credentials: "same-origin", cache: "no-store" });
    if (!r.ok) return;
    const j = await r.json();
    if (j.ok !== false && Array.isArray(j.messages)) { messages = j.messages; renderRoom(); if (ready3d) mtgTake(); else renderList(); }
  } catch { /* keep the last list */ }
}
renderRoom();
renderList();
setInterval(pollRoom, 10000);

// ---------- 3D office ----------
// No 3D here: the page says so. The full page is nothing without it, so it goes to the normal page, which has the list.
const no3d = (text) => { if (mainEl?.classList.contains("full")) location.replace("/admin/office"); else spot3d(text); };
await near3d();
const [THREE, { GLTFLoader }, { clone: cloneSkinned }, { mergeGeometries }, { OrbitControls }] = await Promise.all([import("/vendor/three-0.160.0.module.min.js"),
  import("/vendor/three-0.160.0-GLTFLoader.js"), import("/vendor/three-0.160.0-SkeletonUtils.js"),
  import("/vendor/three-0.160.0-BufferGeometryUtils.js"), import("/vendor/three-0.160.0-OrbitControls.js")])
  .catch((e) => { no3d("3D ofis açılamadı. Liste ve görevler çalışmaya devam ediyor."); throw e; });
const stage = document.getElementById("of-stage");
const tagsEl = document.getElementById("of-tags");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
// ?basit=1 or ?basit=0 forces the simple look on or off (for checking).
const BASIT = new URLSearchParams(location.search).get("basit");
const SIMPLE = BASIT === "1" || (BASIT !== "0" && ((navigator.hardwareConcurrency || 8) <= 4 || Math.min(screen.width || 9999, screen.height || 9999) < 500 || (stage?.clientWidth || 9999) < 600));
let renderer = null;
try {
  const probe = document.createElement("canvas");
  if (probe.getContext("webgl2") || probe.getContext("webgl")) renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
} catch { renderer = null; }

const scene = new THREE.Scene();
scene.matrixWorldAutoUpdate = false; // syncBones() does it, once per picture
const camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 400);
let controls = null;
const clock = new THREE.Clock();
const M = {};
// Furniture: our own models (Blender, sizes in meters, web/landing/CREDITS.md), people too.
const FURNITURE = ["ofis_masa_bos", "ofis_masa_ceo_bos", "ofis_koltuk_siyah", "kanepe", "berjer_krem", "sehpa", "bitki_a", "bitki_b", "kitaplik", "kitaplik_alcak",
  "mutfak_ada", "bar_tabure", "sarkit", "toplanti_masasi"];
const PEOPLE = ["kisi_erkek_a", "kisi_kadin_a", "kisi_erkek_b", "kisi_kadin_b", "kisi_erkek_c", "kisi_kadin_c"];
const MODEL_FILES = [...FURNITURE, ...PEOPLE];
// Phones load a light version of the models that repeat a lot (a third to a half of the triangles, same colors).
const LIGHT_FILES = new Set(["ofis_koltuk_siyah", "bitki_a", "bitki_b", "kitaplik", "kitaplik_alcak", "berjer_krem", "kanepe"]);
const fileOf = (n) => (SIMPLE && LIGHT_FILES.has(n) ? n + "_hafif" : n);

// ---------- drawing with few draw calls ----------
// Every static thing goes into a list per material: our furniture models (their plain colors become vertex colors, only
// the two wood textures stay), and small shapes drawn in code. flushStatic() then draws each model that is used more
// than once as one InstancedMesh per material, and merges all the rest into one mesh per material.
// A weak device or a phone gets the cheaper Lambert material.
const std = (color, extra = {}) => {
  if (!SIMPLE) return new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
  const { roughness, metalness, ...rest } = extra;
  return new THREE.MeshLambertMaterial({ color, ...rest });
};
const FURN = {
  flat: std(0xffffff, { vertexColors: true, roughness: 0.85 }), // plain colors
  ground: std(0xffffff, { vertexColors: true, roughness: 1 }), // rugs and mats: no shadow of their own
  leaf: std(0xffffff, { vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }),
  oak: std(0xffffff, { roughness: 0.55 }), wal: std(0xffffff, { roughness: 0.5 }), // wood: the maps come from the models
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }), // bulbs and small lights
};
const SHORT_LAMP = 0.5; // meters from the rail to the end of the lamp in the meeting room: over the faces, not in front of them
const NO_SHADOW = new Set(["ground", "glow"]);
const KIT = {}; // model name -> [{ kind, geo }], measured and centered: x and z in the middle, y from the floor
// Colors that change per variant: the seat of the chairs and the cloth of the armchairs come from one file each.
const TINT = { siyah: 0x33373e, krem: 0xe8e4da, sari: 0xe2a72e, kahve: 0x5a3a28, turuncu: 0xd08a3e };
const VARIANT = { sarkit_kisa: ["sarkit", null], koltuk_siyah: ["ofis_koltuk_siyah", null], koltuk_krem: ["ofis_koltuk_siyah", "krem"], koltuk_sari: ["ofis_koltuk_siyah", "sari"], koltuk_ceo: ["ofis_koltuk_siyah", "kahve"], berjer_turuncu: ["berjer_krem", "turuncu"] };
// The files store small whole numbers (KHR_mesh_quantization); merging needs plain floats.
function floatGeo(src) {
  const geo = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(src.attributes)) {
    const f = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) { const o = i * a.itemSize; f[o] = a.getX(i); f[o + 1] = a.getY(i); if (a.itemSize > 2) f[o + 2] = a.getZ(i); }
    geo.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
  }
  geo.setIndex(src.index);
  return geo;
}
// Many small shapes as one geometry in one pass: [{ geo, m: matrix, c: color }]. A shape with no color of its own keeps
// the colors (or the texture coordinates) of its geometry.
const NM = new THREE.Matrix3();
function bake(list) {
  let nv = 0, ni = 0;
  for (const { geo } of list) { nv += geo.attributes.position.count; ni += geo.index ? geo.index.count : geo.attributes.position.count; }
  const hasUv = !list[0].c && !list[0].geo.attributes.color;
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), E = new Float32Array(nv * (hasUv ? 2 : 3)), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, i = 0;
  for (const { geo, m, c } of list) {
    const p = geo.attributes.position.array, q = geo.attributes.normal.array, n = geo.attributes.position.count, e = m.elements, k = NM.getNormalMatrix(m).elements;
    for (let a = 0, o = v * 3; a < n * 3; a += 3, o += 3) {
      const x = p[a], y = p[a + 1], z = p[a + 2], u = q[a], w = q[a + 1], t = q[a + 2];
      P[o] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const nx = k[0] * u + k[3] * w + k[6] * t, ny2 = k[1] * u + k[4] * w + k[7] * t, nz = k[2] * u + k[5] * w + k[8] * t, l = 1 / (Math.sqrt(nx * nx + ny2 * ny2 + nz * nz) || 1);
      N[o] = nx * l; N[o + 1] = ny2 * l; N[o + 2] = nz * l;
    }
    if (hasUv) E.set(geo.attributes.uv.array, v * 2);
    else if (c) for (let o = v * 3, end = (v + n) * 3; o < end; o += 3) { E[o] = c.r; E[o + 1] = c.g; E[o + 2] = c.b; }
    else E.set(geo.attributes.color.array, v * 3);
    if (geo.index) { const x = geo.index.array; for (let a = 0; a < x.length; a++) I[i++] = x[a] + v; } else for (let a = 0; a < n; a++) I[i++] = a + v;
    v += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(P, 3)); out.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  out.setAttribute(hasUv ? "uv" : "color", new THREE.BufferAttribute(E, hasUv ? 2 : 3)); out.setIndex(new THREE.BufferAttribute(I, 1));
  return out;
}
function kit(name) {
  if (KIT[name]) return KIT[name];
  const [file, tint] = VARIANT[name] || [name, null];
  const src = M[file];
  if (!src) return null; // a missing model only drops that item
  src.scene.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(src.scene), c = bb.getCenter(new THREE.Vector3());
  const move = new THREE.Matrix4().makeTranslation(-c.x, -bb.min.y, -c.z);
  const cable = name === "sarkit_kisa" ? SHORT_LAMP : Infinity; // the same lamp on a shorter cable
  const by = new Map();
  src.scene.traverse((m) => {
    if (!m.isMesh) return;
    const mat = m.material, part = { geo: floatGeo(m.geometry), m: new THREE.Matrix4().multiplyMatrices(move, m.matrixWorld), c: null };
    let kind = "flat";
    if (mat.map) {
      kind = /wal/.test(mat.name) ? "wal" : "oak";
      if (!FURN[kind].map) { FURN[kind].map = mat.map; mat.map.anisotropy = 4; FURN[kind].needsUpdate = true; }
    } else {
      const col = mat.color.clone();
      if (/^leaf/.test(mat.name)) { kind = SIMPLE ? "flat" : "leaf"; col.multiplyScalar(1.5); }
      if (/^bulb/.test(mat.name)) kind = "glow";
      if (tint && /^fab/.test(mat.name)) col.setHex(TINT[tint]);
      part.c = col;
    }
    if (!by.has(kind)) by.set(kind, []);
    by.get(kind).push(part);
  });
  return (KIT[name] = [...by.entries()].map(([kind, list]) => {
    const geo = bake(list), y = geo.attributes.position;
    if (cable < Infinity) for (let i = 0; i < y.count; i++) if (y.getY(i) > cable) y.setY(i, cable);
    return { kind, geo };
  }));
}
let PLACED = new Map(), STATIC = new Map(), AO = [];
const TF = new THREE.Object3D();
const matrixAt = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => { TF.position.set(x, y, z); TF.rotation.set(rx, ry, rz, "YXZ"); TF.scale.set(sx, sy, sz); TF.updateMatrix(); return TF.matrix.clone(); };
const toStatic = (kind, layer, geo, m, c = null) => { const k = kind + "|" + layer; if (!STATIC.has(k)) STATIC.set(k, []); STATIC.get(k).push({ geo, m, c }); };
// Put a furniture model in the house. footprint: [half width, half depth] that people walk around (in the model's own
// directions), or nothing for things people do not bump into (chairs, lamps).
function put(name, x, z, rotY = 0, { y = 0, s = 1, footprint = null, ao = null, move = false } = {}) {
  if (!kit(name)) return null;
  if (!PLACED.has(name)) PLACED.set(name, []);
  const rec = { x, y, z, rotY, s, move, set: null };
  PLACED.get(name).push(rec);
  const c = Math.abs(Math.cos(rotY)), n = Math.abs(Math.sin(rotY));
  if (footprint) { const [a, b] = footprint; solid(x - (a * c + b * n), z - (a * n + b * c), x + (a * c + b * n), z + (a * n + b * c)); }
  if (ao) AO.push([x, z, ao[0], ao[1], rotY]);
  return rec;
}
const PLANT = { footprint: [0.26, 0.26], ao: [0.9, 0.9] };
// Small shapes drawn in code.
const OWN = { own: true }; // a material with its own picture: freed when the house is built again
const UNIT = {
  box: new THREE.BoxGeometry(1, 1, 1), plane: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 14), ball: new THREE.SphereGeometry(0.5, 12, 8),
};
function shape(geo, w, h, d, color, x, y, z, { rx = 0, ry = 0, rz = 0, kind = "flat", layer = "all" } = {}) {
  toStatic(kind, layer, geo, matrixAt(x, y, z, rx, ry, rz, w, h, d), kind === "oak" || kind === "wal" ? null : new THREE.Color(color));
}
const vb = (w, h, d, color, x, y, z, o) => shape(UNIT.box, w, h, d, color, x, y, z, o);
const vc = (dia, h, color, x, y, z, o) => shape(UNIT.cyl, dia, h, dia, color, x, y, z, o);
const ball = (dia, color, x, y, z, o) => shape(UNIT.ball, dia, dia, dia, color, x, y, z, o);
const rug = (w, d, color, x, z, y = 0.012, o = {}) => shape(UNIT.plane, w, 1, d, color, x, y, z, { kind: "ground", ...o });
// A soft dark patch on the floor under furniture (cheap ambient occlusion, also on phones without shadows).
let aoMat = null;
function aoMaterial() {
  if (aoMat) return aoMat;
  const t = canvasTex(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32, 32, 6, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.55, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  });
  return (aoMat = new THREE.MeshBasicMaterial({ color: 0x3a2413, map: t, transparent: true, opacity: SIMPLE ? 0.5 : 0.34, depthWrite: false }));
}
function flushStatic(g) {
  for (const [name, list] of PLACED) for (const part of kit(name)) {
    if (list.length === 1 && !list[0].move) { const r = list[0]; toStatic(part.kind, "all", part.geo, matrixAt(r.x, r.y, r.z, 0, r.rotY, 0, r.s, r.s, r.s)); continue; }
    const m = new THREE.InstancedMesh(part.geo, FURN[part.kind], list.length);
    list.forEach((r, i) => {
      m.setMatrixAt(i, matrixAt(r.x, r.y, r.z, 0, r.rotY, 0, r.s, r.s, r.s));
      if (r.move) { const prev = r.set; r.set = (z) => { prev?.(z); m.setMatrixAt(i, matrixAt(r.x, r.y, z, 0, r.rotY, 0, r.s, r.s, r.s)); m.instanceMatrix.needsUpdate = true; }; }
    });
    m.castShadow = m.receiveShadow = !NO_SHADOW.has(part.kind);
    m.userData.shared = true; m.frustumCulled = false;
    g.add(m);
  }
  for (const [k, list] of STATIC) {
    const [kind, layer] = k.split("|");
    const m = new THREE.Mesh(bake(list), FURN[kind]);
    m.castShadow = !NO_SHADOW.has(kind); m.receiveShadow = kind !== "glow";
    (LAYERS[layer] || g).add(m);
  }
  if (AO.length) {
    const m = new THREE.InstancedMesh(UNIT.plane, aoMaterial(), AO.length);
    AO.forEach(([x, z, w, d, ry], i) => m.setMatrixAt(i, matrixAt(x, 0.022, z, 0, ry, 0, w, 1, d)));
    m.renderOrder = 1; m.userData.shared = true; m.frustumCulled = false;
    g.add(m);
  }
  PLACED = new Map(); STATIC = new Map(); AO = [];
}

// Oak planks: 4 m x 4 m, planks of 20 cm with their own tone, fine grain and thin dark joints.
function woodTexture() {
  const N = SIMPLE ? 512 : 1024, rows = 20, h = N / rows, r = rng(77);
  const t = canvasTex(N, N, (ctx) => {
    for (let i = 0; i < rows; i++) {
      const cut = r() * N;
      for (const [x0, w] of [[cut - N, N / 2], [cut - N / 2, N / 2], [cut, N / 2], [cut + N / 2, N / 2]]) {
        const s = Math.floor(((x0 / (N / 2)) % 2 + 2) % 2 * 10) + i * 31, q = rng(s)();
        ctx.fillStyle = `hsl(${27 + q * 5}, ${37 + q * 10}%, ${64 + (rng(s + 9)() - 0.5) * 11}%)`;
        ctx.fillRect(x0, i * h, w, h);
        ctx.fillStyle = "rgba(70,40,15,.42)"; ctx.fillRect(x0, i * h, Math.max(1, N / 700), h);
      }
      for (let k = 0; k < 16; k++) { ctx.fillStyle = `rgba(${r() < 0.6 ? "110,70,30" : "255,230,190"},${0.04 + r() * 0.08})`; ctx.fillRect(r() * N, i * h + r() * h, N * (0.1 + r() * 0.3), Math.max(1, (N / 1024) * (1 + r() * 2))); }
      ctx.fillStyle = "rgba(70,40,15,.42)"; ctx.fillRect(0, i * h, N, Math.max(1, N / 700));
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const windowMat = std(0xe9eff3, { roughness: 0.2, emissive: 0xe4edf3, emissiveIntensity: 0.35, ...(SIMPLE ? {} : { transparent: true, opacity: 0.8, depthWrite: false }) });
// ---------- the house: outer walls with windows, glass rooms with thin black frames ----------
// The north and west outer walls are solid with big black framed windows. All inner walls are glass with thin black
// frames, so every room reads from above. The south and east outer walls are only a low edge in the bird's eye view
// (like an open model) and full walls in the walk view. Doors are gaps with a header in the room's color; people and the
// walking camera can only pass through those gaps (see the walk grid below).
const WALL_MAT = std(0xf6f5f3, { roughness: 0.92, emissive: 0xc9d6ea, emissiveIntensity: 0.3 });
const CAP_MAT = std(0x8f8b86, { roughness: 0.8 });
const FRAME_MAT = std(0x17181b, { roughness: 0.45 });
const SILL_MAT = std(0xc79b68, { roughness: 0.6 });
const GLASS_MAT = new THREE.MeshBasicMaterial({ color: 0xdcebf2, transparent: true, opacity: 0.1, depthWrite: false });
const GLASS_H = 2.25;
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
function mergeBoxes(list) {
  const P = UNIT_BOX.attributes.position.array, N = UNIT_BOX.attributes.normal.array, n = P.length / 3;
  const pos = new Float32Array(list.length * P.length), nor = new Float32Array(list.length * N.length);
  list.forEach(([cx, cy, cz, sx, sy, sz], k) => {
    const o = k * P.length;
    for (let i = 0; i < n; i++) { pos[o + i * 3] = P[i * 3] * sx + cx; pos[o + i * 3 + 1] = P[i * 3 + 1] * sy + cy; pos[o + i * 3 + 2] = P[i * 3 + 2] * sz + cz; }
    nor.set(N, k * N.length);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.computeBoundingSphere();
  return geo;
}
// Layers: "all" always shows, "walk" only in the walk view (upper walls, glass, lintels), "home" only in the bird's eye
// view (the dark caps of the cut).
const LAYERS = { all: null, walk: null, home: null };
let boxBins = new Map();
function addBox(mat, layer, cx, cy, cz, sx, sy, sz) {
  const k = mat.uuid + "|" + layer;
  if (!boxBins.has(k)) boxBins.set(k, { mat, layer, list: [] });
  boxBins.get(k).list.push([cx, cy, cz, sx, sy, sz]);
}
function lineBox(mat, layer, line, at, a, b, y0, y1, thick = WALL_T) {
  if (y1 - y0 < 0.004 || b - a < 0.004) return;
  const c = (a + b) / 2, L = b - a, cy = (y0 + y1) / 2, h = y1 - y0;
  if (line === "h") addBox(mat, layer, c, cy, at, L, h, thick); else addBox(mat, layer, at, cy, c, thick, h, L);
}
let WALLS = []; // wall rectangles [x0, z0, x1, z1] for the walk grid
let OBST = []; // furniture rectangles for the walk grid
const solid = (x0, z0, x1, z1) => OBST.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
const back = (r, t) => (r.door === "s" ? r.z + t : r.z + r.d - t); // t meters from the wall opposite the door
const faceDoor = (r) => (r.door === "s" ? 0 : Math.PI); // an object that faces the door side
function wallLines() {
  const H = new Map(), V = [];
  const addH = (z, a, b) => { const k = z.toFixed(3); const e = H.get(k); if (e) { e.a = Math.min(e.a, a); e.b = Math.max(e.b, b); } else H.set(k, { line: "h", at: z, a, b }); };
  addH(0, 0, W); addH(D, 0, W);
  for (const row of plan.rows) { addH(row.z, 0, RX); addH(row.z + row.d, 0, RX); }
  V.push({ line: "v", at: 0, a: 0, b: D }, { line: "v", at: W, a: 0, b: D }, { line: "v", at: RX, a: 0, b: D });
  for (const r of ROOMS) if (r.x > 0.01) V.push({ line: "v", at: r.x, a: r.z, b: r.z + r.d });
  return [...H.values(), ...V];
}
const doorMats = new Map();
const doorMat = (c) => { if (!doorMats.has(c)) doorMats.set(c, std(c, { roughness: 0.6 })); return doorMats.get(c); };
// A solid wall from a to b with windows (their middles in wins), from y0 up.
const WIN = { half: 1.0, y0: 0.82, y1: 2.28 };
function solidWall(layer, line, at, a, b, wins, y0 = 0) {
  let x = a;
  for (const c of wins) {
    const w0 = c - WIN.half, w1 = c + WIN.half;
    lineBox(WALL_MAT, layer, line, at, x, w0, y0, WALL_H);
    lineBox(WALL_MAT, layer, line, at, w0, w1, y0, WIN.y0);
    lineBox(WALL_MAT, layer, line, at, w0, w1, WIN.y1, WALL_H);
    // The frame is a little thicker than the wall, so all four sides show from above; glass and middle bar sit near the
    // inner face.
    const inner = at + (at < 1e-3 ? 1 : -1) * (WALL_T / 2 - 0.03);
    lineBox(windowMat, layer, line, inner, w0, w1, WIN.y0, WIN.y1, 0.03);
    lineBox(FRAME_MAT, layer, line, inner, c - 0.025, c + 0.025, WIN.y0, WIN.y1, 0.07);
    for (const e of [w0 + 0.025, w1 - 0.025]) lineBox(FRAME_MAT, layer, line, at, e - 0.025, e + 0.025, WIN.y0, WIN.y1, WALL_T + 0.02);
    for (const y of [WIN.y0, WIN.y1 - 0.05]) lineBox(FRAME_MAT, layer, line, at, w0, w1, y, y + 0.05, WALL_T + 0.02);
    lineBox(SILL_MAT, layer, line, at, w0 - 0.08, w1 + 0.08, WIN.y0 - 0.06, WIN.y0, WALL_T + 0.16);
    x = w1;
  }
  lineBox(WALL_MAT, layer, line, at, x, b, y0, WALL_H);
}
// Windows of the north wall leave room for each room's color panel; the west wall and the walk view walls are even.
const evenWins = (a, b) => { const len = b - a, n = len > 2.9 ? Math.max(1, Math.floor((len - 0.8) / 3.4)) : 0; return Array.from({ length: n }, (_, i) => a + (len * (i + 0.5)) / n); };
function northWins() {
  const out = [];
  for (const r of plan.rows[0]?.list || []) {
    if (r.place === "toplanti") {
      // One window near each end, or an even row on both sides of the screen when the room is wide (a small team).
      const cx = r.x + r.w / 2, left = evenWins(r.x + 0.3, cx - 1.2);
      out.push(...(left.length ? [...left, ...evenWins(cx + 1.2, r.x + r.w - 0.3)] : [r.x + 1.35, r.x + r.w - 1.35]));
      continue;
    }
    out.push(...evenWins(r.x + 1.55, r.x + r.w - 0.1));
  }
  out.push(RX + FOYER / 2);
  return out;
}
function buildWalls(g) {
  boxBins = new Map();
  WALLS = [];
  for (const L of wallLines()) {
    const fixed = L.at === 0; // the north (z = 0) and west (x = 0) outer walls stay full height
    const outer = fixed || (L.line === "h" && Math.abs(L.at - D) < 1e-3) || (L.line === "v" && Math.abs(L.at - W) < 1e-3);
    const doors = DOORS.filter((d) => d.line === L.line && Math.abs(d.at - L.at) < 1e-3 && d.b > L.a && d.a < L.b).sort((p, q) => p.a - q.a);
    // Wall pieces between the doors.
    const pieces = [];
    let a = L.a;
    for (const d of doors) { if (d.a > a) pieces.push([a, d.a]); a = Math.max(a, d.b); }
    if (L.b > a) pieces.push([a, L.b]);
    const north = fixed && L.line === "h" ? northWins() : null;
    for (let [p0, p1] of pieces) {
      if (outer && Math.abs(p0 - L.a) < 1e-3) p0 -= WALL_T / 2;
      if (outer && Math.abs(p1 - L.b) < 1e-3) p1 += WALL_T / 2;
      WALLS.push(L.line === "h" ? [p0, L.at - WALL_T / 2, p1, L.at + WALL_T / 2] : [L.at - WALL_T / 2, p0, L.at + WALL_T / 2, p1]);
      if (fixed) {
        solidWall("all", L.line, L.at, p0, p1, north || evenWins(p0 + 0.3, p1 - 0.3));
        lineBox(CAP_MAT, "all", L.line, L.at, p0, p1, WALL_H, WALL_H + 0.05, WALL_T + 0.03);
        lineBox(SILL_MAT, "all", L.line, L.at + WALL_T / 2 + 0.01, p0 + 0.1, p1 - 0.1, 0, 0.09, 0.02); // skirting
        continue;
      }
      if (outer) {
        lineBox(WALL_MAT, "all", L.line, L.at, p0, p1, 0, 0.1);
        lineBox(CAP_MAT, "home", L.line, L.at, p0, p1, 0.1, 0.13);
        solidWall("walk", L.line, L.at, p0, p1, evenWins(p0 + 0.3, p1 - 0.3), 0.1);
        continue;
      }
      // Glass with a thin black frame: a rail at the bottom and the top, a post about every 1.9 m.
      if (!SIMPLE) lineBox(GLASS_MAT, "all", L.line, L.at, p0, p1, 0.06, GLASS_H - 0.05, 0.02);
      lineBox(FRAME_MAT, "all", L.line, L.at, p0, p1, 0, 0.05, 0.05);
      lineBox(FRAME_MAT, "all", L.line, L.at, p0, p1, GLASS_H - 0.04, GLASS_H, 0.05);
      const n = Math.max(1, Math.round((p1 - p0) / 1.9));
      for (let i = 0; i <= n; i++) { const e = Math.min(p1 - 0.018, Math.max(p0 + 0.018, p0 + ((p1 - p0) * i) / n)); lineBox(FRAME_MAT, "all", L.line, L.at, e - 0.018, e + 0.018, 0.06, GLASS_H - 0.04, 0.045); }
    }
    for (const d of doors) {
      const m = d.color && !d.glass ? doorMat(d.color) : FRAME_MAT;
      if (outer) {
        // The entrance and the terrace door: a frame and a lintel in the walk view, only the sill from above.
        lineBox(WALL_MAT, "walk", L.line, L.at, d.a, d.b, 2.25, WALL_H);
        for (const e of [d.a, d.b]) lineBox(m, "walk", L.line, L.at, e - 0.04, e + 0.04, 0, 2.25, WALL_T + 0.04);
        lineBox(m, "walk", L.line, L.at, d.a, d.b, 2.17, 2.25, WALL_T + 0.04);
        lineBox(m, "all", L.line, L.at, d.a, d.b, 0, 0.016, WALL_T + 0.16);
        continue;
      }
      lineBox(FRAME_MAT, "all", L.line, L.at, d.a, d.b, GLASS_H - 0.04, GLASS_H, 0.05);
      if (d.open) continue;
      lineBox(m, "all", L.line, L.at, d.a, d.b, 2.02, 2.14, 0.07); // the header in the room color
      if (!SIMPLE) lineBox(GLASS_MAT, "all", L.line, L.at, d.a, d.b, 2.14, GLASS_H - 0.05, 0.02);
      lineBox(m, "all", L.line, L.at, d.a, d.b, 0, 0.014, 0.16); // threshold
    }
  }
  // A thin stripe in the room color on the glass of the hall side, and a color panel in every department room.
  for (const r of ROOMS) {
    const dx = doorX(r), z = doorZ(r);
    if (!r.place) for (const [a, b] of [[r.x + 0.05, dx - 0.67], [dx + 0.67, r.x + r.w - 0.05]]) lineBox(doorMat(r.color), "all", "h", z, a, b, 1.02, 1.1, 0.032);
    if (r.place || r.ceo) continue;
    const px = r.z === 0 ? r.x + 0.85 : r.x + r.w - 0.95;
    // With desks of another room right behind the glass the panel stays low, so it never covers the people there.
    const low = r.z > 0 && r.door === "s";
    lineBox(doorMat(r.color), "all", "h", r.z + (r.z === 0 ? WALL_T / 2 + 0.03 : 0.06), px - (low ? 0.7 : 0.5), px + (low ? 0.7 : 0.5), low ? 0.1 : 0.72, low ? 1.05 : 2.22, 0.04);
  }
  for (const k of Object.keys(LAYERS)) { LAYERS[k] = new THREE.Group(); g.add(LAYERS[k]); }
  for (const { mat, layer, list } of boxBins.values()) {
    // Phones: everything with a fixed color shares one material.
    if (SIMPLE && mat !== windowMat && mat !== WALL_MAT) { for (const [cx, cy, cz, sx, sy, sz] of list) toStatic("flat", layer, UNIT.box, matrixAt(cx, cy, cz, 0, 0, 0, sx, sy, sz), mat.color); continue; }
    const mesh = new THREE.Mesh(mergeBoxes(list), mat), clear = mat === windowMat || mat === GLASS_MAT;
    mesh.castShadow = !clear; mesh.receiveShadow = !clear;
    if (clear) mesh.renderOrder = 2;
    LAYERS[layer].add(mesh);
  }
  applyCut();
}
// The bird's eye view shows the cut, the walk view the full walls.
function applyCut() {
  if (LAYERS.walk) LAYERS.walk.visible = !!walk.on;
  if (LAYERS.home) LAYERS.home.visible = !walk.on;
}

let FLOOR_MAT = null;
function floors(g) {
  // One warm wood floor for the whole house on a low base.
  FLOOR_MAT ||= std(0xffffff, { map: woodTexture(), roughness: 0.62 });
  const geo = new THREE.PlaneGeometry(W, D), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * W) / 4, (uv.getY(i) * D) / 4);
  const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), FLOOR_MAT);
  m.position.set(W / 2, 0.002, D / 2); m.receiveShadow = true;
  g.add(m);
  vb(W + 0.24, 0.34, D + 0.24, 0xa99a86, W / 2, -0.17, D / 2, { kind: "ground" });
  rug(1.8, 1.0, 0x2b2f36, RX + FOYER / 2, D - 0.8); // door mat inside
}
const mixW = (color, k) => new THREE.Color(color).lerp(new THREE.Color(0xffffff), k);
// How much floor a department room has beside its desks (wide rooms get a small seating corner there).
const spareOf = (r) => r.w - (r.cols || 1) * 2.4 - 1.6;
function buildRoom(g, r) {
  if (r.place === "salon") return furnishSalon(r);
  if (r.place === "mutfak") return furnishKitchen(r);
  if (r.place === "toplanti") return furnishMeeting(g, r);
  const filled = slots.filter((s) => s.room === r);
  // Desks. The person sits on the south side of the desk, facing the screen.
  for (const s of filled) {
    put(r.ceo ? "ofis_masa_ceo_bos" : "ofis_masa_bos", s.x, s.z, 0, { footprint: [r.ceo ? 0.95 : 0.75, 0.38], ao: [r.ceo ? 2.4 : 2.0, 1.25] });
    s.chair = put(r.ceo ? "koltuk_ceo" : hash(r.key) % 2 ? "koltuk_krem" : "koltuk_siyah", s.x, s.z + DESK_Z.rest - CHAIR_IN, 0, { move: true, footprint: CHAIR_FOOT, ao: [0.95, 0.95] }); // people walk around it
    s.lamp = hash(r.key + s.x + ":" + s.z) % 2 === 1;
  }
  if (r.ceo) return furnishCeo(r);
  // Rug under the desks in the department color.
  const xs = filled.map((s) => s.x), zs = filled.map((s) => s.z);
  const minX = Math.min(...xs) - 1.05, maxX = Math.max(...xs) + 1.05, minZ = Math.min(...zs) - 0.75, maxZ = Math.max(...zs) + 1.3;
  rug(maxX - minX, maxZ - minZ, mixW(r.color, 0.3), (minX + maxX) / 2, (minZ + maxZ) / 2);
  rug(maxX - minX - 0.16, maxZ - minZ - 0.16, mixW(r.color, 0.52), (minX + maxX) / 2, (minZ + maxZ) / 2, 0.016);
  roomKit(g, r);
  const h = hash(r.key), east = r.x + r.w;
  put(h % 2 ? "bitki_a" : "bitki_b", east - 0.6, back(r, 0.62), h % 6, { s: 0.8, ...PLANT });
  // A low bookcase along the west side, in front of the glass.
  if (r.d > 5.5 && h % 3 !== 1) put("kitaplik_alcak", r.x + 0.3, back(r, 3.75), Math.PI / 2, { footprint: [1.32, 0.17], ao: [2.9, 0.75] });
  if (spareOf(r) > 4) {
    // Seating corner in a wide room.
    const cx = east - 2.1, cz = r.z + r.d / 2;
    rug(3.2, 2.7, 0xe9e2d4, cx, cz); rug(3.0, 0.07, new THREE.Color(r.color), cx, cz + 1.05, 0.016);
    put("sehpa", cx, cz + 0.1, 0, { footprint: [0.66, 0.5], ao: [1.7, 1.3] });
    put("berjer_krem", cx - 1.35, cz - 0.55, Math.PI / 2 - 0.45, { footprint: [0.5, 0.45], ao: [1.4, 1.3] });
    put("berjer_turuncu", cx + 1.25, cz - 0.55, -Math.PI / 2 + 0.45, { footprint: [0.5, 0.45], ao: [1.4, 1.3] });
    if (r.z > 0) put("kitaplik", r.x + r.w / 2 + 0.6, back(r, 0.3), faceDoor(r), { footprint: [1.17, 0.17], ao: [2.6, 0.75] });
  }
}
function furnishCeo(r) {
  const X = (u) => r.x + u, Z = (v) => r.z + v, s = slots.find((q) => q.room === r);
  rug(4.1, 3.7, 0x22304d, s.x - 0.05, s.z - 0.05); rug(3.9, 3.5, 0x2b3b5e, s.x - 0.05, s.z - 0.05, 0.016);
  // Two chairs for visitors, facing the desk.
  for (const dx of [-0.48, 0.48]) put("koltuk_krem", s.x + dx, s.z - 0.88, Math.PI + dx * 0.3, { footprint: CHAIR_FOOT, ao: [0.95, 0.95] });
  put("kitaplik_alcak", X(3.62), Z(0.3), 0, { footprint: [1.32, 0.17], ao: [2.9, 0.75] });
  for (const [dx, h] of [[-0.45, 0.2], [0, 0.27], [0.45, 0.2]]) { vb(0.12, 0.05, 0.12, 0x1c1c1f, X(3.62) + dx, 1.275, Z(0.3)); vc(0.05, h, 0xe0a62a, X(3.62) + dx, 1.3 + h / 2, Z(0.3)); ball(0.13, 0xe0a62a, X(3.62) + dx, 1.32 + h, Z(0.3)); }
  put("bitki_a", X(0.75), Z(r.d - 0.75), 1, { s: 0.9, ...PLANT });
  put("berjer_krem", X(0.9), Z(3.4), Math.PI / 2, { footprint: [0.5, 0.45], ao: [1.4, 1.3] });
  put("bitki_b", X(r.w - 0.55), Z(0.6), 2, { s: 0.75, ...PLANT });
}

// ---------- a living office (founder 2026-11-17): things on the desks, room kits, the break area, day and night ----------
// Everything here is drawn in code (boxes, cylinders and canvas textures), so nothing extra is downloaded.
let DESK_Y = 0.75; // desk top height, measured from the desk model in start()
const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const MAT = {
  black: std(0x111318, { roughness: 0.45 }), white: std(0xf8fafc), led: new THREE.MeshBasicMaterial({ color: 0x4ade80 }), led2: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  bulb: new THREE.MeshBasicMaterial({ color: 0xfff1b8 }),
};
const MUGS = [0xffffff, 0xffd60a, 0xef4444, 0x3b82f6, 0x22c55e, 0xf97316, 0x8b5cf6, 0x111827];

// Screens: a shared material per kind. "code", "chart" and "design" scroll while their owner works.
const SCREEN = {};
function makeScreens() {
  if (SCREEN.code) return;
  const tex = (w, h, seed, draw, rep) => {
    const r = rng(seed);
    const t = canvasTex(w, h, (ctx) => draw(ctx, r));
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  };
  const basic = (map) => new THREE.MeshBasicMaterial({ map, toneMapped: false });
  SCREEN.code = basic(tex(256, 512, 11, (ctx, r) => {
    ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, 256, 512);
    const cols = ["#7dd3fc", "#c4b5fd", "#86efac", "#fcd34d", "#f9a8d4", "#e2e8f0", "#e2e8f0"];
    for (let y = 8; y < 512; y += 16) {
      let x = 10 + Math.floor(r() * 4) * 16;
      for (let k = 0, n = 1 + Math.floor(r() * 4); k < n && x < 236; k++) { const w = 14 + r() * 60; ctx.fillStyle = cols[Math.floor(r() * cols.length)]; ctx.fillRect(x, y, Math.min(w, 246 - x), 7); x += w + 9; }
    }
  }, [1, 0.5]));
  SCREEN.chart = basic(tex(512, 256, 23, (ctx, r) => {
    ctx.fillStyle = "#0b1220"; ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = "rgba(148,163,184,.25)"; ctx.lineWidth = 2;
    for (let y = 40; y < 256; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }
    for (let x = 6; x < 512; x += 32) { const h = 30 + r() * 150; ctx.fillStyle = x % 64 < 32 ? "#38bdf8" : "#a78bfa"; ctx.fillRect(x, 236 - h, 20, h); }
    ctx.strokeStyle = "#facc15"; ctx.lineWidth = 6; ctx.beginPath();
    for (let x = 0, y = 150; x <= 512; x += 32) { y = Math.max(40, Math.min(200, y + (r() - 0.55) * 60)); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
  }, [0.5, 1]));
  SCREEN.design = basic(tex(256, 512, 37, (ctx, r) => {
    ctx.fillStyle = "#f8fafc"; ctx.fillRect(0, 0, 256, 512);
    const cols = ["#fde68a", "#fbcfe8", "#bfdbfe", "#bbf7d0", "#ddd6fe", "#fed7aa"];
    for (let y = 10; y < 512; y += 64) {
      ctx.fillStyle = "#18181b"; ctx.fillRect(14, y, 90 + r() * 80, 10);
      ctx.fillStyle = cols[Math.floor(r() * cols.length)]; ctx.beginPath(); ctx.roundRect(14, y + 18, 110, 36, 8); ctx.fill();
      ctx.fillStyle = cols[Math.floor(r() * cols.length)]; ctx.beginPath(); ctx.roundRect(132, y + 18, 110, 36, 8); ctx.fill();
    }
  }, [1, 0.5]));
  SCREEN.idle = basic(canvasTex(128, 64, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 128, 64); g.addColorStop(0, "#1e293b"); g.addColorStop(1, "#312e81");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 5; ctx.lineJoin = "miter";
    for (const dx of [0, 14]) { ctx.beginPath(); ctx.moveTo(48 + dx, 18); ctx.lineTo(62 + dx, 32); ctx.lineTo(48 + dx, 46); ctx.stroke(); }
  }));
  SCREEN.wait = basic(canvasTex(128, 64, (ctx) => {
    ctx.fillStyle = "#facc15"; ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = "#18181b"; ctx.font = "900 40px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("?", 64, 34);
  }));
  SCREEN.err = basic(canvasTex(128, 64, (ctx) => {
    ctx.fillStyle = "#7f1d1d"; ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = "#fecaca"; ctx.font = "900 40px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("!", 64, 34);
  }));
  SCREEN.off = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.25, metalness: 0.2 });
  SCREEN.game = basic(tex(256, 128, 51, (ctx, r) => {
    const g = ctx.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "#38bdf8"); g.addColorStop(1, "#a7f3d0");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = "#16a34a"; ctx.fillRect(0, 100, 256, 28);
    for (let x = 0; x < 256; x += 40) { ctx.fillStyle = "#a16207"; ctx.fillRect(x + r() * 20, 70 + r() * 20, 24, 30); }
    ctx.fillStyle = "#ef4444"; ctx.fillRect(60, 78, 16, 22);
  }, [0.5, 1]));
}
// What a working person has on the screen, from the role text.
function workKind(a) {
  const r = String(a.role || "").toLocaleLowerCase("tr");
  if (/tasar|ui |ui$|design|ikon|görsel/.test(r)) return "design";
  if (/analist|aso|rakip|reklam|mağaza|store|rapor|ads|büyüme/.test(r)) return "chart";
  return "code";
}
const SCREEN_GEO = new THREE.PlaneGeometry(1, 1);
const dummy = new THREE.Object3D();
// Instanced small parts: one draw call per part for all desks.
function inst(g, geo, mat, list) {
  if (!list.length) return null;
  if (SIMPLE && list[0][4] !== undefined) { for (const [x, y, z, ry, color] of list) toStatic("flat", "all", geo, matrixAt(x, y, z, 0, ry), geo.attributes.color ? null : new THREE.Color(color)); return null; }
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach(([x, y, z, ry = 0, color], i) => {
    dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
    if (color !== undefined) m.setColorAt(i, new THREE.Color(color));
  });
  m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
  g.add(m);
  return m;
}
// Several shapes in their own colors as one geometry: [w, h, d, color, x, y, z, ry, rz].
const kitGeo = (parts) => bake(parts.map(([w, h, d, color, x, y, z, ry = 0, rz = 0, geo = UNIT.box]) => ({ geo, m: matrixAt(x, y, z, 0, ry, rz, w, h, d), c: new THREE.Color(color) })));
let nightGlow = null; // desk lamp bulbs and glow discs, shown in the evening and at night
let screenGroup = null;
const MON_Y = 0.36; // middle of a monitor above the desk top
const DUAL = [[-0.315, 0.2], [0.315, -0.2]]; // two monitors: x and a small turn toward the person
function deskKits(g) {
  makeScreens();
  const y = DESK_Y, B = 0x15161a, dual = [], single = [], base = [], lamp = [], bulb = [], disc = [], mug = [], note = [], pot = [];
  for (const s of slots) {
    const h = hash(s.room.key + ":" + s.x.toFixed(2) + ":" + s.z.toFixed(2)), two = s.room.ceo || h % 4 !== 0;
    base.push([s.x, y, s.z]); (two ? dual : single).push([s.x, y, s.z]);
    // Screens: [x, y, z, turn, width, height]; drawScreens() gives them the picture of the person's status.
    s.screens = two ? DUAL.map(([dx, ry]) => [s.x + dx + Math.sin(ry) * 0.016, y + MON_Y, s.z - 0.2 + Math.cos(ry) * 0.016 + Math.abs(dx) * 0.06, ry, 0.575, 0.325]) : [[s.x, y + MON_Y, s.z - 0.184, 0, 0.775, 0.345]];
    mug.push([s.x - 0.5 + (h % 3) * 0.04, y + 0.05, s.z + 0.14, h % 6, h % 3 ? s.room.color : MUGS[h % MUGS.length]]);
    if (h % 2) note.push([s.x + 0.53, y, s.z + 0.16, ((h >> 2) % 7 - 3) * 0.08, h % 3 ? 0xf4f0e6 : s.room.color]);
    if (h % 5 === 0 && !s.lamp) pot.push([s.x + 0.64, y, s.z - 0.2]);
    if (s.lamp) { lamp.push([s.x + 0.66, y, s.z - 0.26]); bulb.push([s.x + 0.52, y + 0.335, s.z - 0.12]); disc.push([s.x + 0.45, y + 0.006, s.z - 0.02]); }
  }
  // Monitor(s) with a thin black edge and a slim silver foot; a dark desk mat with a light keyboard and a mouse.
  const mon = (dx, ry, w, h, dz) => [[w, h, 0.022, B, dx, MON_Y, dz, ry], [0.035, 0.2, 0.02, 0xb4b8be, dx - Math.sin(ry) * 0.03, 0.12, dz - 0.03, ry], [0.2, 0.012, 0.13, 0xb4b8be, dx, 0.006, dz, ry]];
  inst(g, kitGeo(DUAL.flatMap(([dx, ry]) => mon(dx, ry, 0.605, 0.355, -0.2 + Math.abs(dx) * 0.06))), FURN.flat, dual);
  inst(g, kitGeo(mon(0, 0, 0.805, 0.375, -0.2)), FURN.flat, single);
  const keys = [0, 1, 2].map((i) => [0.35, 0.006, 0.022, 0xffffff, -0.04, 0.026, 0.115 + i * 0.03]);
  inst(g, kitGeo([[0.78, 0.005, 0.27, 0x3c4149, 0.02, 0.003, 0.16], [0.38, 0.016, 0.115, 0xd5d8dd, -0.04, 0.014, 0.145], ...keys, [0.055, 0.022, 0.09, 0xf1f2f4, 0.28, 0.016, 0.15]]), FURN.flat, base);
  inst(g, mergeGeometries([new THREE.CylinderGeometry(0.042, 0.037, 0.095, 12), new THREE.TorusGeometry(0.025, 0.007, 5, 10).translate(0.05, 0, 0)]), std(0xffffff, { roughness: 0.35 }), mug);
  inst(g, kitGeo([[0.17, 0.012, 0.23, 0xffffff, 0, 0.007, 0], [0.012, 0.014, 0.23, 0x9a9a9a, -0.08, 0.008, 0]]), FURN.flat, note);
  inst(g, kitGeo([[0.09, 0.1, 0.09, 0xe9e5dd, 0, 0.05, 0, 0, 0, UNIT.cyl], ...[0, 1, 2, 3, 4].map((i) => [0.05, 0.2, 0.05, 0x3f8a45, Math.cos(i * 1.26) * 0.04, 0.17, Math.sin(i * 1.26) * 0.04, i * 1.26, 0.3, UNIT.ball])]), FURN.flat, pot);
  inst(g, kitGeo([[0.13, 0.016, 0.13, B, 0, 0.008, 0, 0, 0, UNIT.cyl], [0.014, 0.36, 0.014, B, 0, 0.19, 0], [0.24, 0.014, 0.014, B, -0.08, 0.37, 0.07, Math.PI / 4], [0.1, 0.06, 0.1, B, -0.14, 0.36, 0.14, 0, 0, UNIT.cyl]]), FURN.flat, lamp);
  nightGlow = new THREE.Group();
  const bulbs = inst(nightGlow, new THREE.SphereGeometry(0.035, 8, 6), MAT.bulb, bulb);
  const discs = inst(nightGlow, new THREE.PlaneGeometry(0.95, 0.75).rotateX(-Math.PI / 2), glowMat(), disc);
  for (const m of [bulbs, discs]) if (m) { m.castShadow = false; m.receiveShadow = false; }
  g.add(nightGlow);
  // The moving shadow map only needs people: small desk things keep their contact patch instead.
}
// All screens of one picture are one draw call. Runs again when the people or their status change.
const screenOf = (a) => (!a || !SCREEN.code ? "off" : a.status === "working" ? workKind(a) : { idle: "idle", waiting_owner: "wait", blocked: "err" }[a.status] || "off");
function drawScreens() {
  if (screenGroup) { screenGroup.parent?.remove(screenGroup); for (const m of screenGroup.children) m.dispose(); }
  screenGroup = new THREE.Group();
  const by = new Map();
  for (const s of slots) (s.screens || []).forEach((q, i) => {
    let k = screenOf(s.agent);
    if (i === 1 && k === "code" && hash(s.agent.id) % 2) k = "chart"; // the second monitor of some people shows numbers
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(q);
  });
  for (const [k, list] of by) {
    const m = new THREE.InstancedMesh(SCREEN_GEO, SCREEN[k], list.length);
    list.forEach(([x, y, z, ry, w, h], i) => m.setMatrixAt(i, matrixAt(x, y, z, 0, ry, 0, w, h, 1)));
    m.frustumCulled = false;
    screenGroup.add(m);
  }
  scene.add(screenGroup);
}

// Room kits: a whiteboard in every department room, and things that fit the team.
function whiteboardTex(seed, title) {
  return canvasTex(256, 160, (ctx) => {
    const r = rng(seed);
    ctx.fillStyle = "#fbfaf7"; ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = "#1e3a8a"; ctx.font = "700 18px system-ui, sans-serif"; ctx.fillText(title.slice(0, 18), 14, 28);
    const notes = ["#f3d169", "#eaa3bd", "#9fd3a9", "#9dbfe8", "#efb487"];
    for (let i = 0; i < 6; i++) { ctx.fillStyle = notes[Math.floor(r() * notes.length)]; ctx.fillRect(14 + (i % 3) * 52, 44 + Math.floor(i / 3) * 50, 40, 38); }
    ctx.strokeStyle = "#d9534a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(180, 120);
    for (let x = 180; x < 244; x += 8) ctx.lineTo(x, 120 - r() * 60);
    ctx.stroke();
  });
}
// A picture on a thin black panel (whiteboard, TV): the only pieces with their own material.
function panelPic(g, w, h, x, y, z, ry, mat) {
  vb(w + 0.06, h + 0.06, 0.04, 0x17181b, x, y, z, { ry });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x + Math.sin(ry) * 0.025, y, z + Math.cos(ry) * 0.025); m.rotation.y = ry;
  g.add(m);
}
function roomKit(g, r) {
  const fz = (t) => back(r, r.d - t); // t meters from the door wall
  const east = r.x + r.w, B = 0x17181b;
  // Whiteboard on a stand near the west wall, facing the room.
  const wz = back(r, 1.45);
  panelPic(g, 1.2, 0.75, r.x + 0.34, 1.2, wz, Math.PI / 2, new THREE.MeshLambertMaterial({ map: whiteboardTex(hash(r.key), r.name), emissive: 0xffffff, emissiveIntensity: 0.08, userData: OWN }));
  for (const dz of [-0.5, 0.5]) { vb(0.03, 0.85, 0.03, B, r.x + 0.33, 0.42, wz + dz); vb(0.36, 0.03, 0.03, B, r.x + 0.33, 0.015, wz + dz); }
  solid(r.x + 0.16, wz - 0.64, r.x + 0.5, wz + 0.64);
  // Team corners.
  if (r.key === "ortak" || r.key === "dropolis") {
    // A server rack with blinking lights in the back corner.
    const x = east - 0.55, z = fz(0.55);
    vb(0.6, 1.7, 0.6, B, x, 0.85, z); vb(0.5, 1.56, 0.02, 0x2a2d33, x, 0.85, z + 0.3);
    const leds = [[], []];
    for (let i = 0; i < 7; i++) for (let k = 0; k < 3; k++) if (i % 2 === 0 || !SIMPLE) leds[(i + k) % 2].push([x - 0.18 + k * 0.08, 0.3 + i * 0.2, z + 0.315]);
    leds.forEach((list, i) => { const m = inst(g, LED_GEO, [MAT.led, MAT.led2][i], list); m.castShadow = m.receiveShadow = false; m.userData.shared = true; });
    solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3); AO.push([x, z, 1.1, 1.1, 0]);
  }
  if (r.key === "panel" || /qa|test/.test(r.key)) {
    // A small table with test phones on stands.
    const x = east - 0.6, z = fz(0.65);
    vb(0.55, 0.05, 1.0, 0, x, 0.76, z, { kind: "oak" }); for (const dx of [-0.23, 0.23]) for (const dz of [-0.45, 0.45]) vb(0.035, 0.74, 0.035, B, x + dx, 0.37, z + dz);
    for (let i = 0; i < 4; i++) panelPic(g, 0.075, 0.15, x + (i % 2 ? 0.1 : -0.12), 0.87, z - 0.33 + i * 0.22, 0.3, SCREEN.idle);
    solid(x - 0.3, z - 0.5, x + 0.3, z + 0.5); AO.push([x, z, 1.0, 1.5, 0]);
  }
  if (r.key === "social") {
    // A ring light and a camera on a tripod.
    const x = east - 0.7, z = fz(0.7);
    shape(RING_GEO, 1, 1, 1, 0xfffbeb, x, 1.45, z, { ry: -Math.PI / 4, kind: "glow" });
    vb(0.03, 1.2, 0.03, B, x, 0.6, z); vb(0.4, 0.03, 0.03, B, x, 0.02, z); vb(0.03, 0.03, 0.4, B, x, 0.02, z);
    vb(0.18, 0.12, 0.1, B, x - 0.7, 1.1, z - 0.15);
    for (let k = 0; k < 3; k++) { const an = k * 2.1; vb(0.025, 1.1, 0.025, B, x - 0.7 + Math.cos(an) * 0.13, 0.53, z - 0.15 + Math.sin(an) * 0.13, { rz: Math.cos(an) * 0.24, rx: -Math.sin(an) * 0.24 }); }
    solid(x - 0.95, z - 0.4, x + 0.2, z + 0.2);
  }
  if (r.key === "store" || r.key === "promovote") {
    // A big screen with live numbers in the corner by the door.
    const x = east - 0.95, z = fz(0.5);
    panelPic(g, 1.2, 0.66, x, 1.3, z, 0.35, SCREEN.chart);
    vb(0.06, 0.98, 0.06, B, x, 0.49, z - 0.02); vb(0.6, 0.03, 0.36, B, x, 0.015, z);
    solid(x - 0.5, z - 0.22, x + 0.5, z + 0.22); AO.push([x, z, 1.1, 0.8, 0]);
  }
}
// A desk by the person's status: working people sit close with the hands on the keyboard, the others roll back a little
// (meters south of the desk's middle). A chair stands CHAIR_IN meters further toward the desk or table than its person.
const DESK_Z = { work: 0.665, rest: 0.86 }, CHAIR_IN = 0.05;
const CHAIR_FOOT = [0.31, 0.32]; // half the width and depth of the office chair, for the way around it
const LED_GEO = new THREE.BoxGeometry(0.03, 0.03, 0.01);
const RING_GEO = new THREE.TorusGeometry(0.28, 0.03, 8, 28);

// The rooms of the home: kitchen (island with stools, water, a dining table), living room (sofa, armchairs, TV with a
// console, foosball) and the meeting room. Spots are places people go to on a break.
let SPOTS = [];
let meetSignObj = null;
function meetSign(g, x, z, rot) {
  const tex = canvasTex(512, 128, (ctx) => {
    ctx.fillStyle = "#fbfaf7"; ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = "#17181b"; ctx.font = "bold 58px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("Toplantı Odası", 256, 68);
  });
  const sign = new THREE.Group(), edge = MAT.white;
  sign.add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.4, 0.05), [edge, edge, edge, edge, new THREE.MeshBasicMaterial({ map: tex, userData: OWN }), edge]));
  sign.position.set(x, GLASS_H - 0.2, z); sign.rotation.y = rot; // on the glass over the door
  g.add(sign);
  return sign;
}
const spot = (kind, x, z, rot, extra = {}) => SPOTS.push({ kind, x, z, rot, used: null, ...extra });
// Lamps on a thin rail between the two glass walls of a room.
function pendants(r, z, xs, short = false) {
  vb(r.w, 0.035, 0.035, 0x17181b, r.x + r.w / 2, GLASS_H - 0.025, z);
  for (const x of xs) { put(short ? "sarkit_kisa" : "sarkit", x, z, 0, { y: GLASS_H - (short ? SHORT_LAMP : 0.95) }); NIGHT.pools.push([x, z, 3.4]); }
}
function furnishKitchen(r) {
  const X = (u) => r.x + u, Z = (v) => r.z + v, w = r.w, B = 0x17181b;
  // A short counter and the fridge along the glass, west of the door.
  const c1 = w / 2 - 0.95, c0 = 1.05, cw = c1 - c0, cm = X((c0 + c1) / 2);
  if (cw > 0.8) {
    vb(cw, 0.86, 0.6, 0, cm, 0.45, Z(0.42), { kind: "oak" }); vb(cw + 0.04, 0.045, 0.64, 0xf1efea, cm, 0.905, Z(0.42)); vb(cw, 0.08, 0.5, B, cm, 0.04, Z(0.42));
    for (let u = c0 + 0.6; u < c1 - 0.1; u += 0.6) vb(0.012, 0.76, 0.01, 0x6d4a2a, X(u), 0.48, Z(0.725));
    vb(0.5, 0.02, 0.36, 0x9aa0a8, X(c0 + 0.45), 0.93, Z(0.42)); vb(0.03, 0.26, 0.03, 0x9aa0a8, X(c0 + 0.45), 1.05, Z(0.22)); vb(0.03, 0.03, 0.16, 0x9aa0a8, X(c0 + 0.45), 1.18, Z(0.29));
    for (let i = 0; i < Math.min(5, Math.floor((cw - 1.0) / 0.14)); i++) vc(0.085, 0.1, [0xffffff, 0xe2a72e, 0x2f6f6b, 0xffffff, 0xc96f4a][i], X(c0 + 0.95 + i * 0.13), 0.98, Z(0.4));
    solid(X(c0), Z(0.1), X(c1), Z(0.74)); AO.push([cm, Z(0.5), cw + 0.5, 1.1, 0]);
  }
  vb(0.78, 1.85, 0.66, 0xc9cdd2, X(0.55), 0.94, Z(0.45)); vb(0.74, 0.012, 0.01, 0x6b7077, X(0.55), 1.2, Z(0.785)); vb(0.03, 0.5, 0.03, 0x4a4e55, X(0.85), 1.5, Z(0.8)); vb(0.03, 0.4, 0.03, 0x4a4e55, X(0.85), 0.9, Z(0.8));
  solid(X(0.14), Z(0.1), X(0.96), Z(0.8)); AO.push([X(0.55), Z(0.5), 1.3, 1.2, 0]);
  // Water cooler on the other side of the door.
  const wx = X(w / 2 + 1.35);
  vb(0.34, 0.95, 0.34, 0xf3f2ee, wx, 0.475, Z(0.4)); vb(0.2, 0.16, 0.02, 0x3a3d44, wx, 0.72, Z(0.575)); vc(0.27, 0.36, 0x8ec5dd, wx, 1.13, Z(0.4)); vc(0.12, 0.08, 0x8ec5dd, wx, 0.96, Z(0.4));
  solid(wx - 0.18, Z(0.2), wx + 0.18, Z(0.6)); AO.push([wx, Z(0.42), 0.8, 0.8, 0]);
  spot("water", wx, Z(1.15), Math.PI);
  // The island with stools on the terrace side and lamps above; people get their coffee on the other side.
  const wide = w > 10, ix = X(wide ? w * 0.68 : w / 2), iz = Z(3.55);
  put("mutfak_ada", ix, iz, 0, { footprint: [1.4, 0.5], ao: [3.4, 1.7] });
  for (const dx of [-0.9, 0, 0.9]) {
    // Sit down with a coffee, looking at the island: walk behind the stool first ("via"), then the last step onto it.
    if (put("bar_tabure", ix + dx, iz + 0.72, 0, { footprint: [0.12, 0.12], ao: [0.55, 0.55] })) spot("stool", ix + dx, iz + 0.72, Math.PI, { via: [ix + dx, iz + 1.32] });
  }
  pendants(r, iz, [ix - 0.85, ix, ix + 0.85]);
  spot("coffee", ix + 0.75, iz - 0.86, 0);
  spot("coffee", ix - 0.35, iz - 0.86, 0);
  if (wide) {
    // Room for a dining table too.
    const tx = X(w * 0.25), tz = Z(3.7);
    vb(1.9, 0.045, 0.95, 0, tx, 0.75, tz, { kind: "wal" }); for (const dx of [-0.86, 0.86]) for (const dz of [-0.4, 0.4]) vb(0.045, 0.73, 0.045, B, tx + dx, 0.365, tz + dz);
    solid(tx - 0.95, tz - 0.48, tx + 0.95, tz + 0.48); AO.push([tx, tz, 2.4, 1.5, 0]);
    for (const [dx, dz, ro] of [[-0.45, -0.72, Math.PI], [0.45, -0.72, Math.PI], [-0.45, 0.72, 0], [0.45, 0.72, 0]]) put("koltuk_krem", tx + dx, tz + dz, ro, { footprint: [0.26, 0.26], ao: [0.95, 0.95] });
  }
  put("bitki_b", X(0.7), Z(r.d - 0.75), 1, { s: 0.9, ...PLANT });
  put("bitki_a", X(w - 0.7), Z(r.d - 0.7), 3, { s: 0.8, ...PLANT });
}
function furnishSalon(r) {
  const X = (u) => r.x + u, Z = (v) => r.z + v, w = r.w, B = 0x17181b;
  // Sofa facing the TV on the east side, two armchairs at the ends of the coffee tables, all on one light rug.
  const cx = w - 2.75, cz = 3.2;
  rug(4.6, 3.9, 0xe9e2d4, X(cx + 0.15), Z(cz)); for (const dz of [-1.7, 1.7]) rug(4.3, 0.05, 0xd9a05e, X(cx + 0.15), Z(cz + dz), 0.016);
  put("kanepe", X(cx - 1.5), Z(cz), Math.PI / 2, { footprint: [1.2, 0.45], ao: [2.9, 1.4] });
  put("sehpa", X(cx + 0.38), Z(cz), 0, { footprint: [0.68, 0.52], ao: [1.7, 1.4] });
  put("berjer_krem", X(cx + 0.25), Z(cz - 1.55), 0.5, { footprint: [0.52, 0.48], ao: [1.4, 1.3] });
  put("berjer_turuncu", X(cx + 0.25), Z(cz + 1.55), Math.PI - 0.5, { footprint: [0.52, 0.48], ao: [1.4, 1.3] });
  spot("sofa", X(cx - 1.4), Z(cz - 0.5), Math.PI / 2);
  spot("sofa", X(cx - 1.4), Z(cz + 0.5), Math.PI / 2);
  spot("console", X(cx + 0.3), Z(cz - 1.47), 0.5, { pair: 2 });
  spot("console", X(cx + 0.3), Z(cz + 1.47), Math.PI - 0.5, { pair: 2 });
  // TV on a low oak board with the console.
  vb(0.42, 0.36, 1.9, 0, X(w - 0.36), 0.26, Z(cz), { kind: "oak" }); vb(0.36, 0.08, 1.8, B, X(w - 0.36), 0.04, Z(cz)); solid(X(w - 0.6), Z(cz - 0.95), X(w - 0.12), Z(cz + 0.95)); AO.push([X(w - 0.42), Z(cz), 0.95, 2.3, 0]);
  vb(0.045, 0.78, 1.36, B, X(w - 0.3), 0.93, Z(cz)); vb(0.18, 0.1, 0.5, B, X(w - 0.3), 0.49, Z(cz)); vb(0.2, 0.05, 0.28, 0x2a2d33, X(w - 0.34), 0.465, Z(cz - 0.62));
  SALON_TV.push([X(w - 0.325), 0.93, Z(cz)]);
  // Foosball in the west part.
  const fx = X(2.35), fz = Z(4.65);
  vb(1.3, 0.3, 0.75, 0, fx, 0.7, fz, { kind: "wal" }); vb(1.2, 0.02, 0.65, 0x3f7f4c, fx, 0.845, fz);
  for (const dx of [-0.55, 0.55]) for (const dz of [-0.3, 0.3]) vb(0.06, 0.56, 0.06, B, fx + dx, 0.28, fz + dz);
  for (let i = 0; i < 6; i++) {
    const zz = fz - 0.25 + i * 0.1;
    vb(1.7, 0.02, 0.02, 0xb4b8be, fx, 0.95, zz);
    for (const px of [-0.3, 0, 0.3]) vb(0.04, 0.12, 0.03, i % 2 ? 0xf3f2ee : 0x2f6f6b, fx + px + (i % 2 ? 0.08 : -0.08), 0.92, zz);
  }
  solid(fx - 0.7, fz - 0.42, fx + 0.7, fz + 0.42); AO.push([fx, fz, 1.8, 1.2, 0]);
  spot("foosball", fx - 0.98, fz, Math.PI / 2, { pair: 1 });
  spot("foosball", fx + 0.98, fz, -Math.PI / 2, { pair: 1 });
  // A tall bookcase and plants.
  put("kitaplik", X(2.35), Z(0.32), 0, { footprint: [1.17, 0.17], ao: [2.6, 0.75] });
  put("bitki_a", X(0.62), Z(0.65), 0, { s: 0.85, ...PLANT });
  put("bitki_b", X(w - 0.65), Z(0.65), 4, { s: 0.9, ...PLANT });
  put("bitki_a", X(3.55), Z(r.d - 0.6), 2, { s: 0.85, ...PLANT });
  NIGHT.pools.push([X(cx), Z(cz), 5.5]);
}
let SALON_TV = [];
const MEET = { x: null, z: null, seats: [] }; // meeting table and its chairs, set by furnishMeeting()
const meetRoom = () => ROOMS.find((r) => r.place === "toplanti") || null;
function furnishMeeting(g, r) {
  const cx = r.x + r.w / 2, cz = r.z + r.d / 2 + 0.1;
  MEET.x = cx; MEET.z = cz;
  rug(4.8, 3.5, 0xe4ddd0, cx, cz); for (const dz of [-1.55, 1.55]) rug(4.5, 0.05, 0xd9a05e, cx, cz + dz, 0.016);
  put("toplanti_masasi", cx, cz, 0, { footprint: [1.35, 0.6], ao: [3.4, 2.0] });
  // Eight chairs, in the order they fill up (the first ones face each other and look at the viewer). The numbers
  // are the person's place, looking at the table; the chair stands under them as at the desks. "back" is the chair's
  // own turn.
  // The chairs at the short ends stand a bit further out: hands reach the table and stay clear of the corner people.
  MEET.seats = [];
  for (const [dx, dz, back] of [[0, -0.85, Math.PI], [-1, 0.85, 0], [1, -0.85, Math.PI], [-1.68, 0, -Math.PI / 2], [1, 0.85, 0], [-1, -0.85, Math.PI], [1.68, 0, Math.PI / 2], [0, 0.85, 0]]) {
    const x = cx + dx, z = cz + dz;
    if (put("koltuk_sari", x - Math.sin(back) * CHAIR_IN, z - Math.cos(back) * CHAIR_IN, back, { footprint: CHAIR_FOOT, ao: [0.95, 0.95] })) MEET.seats.push({ x, z, rot: back + Math.PI });
  }
  for (const [dx, dz, ry] of [[-0.85, 0.32, 0.1], [0.8, -0.3, Math.PI - 0.15]]) { vb(0.34, 0.015, 0.23, 0xc3c7cd, cx + dx, 0.77, cz + dz, { ry }); vb(0.34, 0.22, 0.012, 0x3a4d6b, cx + dx - Math.sin(ry) * 0.13, 0.87, cz + dz - Math.cos(ry) * 0.13, { ry, rx: -0.25 }); }
  pendants(r, cz, [cx - 0.8, cx, cx + 0.8], true);
  // A screen with numbers on the back wall, plants in the corners.
  panelPic(g, 1.7, 0.92, cx, 1.55, back(r, 0.14), faceDoor(r), SCREEN.chart);
  put("bitki_a", r.x + 0.75, back(r, 0.75), 1, { s: 0.85, ...PLANT });
  put("bitki_b", r.x + r.w - 0.75, back(r, 0.75), 2, { s: 0.85, ...PLANT });
  // The sign over the door, on the hall side ("Toplantı Odası").
  meetSignObj = meetSign(g, doorX(r), doorZ(r) + (r.door === "s" ? 0.07 : -0.07), r.door === "s" ? 0 : Math.PI);
}

// Day and night by New York time.
let hemiLight = null;
const nyHour = () => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date());
  const get = (t) => Number(parts.find((p) => p.type === t)?.value || 0);
  return (get("hour") % 24) + get("minute") / 60;
};
const DAY_BG = new THREE.Color(0xdde2e7), NIGHT_BG = new THREE.Color(0x111727);
const SUN_DAY = new THREE.Color(0xffe0b8), SUN_DUSK = new THREE.Color(0xff9d5c), MOON = new THREE.Color(0x9fb4e8);
const SKY_DAY = new THREE.Color(0xeaf0ff), SKY_NIGHT = new THREE.Color(0x8f9bd0), GROUND_DAY = new THREE.Color(0xd9c8b4), GROUND_NIGHT = new THREE.Color(0xa8805c);
let clockEl = null;
function applyDaylight() {
  // ?saat=13 previews another hour (for checking day and night); otherwise New York time now.
  const q = new URLSearchParams(location.search).get("saat");
  const h = Number(stage?.dataset.hour ?? (q !== null && q !== "" ? q : NaN));
  const hour = Number.isFinite(h) ? h : nyHour();
  // 1 in the day, 0 at night, with a soft morning and evening.
  const k = hour < 5.5 ? 0 : hour < 7.5 ? (hour - 5.5) / 2 : hour < 17.5 ? 1 : hour < 20 ? 1 - (hour - 17.5) / 2.5 : 0;
  const dusk = hour >= 16.5 && hour < 20 ? Math.min(1, Math.min(hour - 16.5, 20 - hour)) : 0;
  if (hemiLight) { hemiLight.intensity = LIGHT.hemiNight + (LIGHT.hemiDay - LIGHT.hemiNight) * k; hemiLight.color.copy(SKY_NIGHT).lerp(SKY_DAY, k); hemiLight.groundColor.copy(GROUND_NIGHT).lerp(GROUND_DAY, k); }
  if (sunLight) { sunLight.intensity = LIGHT.moon + (LIGHT.sun - LIGHT.moon) * k; sunLight.color.copy(MOON).lerp(SUN_DAY, k).lerp(SUN_DUSK, dusk * 0.8); }
  scene.background = NIGHT_BG.clone().lerp(DAY_BG, k);
  windowMat.emissive.set(k > 0.5 ? 0xe4edf3 : 0x1c2b4a); windowMat.emissiveIntensity = k > 0.5 ? 0.35 : 0.6;
  WALL_MAT.emissiveIntensity = 0.04 + 0.26 * k;
  windowMat.color.setHex(k > 0.5 ? 0xe9eff3 : 0x24324f);
  const night = k < 0.6;
  if (nightGlow) nightGlow.visible = night;
  // Lamp light at night (founder 2026-12-09; ?saat=22 previews): soft warm pools on the floor, the pool and the terrace.
  for (const l of NIGHT.lights) { l.intensity = l.userData.on * (1 - k); l.visible = night; }
  if (NIGHT.group) NIGHT.group.visible = night;
  if (aoMat) aoMat.opacity = (SIMPLE ? 0.5 : 0.34) * (night ? 0.8 : 1);
  glowMat().opacity = 0.75 * (1 - k);
  FURN.glow.color.setHex(night ? 0xffffff : 0xf0dfc4);
  NIGHT.bulbs.color.setHex(night ? 0xffe6a8 : 0xcfd3d8);
  if (NIGHT.water) { NIGHT.water.material.emissive.setHex(night ? 0x22b8d3 : 0x0e7490); NIGHT.water.material.emissiveIntensity = night ? 0.8 : 0.22; }
  if (stage) stage.dataset.night = night ? "1" : "0";
  if (stage) stage.dataset.daylight = k > 0.6 ? "day" : k > 0 ? "evening" : "night";
  if (clockEl) {
    const hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60);
    clockEl.textContent = `New York ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")} · ${k > 0.6 ? "Gündüz" : k > 0 ? "Akşam" : "Gece"}`;
  }
  shadowDirty = true;
}
// Light levels, tuned by eye against the target picture. Phones have no shadows, so more of the light is soft.
const LIGHT = SIMPLE ? { hemiDay: 2.3, sun: 1.9, hemiNight: 1.7, moon: 0.5 } : { hemiDay: 1.6, sun: 4.5, hemiNight: 1.6, moon: 0.6 };
let glowM = null;
function glowMat() {
  if (glowM) return glowM;
  const t = canvasTex(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,178,100,${(0.5 * (0.5 + 0.5 * Math.cos((Math.PI * i) / 10)) ** 1.3).toFixed(3)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  });
  return (glowM = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
}
// The shadow map is drawn again when something moved: every other frame while people walk, else a few times a second.
let shadowDirty = true, shadowTick = 0;
function stepShadows() {
  if (SIMPLE || !renderer) return;
  const busy = !!current || people.some((p) => p.walking);
  if (shadowDirty || ++shadowTick >= (busy ? 2 : 12)) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; shadowTick = 0; }
}

// ---------- people (own models, 2026-12-22) ----------
// Six people of real size (1.73 m), all with the same skeleton and the same clips. Every person is ONE skinned mesh:
// the parts of the file (skin, hair, top, shirt, trousers, shoes, eyes, lips) are merged and their colors go into the
// vertices, so a person costs one draw call. The same id always gets the same person: body from the persona, colors
// from a hash of the id. The brand yellow is only the small badge on the chest.
const PART = ["skin", "hair", "top", "top2", "bottom", "shoes", "eyes", "lip", "badge", "strap", "frame", "pads"];
const SKIN = [0xf0c8a6, 0xe3b088, 0xcf9468, 0xad7449, 0x835434];
const HAIR = { keep: 0x2a1d17, black: 0x17120f, brown: 0x5b3a24, chestnut: 0x7a4a2c, blonde: 0xc49a5c, ginger: 0xa4532d, gray: 0x9a9aa0 };
const TOPS = [0x27406b, 0x4b6a8c, 0x9db7d1, 0xefebe2, 0xb9bfc6, 0x43474f, 0x8a9f7e, 0x3f6152, 0x74323d, 0xb26a4a, 0xcbb491, 0xb58a8c, 0x3c7073, 0x837b9f];
const BOTTOMS = [0x24272e, 0x2c3b55, 0x4a6080, 0x5f584c, 0xa39478, 0x3a3b41];
const SHOES = [0x2f1f16, 0x1c1d20, 0xe6e3dc, 0x5b3a25];
// The colors the sessions chose for themselves (personas.json "look", numbers of the old color table), in calm tones.
const OWN_TOP = { 0: [0xcbb491], 1: [0x3f6152, 0x5b8068], 3: [0xb26a4a], 4: [0x8e4338], 5: [0x27406b, 0x35557d, 0x4b6a8c, 0x2f4a5c], 6: [0x9db7d1], 7: [0x6d6390], 8: [0x43474f], 9: [0x6b7386], 11: [0xb9bfc6], 12: [0xefebe2] };
const pickBy = (list, h) => list[h % list.length];
const lum = (hex) => ((hex >> 16) * 0.3 + ((hex >> 8) & 255) * 0.6 + (hex & 255) * 0.1) / 255;
function look(a) {
  const h = hash("look:" + a.id), own = PERSONAS[a.id]?.look, role = a.id + " " + (a.role || "");
  const top = pickBy((own && OWN_TOP[own.shirt]) || (own ? OWN_TOP[5] : TOPS), h >>> 3);
  // Trousers are never close to the top, so the two read as two pieces of clothing.
  const far = BOTTOMS.filter((c) => Math.abs(lum(c) - lum(top)) > 0.12);
  const top2 = pickBy(lum(top) > 0.75 ? [0x9db7d1, 0x43474f, top] : [0xf1eee7, 0xd9e2ea, 0xf1eee7, top], h >>> 8);
  let hand = own?.phones || null, face = null;
  if (own) face = own.headphones ? "headphones" : own.glasses ? "glasses" : null;
  else face = [null, "glasses", null, "headphones", null, "glasses"][(h >>> 12) % 6];
  if (!hand && /qa|test|tester|panel/i.test(role)) hand = "phone";
  else if (!hand && /ui|tasar|design/i.test(role)) hand = "tablet";
  if (a.id === "ceo" && !face) face = "glasses";
  const colors = {
    skin: pickBy(SKIN, h), hair: HAIR[own?.hair] ?? pickBy([HAIR.keep, HAIR.black, HAIR.brown, HAIR.keep, HAIR.chestnut, HAIR.blonde, HAIR.brown, HAIR.gray], h >>> 16),
    top, top2, bottom: pickBy(far.length ? far : BOTTOMS, h >>> 5), shoes: pickBy(SHOES, h >>> 11),
    badge: 0xffd60a, strap: lum(top) > 0.5 ? 0x2b2f36 : 0xe4e2dc, frame: 0x17181b, pads: pickBy([0x1c1d20, 0xe6e3dc, 0x3a4d6b], h >>> 19),
  };
  return { colors, face, hand };
}
// The model follows the persona (a woman or a man, and a bun or long hair when the persona has it), else the id.
const personName = (a) => {
  const P = personaOf(a), b = P?.body, shape = PERSONAS[a.id]?.look?.hairShape;
  const want = b === "f" ? (/bun/.test(shape) ? "kisi_kadin_b" : shape === "bob" ? "kisi_kadin_a" : null) : null;
  if (want && M[want]) return want;
  const list = (b ? PEOPLE.filter((n) => n.includes(b === "f" ? "_kadin" : "_erkek")) : PEOPLE).filter((n) => M[n]);
  const from = list.length ? list : PEOPLE.filter((n) => M[n]);
  return from[(hash("kisi:" + a.id) >>> 4) % from.length];
};
const boneMesh = (file) => { const out = []; M[file].scene.traverse((m) => { if (m.isSkinnedMesh) out.push(m); }); return out; };
// Small things that stay on the body: a badge on a thin strap, glasses or headphones, at real size, in the rest pose.
function wearables(meshes, face) {
  const tris = []; // the clothes on the chest, to lay the strap on them
  const eyes = [];
  for (const m of meshes) {
    const p = m.geometry.attributes.position, ix = m.geometry.index;
    if (m.material.name === "eyes") for (let i = 0; i < p.count; i++) eyes.push([Math.abs(p.getX(i)), p.getY(i), p.getZ(i)]);
    if (!/^top/.test(m.material.name)) continue;
    for (let i = 0; i < ix.count; i += 3) { const t = [0, 1, 2].map((k) => { const v = ix.getX(i + k); return [p.getX(v), p.getY(v), p.getZ(v)]; }); if (t.some((q) => q[2] > 0) && t.some((q) => q[1] > 1.05)) tris.push(t); }
  }
  const front = (x, y) => {
    let z = -1;
    for (const [a, b, c] of tris) {
      const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d;
      if (u >= 0 && v >= 0 && u + v <= 1) z = Math.max(z, u * a[2] + v * b[2] + (1 - u - v) * c[2]);
    }
    return z;
  };
  const out = [];
  const add = (part, bone, geo) => { geo.deleteAttribute("uv"); out.push({ part, bone, geo }); };
  const bar = (part, bone, a, b, w, t) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), y = B.clone().sub(A), len = y.length(); y.normalize();
    const x = y.clone().cross(new THREE.Vector3(0, 0, 1)).normalize(), z = x.clone().cross(y);
    add(part, bone, new THREE.BoxGeometry(w, len + w * 0.4, t).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition(A.add(B).multiplyScalar(0.5))));
  };
  const by = 1.165, bw = 0.058, bh = 0.08;
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 9; i++) { const k = i / 9, x = s * (0.066 - 0.056 * k), y = 1.45 - (1.45 - by - bh / 2) * k, z = front(x, y); if (z > 0) pts.push([x, y, z + 0.007]); }
    for (let i = 1; i < pts.length; i++) bar("strap", "torso", pts[i - 1], pts[i], 0.011, 0.003);
  }
  const bz = Math.max(...[-1, 1].flatMap((x) => [-1, 1].map((y) => front((x * bw) / 2, by + (y * bh) / 2))));
  if (bz > 0) add("badge", "torso", new THREE.BoxGeometry(bw, bh, 0.005).translate(0, by, bz + 0.006));
  if (face === "glasses" && eyes.length) {
    const ex = eyes.reduce((s, e) => s + e[0], 0) / eyes.length, ey = eyes.reduce((s, e) => s + e[1], 0) / eyes.length, ez = Math.max(...eyes.map((e) => e[2])) + 0.009, r = 0.0185;
    for (const s of [-1, 1]) { add("frame", "head", new THREE.TorusGeometry(r, 0.0026, 4, 12).scale(1.12, 0.92, 1).translate(s * ex, ey, ez)); bar("frame", "head", [s * (ex + r * 1.1), ey + 0.004, ez - 0.001], [s * 0.086, ey + 0.004, 0.0], 0.005, 0.004); }
    bar("frame", "head", [-(ex - r), ey + 0.004, ez], [ex - r, ey + 0.004, ez], 0.004, 0.003);
  } else if (face === "headphones") {
    add("pads", "head", new THREE.TorusGeometry(0.098, 0.0085, 5, 16, Math.PI).scale(1, 1.32, 1.6).translate(0, 1.612, -0.008));
    for (const s of [-1, 1]) add("pads", "head", new THREE.CylinderGeometry(0.036, 0.036, 0.026, 12).rotateZ(Math.PI / 2).translate(s * 0.098, 1.6, -0.008));
  }
  return out;
}
// The hair of the files is open in the middle of the crown (a ring of about 2 cm): a flat fan over the ring closes it.
function closeCrown(geo) {
  const p = geo.attributes.position; let top = -1;
  for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i));
  const ring = [], seen = new Set();
  for (let i = 0; i < p.count; i++) { const k = p.getX(i).toFixed(4) + p.getZ(i).toFixed(4); if (top - p.getY(i) < 0.0005 && !seen.has(k)) { seen.add(k); ring.push(i); } }
  if (ring.length < 3) return geo;
  const cx = ring.reduce((s, i) => s + p.getX(i), 0) / ring.length, cz = ring.reduce((s, i) => s + p.getZ(i), 0) / ring.length, ang = (i) => Math.atan2(p.getX(i) - cx, p.getZ(i) - cz);
  ring.sort((a, b) => ang(a) - ang(b));
  const fan = []; for (let i = 1; i < ring.length - 1; i++) fan.push(ring[0], ring[i], ring[i + 1]);
  return { attributes: geo.attributes, index: new THREE.BufferAttribute(new Uint16Array([...geo.index.array, ...fan]), 1) };
}
// One geometry per model and wearable: position, normal, bones and, per vertex, which part it is.
const BASE = {};
function personBase(file, face) {
  const key = file + "|" + face;
  if (BASE[key]) return BASE[key];
  const meshes = boneMesh(file), bones = meshes[0].skeleton.bones.map((b) => b.name);
  const list = [...meshes.map((m) => ({ part: m.material.name, geo: m.material.name === "hair" ? closeCrown(m.geometry) : m.geometry })), ...wearables(meshes, face)];
  const n = list.reduce((s, q) => s + q.geo.attributes.position.count, 0), ni = list.reduce((s, q) => s + q.geo.index.count, 0);
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), idx = new Uint16Array(ni), part = new Uint8Array(n);
  let o = 0, io = 0;
  for (const { part: name, geo, bone } of list) {
    const g = geo.attributes, c = g.position.count, pi = Math.max(0, PART.indexOf(name)), bi = bone ? bones.indexOf(bone) : 0;
    for (let i = 0; i < c; i++) {
      const q = o + i;
      part[q] = pi;
      pos[q * 3] = g.position.getX(i); pos[q * 3 + 1] = g.position.getY(i); pos[q * 3 + 2] = g.position.getZ(i);
      nor[q * 4] = Math.round(g.normal.getX(i) * 127); nor[q * 4 + 1] = Math.round(g.normal.getY(i) * 127); nor[q * 4 + 2] = Math.round(g.normal.getZ(i) * 127);
      if (bone) { si[q * 4] = bi; sw[q * 4] = 255; } else for (let k = 0; k < 4; k++) { si[q * 4 + k] = g.skinIndex.getComponent(i, k); sw[q * 4 + k] = Math.round(g.skinWeight.getComponent(i, k) * 255); }
    }
    for (let i = 0; i < geo.index.count; i++) idx[io + i] = geo.index.getX(i) + o;
    o += c; io += geo.index.count;
    if (bone) geo.dispose();
  }
  const fixed = {}; // eyes and lips keep the color of the file
  for (const m of meshes) if (m.material.name === "eyes" || m.material.name === "lip") fixed[m.material.name] = m.material.color;
  return (BASE[key] = {
    part, fixed, index: new THREE.BufferAttribute(idx, 1), small: smallIndex(pos, part, si, idx),
    attrs: { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 4, true), skinIndex: new THREE.BufferAttribute(si, 4), skinWeight: new THREE.BufferAttribute(sw, 4, true) },
  });
}
// A person who is small on the screen is drawn with fewer triangles: points of the same part and bone in one 4.5 cm cell
// (2.2 cm on the face) become one point, and triangles that shrink to a line are left out. Same vertices, other index.
function smallIndex(pos, part, bone, idx) {
  const cells = new Map(), to = new Uint16Array(part.length), out = [];
  for (let i = 0; i < part.length; i++) {
    const c = pos[i * 3 + 1] > 1.5 ? 0.03 : 0.045, k = [part[i], bone[i * 4], ...[0, 1, 2].map((d) => Math.round(pos[i * 3 + d] / c))].join();
    if (!cells.has(k)) cells.set(k, i);
    to[i] = cells.get(k);
  }
  for (let i = 0; i < idx.length; i += 3) {
    const name = PART[part[idx[i]]], a = to[idx[i]], b = to[idx[i + 1]], c = to[idx[i + 2]];
    if (name === "lip" || name === "frame" || name === "eyes" || name === "strap") continue; // under a pixel from far away
    if (a !== b && b !== c && a !== c) out.push(a, b, c);
  }
  return new THREE.BufferAttribute(new Uint16Array(out), 1);
}
// Real screen pixels per meter count, so a sharp screen shows faces earlier. Only people in the picture get the full model.
const FULL_PX = 48;
function stepDetail() {
  const far = !walk.on && ((stage.clientHeight * camera.zoom) / (camera.top - camera.bottom)) * renderer.getPixelRatio() < FULL_PX;
  for (const p of people) {
    if (!p.actor) continue;
    let small = walk.on ? Math.hypot(p.actor.position.x - walk.x, p.actor.position.z - walk.z) > 9 : far;
    if (!small) { VS.center.copy(p.actor.position); small = !VIEW.intersectsSphere(VS); }
    if (p.small !== small) { p.small = small; const B = p.mesh.geometry.userData.base; p.mesh.geometry.setIndex(small ? B.small : B.index); }
  }
}
// The colored geometry of a person is kept while the person is in the office (people are built again when data changes).
const LOOKS = new Map(); // agent id -> { key, geo }
function personGeo(id, file, L) {
  const key = file + "|" + L.face + "|" + Object.values(L.colors).join(","), old = LOOKS.get(id);
  if (old?.key === key) return old.geo;
  if (old) freeGeo(old.geo);
  const B = personBase(file, L.face), geo = new THREE.BufferGeometry(), n = B.part.length, col = new Uint16Array(n * 4).fill(65535);
  const table = PART.map((p) => { const c = B.fixed[p] || new THREE.Color(L.colors[p] ?? 0xffffff); const g = c.r * 0.3 + c.g * 0.6 + c.b * 0.1, k = p === "top" || p === "bottom" ? 0.2 : 0; return [c.r, c.g, c.b].map((v) => Math.round((v + (g - v) * k) * 65535)); }); // clothes a little softer than on paper: the sun makes colors stronger
  for (let i = 0; i < n; i++) { const c = table[B.part[i]]; col[i * 4] = c[0]; col[i * 4 + 1] = c[1]; col[i * 4 + 2] = c[2]; }
  for (const [k, a] of Object.entries(B.attrs)) geo.setAttribute(k, a);
  geo.setAttribute("color", new THREE.BufferAttribute(col, 4, true));
  geo.setIndex(B.index);
  geo.userData.base = B;
  LOOKS.set(id, { key, geo });
  return geo;
}
// Position, normal, bones and index are shared with other people: only this person's colors leave the graphics card.
function freeGeo(geo) {
  for (const k of Object.keys(geo.attributes)) if (k !== "color") geo.deleteAttribute(k);
  geo.index = null;
  geo.dispose();
}
let personMat = null;
const personMaterial = () => (personMat ||= std(0xffffff, { vertexColors: true, roughness: 0.78, side: THREE.DoubleSide }));

// ---------- poses: the clips of the files, fitted to our seats ----------
// The sitting clips put the thighs 0.444 m over the floor. LIFT raises the hips to the real seat (a cushion gives way
// 2 cm); the thighs then slope down and the lower legs stay upright, so the feet stay on the floor. "up" takes the
// upper body of another clip, "arm" turns the arms up (minus) or down, "turn" brings the hands closer together. "armL" and
// "armR" hold one arm still as in another clip: whoever talks close to a table keeps the left hand on it, not in it.
const lift = (seat) => Math.max(0, seat - 0.02 - 0.444);
const LIFT = { chair: lift(0.51), sofa: lift(0.48), stool: lift(0.71) };
const POSE = {
  type: { low: "type", lift: LIFT.chair, arm: -0.05 },
  rest: { low: "sit", lift: LIFT.chair, arm: 0.32, turn: 0.32 },
  chat: { low: "sit-talk", lift: LIFT.chair, arm: -0.05 },
  "table-chat": { low: "sit-talk", armL: "sit", lift: LIFT.chair, arm: -0.09 },
  listen: { low: "sit", lift: LIFT.chair, arm: -0.06 },
  phone: { low: "sit", up: "holding-right", lift: LIFT.chair, item: "phone" },
  tablet: { low: "sit", up: "holding-both", lift: LIFT.chair, turn: 0.1, item: "tablet" },
  sofa: { low: "sit", lift: LIFT.sofa, arm: 0.32, turn: 0.32 },
  "sofa-chat": { low: "sit-talk", lift: LIFT.sofa },
  game: { low: "sit", up: "holding-both", lift: LIFT.sofa, arm: 0.12, turn: 0.2, item: "pad" },
  foosball: { low: "holding-both", arm: 0.42, turn: -0.05, swing: 0.13 },
  stool: { low: "sit", up: "holding-right", lift: LIFT.stool, item: "cup" },
  "stand-phone": { low: "holding-right", item: "phone" },
  "stand-tablet": { low: "holding-both", turn: 0.1, item: "tablet" },
  cup: { low: "holding-right", item: "cup" },
  "walk-cup": { low: "walk", armR: "holding-right", item: "cup" },
};
const TALKING = { idle: "talk", type: "table-chat", rest: "chat", listen: "table-chat", phone: "chat", tablet: "chat", sofa: "sofa-chat", cup: "cup", "stand-phone": "talk", "stand-tablet": "talk" };
const isSeated = (name) => !!POSE[name] && POSE[name].lift !== undefined;
const CLIP = new Map();
function clipOf(name) {
  if (CLIP.has(name)) return CLIP.get(name);
  const file = PEOPLE.find((n) => M[n]), raw = (n) => THREE.AnimationClip.findByName(M[file].animations, n), P = POSE[name] || { low: name };
  const low = raw(P.low), up = P.up ? raw(P.up) : null;
  if (!low) { CLIP.set(name, null); return null; }
  const isLeg = (t) => /^(root|leg|shin)/.test(t.name);
  let tracks = up ? [...low.tracks.filter(isLeg), ...up.tracks.filter((t) => !isLeg(t))] : low.tracks.slice();
  for (const [from, arm] of [[P.armR, /^(arm|forearm)-right/], [P.armL, /^(arm|forearm)-left/]]) {
    if (from) tracks = [...tracks.filter((t) => !arm.test(t.name)), ...raw(from).tracks.filter((t) => arm.test(t.name)).map((t) => new t.constructor(t.name, [0], t.values.slice(0, t.getValueSize())))];
  }
  tracks = tracks.map((t) => t.clone());
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), k = new THREE.Quaternion();
  const turnTrack = (t, fn) => { for (let i = 0; i < t.values.length; i += 4) { q.fromArray(t.values, i); fn(q, i); q.toArray(t.values, i); } };
  if (P.lift) {
    const a = Math.asin((0.078 + P.lift) / 0.41) - Math.asin(0.078 / 0.41); // hip to knee is 0.41 m
    for (const t of tracks) if (t.name === "root.position") for (let i = 1; i < t.values.length; i += 3) t.values[i] += P.lift;
    for (const side of ["left", "right"]) {
      const leg = tracks.find((t) => t.name === `leg-${side}.quaternion`), shin = tracks.find((t) => t.name === `shin-${side}.quaternion`);
      if (!leg || !shin) continue;
      const before = new THREE.Quaternion().fromArray(leg.values, 0);
      k.setFromAxisAngle(X, a);
      turnTrack(leg, (v) => v.premultiply(k));
      const after = new THREE.Quaternion().fromArray(leg.values, 0).invert().multiply(before);
      turnTrack(shin, (v) => v.premultiply(after));
    }
  }
  if (P.arm || P.turn) for (const t of tracks) {
    if (!/^arm-/.test(t.name)) continue;
    k.setFromAxisAngle(X, P.arm || 0).premultiply(new THREE.Quaternion().setFromAxisAngle(Y, (P.turn || 0) * (/left/.test(t.name) ? -1 : 1)));
    turnTrack(t, (v) => v.premultiply(k));
  }
  // Hands on the foosball rods: both arms push and pull, not together.
  if (P.swing) tracks = tracks.map((t) => {
    if (!/^arm-/.test(t.name)) return t;
    const times = Array.from({ length: 25 }, (_, i) => (i * low.duration) / 24), ph = /left/.test(t.name) ? 2 : 0;
    return new t.constructor(t.name, times, times.flatMap((_, i) => { const w = (i / 24) * Math.PI * 2; return k.setFromAxisAngle(X, P.swing * (0.6 * Math.sin(w * 3 + ph) + 0.4 * Math.sin(w * 5 + ph * 2))).multiply(q.fromArray(t.values, 0)).toArray(); }));
  });
  const clip = new THREE.AnimationClip(name, low.duration, tracks);
  CLIP.set(name, clip);
  return clip;
}
// Things in the hand: where they sit on the right forearm is worked out once from the holding clips.
const HAND = {};
function handThing(kind) {
  if (HAND[kind]) return HAND[kind];
  const poseName = { tablet: "tablet", pad: "game" }[kind] || "stand-phone";
  const file = PEOPLE.find((n) => M[n]), body = cloneSkinned(M[file].scene), mx = new THREE.AnimationMixer(body);
  mx.clipAction(clipOf(poseName)).play(); mx.update(0); body.updateMatrixWorld(true);
  const palm = (side) => {
    const c = new THREE.Vector3(), v = new THREE.Vector3(); let n = 0;
    body.traverse((m) => {
      if (!m.isSkinnedMesh || m.material.name !== "skin" || !/body/.test(m.parent.name + m.name)) return;
      const b = m.skeleton.bones.findIndex((x) => x.name === "forearm-" + side), g = m.geometry.attributes;
      for (let i = 0; i < g.position.count; i++) if (g.skinIndex.getX(i) === b && g.skinWeight.getX(i) > 0.5) { m.getVertexPosition(i, v); c.add(v.applyMatrix4(m.matrixWorld)); n++; }
    });
    return n ? c.multiplyScalar(1 / n) : null;
  };
  const R = palm("right") || new THREE.Vector3(-0.2, 1.19, 0.4), L = palm("left") || new THREE.Vector3(0.2, 1.19, 0.4), at = new THREE.Vector3();
  let parts, n = new THREE.Vector3(0, 0, 1); // n: where the front of the thing looks, in the person's space
  if (kind === "cup") { at.copy(R).add(new THREE.Vector3(0.042, 0.02, 0.03)); parts = [[0.076, 0.095, 0.076, 0xf4f1ea, 0, 0, 0, 0, 0, UNIT.cyl], [0.066, 0.004, 0.066, 0x3a2414, 0, 0.047, 0, 0, 0, UNIT.cyl]]; }
  else if (kind === "phone") { at.copy(R).add(new THREE.Vector3(0.022, 0.05, 0.035)); n.set(0, 0.55, -0.83); parts = [[0.074, 0.152, 0.009, 0x15161a, 0, 0, 0], [0.066, 0.14, 0.002, 0x9fc4e6, 0, 0, 0.0055]]; }
  else if (kind === "tablet") { at.copy(R).add(L).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.035, 0.03)); n.set(0, 0.7, -0.71); parts = [[0.285, 0.2, 0.009, 0x2a2c31, 0, 0, 0], [0.265, 0.18, 0.002, 0xe9eef4, 0, 0, 0.0055], [0.1, 0.12, 0.002, 0xf0c9a8, -0.06, 0, 0.0065], [0.1, 0.05, 0.002, 0x9fc4e6, 0.06, 0.035, 0.0065]]; }
  else { at.copy(R).add(L).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.01, 0.03)); n.set(0, 0.8, -0.6); parts = [[Math.max(0.15, L.x - R.x - 0.05), 0.075, 0.03, 0x24262c, 0, 0, 0], [0.05, 0.03, 0.004, 0x9fc4e6, 0, 0.005, 0.016]]; }
  n.normalize();
  const x = new THREE.Vector3(kind === "cup" ? 1 : -1, 0, 0), y = n.clone().cross(x).normalize();
  const m = new THREE.Matrix4().makeBasis(x, y, n).setPosition(at).premultiply(body.getObjectByName("forearm-right").matrixWorld.clone().invert());
  mx.uncacheRoot(body);
  return (HAND[kind] = { geo: kitGeo(parts), m });
}
function holdThing(p, kind) {
  if ((p.thing?.kind || null) === (kind || null)) return;
  if (p.thing) { p.thing.mesh.removeFromParent(); p.thing = null; }
  if (!kind) return;
  const T = handThing(kind), mesh = new THREE.Mesh(T.geo, FURN.flat);
  mesh.matrixAutoUpdate = false; mesh.matrix.copy(T.m); mesh.castShadow = !SIMPLE;
  p.body.getObjectByName("forearm-right")?.add(mesh);
  p.thing = { kind, mesh };
}

// ---------- a person that moves ----------
// setPose() only says what the person should do; stepPerson() blends to it in 0.25 s, turns the person smoothly and
// glides over the last centimeters (from the aisle onto the chair), so nothing jumps.
// The bones go to the screen before every picture, not only when three.js redraws the shadows: with a skipped shadow
// pass it leaves the skeletons one picture behind, and the body trails what the hand holds.
function syncBones() {
  scene.updateMatrixWorld();
  for (const p of people) if (p.actor) p.mesh.skeleton.update();
  if (current) current.made.mesh.skeleton.update();
}
const FADE = 0.25, STRIDE = 2.15; // STRIDE: meters per second at which the walk clip's feet do not slide
const BODY_SPHERE = new THREE.Sphere(new THREE.Vector3(0, 0.88, 0), 1.2);
function makeActor(agent) {
  const file = personName(agent);
  if (!file) return null;
  const L = look(agent), body = cloneSkinned(M[file].scene), all = [];
  body.traverse((m) => { if (m.isSkinnedMesh) all.push(m); });
  const mesh = all[0];
  for (const m of all.slice(1)) m.removeFromParent();
  mesh.geometry = personGeo(agent.id, file, L); mesh.material = personMaterial();
  mesh.castShadow = mesh.receiveShadow = !SIMPLE;
  mesh.boundingSphere = BODY_SPHERE.clone();
  const p = { actor: new THREE.Group(), body, mesh, mx: new THREE.AnimationMixer(body), acts: new Map(), cur: null, pose: "idle", pace: 1, talk: 0, thing: null, hand: L.hand, acc: 0, yaw: 0, at: new THREE.Vector3(), glide: null, file, seed: (hash("adim:" + agent.id) % 1000) / 1000, moved: true };
  // The bone matrices are worked out only when this person moved (three.js would do it for everybody, every frame).
  const sk = mesh.skeleton, update = sk.update.bind(sk);
  sk.update = () => { if (p.moved) { p.moved = false; update(); } };
  p.actor.add(body);
  return p;
}
function dropActor(p) {
  p.mx.stopAllAction(); p.mx.uncacheRoot(p.body);
  p.actor.removeFromParent(); p.mesh.skeleton.dispose();
}
function setPose(p, name, pace = 1) {
  if (!clipOf(name)) name = "idle";
  p.pose = name; p.pace = pace; p.acc = 0;
  holdThing(p, POSE[name]?.item || null);
}
function setAt(p, x, z, glide = false) {
  if (glide && !reduce) { const dx = p.actor.position.x - x, dz = p.actor.position.z - z; const d = Math.hypot(dx, dz); p.glide = d < 1.6 ? { x: dx, z: dz, k: 1, s: Math.max(0.3, d * 0.6) } : null; } else if (glide) p.glide = null;
  p.at.set(x, 0, z);
}
function setYaw(p, a, now = false) { p.yaw = a; if (now || reduce) { p.actor.rotation.y = a; p.moved = true; } }
function blend(p, dt) {
  const want = p.talk > 0 ? TALKING[p.pose] || p.pose : p.pose;
  if (want !== p.cur) {
    let rec = p.acts.get(want);
    if (!rec) { const ac = p.mx.clipAction(clipOf(want)); rec = { ac, w: 0 }; p.acts.set(want, rec); }
    if (rec.w === 0) { rec.ac.reset(); if (want === "pick-up") { rec.ac.setLoop(THREE.LoopOnce); rec.ac.clampWhenFinished = true; } else rec.ac.time = p.seed * rec.ac.getClip().duration; rec.ac.play(); }
    if (!p.cur || reduce) for (const r of p.acts.values()) r.w = r === rec ? 1 : 0;
    p.cur = want;
  }
  let sum = 0;
  for (const [k, r] of p.acts) { if (k === p.cur) r.w = Math.min(1, r.w + dt / FADE); else if (r.w > 0) r.w = Math.max(0, r.w - dt / FADE); sum += r.w; }
  for (const [k, r] of p.acts) {
    if (r.w > 0) { r.ac.setEffectiveWeight(r.w / sum); r.ac.setEffectiveTimeScale(k === "walk" || k === "walk-cup" || k === "pick-up" ? p.pace : p.pace * (0.88 + p.seed * 0.24)); } else if (r.ac.isRunning() || r.ac.enabled) r.ac.stop();
  }
  p.mx.update(dt);
  p.moved = true;
}
const fading = (p) => p.cur !== (p.talk > 0 ? TALKING[p.pose] || p.pose : p.pose) || (p.acts.get(p.cur)?.w ?? 0) < 1;
// How often a person's clip moves on: everybody who walks or changes pose every frame, the rest by size on the screen.
function pace(p) {
  if (p.walking || fading(p)) return 0;
  const busy = p.talk > 0 || p.pose === "type" || !isSeated(p.pose);
  let px;
  if (walk.on) px = stage.clientHeight / (1.2 * Math.max(0.5, Math.hypot(p.actor.position.x - walk.x, p.actor.position.z - walk.z)));
  else px = (stage.clientHeight * camera.zoom) / (camera.top - camera.bottom);
  if ((SIMPLE || p.agent?.status === "stale") && !busy) return Infinity; // on a phone, or with old information, a person who only sits stays still
  const hz = (busy ? 0.32 : 0.16) * px * (SIMPLE ? 0.5 : 1);
  return 1 / Math.min(SIMPLE ? 15 : 60, Math.max(busy ? 9 : 5, hz));
}
const VIEW = new THREE.Frustum(), VM = new THREE.Matrix4(), VS = new THREE.Sphere(new THREE.Vector3(), 1.5);
const lookAtView = () => VIEW.setFromProjectionMatrix(VM.multiplyMatrices(activeCam.projectionMatrix, activeCam.matrixWorldInverse));
function stepPerson(p, dt) {
  if (p.talk > 0) p.talk -= dt;
  const a = p.actor, r = a.rotation.y;
  let turn = ((p.yaw - r + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  if (Math.abs(turn) > 0.002) { a.rotation.y = r + turn * Math.min(1, dt * 10); p.moved = true; } else if (turn) { a.rotation.y = p.yaw; p.moved = true; }
  let gx = 0, gz = 0;
  if (p.glide) { p.glide.k = Math.max(0, p.glide.k - dt / p.glide.s); const k = p.glide.k * p.glide.k * (3 - 2 * p.glide.k); gx = p.glide.x * k; gz = p.glide.z * k; if (!p.glide.k) p.glide = null; }
  if (Math.abs(a.position.x - p.at.x - gx) > 1e-5 || Math.abs(a.position.z - p.at.z - gz) > 1e-5) { a.position.set(p.at.x + gx, 0, p.at.z + gz); p.moved = true; }
  if (p.chair && p.moved) rollChair(p.chair, a.position.x, a.position.z, a.rotation.y);
  p.acc += dt;
  if (p.acc < pace(p)) return;
  // Outside the picture nothing has to move; the clip catches up when the person comes into view.
  if (!fading(p)) { VS.center.copy(a.position); if (!VIEW.intersectsSphere(VS)) return; }
  blend(p, Math.min(p.acc, 0.25)); p.acc = 0;
}
// In place and in the pose at once, without a walk or a blend (page open, a new house, reduced motion).
function atOnce(p) {
  p.glide = null; p.cur = null;
  p.actor.position.copy(p.at); p.actor.rotation.y = p.yaw;
  if (p.chair) rollChair(p.chair, p.at.x, p.at.z, p.yaw);
  blend(p, 0);
}
// The office chair goes with the person: under them while they sit, pushed in when they are away.
function rollChair(chair, x, z, yaw) {
  if (!chair?.set) return;
  chair.x = x + Math.sin(yaw) * CHAIR_IN; chair.rotY = yaw - Math.PI;
  chair.set(z + Math.cos(yaw) * CHAIR_IN);
}
function leaveChair(p) { p.chair = null; tuckChair(p.slot); }
function tuckChair(s) { if (s?.chair?.set) { s.chair.x = s.x; s.chair.rotY = 0; s.chair.set(s.z + 0.5); } }

// ---------- life: idle people take breaks, chat and play (founder 2026-11-17) ----------
// A person whose status is idle sits back at the desk and now and then walks out: to the coffee bar, a sofa, the
// foosball table or the console, or to a colleague's desk for a short chat. Working people type, waiting people stand
// with a "!", blocked ones have a red light, offline desks are empty with the screen off. Only a few people are out
// at once (8 on a big screen, 3 on a phone, none with reduced motion), so the page stays smooth.
const CHAT = [
  ["Kahve içtin mi?", "Az önce, sağ ol!"], ["Build geçti mi?", "Yeşil, sorun yok."], ["Yeni ikona baktın mı?", "Çok iyi olmuş!"],
  ["Testler nasıl?", "Hepsi geçti."], ["Öğlen ne yiyoruz?", "Pizza?"], ["CEO evet dedi mi?", "Bekliyoruz."],
  ["Bir bakar mısın?", "Hemen geliyorum."], ["Notlar hazır mı?", "Yarına hazır."], ["Hata çıktı mı?", "Bir tane, çözdüm."],
  ["Bu hafta video var mı?", "İki tane, pazar."], ["Harika iş!", "Teşekkürler!"], ["Toplantı kaçta?", "Saat üçte."],
];
const SAY = { coffee: ["Kahve molası", "Bir kahve daha"], stool: ["Kahve iyi geldi", "Kısa bir mola"], water: ["Su içiyorum"], sofa: ["Biraz dinleniyorum", "Mola"], foosball: ["Gol!", "Rövanş!", "Bir tane daha"], console: ["Son bölüm", "Bunu geçeceğim"] };
const DOING = { coffee: "Kahve makinesinde", stool: "Mutfakta kahvesini içiyor", water: "Su sebilinde", sofa: "Kanepede dinleniyor", foosball: "Langırt oynuyor", console: "Oyun köşesinde", chat: "Sohbet ediyor" };
const SPEED = 1.5; // meters per second, a calm walk (the clip runs at the matching speed)
const HURRY = 1.6; // people hurry to the meeting room
const STAND_X = 1.15; // someone standing beside a desk: clear of the desk and of the next one
const outMax = () => (reduce ? 0 : stage.clientWidth < 600 ? 3 : 8);
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
const outCount = () => people.filter((p) => p.life && p.life.state !== "desk" && p.life.state !== "host" && !atTable(p)).length; // the meeting is no break
function pathTo(s, target) {
  // Villa 2: the way through the doors comes from the walk grid (A*), from the chair to the target.
  const [ex, ez] = target.slot ? target.end || [target.slot.x + STAND_X, target.slot.z + 0.6] : [target.x, target.z];
  const way = target.via ? [...navPath(s.x, s.z + DESK_Z.rest, ...target.via), [ex, ez]] : navPath(s.x, s.z + DESK_Z.rest, ex, ez);
  return way.map(([x, z]) => new THREE.Vector3(x, 0, z));
}
function lens(path) { const segs = []; let len = 0; for (let i = 1; i < path.length; i++) { const l = path[i].distanceTo(path[i - 1]); segs.push(l); len += l; } return { segs, len }; }
// The place of a person at the desk, by status; someone who waits for the owner stands beside it.
function home(p, now = false) {
  const s = p.slot, a = p.agent;
  p.walking = false; p.meeting = null;
  if (a.status === "waiting_owner") {
    leaveChair(p);
    setAt(p, s.x + STAND_X, s.z + 0.2, !now); setYaw(p, -0.6, now);
    setPose(p, p.hand ? "stand-" + p.hand : "idle");
  } else {
    p.chair = s.chair;
    setAt(p, s.x - 0.02, s.z + (a.status === "working" ? DESK_Z.work : DESK_Z.rest), !now); setYaw(p, Math.PI, now);
    setPose(p, a.status === "working" ? "type" : a.status === "idle" && p.hand ? p.hand : "rest");
  }
  if (now) atOnce(p);
  p.life = a.status === "idle" ? { state: "desk", t: 8 + Math.random() * 35 } : null;
}
function startOuting(p, budget = 1) {
  // Real office_messages replace the made up desk meetings (founder 2026-12-08); with no messages the old talks stay.
  if (!messages.length && Math.random() < 0.55 && startMeeting(p, budget)) return;
  const options = [];
  const free = (k) => SPOTS.filter((x) => x.kind === k && !x.used);
  for (const k of ["coffee", "coffee", "stool", "water", "sofa", "sofa", "foosball", "console"]) if (free(k).length) options.push(k);
  const hosts = people.filter((q) => q !== p && q.life && q.life.state === "desk" && q.actor && !q.walking);
  if (hosts.length) options.push("chat", "chat", "chat");
  if (!options.length) return;
  const kind = pickOne(options);
  let target;
  if (kind === "chat") {
    const near = hosts.filter((q) => q.slot.room === p.slot.room || q.slot.room.row === p.slot.room.row);
    const host = pickOne(near.length && Math.random() < 0.7 ? near : hosts);
    target = { slot: host.slot, host };
    host.life.state = "host";
  } else {
    // A game wants a partner, so prefer the spot next to someone already playing.
    const list = free(kind);
    target = list.find((x) => x.pair && SPOTS.some((y) => y.pair === x.pair && y.used)) || pickOne(list);
    target.used = p.agent.id;
  }
  goTo(p, target, kind);
}
function goTo(p, target, kind) {
  const path = pathTo(p.slot, target);
  p.life = { ...p.life, state: "go", kind, target, path, ...lens(path), d: 0, t: 0 };
  if (kind === "meeting") p.meeting = target.meeting;
  leaveChair(p);
  setAt(p, path[0].x, path[0].z, true);
  setPose(p, "walk", walkSpeed(p) / STRIDE);
  p.walking = true;
}
const walkSpeed = (p) => SPEED * (p.life?.kind === "mtg" ? HURRY : 1);
function pointOn(L, d) {
  let rest = d;
  for (let i = 0; i < L.segs.length; i++) {
    if (rest <= L.segs[i] || i === L.segs.length - 1) {
      const k = L.segs[i] ? Math.min(1, rest / L.segs[i]) : 1;
      return { p: L.path[i].clone().lerp(L.path[i + 1], k), dir: L.path[i + 1].clone().sub(L.path[i]) };
    }
    rest -= L.segs[i];
  }
  return { p: L.path.at(-1).clone(), dir: new THREE.Vector3(0, 0, 1) };
}
const FORWARD = { sofa: 0.04, console: 0.04, stool: -0.03, foosball: -0.24 }; // where on the seat the hips go, along the look direction
function arrive(p) {
  const L = p.life, t = L.target;
  L.state = "do"; L.t = 0;
  p.walking = false;
  if (L.kind === "mtg") {
    setAt(p, t.x, t.z, true);
    setYaw(p, t.rot); // face the table
    setPose(p, "listen"); // on a chair of the meeting table
    L.dur = Infinity; // the meeting room ends it
    L.lines = [];
  } else if (L.kind === "meeting") {
    setYaw(p, t.rot); // face the colleague at the desk
    setPose(p, "idle");
    L.dur = Infinity; // the meeting ends it
    L.lines = [];
  } else if (L.kind === "chat") {
    setYaw(p, -Math.PI / 2); // face the colleague
    setPose(p, "idle");
    L.dur = 7 + Math.random() * 3;
    const lines = pickOne(CHAT);
    L.lines = [[p, lines[0], 0.3], [t.host, lines[1], 2.6], [p, pickOne(["Tamam!", "Süper.", "Görüşürüz."]), 5]];
    if (t.host.actor) setYaw(t.host, Math.PI - 0.5); // the colleague turns a little, with the chair
  } else {
    const f = FORWARD[t.kind] || 0;
    setAt(p, t.x + Math.sin(t.rot) * f, t.z + Math.cos(t.rot) * f, true);
    setYaw(p, t.rot);
    if (t.kind === "sofa") { setPose(p, "sofa"); L.dur = 12 + Math.random() * 10; }
    else if (t.kind === "console") { setPose(p, "game"); L.dur = 12 + Math.random() * 8; }
    else if (t.kind === "stool") { setPose(p, "stool"); L.dur = 12 + Math.random() * 10; }
    else if (t.kind === "foosball") { setPose(p, "foosball", 1.2); L.dur = 10 + Math.random() * 8; }
    else { setPose(p, "interact-right", 0.9); L.dur = 6 + Math.random() * 3; L.cupAt = 1.8; }
    L.lines = Math.random() < 0.6 ? [[p, pickOne(SAY[t.kind] || ["Mola"]), 1 + Math.random() * 2]] : [];
  }
}
function leave(p) {
  const L = p.life;
  // Someone who turns around on the way goes back only the part already walked.
  if (L.state === "go") { const { p: at } = pointOn(L, Math.min(L.d, L.len)); let rest = L.d, k = 0; while (k < L.segs.length && rest > L.segs[k]) rest -= L.segs[k++]; L.path = [...L.path.slice(0, k + 1), at]; }
  if (L.kind === "meeting") p.meeting = null;
  else if (L.kind === "chat") { const host = L.target.host; if (host.life?.state === "host") home(host); }
  else L.target.used = null;
  L.path = [...L.path].reverse();
  Object.assign(L, lens(L.path), { state: "back", d: 0, lines: [] });
  setAt(p, L.path[0].x, L.path[0].z, true);
  setPose(p, L.kind === "coffee" ? "walk-cup" : "walk", walkSpeed(p) / STRIDE);
  p.walking = true;
}
const sayEls = new Set();
function say(p, text) {
  if (!p.actor || !tagsEl) return;
  const e = el("div", { class: "of-say" }, text);
  tagsEl.append(e);
  const rec = { e, p, until: performance.now() + 2300 };
  p.talk = 2.2; // the hands talk too
  sayEls.add(rec);
}
const sayHead = new THREE.Vector3();
function placeSay() {
  const now = performance.now();
  for (const r of sayEls) {
    if (now > r.until || !r.p.actor) { r.e.remove(); sayEls.delete(r); continue; }
    sayHead.set(r.p.actor.position.x, headY(r.p) + 0.06, r.p.actor.position.z);
    place(r.e, sayHead);
    if (!seen(sayHead)) r.e.style.display = "none";
  }
}
function stepLife(dt) {
  if (reduce || !peopleGroup) return;
  let out = outCount();
  for (const p of people) {
    const L = p.life;
    if (!L || !p.actor) continue;
    if (L.state === "desk") {
      L.t -= dt;
      if (L.t <= 0) { L.t = 6 + Math.random() * 20; if (out < outMax() && current?.fromRec !== p) { startOuting(p, outMax() - out); out = outCount(); } }
      continue;
    }
    if (L.state === "host") continue;
    if (L.state === "go" || L.state === "back") {
      L.d += walkSpeed(p) * dt;
      const { p: at, dir } = pointOn(L, Math.min(L.d, L.len));
      setAt(p, at.x, at.z, false);
      if (dir.lengthSq() > 1e-6) setYaw(p, Math.atan2(dir.x, dir.z));
      if (L.d >= L.len) { if (L.state === "go") arrive(p); else if (L.kind === "mtg") backFromMtg(p); else home(p); }
      continue;
    }
    // Doing the activity.
    L.t += dt;
    if (L.cupAt && L.t > L.cupAt) { L.cupAt = 0; setPose(p, "cup"); }
    for (const line of L.lines) if (!line.done && L.t >= line[2]) { line.done = true; say(line[0], line[1]); }
    if (L.t >= L.dur) leave(p);
  }
  stepMeetings(dt);
  if (stage) stage.dataset.out = String(outCount());
}
function doingText(p) {
  const a = p?.agent;
  if (!a) return "-";
  if (MTG.ids.includes(a.id)) return "Toplantıda, masası boş" + ({ waiting_owner: "; senden evet bekliyor", blocked: "; takıldı, yardım bekliyor", offline: "; oturum şimdi kapalı" }[a.status] || "");
  if (a.status === "offline") return "Masası boş, oturum kapalı";
  if (a.status === "stale") return a.unproven ? "Kendi mesajı yok, ne yaptığı bilinmiyor" : "Bilgi eski, ne yaptığı bilinmiyor";
  if (a.status === "working") return "Masasında çalışıyor";
  if (a.status === "waiting_owner") return "Masasının yanında, senden evet bekliyor";
  if (a.status === "blocked") return "Takıldı, yardım bekliyor";
  const L = p.life;
  if (!L || L.state === "desk") return "Masasında, boşta";
  if (p.meeting) return `Toplantıda: ${p.meeting.topic.text}`;
  if (L.state === "host") return "Masasında sohbet ediyor";
  if (L.state === "back") return "Masasına dönüyor";
  return DOING[L.kind] || "Molada";
}


// ---------- personas and work talk (founder 2026-11-17) ----------
// Every session has a lasting persona (public/office/personas.json: name, short bio, way of talking, expertise, likes
// and dislikes). Now and then two to four people gather at one desk and talk about REAL work from the board: a task
// card (title and stage), a session's last action or a mail label. The lines come from rule based templates in the
// browser (no model call, no cost). Only those board titles go into the bubbles; anything that looks like a key, a
// link, an email address or a long number is dropped and the talk says "bu iş" instead.
let PERSONAS = {};
const PERSONA_URL = "/office/personas.json";
const KIND_RE = [
  ["security", /güvenlik|security/i], ["lead", /lider|lead|architect|ceo|mimar/i], ["qa", /\bqa\b|test elemanı|kontrol/i],
  ["tester", /test(çi| oyuncu| kullanıcı)|tester|oyuncu/i], ["design", /tasar|ui\b|design/i], ["store", /mağaza|store|aso|app store|google play|seo/i],
  ["data", /analist|analiz|veri|data/i], ["social", /reklam|sosyal|shorts|içerik|yazar/i], ["pm", /owner|analyst|asistan|panel/i], ["dev", /./],
];
const NAMES_F = ["Aylin", "Beren", "Dilara", "Esra", "Hande", "Jale", "Leyla", "Nil", "Özge", "Tuğçe"];
const NAMES_M = ["Alp", "Cenk", "Doruk", "Erdem", "Fırat", "Halil", "İlker", "Kutay", "Levent", "Sinan"];
function personaOf(a) {
  if (!a) return null;
  if (PERSONAS[a.id]) return PERSONAS[a.id];
  const h = hash("persona:" + a.id), f = h % 2 === 0;
  const kind = KIND_RE.find(([, re]) => re.test(shortName(a.role)))[0];
  return (PERSONAS[a.id] = { name: (f ? NAMES_F : NAMES_M)[(h >>> 3) % 10], body: f ? "f" : "m", kind, style: "", bio: shortName(a.role), expertise: "", likes: "", dislikes: "", made: true });
}
const kindOf = (a) => personaOf(a)?.kind || "dev";
const SECRET_RE = /@|https?:\/\/|\b(key|token|secret|şifre|parola|password|apikey|api[_ -]key)\b|[A-Za-z0-9_-]{28,}|\d{7,}/i;
function cleanTopic(s) {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  if (!t || SECRET_RE.test(t) || /^hazır, iş gelince/i.test(t)) return "";
  return t.length > 48 ? t.slice(0, 46).trimEnd() + "…" : t;
}
function topicsNow() {
  const out = [];
  for (const t of tasks || []) {
    const text = cleanTopic(t.title);
    if (text && t.status !== "done") out.push({ text, stage: cleanTopic(t.stage), status: t.status, owner: t.assignee_id, src: "task" });
  }
  for (const a of agents) {
    const text = cleanTopic(a.last_action);
    if (text && a.status !== "offline" && a.status !== "stale") out.push({ text, status: a.status === "working" ? "doing" : a.status, owner: a.id, src: "action" });
  }
  for (const m of mail) { const text = cleanTopic(m.label); if (text) out.push({ text, owner: m.to_id, from: m.from_id, src: "mail" }); }
  return out;
}
// Lines per kind: the host opens, people answer in their own way (they may disagree), a lead closes with a decision.
const OPEN = {
  lead: (T) => `“${T}”: kısaca durum alalım.`, dev: (T) => `“${T}” üzerindeyim, bugün bitirmek istiyorum.`, qa: (T) => `“${T}” için test listesini çıkardım.`,
  tester: (T) => `“${T}”: oyuncu olarak denedim, konuşalım.`, design: (T) => `“${T}” için ekranlara bakmamız lazım.`, store: (T) => `“${T}” metinleri de etkiliyor.`,
  data: (T) => `“${T}”: rakamları getirdim.`, security: (T) => `“${T}” öncesi bir güvenlik turu atalım.`, pm: (T) => `“${T}”: sahibi ve tarihi netleştirelim.`,
  social: (T) => `“${T}”: bunu paylaşımlara da taşıyalım mı?`,
};
const SAYK = {
  qa: [(t) => (t.stage ? `${t.stage} tamam ama telefonda bir tur daha deneyelim.` : "Kapatmadan önce bir tur daha test edelim."), () => "Açık hata kaydı var mı? Onu kapatmadan çıkmayalım."],
  dev: [() => "Bence yeterli, yarın çıkarabiliriz.", () => "Kod hazır, sadece derleme kaldı.", (t) => (t.stage ? `Şu an ${t.stage}, akşama biter.` : "Bugün bitiririm.")],
  security: [() => "Bu iş kullanıcı verisine dokunuyor mu?", () => "Anahtarlar kodda değil, değil mi? Bir bakayım."],
  store: [() => "Metinlere de yansıtmalıyız.", () => "Karakter sınırını aşmasın, sayarak yazalım.", () => "Kurallara uyuyor mu, kontrol edeyim."],
  design: [() => "Ekranlar değişiyorsa bir taslak çizeyim.", () => "Bunu daha sade gösterebiliriz."],
  data: [() => "Rakamlar bunu destekliyor.", () => "Önce son haftanın verisine bakalım."],
  tester: [() => "Oyuncu gözüyle bu kısım biraz karışık.", () => "Ben denedim, akış güzel."],
  pm: [() => "Sahibi ve tarihi panoya yazıyorum.", () => "Notu alıyorum, yarın hatırlatırım."],
  social: [() => "Bunu kısa bir videoyla anlatabiliriz.", () => "Haftalık postlara ekleyelim."],
  lead: [() => "Riskleri yazalım, sonra karar verelim."],
};
const STATUS_LINE = { blocked: "Takıldık, kim yardım edebilir?", waiting_owner: "Sahibin evetini bekliyoruz, o gelince başlarız." };
function talkLines(topic, host, members) {
  const T = topic.text;
  const head = [[host, (OPEN[kindOf(host.agent)] || OPEN.dev)(T)]];
  if (STATUS_LINE[topic.status]) head.push([members[0], STATUS_LINE[topic.status]]);
  const answers = members.map((m) => [m, pickOne(SAYK[kindOf(m.agent)] || SAYK.dev)(topic)]);
  // A short disagreement between a careful voice and a quick one, when both are in the room.
  const careful = members.find((m) => ["qa", "security"].includes(kindOf(m.agent)));
  const quick = [host, ...members].find((m) => kindOf(m.agent) === "dev" && m !== careful);
  let argue = careful && quick ? [[quick, "Bir gün daha beklersek takvim kayar ama."], [careful, "Kayarsa kaysın, hatalı çıkmasın."]] : [];
  const lead = [host, ...members].find((m) => kindOf(m.agent) === "lead");
  const close = [lead ? [lead, pickOne(["Karar: önce son test, sonra yayın.", "Tamam, karar: yarın sabah son kontrol, sonra devam.", "Anlaştık. Notları panoya yazalım."])]
    : [host, "Tamam, ona göre ilerliyorum. Teşekkürler!"]];
  // At most 6 bubbles; the decision is always the last one.
  if (head.length + 1 + argue.length + close.length > 6) argue = [];
  return [...head, ...answers.slice(0, Math.max(1, 6 - head.length - argue.length - close.length)), ...argue, ...close];
}
let meetings = [];
const SEATS = [[STAND_X, 0.6, -Math.PI / 2], [-STAND_X, 0.6, Math.PI / 2], [0.55, 1.6, Math.PI], [-0.55, 1.6, Math.PI]];
function startMeeting(p, budget) {
  const present = (q) => q.actor && !q.walking && !q.meeting && (!q.life || q.life.state === "desk") && q.agent.status !== "waiting_owner" && q.agent.status !== "stale";
  const byId = new Map(people.map((q) => [q.agent.id, q]));
  const all = topicsNow().filter((t) => byId.get(t.owner) && byId.get(t.owner) !== p && present(byId.get(t.owner)));
  if (!all.length) return false;
  // Prefer work from the person's own department.
  const mine = all.filter((t) => deptOf(t.owner) === deptOf(p.agent.id));
  const topic = pickOne(mine.length && Math.random() < 0.75 ? mine : all);
  const host = byId.get(topic.owner);
  const free = people.filter((q) => q !== p && q !== host && q.life && present(q));
  const rank = (q) => (deptOf(q.agent.id) === deptOf(host.agent.id) ? 0 : 2) + (["qa", "security", "lead", "store"].includes(kindOf(q.agent)) ? 0 : 1) + Math.random();
  const fromMail = topic.from && byId.get(topic.from) && free.includes(byId.get(topic.from)) ? [byId.get(topic.from)] : [];
  const extra = [...fromMail, ...free.filter((q) => !fromMail.includes(q)).sort((x, y) => rank(x) - rank(y))].slice(0, Math.max(0, Math.min(2, budget - 1, Math.floor(Math.random() * 3))));
  const members = [p, ...extra];
  const mt = { topic, host, members, t: 0, started: false, lines: talkLines(topic, host, members), at: Date.now() };
  members.forEach((m, i) => {
    const [dx, dz, rot] = SEATS[i];
    goTo(m, { slot: host.slot, end: [host.slot.x + dx, host.slot.z + dz], rot, meeting: mt }, "meeting");
  });
  host.meeting = mt;
  if (host.life) host.life.state = "host";
  meetings.push(mt);
  return true;
}
function endTalk(mt, gone = null) {
  for (const m of mt.members) if (m !== gone && (m.life?.state === "do" || m.life?.state === "go")) leave(m);
  mt.host.meeting = null;
  if (mt.host !== gone) { if (mt.host.life?.state === "host") home(mt.host); else if (mt.host.actor && !mt.host.life && mt.host.agent.status !== "waiting_owner") setYaw(mt.host, Math.PI); }
  meetings = meetings.filter((x) => x !== mt);
}
function stepMeetings(dt) {
  for (const mt of [...meetings]) {
    mt.t += dt;
    const here = mt.members.every((m) => m.life?.state === "do");
    if (!mt.started && (here || mt.t > 40)) {
      mt.started = true; mt.t0 = mt.t;
      if (mt.host.actor && mt.host.agent.status !== "working") setYaw(mt.host, Math.PI - 0.5);
      const names = [mt.host, ...mt.members].map((m) => personaOf(m.agent).name);
      for (const m of [mt.host, ...mt.members]) m.lastTopic = { text: mt.topic.text, with: names.filter((n) => n !== personaOf(m.agent).name), at: new Date().toISOString() };
    }
    if (!mt.started) continue;
    const k = Math.floor((mt.t - mt.t0) / 2.6);
    while ((mt.said || 0) <= k && (mt.said || 0) < mt.lines.length) { const [who, text] = mt.lines[mt.said || 0]; say(who, text); mt.said = (mt.said || 0) + 1; }
    if (mt.t - mt.t0 > mt.lines.length * 2.6 + 1.5) {
      endTalk(mt);
      if (stage) stage.dataset.talks = String((Number(stage.dataset.talks) || 0) + 1);
    }
  }
}

// ---------- people, bubbles and labels ----------
let people = []; // { agent, slot, actor, mixer, body, bubble }
let peopleGroup = null;
// On the way to the meeting table, sitting there, or on the way back.
const atTable = (p) => p?.life?.kind === "mtg" && p.life.state !== "desk";
const roomNow = (p) => (atTable(p) ? meetRoom() : p.slot?.room || null);
const HALO_GEO = new THREE.PlaneGeometry(2.9, 2.9).rotateX(-Math.PI / 2);
let haloM = null;
const haloMat = () => (haloM ||= new THREE.MeshBasicMaterial({ color: 0xff3030, map: aoMaterial().map, transparent: true, opacity: 0.4, depthWrite: false }));
let deptTags = [];
const CHAR_H = 1.73, SIT_H = 1.45; // top of the head, standing and on an office chair
const headY = (p) => (!isSeated(p.pose) ? CHAR_H : SIT_H + POSE[p.pose].lift - LIFT.chair) + 0.1;
// The soft patch on the floor under everybody: one draw call for all.
const SHADOW_GEO = new THREE.PlaneGeometry(0.62, 0.62).rotateX(-Math.PI / 2);
let shadowM = null, blobs = null;
const shadowMat = () => (shadowM ||= new THREE.MeshBasicMaterial({ color: 0x1d1a24, map: aoMaterial().map, transparent: true, opacity: SIMPLE ? 0.42 : 0.26, depthWrite: false }));
function stepBlobs() {
  if (!blobs) return;
  let n = 0;
  for (const p of current ? [...people, current.made] : people) if (p.actor?.visible && n < blobs.instanceMatrix.count) { const k = isSeated(p.pose) ? 0.2 : 0; blobs.setMatrixAt(n++, matrixAt(p.actor.position.x + Math.sin(p.yaw) * k, 0.026, p.actor.position.z + Math.cos(p.yaw) * k)); }
  blobs.count = n; blobs.instanceMatrix.needsUpdate = true;
}
const HIT_GEO = new THREE.BoxGeometry(1.7, 1.4, 1.9), HIT_MAT = new THREE.MeshBasicMaterial({ visible: false });
const BULB_GEO = new THREE.SphereGeometry(0.09, 12, 8), BULB_MAT = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
// Ends every talk of a person and frees their place in the house; the others in the talk go back to their desks.
function detach(p, all) {
  for (const mt of [...meetings]) if (mt.host === p || mt.members.includes(p)) endTalk(mt, p);
  for (const q of all) if (q !== p && q.life?.kind === "chat" && q.life.target.host === p && q.life.state !== "back") leave(q);
  if (p.life?.kind === "chat" && p.life.state !== "back" && p.life.target.host.life?.state === "host") home(p.life.target.host);
  for (const x of SPOTS) if (x.used === p.agent.id) x.used = null;
}
let peopleHouse = null; // the house the people were built for
const deskParts = new Map(); // screens and chair of a desk, kept when only the people change
function buildPeople() {
  const newHouse = peopleHouse !== officeGroup, before = new Map(people.map((p) => [p.agent.id, p]));
  peopleHouse = officeGroup;
  if (newHouse) {
    deskParts.clear();
    meetings = [];
  }
  // The plan makes new desk objects; the screens and the chair belong to the same desk in the house.
  for (const s of slots) { const k = s.x.toFixed(2) + ":" + s.z.toFixed(2); if (s.screens) deskParts.set(k, s); else { const o = deskParts.get(k); if (o) { s.screens = o.screens; s.chair = o.chair; s.lamp = o.lamp; } } }
  const oldGroup = peopleGroup;
  peopleGroup = new THREE.Group();
  scene.add(peopleGroup);
  for (const p of people) p.bubble.remove();
  people = [];
  drawScreens();
  shadowDirty = true;
  // Somebody got another desk (a session of the room went away, another came): end what they do, they start again there.
  const moved = new Set();
  for (const s of slots) {
    const p = s.agent && before.get(s.agent.id);
    if (!p?.actor || Math.hypot(p.slot.x - s.x, p.slot.z - s.z) < 0.01) continue;
    if (mtgSits(p)) p.life.path = null; else moved.add(p); // whoever sits in the meeting stays there and goes back to the new desk
  }
  for (const p of moved) detach(p, before.values());
  for (const s of slots) {
    const a = s.agent;
    if (!a || a.status === "offline") tuckChair(s); // chair pushed in, screen off
    if (!a) continue;
    // Offline: the desk stays empty (founder 2026-11-17), only the name and the click area remain. Everybody who was
    // here before keeps the same body, pose and way, so new data never makes people jump. Someone who went offline
    // at the meeting table stays there until the meeting sends them away (see backFromMtg).
    const prev = before.get(a.id);
    const stays = a.status !== "offline" || (atTable(prev) && !newHouse && !moved.has(prev));
    const rec = !stays ? { actor: null } : prev?.actor ? prev : makeActor(a) || { actor: null };
    const same = rec === prev && !newHouse && !moved.has(rec), was = prev?.agent?.status;
    rec.agent = a; rec.slot = s;
    if (!same) rec.lastTopic = prev?.lastTopic || null;
    if (mtgSits(rec)) tuckChair(s);
    if (rec.actor) {
      rec.mesh.geometry = personGeo(a.id, rec.file, look(a)); rec.small = null; // the same geometry, unless the look changed
      rec.actor.userData.agentId = a.id;
      peopleGroup.add(rec.actor);
      if (!same) { home(rec, true); if (rec.life) rec.life.t = 2 + Math.random() * 25; } else if (was !== a.status) {
        const L = rec.life;
        if (!L || L.state === "desk") home(rec, reduce); // a new pose at the same desk
        else if (L.kind !== "mtg" && (L.state === "go" || L.state === "do")) leave(rec); // back to the desk, then the new pose
      } else if (rec.chair) rec.chair = s.chair;
      if (a.status === "blocked") {
        const bulb = new THREE.Mesh(BULB_GEO, BULB_MAT);
        bulb.position.set(s.x - 0.55, 0.85, s.z); peopleGroup.add(bulb);
        const halo = new THREE.Mesh(HALO_GEO, haloMat()); halo.position.set(s.x, 0.035, s.z + 0.35); peopleGroup.add(halo); // red light on the floor
      }
    }
    // Hit box over the desk and chair, so a tap anywhere there opens the panel.
    const hit = new THREE.Mesh(HIT_GEO, HIT_MAT);
    hit.position.set(s.x, 0.7, s.z + 0.3); hit.userData.agentId = a.id;
    peopleGroup.add(hit);
    const ss = st(a.status);
    const quiet = a.status === "idle" || a.status === "offline" || a.status === "stale";
    const bubble = el("div", { class: "of-name" + (a.status === "offline" || a.status === "stale" ? " off" : "") + (quiet ? " quiet" : ""), style: `--c:${ss.dot}`, title: `${personaOf(a).name}, ${a.role}: ${stateLabel(a)[0]}` },
      el("i"), el("span", {}, personaOf(a).name), // Design Studio review: the persona name; the model is in the side panel
      a.status === "blocked" ? el("em", {}, "takıldı") : null,
      a.status === "waiting_owner" ? el("b", {}, "!") : null);
    bubble.addEventListener("click", () => { openPanel(a.id); flyToPerson(a.id); });
    tagsEl.append(bubble);
    rec.bubble = bubble;
    rec.rank = quiet ? (a.status === "offline" ? 2 : 1) : 0;
    people.push(rec);
  }
  // Whoever left the office (or went offline): end their talks, free their places, give the memory back.
  for (const p of before.values()) if (p.actor && !people.includes(p)) {
    detach(p, people);
    dropActor(p);
  }
  for (const [id, l] of LOOKS) if (!people.some((p) => p.actor && p.agent.id === id)) { freeGeo(l.geo); LOOKS.delete(id); }
  for (const r of sayEls) if (!people.includes(r.p)) { r.e.remove(); sayEls.delete(r); }
  oldGroup?.removeFromParent();
  blobs?.dispose();
  blobs = new THREE.InstancedMesh(SHADOW_GEO, shadowMat(), people.length + 1);
  blobs.renderOrder = 1; blobs.frustumCulled = false; blobs.raycast = () => {};
  peopleGroup.add(blobs);
  stepBlobs();
  // Department labels: rebuilt with the people, because DİĞER and the empty rooms change names.
  for (const t of deptTags) t.el.remove();
  deptTags = ROOMS.map((r) => {
    // The name board of a room sits by its door on the hall side. Rooms of the home (living room, kitchen, meeting
    // room) get a plain board; a tap on it moves the camera into the room.
    const main = r.place ? [] : deptSkills(r.key).slice(0, 5);
    const e = el("div", { class: "of-dept" + (r.place ? " of-place" : ""), style: `--c:${r.color}`, title: r.place ? r.name : main.length ? "Ana beceriler: " + main.join(", ") : "Beceri yazılmamış", role: "button", tabindex: "0", "data-room": r.key }, el("i"), roomLabel(r) + (r.place ? "" : roomState(r)));
    const go = () => { if (r.place) closePanel(); else openDeptPanel(r); flyToRoom(r); };
    e.addEventListener("click", go);
    e.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); go(); } });
    tagsEl.prepend(e);
    // Bird's eye: on the south edge of the room (the side toward the viewer). Walk view: over the door, hall side.
    const out = r.door === "s" ? 0.35 : -0.35;
    return { el: e, pos: new THREE.Vector3(), home: new THREE.Vector3(r.x + Math.min(r.w / 2, 3.2), 1.05, r.z + r.d), walk: new THREE.Vector3(doorX(r), 2.45, doorZ(r) + out) };
  });
  syncBubbles();
  tagsKey = "";
  mtgMove(newHouse || reduce); // when the page opens the people of the meeting already sit there
  // Check for the tests: nobody stands or sits inside a wall.
  if (stage && NAV.wall) stage.dataset.badSpots = String(people.filter((p) => p.actor && !freeAt(p.actor.position.x, p.actor.position.z, NAV.wall)).length);
  // And everybody who is not out sits or stands at their own desk (with reduced motion also in the right pose at once).
  if (stage) stage.dataset.offDesk = String(people.filter((p) => p.actor && !p.walking && !["go", "do", "back"].includes(p.life?.state) && (Math.hypot(p.at.x - p.slot.x, p.at.z - p.slot.z) > 1.3 || (reduce && p.cur !== p.pose))).length);
}
// "HAULING EMPIRE · 11 · 2 takıldı": the head count and the one status that matters most in the room.
function roomState(r) {
  const list = slots.filter((s) => s.room === r && s.agent).map((s) => s.agent);
  const n = (st2) => list.filter((a) => a.status === st2).length;
  const top = n("blocked") ? `${n("blocked")} takıldı` : n("waiting_owner") ? `${n("waiting_owner")} evet bekliyor` : n("working") ? `${n("working")} çalışıyor` : n("idle") || !n("stale") ? "boşta" : list.some((a) => a.stale) ? "bilgi eski" : "teyit yok";
  return ` · ${list.length} · ${top}`;
}
function syncBubbles() { if (ready3d) for (const p of people) p.bubble.classList.toggle("sel", p.agent.id === selected); }

const tmp = new THREE.Vector3();
function project(v) {
  tmp.copy(v).project(activeCam);
  // Behind the walking camera: far off screen, so it is hidden.
  if (tmp.z > 1) return [-9999, -9999];
  return [(tmp.x * 0.5 + 0.5) * stage.clientWidth, (-tmp.y * 0.5 + 0.5) * stage.clientHeight];
}
// In the walk view a label shows only when no wall is between the camera and its place, and not too far away.
function seen(v) {
  if (!walk.on) return true;
  if (Math.hypot(v.x - walk.x, v.z - walk.z) > 16) return false;
  return !NAV.wall || losFree(NAV.wall, walk.x, walk.z, v.x, v.z);
}
function place(elm, v) {
  const [x, y] = project(v);
  const w = stage.clientWidth, h = stage.clientHeight;
  const out = x < -60 || x > w + 60 || y < -40 || y > h + 40;
  elm.style.display = out ? "none" : "";
  elm.style.left = x.toFixed(1) + "px"; elm.style.top = y.toFixed(1) + "px";
}
// Labels and name bubbles never cover each other (founder 2026-11-13): each one takes the first free spot from a short
// list of screen offsets around its anchor. Department labels go first, then working, waiting and blocked people, then
// idle, then offline. A bubble with no free spot shrinks to its status dot, and only if even that has no room is it
// left out until the view changes (the person stays in the list). Runs only when the view changes, not every frame.
const GAP = 3, DOT_NEAR = 24;
const hits = (a, b) => a.l < b.r + GAP && b.l < a.r + GAP && a.t < b.b + GAP && b.t < a.b + GAP;
function sizeOf(elm) {
  const k = elm.classList.contains("mini") ? "m" : "f";
  if (!elm._size || elm._size.k !== k || elm._size.vw !== stage.clientWidth) elm._size = { k, vw: stage.clientWidth, w: elm.offsetWidth, h: elm.offsetHeight };
  return elm._size;
}
function trySpot(it, taken, far = false) {
  const { elm, x, y, kind } = it;
  const { w, h } = sizeOf(elm);
  const bang = kind === "name" && elm.querySelector("b") ? (stage.clientWidth < 600 ? 24 : 28) : 0;
  const rect = (dx, dy) => kind === "dept"
    ? { l: x + dx - w / 2, r: x + dx + w / 2, t: y + dy - h / 2, b: y + dy + h / 2 }
    : { l: x + dx - w / 2, r: x + dx + w / 2, t: y + dy - h - 5 - bang, b: y + dy };
  const sy = h + GAP + 2, sx = w / 2 + GAP + 2;
  const tries = kind === "dept"
    ? [[0, 0], [0, sy], [0, -sy], [sx, 0], [-sx, 0], [0, 2 * sy], [sx, sy], [-sx, sy], [0, -2 * sy], [sx, -sy], [-sx, -sy], [0, 3 * sy], [0, -3 * sy], [sx, 2 * sy], [-sx, 2 * sy], [sx, -2 * sy], [-sx, -2 * sy]]
    : [[0, 0], [0, -sy], [sx, 0], [-sx, 0], [sx, -sy], [-sx, -sy], [0, -2 * sy], [sx, -2 * sy], [-sx, -2 * sy], [0, -3 * sy]]; // never below the head
  // Idle and offline names only take a spot right next to the person; otherwise they become a dot, so no name
  // floats far from its owner.
  // On a big stage (full screen, the full page) idle and offline people may take any free spot, so names show for
  // everyone when there is room.
  if (kind === "name" && elm.classList.contains("quiet") && !elm.classList.contains("mini") && stage.clientWidth < 1400) tries.splice(4);
  if (kind === "name" && elm.classList.contains("mini")) {
    // A status dot stays by its person: rings of spots around the head. Only in a crowd on a big screen, where nobody
    // may be without a dot, it goes further ("far").
    for (let i = tries.length - 1; i >= 0; i--) if (Math.hypot(...tries[i]) > DOT_NEAR) tries.splice(i, 1);
    for (const k of far ? [1.6, 2.4, 3.2, 4, 5, 6, 7, 8] : [0.6, 1]) for (let i = 0; i < 16; i++) { const an = (i / 16) * Math.PI * 2 - Math.PI / 2; tries.push([Math.cos(an) * k * DOT_NEAR, Math.sin(an) * k * DOT_NEAR]); }
  }
  for (const [dx, dy] of tries) {
    const c = rect(dx, dy);
    // Whole inside the picture: no cut names at the edges.
    if (c.l < 2 || c.r > stage.clientWidth - 2 || (kind === "dept" && (c.t < 2 || c.b > stage.clientHeight - 2))) continue;
    if (!taken.some((o) => hits(c, o))) return { dx, dy, r: c };
  }
  return null;
}
// Villa 2 (founder 2026-12-09, "karakterleri büyüt yazıları küçült"): idle and offline people show only a status dot
// unless selected or hovered, and no label may cover a head (heads are in the taken list; a dot that finds no free
// place may sit over a head as the last resort).
function settle(items, taken) {
  for (const it of items) {
    const { elm } = it;
    elm.classList.remove("mini", "nospot");
    if (it.kind === "name" && !it.full) elm.classList.add("mini"); // hover shows the name (CSS)
    let spot = trySpot(it, taken);
    if (!spot && it.kind === "name") { elm.classList.add("mini"); spot = trySpot(it, taken) || trySpot(it, taken.filter((o) => !o.head)) || (stage.clientWidth >= 600 && trySpot(it, taken, true)) || null; }
    if (!spot && it.kind === "dept" && stage.clientWidth >= 600 && !taken.some((o) => o.ui && it.x > o.l && it.x < o.r && it.y > o.t - 10 && it.y < o.b + 10)) spot = { dx: 0, dy: 0, r: { l: it.x, r: it.x, t: it.y, b: it.y } }; // on a big screen a room label always shows, except under the clock or the strip; a phone shows only part of the house
    if (!spot) { elm.classList.add("nospot"); elm.style.display = "none"; continue; }
    elm.style.display = "";
    taken.push(spot.r);
    elm.style.left = (it.x + spot.dx).toFixed(1) + "px";
    elm.style.top = (it.y + spot.dy).toFixed(1) + "px";
  }
}
let tagsKey = "";
const head = new THREE.Vector3();
function placeTags() {
  const W0 = stage.clientWidth, H0 = stage.clientHeight;
  const key = [W0, H0, activeCam.zoom, walk.on, ...activeCam.position.toArray().map((v) => v.toFixed(3)), ...activeCam.quaternion.toArray().map((v) => v.toFixed(3)), ...people.map((p) => (p.walking ? 1 : 0) + p.pose + (p.life ? p.life.state + (p.life.kind || "") : "")), selected, MTG.shown, ...Object.values(MTG.rect || {})].join("|");
  if (key === tagsKey) return;
  tagsKey = key;
  const visible = ([x, y]) => x > -60 && x < W0 + 60 && y > -40 && y < H0 + 40;
  const depts = [], names = [], heads = [];
  for (const t of deptTags) {
    t.pos.copy(walk.on ? t.walk : t.home);
    const xy = project(t.pos), ok = visible(xy) && seen(t.pos);
    t.el.style.display = ok ? "" : "none";
    if (!ok) continue;
    // The label stays whole inside the picture; the label of a room beyond the edge is left out.
    const { w, h } = sizeOf(t.el);
    if (xy[0] < 0 || xy[0] > W0 || xy[1] < 0 || xy[1] > H0) { t.el.style.display = "none"; continue; }
    depts.push({ elm: t.el, x: Math.max(w / 2 + 4, Math.min(W0 - w / 2 - 4, xy[0])), y: Math.max(h / 2 + 4, Math.min(H0 - h / 2 - 4, xy[1])), kind: "dept" });
  }
  for (const p of people) {
    p.bubble.classList.toggle("walk", !!p.walking);
    if (p.walking) { p.bubble.style.display = "none"; continue; }
    const base = p.actor ? p.actor.position : new THREE.Vector3(p.slot.x, 0, p.slot.z + DESK_Z.rest);
    head.set(base.x, p.actor ? headY(p) : SIT_H + 0.1, base.z);
    const xy = project(head), far = !(walk.on || camera.zoom >= 1.7);
    // From far away idle and offline people have no dot at all (Design Studio review), unless selected.
    const ok = visible(xy) && seen(head) && !(far && p.rank > 0 && p.agent.id !== selected);
    p.bubble.style.display = ok ? "" : "none";
    if (!ok) continue;
    const badge = p.agent.status === "blocked" || p.agent.status === "waiting_owner";
    names.push({ elm: p.bubble, x: xy[0], y: xy[1], kind: "name", p, badge, rank: p.agent.id === selected ? -1 : badge ? 0 : p.rank + 1 });
    if (p.actor) {
      // The head on screen: from just under the anchor down to the chin.
      head.y -= 0.38;
      const lo = project(head), hh = Math.max(6, lo[1] - xy[1]), hw = hh * 0.42;
      heads.push({ l: xy[0] - hw, r: xy[0] + hw, t: xy[1] + 4, b: xy[1] + hh, head: true });
    }
  }
  // Design Studio review (2026-12-09): from far away only room labels, the selected person and small badges for blocked
  // and waiting people. Close up (zoomed in, a tapped room, or the walk view) names for at most 8 people: those in the
  // tapped room first, then the ones nearest the middle of the screen. Everyone else is a status dot.
  const close = walk.on || camera.zoom >= 1.7;
  const cx0 = W0 / 2, cy0 = H0 / 2;
  const pool = names.filter((n) => !n.badge && n.rank !== -1)
    .sort((a, b) => (roomNow(b.p) === focusRoom) - (roomNow(a.p) === focusRoom) || Math.hypot(a.x - cx0, a.y - cy0) - Math.hypot(b.x - cx0, b.y - cy0));
  const named = new Set(close ? pool.slice(0, 8) : []);
  for (const n of names) n.full = n.rank === -1 || n.badge || named.has(n);
  names.sort((a, b) => a.rank - b.rank || b.full - a.full || b.y - a.y);
  // Room labels win over everything (Design Studio review): placed first, and never hidden.
  // The clock and the "Toplantıda" strip lie on the picture: labels keep clear of them.
  const s0 = stage.getBoundingClientRect(), taken = [clockEl, mtgStrip].filter((e) => e && !e.hidden).map((e) => { const r = e.getBoundingClientRect(); return { l: r.left - s0.left, r: r.right - s0.left, t: r.top - s0.top, b: r.bottom - s0.top, ui: true }; });
  settle(depts, taken);
  if (MTG.rect) taken.push(MTG.rect); // names, and the marks of blocked and waiting people, step aside for the message
  taken.push(...heads);
  settle(names, taken);
  settle(awayTags(close, visible), taken);
}
// "toplantıda" over the empty desk of everyone who sits in the meeting (close up, like the names).
const awayEls = new Map();
function awayTags(close, visible) {
  const out = [], gone = new Set(awayEls.keys());
  for (const p of people) {
    if (!close || !atTable(p)) continue;
    head.set(p.slot.x, 1.25, p.slot.z + 0.4);
    const xy = project(head), id = p.agent.id;
    if (!visible(xy) || !seen(head)) continue;
    if (!awayEls.has(id)) {
      const e = el("div", { class: "of-away", title: `${personaOf(p.agent).name}: toplantı odasında` }, "toplantıda");
      e.addEventListener("click", () => { openPanel(id); flyToPerson(id); });
      tagsEl.append(e); awayEls.set(id, e);
    }
    gone.delete(id);
    out.push({ elm: awayEls.get(id), x: xy[0], y: xy[1], kind: "desk" });
  }
  for (const id of gone) { awayEls.get(id).remove(); awayEls.delete(id); }
  return out;
}

// ---------- mail: walk with an envelope from one desk to another ----------
const SHOWN_KEY = "office-mail-shown";
let shown = [];
try { shown = JSON.parse(localStorage.getItem(SHOWN_KEY) || "[]"); if (!Array.isArray(shown)) shown = []; } catch { shown = []; }
const remember = (id) => { shown.push(id); shown = shown.slice(-200); try { localStorage.setItem(SHOWN_KEY, JSON.stringify(shown)); } catch { /* private mode */ } };
const queue = [];
let current = null; // running mail animation
let pendingRebuild = false; // agents changed while a mail was walking
function enqueueMail(rows) {
  for (const m of rows) if (m && m.id && !shown.includes(m.id) && !queue.some((q) => q.id === m.id) && current?.id !== m.id) queue.push(m);
}
function route(from, to) {
  // From the sender's chair, through the doors, to the far side of the receiver's desk.
  return navPath(from.x, from.z + DESK_Z.rest, to.x, to.z - 0.95).map(([x, z]) => new THREE.Vector3(x, 0, z));
}
function envelopeSprite(label) {
  const tex = canvasTex(320, 220, (ctx) => {
    ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#1f2937"; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.roundRect(20, 14, 280, 150, 14); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(24, 22); ctx.lineTo(160, 104); ctx.lineTo(296, 22); ctx.stroke();
    ctx.fillStyle = "#18181b"; ctx.beginPath(); ctx.roundRect(4, 168, 312, 48, 14); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    let fs = 30; ctx.font = `700 ${fs}px system-ui, sans-serif`;
    const t = label.length > 30 ? label.slice(0, 29) + "…" : label;
    while (ctx.measureText(t).width > 290 && fs > 14) { fs -= 2; ctx.font = `700 ${fs}px system-ui, sans-serif`; }
    ctx.fillText(t, 160, 193);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set(0.95, 0.65, 1);
  sp.renderOrder = 30;
  return sp;
}
function popAt(x, z, text) {
  const e = el("div", { class: "of-pop" }, text);
  tagsEl.append(e);
  place(e, new THREE.Vector3(x, 1.9, z));
  setTimeout(() => e.remove(), 2500);
}
function startNextMail() {
  if (current || !queue.length || !peopleGroup) return;
  const m = queue.shift();
  remember(m.id);
  const from = slotOf(m.from_id), to = slotOf(m.to_id);
  if (!from || !to || from === to) return startNextMail();
  const fromRec = people.find((p) => p.agent.id === m.from_id);
  // Someone in the meeting does not get up for a letter (and nobody with reduced motion): it is simply on the other desk.
  if (reduce || atTable(fromRec)) { popAt(to.x, to.z, "Yeni posta: " + String(m.label || "")); return startNextMail(); }
  const made = makeActor(fromRec?.agent || agents.find((a) => a.id === m.from_id) || { id: m.from_id, role: "" });
  if (!made) return startNextMail();
  const path = route(from, to);
  const segs = [];
  let len = 0;
  for (let i = 1; i < path.length; i++) { const l = path[i].distanceTo(path[i - 1]); segs.push(l); len += l; }
  // A quick walk of about 3 m/s; one way takes 2.2 to 6.5 s, the drop a second.
  const oneWay = Math.min(6.5, Math.max(2.2, len / 3));
  made.walking = true;
  setAt(made, path[0].x, path[0].z); made.actor.position.copy(made.at);
  if (path[1]) setYaw(made, Math.atan2(path[1].x - path[0].x, path[1].z - path[0].z), true);
  setPose(made, "walk", Math.min(2.2, len / oneWay / STRIDE));
  peopleGroup.add(made.actor);
  const env = envelopeSprite(String(m.label || ""));
  peopleGroup.add(env);
  // The sender gets up for the walk; someone who is out on a break stays where they are.
  const atDesk = fromRec && (!fromRec.life || fromRec.life.state === "desk");
  if (atDesk && fromRec.actor) fromRec.actor.visible = false;
  if (atDesk) fromRec.walking = true;
  current = { id: m.id, path, segs, len, oneWay, t: 0, made, env, fromRec: atDesk ? fromRec : null, to, dropped: false, label: String(m.label || "") };
}
function pointAt(c, d) {
  let rest = d;
  for (let i = 0; i < c.segs.length; i++) {
    if (rest <= c.segs[i] || i === c.segs.length - 1) {
      const k = c.segs[i] ? Math.min(1, rest / c.segs[i]) : 1;
      return { p: c.path[i].clone().lerp(c.path[i + 1], k), dir: c.path[i + 1].clone().sub(c.path[i]) };
    }
    rest -= c.segs[i];
  }
  return { p: c.path.at(-1).clone(), dir: new THREE.Vector3(0, 0, -1) };
}
function stepMail(dt) {
  if (!current) return;
  const c = current, pause = 1.1, total = c.oneWay * 2 + pause;
  c.t += dt;
  let d, back = false;
  if (c.t < c.oneWay) d = (c.t / c.oneWay) * c.len;
  else if (c.t < c.oneWay + pause) {
    d = c.len;
    if (!c.dropped) {
      c.dropped = true;
      setPose(c.made, "pick-up", 1.25);
      c.env.position.set(c.to.x + 0.35, 0.95, c.to.z + 0.15);
      c.env.scale.set(0.6, 0.41, 1);
      popAt(c.to.x, c.to.z, "Yeni posta: " + c.label);
      c.envDropAt = c.t;
    }
  } else {
    if (!c.walkingBack) { c.walkingBack = true; setPose(c.made, "walk", Math.min(2.2, c.len / c.oneWay / STRIDE)); }
    back = true;
    d = Math.max(0, c.len - ((c.t - c.oneWay - pause) / c.oneWay) * c.len);
  }
  const { p, dir } = pointAt(c, d);
  setAt(c.made, p.x, p.z);
  if (dir.lengthSq() > 1e-6 && !(c.dropped && !back)) setYaw(c.made, Math.atan2(back ? -dir.x : dir.x, back ? -dir.z : dir.z));
  if (!c.dropped) c.env.position.set(p.x, CHAR_H + 0.38, p.z); // over the head
  if (c.dropped && c.t - c.envDropAt > 2.2) c.env.material.opacity = Math.max(0, 1 - (c.t - c.envDropAt - 2.2) / 0.6);
  stepPerson(c.made, dt);
  if (c.t >= total) {
    dropActor(c.made); peopleGroup.remove(c.env);
    c.env.material.map.dispose(); c.env.material.dispose();
    if (c.fromRec?.actor) c.fromRec.actor.visible = true;
    if (c.fromRec) { c.fromRec.walking = false; c.fromRec.moved = true; }
    current = null;
    if (pendingRebuild) { const fn = pendingRebuild; pendingRebuild = false; fn(); }
    startNextMail();
  }
}

// ---------- walk grid (villa 2): walls with door gaps and the furniture ----------
// A grid of 25 cm cells over the house, the terrace and the garden. Walls (with a margin) and furniture are blocked;
// door gaps stay free. People find their way with A* on it (so they always go through doors), and the walking camera
// slides along walls instead of going through them.
const CELL = 0.25, TD = 7.5; // TD: terrace depth
const NAV = { x0: -4, z0: -4, nx: 0, nz: 0, wall: null, block: null };
function buildNav() {
  NAV.nx = Math.ceil((W + 8) / CELL); NAV.nz = Math.ceil((D + TD + 8) / CELL);
  NAV.wall = new Uint8Array(NAV.nx * NAV.nz); NAV.block = new Uint8Array(NAV.nx * NAV.nz);
  const mark = (arr, [x0, z0, x1, z1], pad) => {
    const i0 = Math.max(0, Math.floor((x0 - pad - NAV.x0) / CELL)), i1 = Math.min(NAV.nx - 1, Math.ceil((x1 + pad - NAV.x0) / CELL));
    const k0 = Math.max(0, Math.floor((z0 - pad - NAV.z0) / CELL)), k1 = Math.min(NAV.nz - 1, Math.ceil((z1 + pad - NAV.z0) / CELL));
    for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
      const cx = NAV.x0 + (i + 0.5) * CELL, cz = NAV.z0 + (k + 0.5) * CELL;
      if (cx > x0 - pad && cx < x1 + pad && cz > z0 - pad && cz < z1 + pad) arr[k * NAV.nx + i] = 1;
    }
  };
  for (const w of WALLS) mark(NAV.wall, w, 0.2);
  NAV.block.set(NAV.wall);
  for (const o of OBST) mark(NAV.block, o, 0.2);
}
const navIJ = (x, z) => [Math.floor((x - NAV.x0) / CELL), Math.floor((z - NAV.z0) / CELL)];
const inNav = (i, k) => i >= 0 && k >= 0 && i < NAV.nx && k < NAV.nz;
const freeIJ = (arr, i, k) => inNav(i, k) && !arr[k * NAV.nx + i];
const freeAt = (x, z, arr = NAV.block) => !!arr && freeIJ(arr, ...navIJ(x, z));
function nearestFree(arr, i, k, max = 16) {
  if (freeIJ(arr, i, k)) return [i, k];
  for (let r = 1; r <= max; r++) {
    let best = null, bd = Infinity;
    for (let di = -r; di <= r; di++) for (let dk = -r; dk <= r; dk++) {
      if (Math.max(Math.abs(di), Math.abs(dk)) !== r || !freeIJ(arr, i + di, k + dk)) continue;
      const d = di * di + dk * dk;
      if (d < bd) { bd = d; best = [i + di, k + dk]; }
    }
    if (best) return best;
  }
  return null;
}
// Is the straight line from a to b free (samples every 10 cm)?
function losFree(arr, ax, az, bx, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1);
  for (let s = 1; s < n; s++) { const t = s / n; if (!freeAt(ax + (bx - ax) * t, az + (bz - az) * t, arr)) return false; }
  return true;
}
function astar(arr, s, e) {
  const nx = NAV.nx, N = nx * NAV.nz, start = s[1] * nx + s[0], goal = e[1] * nx + e[0];
  if (start === goal) return [s];
  const g = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const heap = [], push = (f, n) => { heap.push([f, n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const hx = (n) => { const dx = Math.abs((n % nx) - e[0]), dz = Math.abs(Math.floor(n / nx) - e[1]); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
  g[start] = 0; push(hx(start), start);
  let steps = 0;
  while (heap.length && steps++ < 60000) {
    const [, n] = pop();
    if (n === goal) break;
    if (closed[n]) continue;
    closed[n] = 1;
    const i = n % nx, k = Math.floor(n / nx);
    for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
      if (!di && !dk) continue;
      const a = i + di, b = k + dk;
      if (!freeIJ(arr, a, b)) continue;
      if (di && dk && (!freeIJ(arr, i + di, k) || !freeIJ(arr, i, k + dk))) continue; // no corner cutting
      const m = b * nx + a, ng = g[n] + (di && dk ? 1.414 : 1);
      if (ng < g[m]) { g[m] = ng; from[m] = n; push(ng + hx(m), m); }
    }
  }
  if (from[goal] < 0) return null;
  const out = [];
  for (let n = goal; n >= 0; n = n === start ? -1 : from[n]) out.push([n % nx, Math.floor(n / nx)]);
  return out.reverse();
}
// A walking path from (ax, az) to (bx, bz) as points, through door gaps, smoothed where the line is free.
function navPath(ax, az, bx, bz) {
  if (!NAV.block) return [[ax, az], [bx, bz]];
  const s = nearestFree(NAV.block, ...navIJ(ax, az)), e = nearestFree(NAV.block, ...navIJ(bx, bz));
  const cells = s && e ? astar(NAV.block, s, e) : null;
  if (!cells) return [[ax, az], [bx, bz]];
  const pts = [[ax, az], ...cells.map(([i, k]) => [NAV.x0 + (i + 0.5) * CELL, NAV.z0 + (k + 0.5) * CELL]), [bx, bz]];
  const out = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    let j = i + 1;
    while (j + 1 < pts.length - 1 && losFree(NAV.block, pts[i][0], pts[i][1], pts[j + 1][0], pts[j + 1][1])) j++;
    if (j === pts.length - 2 && losFree(NAV.block, pts[i][0], pts[i][1], pts[j + 1][0], pts[j + 1][1])) j++;
    out.push(pts[j]);
    i = j;
  }
  const clean = [];
  for (const p of out) { const l = clean.at(-1); if (!l || Math.hypot(l[0] - p[0], l[1] - p[1]) > 0.01) clean.push(p); }
  return clean;
}

// ---------- camera ----------
const VIEW_DIR = new THREE.Vector3(1, 1.05, 1.15).normalize();
const center = new THREE.Vector3();
function frame() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  center.set(W / 2, 0, D / 2);
  const aspect = w / h;
  camera.position.copy(center).addScaledVector(VIEW_DIR, 60);
  camera.up.set(0, 1, 0);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  const pts = [];
  // A phone starts on the first two rooms of the north row (pan and pinch for the rest); a big screen sees the whole
  // house and the terrace with the pool.
  const small = w < 600;
  const first = plan.rows[0]?.list || [];
  const phoneX = first[1] ? first[1].x + first[1].w + 0.3 : W;
  const r1 = plan.rows[1];
  const x1 = small ? Math.max(phoneX, 12) : W + 0.5, z1 = small ? (r1 ? r1.z + r1.d : D) : D + TD - 1.5;
  for (const x of [-0.4, x1]) for (const z of [-0.4, z1]) for (const y of [0, WALL_H + 0.6]) pts.push(new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse));
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const hw = (Math.max(...xs) - Math.min(...xs)) / 2, hh = (Math.max(...ys) - Math.min(...ys)) / 2;
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const shift = right.multiplyScalar(cx).add(up.multiplyScalar(cy));
  const target = center.clone().add(shift);
  camera.position.copy(target).addScaledVector(VIEW_DIR, 60);
  camera.lookAt(target);
  const half = Math.max(hh, hw / aspect) * (small ? 0.78 : 1.06); // a phone starts closer, so people read first
  camera.left = -half * aspect; camera.right = half * aspect; camera.top = half; camera.bottom = -half;
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  focusRoom = null;
  if (controls) { controls.target.copy(target); controls.update(); }
}
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  // A weak device or a phone draws at a lower pixel ratio (founder 2026-12-09: smooth at 390 px).
  renderer.setPixelRatio(SIMPLE ? Math.min(1.25, devicePixelRatio || 1) : Math.min(2, devicePixelRatio || 1));
  renderer.setSize(w, h, false);
  pcam.aspect = w / h; pcam.fov = w < 600 ? 72 : 62; pcam.updateProjectionMatrix();
  frame();
  tagsKey = "";
}

// ---------- walk inside (villa 2, founder 2026-12-09) ----------
// "360° gez" switches to a person's eye view (a perspective camera at 1.6 m): drag to look around, WASD or the arrow
// keys to walk (left and right arrows turn), the on-screen arrows, on a phone the stick or a tap on the floor to walk
// there. Walls stop the camera (it slides along them) and only door gaps let it through. A tap on a person or a room
// moves the camera there smoothly (0.8 s). "Ev görünümü" goes back to the bird's eye view.
const pcam = new THREE.PerspectiveCamera(62, 1, 0.05, 400);
pcam.rotation.order = "YXZ";
let activeCam = camera;
const EYE = 1.6;
const walk = { on: false, keys: new Set(), x: 0, z: 0, yaw: Math.PI / 2, pitch: -0.08, path: null, stick: [0, 0], placed: false, drag: null };
let fly = null;
let focusRoom = null; // the room the camera went to (names show there first)
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
let padEl = null;
// The camera stands in the foyer, looking down the first hall.
function walkStart() {
  const h = plan.halls[0];
  walk.x = RX + FOYER / 2; walk.z = h ? (h.z0 + h.z1) / 2 : D - 1.5; walk.yaw = Math.PI / 2; walk.pitch = -0.08; walk.placed = true;
}
// After a new house the camera can stand in a wall or a cupboard: go to the nearest place with a way to the foyer.
function walkOut() {
  if (!walk.placed) return;
  walk.path = null;
  if (fly?.mode === "walk") fly = null;
  const h = plan.halls[0], at = nearestFree(NAV.block, ...navIJ(walk.x, walk.z)), foyer = nearestFree(NAV.block, ...navIJ(RX + FOYER / 2, h ? (h.z0 + h.z1) / 2 : D - 1.5));
  if (!at || !foyer || !astar(NAV.block, at, foyer)) { walkStart(); return; }
  if (freeAt(walk.x, walk.z)) return;
  walk.x = NAV.x0 + (at[0] + 0.5) * CELL; walk.z = NAV.z0 + (at[1] + 0.5) * CELL;
}
function setWalk(on) {
  walk.on = on; walk.keys.clear(); walk.path = null; walk.stick = [0, 0]; fly = null;
  activeCam = on ? pcam : camera;
  if (controls) controls.enabled = !on;
  if (on && !walk.placed) walkStart();
  applyCut();
  const b = document.getElementById("of-walk"); if (b) { b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "Gezinti açık" : "360° gez"; }
  if (stage) { stage.dataset.walk = on ? "1" : "0"; stage.classList.toggle("walking", on); }
  if (!on) frame();
  updatePcam();
  tagsKey = "";
}
function updatePcam() {
  pcam.position.set(walk.x, EYE, walk.z);
  pcam.rotation.set(walk.pitch, walk.yaw, 0);
  pcam.updateMatrixWorld();
}
function walkTo(x, z) {
  if (freeAt(x, z)) { walk.x = x; walk.z = z; return true; }
  return false;
}
function tryMove(dx, dz) {
  if (walkTo(walk.x + dx, walk.z + dz)) return;
  if (Math.abs(dx) > 1e-4 && walkTo(walk.x + dx, walk.z)) return; // slide along the wall
  if (Math.abs(dz) > 1e-4) walkTo(walk.x, walk.z + dz);
}
function stepWalk(dt, real = dt) {
  if (fly) {
    fly.t += real; // real time, so the move takes 0.8 s even on a slow device
    const k = fly.dur ? ease(Math.min(1, fly.t / fly.dur)) : 1;
    if (fly.mode === "home") {
      const t = fly.from.clone().lerp(fly.to, k);
      camera.position.copy(t).add(fly.off);
      controls.target.copy(t);
      camera.zoom = fly.z0 + (fly.z1 - fly.z0) * k; camera.updateProjectionMatrix();
    } else {
      walk.x = fly.x0 + (fly.x1 - fly.x0) * k; walk.z = fly.z0 + (fly.z1 - fly.z0) * k;
      walk.yaw = fly.y0 + fly.dy * k; walk.pitch = fly.p0 + (fly.p1 - fly.p0) * k;
    }
    if (k >= 1) fly = null;
  }
  if (!walk.on) return;
  const K = walk.keys;
  let f = walk.stick[1], s = 0, turn = -walk.stick[0];
  if (K.has("KeyW") || K.has("ArrowUp")) f += 1;
  if (K.has("KeyS") || K.has("ArrowDown")) f -= 1;
  if (K.has("KeyA")) s -= 1;
  if (K.has("KeyD")) s += 1;
  if (K.has("ArrowLeft")) turn += 1;
  if (K.has("ArrowRight")) turn -= 1;
  if (f || s || turn) { walk.path = null; fly = fly?.mode === "walk" ? null : fly; }
  walk.yaw += turn * dt * 1.9;
  const sp = 2.8 * dt;
  if (f || s) tryMove((-Math.sin(walk.yaw) * f + Math.cos(walk.yaw) * s) * sp, (-Math.cos(walk.yaw) * f - Math.sin(walk.yaw) * s) * sp);
  if (walk.path?.length) {
    // Tap to go: follow the path, turning smoothly toward the next point.
    const [tx, tz] = walk.path[0], dx = tx - walk.x, dz = tz - walk.z, d = Math.hypot(dx, dz);
    if (d < 0.08) walk.path.shift();
    else {
      const st = Math.min(d, 2.6 * dt);
      walk.x += (dx / d) * st; walk.z += (dz / d) * st;
      const want = Math.atan2(-dx, -dz);
      let dy = ((want - walk.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      walk.yaw += dy * Math.min(1, dt * 4);
    }
  }
  if (stage) { stage.dataset.cam = walk.x.toFixed(2) + "," + walk.z.toFixed(2); stage.dataset.camCell = freeAt(walk.x, walk.z, NAV.wall) ? "free" : "wall"; }
}
// Smooth camera moves: in the bird's eye view to a point, in the walk view to a standing place.
function flyHome(x, z, zoom) {
  if (!controls) return;
  const to = new THREE.Vector3(x, 0, z);
  fly = { mode: "home", t: 0, dur: reduce ? 0 : 0.8, from: controls.target.clone(), to, off: camera.position.clone().sub(controls.target), z0: camera.zoom, z1: Math.max(camera.zoom, zoom) };
}
function flyWalk(x, z, lookX, lookZ, pitch = -0.12) {
  const want = Math.atan2(-(lookX - x), -(lookZ - z));
  const dy = ((want - walk.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  walk.path = null;
  fly = { mode: "walk", t: 0, dur: reduce ? 0 : 0.8, x0: walk.x, z0: walk.z, x1: x, z1: z, y0: walk.yaw, dy, p0: walk.pitch, p1: pitch };
}
// A free standing place near (x, z) that sees it (no wall between), the closest one to where the camera is.
function standNear(x, z, r0 = 1.7, front = null) {
  let best = null, bd = Infinity;
  for (const r of [r0, r0 + 0.6, r0 + 1.2]) for (let i = 0; i < 16; i++) {
    const an = (i / 16) * Math.PI * 2, cx = x + Math.cos(an) * r, cz = z + Math.sin(an) * r;
    if (!freeAt(cx, cz) || !losFree(NAV.wall, cx, cz, x, z)) continue;
    // With a facing direction, places in front of the person win by a lot.
    const d = Math.hypot(cx - walk.x, cz - walk.z) - (front ? (front[0] * Math.cos(an) + front[1] * Math.sin(an)) * 40 : 0);
    if (d < bd) { bd = d; best = [cx, cz]; }
  }
  return best;
}
function flyToPoint(x, z, zoom = 2.2) {
  if (!walk.on) { flyHome(x, z, zoom); return; }
  const at = standNear(x, z);
  if (at) flyWalk(at[0], at[1], x, z);
}
function flyToRoom(r) {
  if (!r) return;
  focusRoom = r; tagsKey = "";
  if (!walk.on) { flyHome(r.x + r.w / 2, r.z + r.d / 2, stage.clientWidth < 600 ? 1.6 : 1.9); return; }
  // Stand in a free corner on the door side (or a back corner) and look over the room.
  const inX = [r.x + r.w - 0.75, r.x + 0.75], doorT = [r.d - 0.75, 0.75];
  let p = null;
  for (const t of doorT) for (const x of inX) if (!p && freeAt(x, back(r, t))) p = [x, back(r, t)];
  if (!p) p = standNear(r.x + r.w / 2, r.z + r.d / 2, 1.5) || [doorX(r), doorZ(r)];
  flyWalk(p[0], p[1], r.x + r.w / 2, r.z + r.d / 2, -0.32);
}
function flyToPerson(id) {
  const p = people.find((q) => q.agent.id === id);
  if (!p) return;
  focusRoom = roomNow(p); tagsKey = "";
  const pos = p.actor ? p.actor.position : new THREE.Vector3(p.slot.x, 0, p.slot.z + DESK_Z.rest);
  if (walk.on && p.actor) {
    // Stand in front of the person, so the face shows.
    const ry = p.actor.rotation.y, fx = Math.sin(ry), fz = Math.cos(ry);
    const at = standNear(pos.x, pos.z, 2.6, [fx, fz]);
    if (at) flyWalk(at[0], at[1], pos.x, pos.z, -0.22);
  } else flyToPoint(pos.x, pos.z);
  react(p);
}
// A short reaction (0.3 s) when a person is tapped or a message comes in; none with reduced motion.
function react(p) { if (p?.actor && !reduce) p.react = 0.3; }
function makePad() {
  padEl = el("div", { class: "of-pad", "aria-label": "Yürüme düğmeleri" });
  const btn = (code, label, txt) => {
    const b = el("button", { type: "button", "aria-label": label, "data-key": code }, txt);
    const on = (e) => { e.preventDefault(); walk.keys.add(code); b.setPointerCapture?.(e.pointerId); };
    const off = () => walk.keys.delete(code);
    b.addEventListener("pointerdown", on); b.addEventListener("pointerup", off); b.addEventListener("pointercancel", off); b.addEventListener("lostpointercapture", off);
    return b;
  };
  padEl.append(btn("ArrowUp", "İleri", "▲"), btn("ArrowLeft", "Sola dön", "◀"), btn("ArrowDown", "Geri", "▼"), btn("ArrowRight", "Sağa dön", "▶"));
  // A stick for thumbs (phones and tablets).
  const stick = el("div", { class: "of-stick", "aria-label": "Yürüme çubuğu" }, el("i"));
  const knob = stick.firstChild;
  let sid = null;
  const move = (e) => {
    const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width / 2;
    let dx = (e.clientX - cx) / R, dy = (e.clientY - cy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    walk.stick = [dx, -dy];
    knob.style.transform = `translate(${(dx * R * 0.6).toFixed(1)}px, ${(dy * R * 0.6).toFixed(1)}px)`;
  };
  stick.addEventListener("pointerdown", (e) => { e.preventDefault(); sid = e.pointerId; stick.setPointerCapture?.(e.pointerId); move(e); });
  stick.addEventListener("pointermove", (e) => { if (e.pointerId === sid) move(e); });
  const end = () => { sid = null; walk.stick = [0, 0]; knob.style.transform = ""; };
  stick.addEventListener("pointerup", end); stick.addEventListener("pointercancel", end);
  stage.append(padEl, stick);
}
function setupWalk() {
  stage.tabIndex = 0;
  makePad();
  document.getElementById("of-walk")?.addEventListener("click", () => { setWalk(!walk.on); if (walk.on) stage.focus({ preventScroll: true }); });
  document.getElementById("of-home")?.addEventListener("click", () => setWalk(false));
  stage.addEventListener("keydown", (e) => { if (walk.on && /^(Arrow|Key[WASD])/.test(e.code)) { walk.keys.add(e.code); e.preventDefault(); } });
  stage.addEventListener("keyup", (e) => walk.keys.delete(e.code));
  stage.addEventListener("blur", () => walk.keys.clear(), true);
  const cv = renderer.domElement;
  cv.addEventListener("pointermove", (e) => {
    if (!walk.on || !walk.drag || walk.drag.id !== e.pointerId) return;
    const dx = e.clientX - walk.drag.x, dy = e.clientY - walk.drag.y;
    walk.drag.x = e.clientX; walk.drag.y = e.clientY;
    walk.yaw += dx * 0.0055; walk.pitch = THREE.MathUtils.clamp(walk.pitch + dy * 0.0045, -0.95, 0.6); // grab and turn, like a 360 photo
    fly = null;
  });
  cv.addEventListener("pointerdown", (e) => { if (walk.on) walk.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  const stop = () => { walk.drag = null; };
  cv.addEventListener("pointerup", stop); cv.addEventListener("pointercancel", stop);
  cv.addEventListener("wheel", (e) => {
    if (!walk.on) return;
    e.preventDefault();
    const st = THREE.MathUtils.clamp(-e.deltaY * 0.004, -1.2, 1.2);
    tryMove(-Math.sin(walk.yaw) * st, -Math.cos(walk.yaw) * st);
  }, { passive: false });
}
const ray = new THREE.Raycaster();
let down = null;
const FLOOR_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function pick(ev) {
  const r = renderer.domElement.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), activeCam);
  const hit = ray.intersectObjects(peopleGroup ? peopleGroup.children : [], true)[0];
  let o = hit?.object;
  while (o && !o.userData.agentId) o = o.parent;
  if (o) { openPanel(o.userData.agentId); flyToPerson(o.userData.agentId); return; }
  if (walk.on) {
    // Tap on the floor: walk there through the doors.
    const p = new THREE.Vector3();
    if (ray.ray.intersectPlane(FLOOR_PLANE, p) && Math.hypot(p.x - walk.x, p.z - walk.z) < 40) {
      const path = navPath(walk.x, walk.z, p.x, p.z);
      const last = path.at(-1);
      if (!freeAt(last[0], last[1])) path.pop();
      walk.path = path.slice(1);
    }
    closePanel();
    return;
  }
  const room = roomPick ? ray.intersectObjects(roomPick.children, false)[0]?.object.userData.room : null;
  closePanel();
  if (room) flyToRoom(room);
}

function animate() {
  requestAnimationFrame(animate);
  if (document.hidden) return;
  const raw = clock.getDelta(), dt = Math.min(0.05, raw);
  // People: poses, turns and the last steps to a chair (with reduced motion they stay as they were placed).
  lookAtView();
  if (!reduce) {
    for (const p of people) {
      if (!p.actor) continue;
      stepPerson(p, Math.min(0.1, raw));
      if (p.react > 0) { p.react = Math.max(0, p.react - dt); p.actor.scale.y = 1 + 0.04 * Math.sin(Math.PI * (1 - p.react / 0.3)); p.moved = true; }
    }
  }
  stepBlobs();
  stepMail(Math.min(0.25, raw)); // real time, so a mail takes 5 to 6 s even on a slow device
  stepLife(Math.min(0.25, raw)); // real time too, so breaks last as long on a slow device
  window.__stepMtg?.(Math.min(0.25, raw)); // the meeting room plays real office_messages
  if (!reduce && SCREEN.code) {
    // Code and designs scroll up, charts slide on, the game moves, and the server lights blink.
    SCREEN.code.map.offset.y -= dt * 0.05; SCREEN.design.map.offset.y -= dt * 0.02; SCREEN.chart.map.offset.x += dt * 0.04; SCREEN.game.map.offset.x += dt * 0.08;
    const blink = Math.sin(performance.now() / 260) > 0;
    MAT.led.color.setHex(blink ? 0x4ade80 : 0x14532d); MAT.led2.color.setHex(blink ? 0x0c4a6e : 0x38bdf8);
  }
  stepDetail();
  stepWalk(Math.min(0.1, raw), Math.min(0.25, raw));
  if (walk.on) updatePcam();
  else { controls?.update(); if (camera.position.y < 2) camera.position.y = 2; }
  stepShadows();
  syncBones();
  renderer.render(scene, activeCam);
  window.__placeMeet?.();
  placeTags();
  placeSay();
}

// Home touches for the walk view: a framed picture by every room door on the hall side, plants at the hall ends and
// in the foyer. Pictures sit high on the wall, so they show only with the full walls.
// Plants at the hall ends and in the foyer, and warm light in every room at night.
function homeTouches(g) {
  for (const h of plan.halls) put("bitki_b", 0.6, (h.z0 + h.z1) / 2, 1, { s: 0.85, ...PLANT });
  put("bitki_a", RX + FOYER / 2, 0.7, 2, { s: 0.9, ...PLANT });
  for (const [x, y, z] of SALON_TV) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.7), SCREEN.game); m.rotation.y = -Math.PI / 2; m.position.set(x, y, z); g.add(m); }
  SALON_TV = [];
  for (const r of ROOMS) if (!r.place) for (let x = r.x + 1.9; x < r.x + r.w - 0.8; x += 3.2) for (let z = r.z + 1.9; z < r.z + r.d - 0.8; z += 3.2) NIGHT.pools.push([x, z, 5.6]);
  for (const h of plan.halls) for (let x = 3; x < W - 1; x += 5) NIGHT.pools.push([x, (h.z0 + h.z1) / 2, 4.6]);
  const m = new THREE.InstancedMesh(UNIT.plane, glowMat(), NIGHT.pools.length);
  NIGHT.pools.forEach(([x, z, d], i) => m.setMatrixAt(i, matrixAt(x, 0.03, z, 0, 0, 0, d, 1, d)));
  m.renderOrder = 1; m.userData.shared = true; m.frustumCulled = false;
  NIGHT.group.add(m);
}

// A phone spends a good part of the start on building shader programs. The house needs only a few there when every mesh
// is an instanced one (a single thing counts as one instance) and every plain color comes from vertex colors.
function fewPrograms(g) {
  const single = [];
  g.traverse((m) => {
    if (!m.isMesh || Array.isArray(m.material) || m.material.visible === false) return;
    const mat = m.material, geo = m.geometry;
    if (mat.isMeshLambertMaterial && !mat.map) {
      if (!geo.attributes.color) geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
      mat.vertexColors = true;
    }
    if (!m.isInstancedMesh) single.push(m);
  });
  for (const m of single) {
    const one = new THREE.InstancedMesh(m.geometry, m.material, 1);
    one.setMatrixAt(0, new THREE.Matrix4());
    one.position.copy(m.position); one.quaternion.copy(m.quaternion); one.scale.copy(m.scale);
    one.renderOrder = m.renderOrder; one.userData = m.userData; one.frustumCulled = false;
    m.parent.add(one); m.parent.remove(m);
  }
}

// Static house (floors, walls, rooms, garden). Built again when the room plan changes.
let officeGroup = null, sunLight = null, roomPick = null;
let builtKey = ""; // the room plan this house was built for (the plan can change more than once while a letter walks)
function buildOffice() {
  builtKey = layoutKey;
  if (officeGroup) {
    scene.remove(officeGroup);
    officeGroup.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.isMesh && !o.userData.shared) { o.geometry?.dispose?.(); } for (const t of [o.material].flat()) if (t?.userData.own) { t.map?.dispose(); t.dispose(); } });
  }
  const office = new THREE.Group();
  officeGroup = office;
  scene.add(office);
  OBST = []; SPOTS = []; NIGHT.lights = []; NIGHT.pools = []; meetSignObj = null; MEET.x = null; MEET.seats = [];
  floors(office);
  buildWalls(office);
  villaOutside(office);
  for (const r of ROOMS) buildRoom(office, r);
  deskKits(office);
  homeTouches(office);
  flushStatic(office);
  if (SIMPLE) fewPrograms(office);
  buildNav();
  // Invisible room floors: a tap on a room moves the camera into it.
  roomPick = new THREE.Group();
  for (const r of ROOMS) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r.w, r.d), new THREE.MeshBasicMaterial({ visible: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(r.x + r.w / 2, 0.03, r.z + r.d / 2); m.userData.room = r;
    roomPick.add(m);
  }
  office.add(roomPick);
  // Nothing here moves: no matrix work per frame.
  office.updateMatrixWorld(true);
  office.traverse((o) => { o.matrixAutoUpdate = false; });
  applyCut();
  applyDaylight();
  if (stage) stage.dataset.rooms = ROOMS.map((r) => r.key).join(",");
  if (sunLight) aimSun();
  if (stage.clientWidth) frame();
  walkOut();
}
// The sun stands behind the house, so light falls through the windows and shadows come toward the viewer. The shadow
// camera covers only the house and the terrace, seen from the sun.
const SUN_DIR = new THREE.Vector3(-0.42, 1, -0.5).normalize();
function aimSun() {
  const c = new THREE.Vector3(W / 2, 0, (D + TD) / 2);
  sunLight.target.position.copy(c); sunLight.position.copy(c).addScaledVector(SUN_DIR, 60);
  sunLight.updateMatrixWorld(); sunLight.target.updateMatrixWorld();
  const view = new THREE.Matrix4().lookAt(sunLight.position, c, new THREE.Vector3(0, 1, 0)).setPosition(sunLight.position).invert();
  const b = new THREE.Box3();
  for (const x of [-0.3, W + 0.3]) for (const z of [-0.3, D + TD]) for (const y of [0, WALL_H + 0.1]) b.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(view));
  Object.assign(sunLight.shadow.camera, { left: b.min.x, right: b.max.x, bottom: b.min.y, top: b.max.y, near: -b.max.z - 3, far: -b.min.z + 3 });
  sunLight.shadow.camera.updateProjectionMatrix();
}

// Outside the house (founder 2026-12-08 and 2026-12-09): a garden plot like an architect's model, a wooden terrace along
// the south side that the living room and the entrance open onto, a pool in front of the living room, loungers, lamps
// that light up at night, and trees behind the house.
const NIGHT = { lights: [], pools: [], group: null, bulbs: new THREE.MeshBasicMaterial({ color: 0x9ca3af }), water: null };
const TREE = [0x6d8f57, 0x7d9c62, 0x5f8450];
function villaOutside(g) {
  const G = 3.2; // garden around the house and the terrace
  vb(W + G * 2, 0.3, D + TD + G * 2, 0x9fb083, W / 2, -0.5, (D + TD) / 2, { kind: "ground" });
  vb(W + G * 2 + 0.3, 0.12, D + TD + G * 2 + 0.3, 0x55606b, W / 2, -0.7, (D + TD) / 2, { kind: "ground" });
  // Terrace deck (level with the floor) and a step down to the garden.
  const deck = canvasTex(256, 256, (ctx) => {
    for (let i = 0; i < 8; i++) { ctx.fillStyle = ["#b7a18a", "#ad967f", "#bca78f", "#b29c84"][i % 4]; ctx.fillRect(0, i * 32, 256, 32); ctx.fillStyle = "rgba(60,40,20,.4)"; ctx.fillRect(0, i * 32, 256, 2); }
  });
  deck.wrapS = deck.wrapT = THREE.RepeatWrapping;
  const dw = W + 0.24, dz = D + 0.12 + TD / 2, geo = new THREE.PlaneGeometry(dw, TD), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * dw) / 1.4, (uv.getY(i) * TD) / 1.4);
  const top = new THREE.Mesh(geo.rotateX(-Math.PI / 2), std(0xffffff, { map: deck, roughness: 0.85, userData: OWN }));
  top.position.set(W / 2, 0.004, dz); top.receiveShadow = true; g.add(top);
  vb(dw, 0.34, TD, 0x6f6153, W / 2, -0.172, dz, { kind: "ground" });
  vb(dw, 0.16, 0.45, 0x85745f, W / 2, -0.27, D + 0.12 + TD + 0.22, { kind: "ground" });
  // Pool in front of the living room.
  const sal = ROOMS.find((r) => r.place === "salon");
  const px = sal ? sal.x + sal.w / 2 : W / 2, pw = Math.min(11, (sal?.w || 10) + 0.5), pd = 3.4, pz = D + 0.3 + TD / 2 + 0.5, coping = 0xece7dd;
  for (const s of [-1, 1]) { vb(pw + 0.6, 0.07, 0.3, coping, px, 0.03, pz + s * (pd / 2 + 0.15)); vb(0.3, 0.07, pd, coping, px + s * (pw / 2 + 0.15), 0.03, pz); }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), std(0x5fb6cc, { roughness: 0.12, metalness: 0.1, emissive: 0x0e7490, emissiveIntensity: 0.22 }));
  water.rotation.x = -Math.PI / 2; water.position.set(px, 0.014, pz); water.receiveShadow = true; g.add(water);
  NIGHT.water = water;
  solid(px - pw / 2 - 0.3, pz - pd / 2 - 0.3, px + pw / 2 + 0.3, pz + pd / 2 + 0.3);
  // Loungers west of the pool.
  for (let i = 0; i < 3; i++) {
    const lx = px - pw / 2 - 1.6, lz = pz - 1.6 + i * 1.6;
    if (lx < 0.8) break;
    vb(1.85, 0.05, 0.68, 0x8d6f52, lx, 0.24, lz); vb(1.3, 0.09, 0.62, 0xf1ece1, lx + 0.25, 0.31, lz); vb(0.66, 0.09, 0.62, 0xf1ece1, lx - 0.66, 0.44, lz, { rz: -0.6 });
    for (const a of [-0.8, 0.8]) for (const b of [-0.28, 0.28]) vb(0.05, 0.22, 0.05, 0x6f553c, lx + a, 0.11, lz + b);
    solid(lx - 0.95, lz - 0.4, lx + 0.95, lz + 0.4); AO.push([lx, lz, 2.3, 1.1, 0]);
  }
  // Lamps on the terrace edge, and a light in the pool (on at night).
  NIGHT.group = new THREE.Group(); g.add(NIGHT.group);
  const lampXs = [], lz = D + 0.12 + TD - 0.35;
  for (let x = 1.5; x < W - 1; x += 6.5) lampXs.push(x);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 10, 8), NIGHT.bulbs, lampXs.length);
  lampXs.forEach((lx, i) => {
    vb(0.06, 1.0, 0.06, 0x17181b, lx, 0.5, lz); vb(0.2, 0.03, 0.2, 0x17181b, lx, 0.015, lz);
    heads.setMatrixAt(i, matrixAt(lx, 1.08, lz)); NIGHT.pools.push([lx, lz - 0.5, 4]);
  });
  heads.frustumCulled = false; g.add(heads);
  if (!SIMPLE) {
    const pl = new THREE.PointLight(0x38d5f8, 0, 9, 1.4); pl.position.set(px, 0.6, pz); pl.userData.on = 8; g.add(pl); NIGHT.lights.push(pl);
  }
  // Entrance: a mat, a canopy (walk view) and the house sign by the door.
  rug(2.0, 1.0, 0x2b2f36, RX + FOYER / 2, D + 0.9);
  vb(FOYER + 0.8, 0.12, 1.6, 0x2b2f36, RX + FOYER / 2, 2.85, D + 0.6, { layer: "walk" });
  const sign = canvasTex(1024, 256, (ctx) => {
    ctx.fillStyle = "#17181b"; ctx.beginPath(); ctx.roundRect(8, 8, 1008, 240, 40); ctx.fill();
    ctx.fillStyle = "#ffd60a"; ctx.beginPath(); ctx.arc(130, 128, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.font = "800 120px system-ui, sans-serif"; ctx.textBaseline = "middle"; ctx.fillText("Mevlüt HQ", 210, 134);
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), new THREE.MeshBasicMaterial({ map: sign, transparent: true, userData: OWN }));
  board.position.set(W + 1.5, 0.75, D + 1.0); g.add(board);
  for (const dx of [-0.9, 0.9]) vb(0.06, 0.95, 0.06, 0x17181b, W + 1.5 + dx, 0.1, D + 0.97);
  // Trees behind the house and a few in front (fewer on a weak device): soft round crowns on thin trunks.
  const trunk = new THREE.CylinderGeometry(0.06, 0.1, 1.3, 6), crown = mergeGeometries([[0, 0, 0, 0.8], [0.45, -0.25, 0.2, 0.55], [-0.4, -0.2, -0.25, 0.58], [0.05, 0.45, -0.1, 0.55]].map(([x, y, z, s]) => new THREE.SphereGeometry(s, SIMPLE ? 7 : 10, SIMPLE ? 5 : 8).translate(x, y, z)));
  const step = SIMPLE ? 8 : 4.6, spots = [], r = rng(5);
  for (let x = 0; x <= W + 1; x += step) spots.push([x + r() * 1.2, -1.9]);
  for (let z = 2.5; z <= D + TD; z += step) spots.push([-1.9, z + r()]);
  for (let z = 4; z <= D - 2; z += step * 2) spots.push([W + 1.9, z + r()]);
  if (SIMPLE) {
    for (const [i, [x, z]] of spots.entries()) { const k = 0.8 + r() * 0.35; toStatic("flat", "all", trunk, matrixAt(x, 0.25, z), new THREE.Color(0x7a5b40)); toStatic("flat", "all", crown, matrixAt(x, 1.25 + k * 0.3, z, 0, r() * 6, 0, k, k, k), new THREE.Color(TREE[i % 3])); }
    return;
  }
  const tI = new THREE.InstancedMesh(trunk, std(0x7a5b40, { roughness: 1 }), spots.length), cI = new THREE.InstancedMesh(crown, std(0xffffff, { roughness: 0.95 }), spots.length);
  spots.forEach(([x, z], i) => { const s = 0.8 + r() * 0.35; tI.setMatrixAt(i, matrixAt(x, 0.25, z)); cI.setMatrixAt(i, matrixAt(x, 1.25 + s * 0.3, z, 0, r() * 6, 0, s, s, s)); cI.setColorAt(i, new THREE.Color(TREE[i % 3])); });
  tI.castShadow = cI.castShadow = !SIMPLE; cI.receiveShadow = true; tI.frustumCulled = cI.frustumCulled = false; g.add(tI, cI);
}

async function start() {
  stage.classList.add("on");
  stage.prepend(renderer.domElement);
  renderer.domElement.setAttribute("role", "img");
  renderer.domElement.setAttribute("aria-label", "Ofis villası: her oda bir birim, masadaki karakter bir Claude oturumu. Liste aşağıda.");
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = SIMPLE ? 0.95 : 0.98;
  // A phone or a weak device gets the simple look: no shadows, fewer trees, a lower pixel ratio (founder 2026-12-09).
  const small = SIMPLE;
  stage.dataset.simple = small ? "1" : "0";
  renderer.shadowMap.enabled = !small;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // see stepShadows()
  hemiLight = new THREE.HemisphereLight(0xffffff, 0xd9c7a8, 1.5);
  scene.add(hemiLight);
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  scene.add(sun.target);
  sun.castShadow = !small;
  sun.shadow.mapSize.set(3072, 3072);
  sun.shadow.radius = 2.5;
  sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.035; // no stripes on furniture and leaves
  sunLight = sun;
  scene.add(sun);

  const loader = new GLTFLoader();
  await Promise.all(MODEL_FILES.map((n) => loader.loadAsync(`/office/models/${fileOf(n)}.glb`).then((g) => { M[n] = g; }).catch(() => { /* a missing model only drops that item */ })));
  if (!M.ofis_masa_bos || !PEOPLE.some((p) => M[p])) throw new Error("models");
  try { const r = await fetch(PERSONA_URL, { cache: "no-store" }); if (r.ok) Object.assign(PERSONAS, (await r.json()).personas || {}); } catch { /* the page makes personas from the role */ }
  DESK_Y = new THREE.Box3().setFromObject(M.ofis_masa_bos.scene).max.y;
  makeScreens();
  clockEl = el("div", { class: "of-clock", "aria-live": "off" });
  stage.append(clockEl);

  makePlan();
  buildOffice();
  buildPeople();

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !reduce;
  controls.enableRotate = true;
  controls.minPolarAngle = THREE.MathUtils.degToRad(35);
  controls.maxPolarAngle = THREE.MathUtils.degToRad(62);
  controls.minAzimuthAngle = THREE.MathUtils.degToRad(15);
  controls.maxAzimuthAngle = THREE.MathUtils.degToRad(75);
  controls.minZoom = 0.8; controls.maxZoom = 4;
  controls.screenSpacePanning = true;
  // Map style (founder 2026-11-13): drag pans, the wheel and a pinch zoom toward the pointer, right drag turns.
  controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
  controls.zoomToCursor = true;
  setupWalk();
  new ResizeObserver(resize).observe(stage);
  resize();
  renderer.domElement.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8) pick(e);
    down = null;
  });
  stage.dataset.ready = "1";
  setInterval(applyDaylight, 60000);
  requestAnimationFrame(animate);
  enqueueMail(mail);
  startNextMail();
}

plan = layout();
makePlan();
renderList();
if (renderer && stage) {
  start().catch(() => {
    // 3D could not start (models or WebGL): keep the list only.
    stage.classList.remove("on");
    renderer.domElement.remove();
    renderer = null;
    no3d("3D ofis bu cihazda açılamadı. Liste ve görevler çalışmaya devam ediyor.");
  });
} else no3d("3D ofis bu cihazda açılamadı. Liste ve görevler çalışmaya devam ediyor.");
ready3d = true;

// ---------- big view: full screen button and the full page (founder 2026-11-13) ----------
// "Tam ekran" uses the Fullscreen API on the stage; where that is not allowed (iOS Safari) the stage covers the
// window instead. Esc or "Kapat" leaves both. On /admin/office/full the board is a side panel that opens and closes.
const fullBtn = document.getElementById("of-full-btn");
const fullX = document.getElementById("of-full-x");
const isMax = () => document.fullscreenElement === stage || stage?.classList.contains("of-max");
function syncFull() {
  const on = isMax();
  if (fullX) fullX.hidden = !on;
  if (fullBtn) fullBtn.hidden = on;
  document.documentElement.style.overflow = stage?.classList.contains("of-max") ? "hidden" : "";
}
async function enterFull() {
  if (!stage) return;
  try {
    if (stage.requestFullscreen && document.fullscreenEnabled !== false) await stage.requestFullscreen();
    else throw new Error("no fullscreen");
  } catch { stage.classList.add("of-max"); }
  syncFull();
}
async function exitFull() {
  if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch { /* already out */ } }
  stage?.classList.remove("of-max");
  syncFull();
}
fullBtn?.addEventListener("click", enterFull);
fullX?.addEventListener("click", exitFull);
document.addEventListener("fullscreenchange", syncFull);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && stage?.classList.contains("of-max")) exitFull(); });
const boardToggle = document.getElementById("of-board-toggle");
if (boardToggle && mainEl) {
  if (innerWidth < 1000) { mainEl.classList.add("closed"); boardToggle.setAttribute("aria-expanded", "false"); }
  boardToggle.addEventListener("click", () => {
    const closed = mainEl.classList.toggle("closed");
    boardToggle.setAttribute("aria-expanded", String(!closed));
  });
}

// ---------- the meeting room is full while people talk (founder 2026-12-08 and 2026-12-22) ----------
// Everyone who wrote in office_messages in the last 60 minutes sits at the meeting table (nobody did: the writers of
// the last 10 messages), at most 8, or 6 on a phone; public/office-meeting.js decides who. When the page opens they
// already sit. A new message: its writer walks in and sits, the reader comes too for a while (to 'ceo' the CEO, to
// 'all' the CEO and up to two free people, to an id that person). Whoever has been silent for an hour walks back to the
// desk. The writer of the newest message talks and has the bubble (first 120 characters, a tap opens all of it in the
// side panel); several new messages, for example a question and its answer, are shown one after the other.
// Text always goes in through textContent (el()), and anything that looks like a link, an email, a key or a long
// number is hidden in the bubble. MTG and atTable() are at "people, bubbles and labels", the chairs in furnishMeeting().
const MTG_KIND = { info: "bilgi", done: "bitti", question: "soru", answer: "cevap", blocked: "takıldı", owner: "sahip" };
const LINE_S = 5, STAY_S = 20; // seconds per bubble when more are waiting, and how long a reader stays after the last one
const mtgEl = el("div", { class: "of-mtg" });
const mtgStrip = el("button", { type: "button", class: "of-mstrip", hidden: "" });
stage?.append(mtgEl, mtgStrip);
let mtgSeen = null; // ids of the messages that were already here
let mtgLines = []; // new messages that wait for their bubble
const mtgGuests = new Set(), mtgListen = new Set(); // readers who came for a message, and listeners of one to everybody
let mtgCur = null, mtgB = null; // the message in the bubble, and its element (its place on the screen: MTG.rect)
let mtgT = 0, mtgWait = 0, mtgTick = 0;
function maskText(t) { return String(t || "").replace(/\S+@\S+|https?:\/\/\S+|\b[A-Za-z0-9_-]{28,}\b|\d{7,}/g, "…"); }
function shortText(t) { const s = maskText(t).replace(/\s+/g, " ").trim(); return s.length > 120 ? s.slice(0, 120).trimEnd() + "..." : s; }
const personOf = (id) => people.find((q) => q.agent.id === id);
const mtgIdle = (q) => !q.walking && !q.meeting && (!q.life || q.life.state === "desk"); // no break, no letter on the way
const mtgFree = (q) => !!q.actor && mtgIdle(q);
const mtgSits = (q) => atTable(q) && q.life.state === "do";
const mtgMax = () => (SIMPLE || (stage?.clientWidth || 9999) < 600 ? 6 : 8);
// Called on load and after every poll.
function mtgTake() {
  const fresh = mtgSeen ? messages.filter((m) => !mtgSeen.has(m.id) && !isKarakter(m) && Date.now() - timeOf(m.created_at) < 10 * 60 * 1000).sort(byAge).slice(-6) : [];
  mtgSeen = new Set(messages.map((m) => m.id));
  if (!messages.length) { mtgLines = []; mtgGuests.clear(); mtgListen.clear(); } // no messages: an empty room
  for (const m of fresh) {
    if (m.from_id !== "owner" && !personOf(m.from_id)) continue; // unknown writer: only in the list
    if (!mtgLines.length) mtgWait = 0;
    mtgLines.push(m);
    for (const id of mtgReaders(m)) { const set = m.to_id === "all" ? mtgListen : mtgGuests; set.delete(id); set.add(id); } // the newest last
  }
  mtgSync();
}
function mtgReaders(m) {
  const here = (q) => q?.actor && q.agent.status !== "offline" && q.agent.id !== m.from_id;
  if (m.to_id === "all") {
    const idle = people.filter((q) => here(q) && q.agent.status === "idle" && q.agent.id !== "ceo" && mtgFree(q)).sort(() => Math.random() - 0.5).slice(0, 2);
    return mtgListen.size ? [] : [personOf("ceo"), ...idle].filter(here).map((q) => q.agent.id);
  }
  return here(personOf(m.to_id)) ? [m.to_id] : [];
}
// Who should be at the table now, and on which chair (everybody keeps the chair they have).
function mtgSync() {
  const known = new Set(slots.filter((s) => s.agent).map((s) => s.agent.id));
  const next = meetingPlan({ messages, known, now: Date.now(), max: mtgMax(), seated: MTG.ids, guests: [...mtgGuests], listeners: [...mtgListen] });
  const changed = next.ids.join() !== MTG.shown;
  Object.assign(MTG, { ids: next.ids, shown: next.ids.join(), top: next.message });
  for (const id of [...MTG.seat.keys()]) if (!next.ids.includes(id)) MTG.seat.delete(id);
  const taken = new Set(MTG.seat.values());
  for (const id of next.ids) if (!MTG.seat.has(id)) { let i = 0; while (taken.has(i)) i++; taken.add(i); MTG.seat.set(id, i); }
  if (!mtgCur || !MTG.top) mtgSay(MTG.top);
  if (!changed) return;
  const names = next.ids.map((id) => el("b", {}, who(id))), shown = (stage?.clientWidth || 0) < 600 ? 1 : 2;
  mtgStrip.replaceChildren("Toplantıda: ", ...(names.length <= shown ? names.flatMap((b, i) => (i ? [" ile ", b] : [b])) : [...names.slice(0, shown).flatMap((b, i) => (i ? [", ", b] : [b])), ` ve ${names.length - shown} kişi daha`]));
  mtgStrip.hidden = !names.length;
  if (stage) stage.dataset.mtgWho = next.ids.join(",");
  renderList();
  if (selected && agents.some((a) => a.id === selected)) openPanel(selected, true);
}
// Send people to the table or back to the desk. now: at once, without walking (page open, new people, reduced motion).
function mtgMove(now = reduce) {
  if (MEET.x === null) return;
  for (const p of people) {
    const seat = MEET.seats[MTG.seat.get(p.agent.id)];
    if (atTable(p)) {
      if (!seat && p.life.state !== "back") mtgLeave(p);
      continue;
    }
    if (!seat || !mtgIdle(p) || (!p.actor && !mtgBody(p))) continue; // busy: as soon as they are free
    if (now) { leaveChair(p); p.life = { ...p.life, state: "go", kind: "mtg", target: seat, path: null }; arrive(p); atOnce(p); } else { goTo(p, seat, "mtg"); react(p); }
  }
}
// Someone whose session is closed but who wrote in the last hour was in the meeting, so they get a body for it.
function mtgBody(p) {
  if (p.agent.status !== "offline") return false;
  const made = makeActor(p.agent);
  if (!made) return false;
  Object.assign(p, made);
  p.actor.userData.agentId = p.agent.id;
  p.actor.position.set(p.slot.x, 0, p.slot.z + DESK_Z.rest);
  peopleGroup.add(p.actor);
  return true;
}
function mtgLeave(p) {
  const L = p.life;
  if (reduce) { backFromMtg(p); return; }
  if (!L.path) { L.path = pathTo(p.slot, L.target); Object.assign(L, lens(L.path)); } // already sat here when the page opened
  leave(p);
}
// Back at the desk after a meeting; someone whose session is closed goes away again.
function backFromMtg(p) {
  if (p.agent.status !== "offline") { home(p, reduce); return; }
  dropActor(p);
  Object.assign(p, { actor: null, life: null, walking: false });
}
// The bubble of one message.
function mtgSay(m) {
  mtgCur = m; mtgT = 0;
  mtgB?.remove(); mtgB = null;
  if (stage) stage.dataset.mtg = m ? m.id : "";
  if (!m) return;
  mtgB = el("button", { type: "button", class: "of-mb k-" + m.kind, style: "display:none" }, el("span", {}, el("b", {}, who(m.from_id) + ": "), shortText(m.text)));
  mtgB.addEventListener("click", (e) => { e.stopPropagation(); openMsgPanel(m); });
  mtgEl.append(mtgB);
  mtgStrip.className = "of-mstrip k-" + m.kind;
}
// The whole thread of a message: what it began with, and every reply.
function openMsgPanel(msg) {
  if (!panel || !msg) return;
  selected = null;
  const { root: m, replies } = threads(messages).find((t) => t.root.id === msg.id || t.replies.some((r) => r.id === msg.id)) || { root: msg, replies: [] };
  const row = (k, v) => [el("dt", {}, k), el("dd", {}, v || "-")];
  pTitle.replaceChildren("Toplantı Odası");
  pBody.replaceChildren(...row("Kimden", who(m.from_id)), ...row("Kime", m.to_id === "all" ? "herkes" : who(m.to_id)),
    ...row("Tür", MTG_KIND[m.kind] || m.kind), ...row("Saat", ny(m.created_at)), ...row("Mesaj", el("span", { class: "of-mfull" }, m.text)),
    ...replies.flatMap((r) => row("Cevap: " + who(r.from_id), el("span", { class: "of-mfull" }, r.text))));
  panel.classList.add("on");
  syncBubbles();
}
function stepMtg(dt) {
  if (MEET.x === null) return;
  if ((mtgTick += dt) > 5) { mtgTick = 0; mtgSync(); } // the hour of silence runs out without a new message too
  mtgMove();
  mtgT += dt;
  if (mtgLines.length) {
    // The next bubble opens when its writer sits (a busy writer: after 25 s anyway).
    mtgWait += dt;
    const p = personOf(mtgLines[0].from_id);
    if ((!p || mtgSits(p) || mtgWait > 25) && (mtgT > LINE_S || !mtgCur)) { mtgSay(mtgLines.shift()); mtgWait = 0; }
  } else if (mtgT > STAY_S) {
    if (mtgGuests.size || mtgListen.size) { mtgGuests.clear(); mtgListen.clear(); mtgSync(); }
    if (mtgCur !== MTG.top && mtgCur?.id !== MTG.top?.id) mtgSay(MTG.top); // for example after a message of the owner
  }
  // The writer of the message in the bubble talks with the hands, with short pauses.
  const sp = !reduce && mtgCur ? personOf(mtgCur.from_id) : null;
  if (sp && mtgSits(sp) && mtgT % 7 < 5.5) sp.talk = 0.3;
}
const mtgV = new THREE.Vector3();
window.__placeMeet = () => {
  MTG.rect = null;
  if (!mtgB || MEET.x === null) return;
  const W0 = stage.clientWidth, H0 = stage.clientHeight, p = personOf(mtgCur.from_id), seat = MEET.seats[MTG.seat.get(mtgCur.from_id)];
  // Over the speaker's name, or over their chair until they sit; a message of the owner stands over the table.
  if (p && mtgSits(p)) mtgV.set(p.actor.position.x, headY(p), p.actor.position.z); else mtgV.set(seat?.x ?? MEET.x, 1.8, seat?.z ?? MEET.z);
  const ok = seen(mtgV);
  mtgV.project(activeCam);
  let x = ((mtgV.x + 1) / 2) * W0, y = ((1 - mtgV.y) / 2) * H0;
  if (!ok || mtgV.z > 1 || x < -40 || x > W0 + 40 || y < -20 || y > H0 + 40) { mtgB.style.display = "none"; return; }
  mtgB.style.display = "";
  // Keep the bubble inside the stage (220 px wide, 160 on a phone).
  const bw = W0 < 600 ? 160 : 220, bh = mtgB.offsetHeight || 48;
  x = Math.max(bw / 2 + 6, Math.min(W0 - bw / 2 - 6, x)); y = Math.max(bh + 50, y - (p?.agent.status === "waiting_owner" ? 48 : 26));
  MTG.rect = { l: Math.round(x - bw / 2), r: Math.round(x + bw / 2), t: Math.round(y - bh), b: Math.round(y) };
  mtgB.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
};
window.__stepMtg = stepMtg;
// The strip: a tap moves the camera to the meeting room (smoothly, in both views).
mtgStrip.addEventListener("click", () => {
  if (MEET.x === null) return;
  focusRoom = meetRoom();
  if (walk.on) { const at = standNear(MEET.x, MEET.z, 2.4); if (at) flyWalk(at[0], at[1], MEET.x, MEET.z, -0.2); }
  else flyHome(MEET.x, MEET.z, stage.clientWidth < 600 ? 2.0 : 2.4);
});
mtgTake();
