// Geri bildirim (in-app feedback) admin page, 2026-12-09: promovote.com/admin/geri-bildirim. Docs: docs/geri-bildirim.md.
// Behind the same admin login as the other admin pages. A product switcher sits at the top; PromoVote (its API,
// GET /v1/admin/feedback with X-Admin-Token) and Dropolis (dropolis-api through the service binding DROPOLIS,
// GET /v1/admin/feedback with Authorization: Bearer, the same ADMIN_API_TOKEN, 2026-12-10) are connected, the other
// apps show "bağlanmadı".
// The page itself carries no user text: public/admin-feedback.js loads /admin/geri-bildirim.json and draws every item
// with textContent (never innerHTML). Writes (answer, status) are same origin JSON posts to this Worker, which passes
// them on to the API with ADMIN_API_TOKEN, like the office note flow.

export const FB_PRODUCTS = [
  ["promovote", "PromoVote", null],
  ["haulingempire", "Hauling Empire", "Hauling Empire geri bildirimleri kendi Supabase tablosunda (public.feedback) ve oyunun kendi yönetim ekranında duruyor. Buraya salt okunur bağlama önerisi docs/geri-bildirim.md içinde."],
  ["poleris", "Poleris", "Poleris uygulamasında henüz bu sayfaya bağlı bir geri bildirim ucu yok. Bağlama önerisi docs/geri-bildirim.md içinde."],
  ["lovelet", "Dovelet", "Dovelet uygulamasında henüz bu sayfaya bağlı bir geri bildirim ucu yok. Bağlama önerisi docs/geri-bildirim.md içinde."],
  ["dropolis", "Dropolis", null],
];
const STATUS = [["", "Hepsi"], ["new", "Yeni"], ["read", "Okundu"], ["answered", "Cevaplandı"], ["closed", "Kapandı"]];
// dropolis-api knows only new, answered and closed (no "read"); its team side is list, reply and close.
const DRO_STATUS = [["", "Hepsi"], ["new", "Yeni"], ["answered", "Cevaplandı"], ["closed", "Kapandı"]];
const statusList = (prod) => (prod === "dropolis" ? DRO_STATUS : STATUS);
const CATS = [["", "Hepsi"], ["idea", "Fikir"], ["bug", "Hata"], ["question", "Soru"], ["complaint", "Şikayet"]];
const ID_RE = /^[a-f0-9-]{36}$/;

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pick = (list, v) => (list.some(([k]) => k === v) ? v : "");

const CSS = `<style>
.fb-sw{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 18px}.fb-sw a{padding:8px 14px;border-radius:99px;background:var(--surface);color:var(--muted);text-decoration:none;font-weight:600;font-size:14px;border:1px solid var(--line)}
.fb-sw a.on{background:var(--lime);color:#0a0a0f;border-color:var(--lime)}.fb-sw a .dim{font-weight:500}.fb-sw a.on .dim{color:#0a0a0f;opacity:.75}
.fb-filters{display:flex;gap:12px;flex-wrap:wrap;align-items:end;margin:0 0 16px}.fb-filters label{display:grid;gap:6px;font-size:13px;color:var(--muted)}
.fb-filters select,.fb-item select,.fb-item textarea{padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:var(--surface-2);color:#fff;font:inherit}
.fb-filters button,.fb-item button,.fb-pager button{padding:10px 16px;border-radius:10px;border:0;background:var(--lime);color:#0a0a0f;font:700 14px inherit;cursor:pointer;min-height:44px}
.fb-pager button{background:var(--surface);color:#fff;border:1px solid var(--line)}.fb-pager{display:flex;gap:10px;align-items:center;justify-content:center;margin:16px 0}
.fb-list{display:grid;gap:14px}.fb-item{padding:18px;border-radius:16px;background:var(--surface);border:1px solid var(--line);display:grid;gap:10px}
.fb-meta{display:flex;gap:8px 14px;flex-wrap:wrap;font-size:13px;color:var(--muted)}.fb-meta b{color:#fff}.fb-text{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55;margin:0;font-size:15px}
.fb-reply{padding:12px;border-radius:12px;background:var(--surface-2);white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.fb-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.fb-item textarea{width:100%;min-height:90px;resize:vertical}.fb-msg{font-size:13px;color:var(--muted);min-height:18px}.fb-msg.err{color:#f87171}.fb-msg.ok{color:#4ade80}
.fb-item button.fb-close{background:var(--surface-2);color:#fff;border:1px solid var(--line)}
.fb-cat{padding:3px 10px;border-radius:99px;font-size:12px;font-weight:700;background:var(--surface-2);color:#fff}.fb-new{border-color:var(--lime)}
</style>`;

function switcher(prod) {
  return `<nav class="fb-sw" aria-label="Ürün">${FB_PRODUCTS.map(([k, n, off]) => `<a href="/admin/geri-bildirim?p=${k}" class="${k === prod ? "on" : ""}"${k === prod ? ' aria-current="page"' : ""}>${esc(n)}${off ? ' <span class="dim">(bağlanmadı)</span>' : ""}</a>`).join("")}</nav>`;
}

function pageBody(prod, url) {
  const p = FB_PRODUCTS.find(([k]) => k === prod);
  const head = `${CSS}<div class="top"><h1>Geri bildirim</h1></div><p class="countries" style="margin-top:-12px">Uygulama içinden gelen fikir, hata, soru ve şikayetler. Saatler New York saati. ${prod === "dropolis" ? "Cevabın oyunda oyuncuya görünür. Test hesaplarının mesajları gösterilmez." : "Cevabın uygulamada kişinin Profil sekmesinde görünür."}</p>${switcher(prod)}`;
  if (p[2]) return `${head}<p class="empty"><b>${esc(p[1])}: bağlanmadı.</b> ${esc(p[2])}</p>`;
  const status = pick(statusList(prod), url.searchParams.get("status") || "");
  const category = pick(CATS, url.searchParams.get("category") || "");
  const page = Math.max(1, Math.min(1000, Math.floor(+url.searchParams.get("page") || 1)));
  const sel = (name, label, list, v) => `<label>${label}<select name="${name}">${list.map(([k, l]) => `<option value="${k}"${k === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  return `${head}<form class="fb-filters" method="get" action="/admin/geri-bildirim"><input type="hidden" name="p" value="${esc(prod)}">${sel("status", "Durum", statusList(prod), status)}${sel("category", "Tür", CATS, category)}<button type="submit">Süz</button></form>
<p class="countries" id="fb-counts" aria-live="polite">Yükleniyor</p>
<div id="fb-list" class="fb-list" data-product="${esc(prod)}" data-status="${esc(status)}" data-category="${esc(category)}" data-page="${page}"></div>
<div class="fb-pager" id="fb-pager"></div>
<noscript><p class="empty">Bu sayfa için JavaScript gerekli.</p></noscript>
<script src="/admin-feedback.js?v=2" defer></script>`;
}

const json = (o, status, headers) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });

// Basic auth is sent by the browser on cross site posts too, so only same origin JSON requests may write.
async function readBody(request, url, headers) {
  if (request.headers.get("Origin") !== url.origin) return { res: json({ ok: false, error: "forbidden" }, 403, headers) };
  if (!(request.headers.get("Content-Type") || "").startsWith("application/json")) return { res: json({ ok: false, error: "bad_type" }, 415, headers) };
  const raw = await request.text();
  if (raw.length > 12000) return { res: json({ ok: false, error: "too_long" }, 413, headers) };
  try { return { body: JSON.parse(raw) }; } catch { return { body: null }; }
}

// ---------- Dropolis (dropolis-api, team side from commit c2dec5c on claude/dropolis-iap-server) ----------
// Called through the service binding DROPOLIS (Worker to Worker, never the public internet) with
// Authorization: Bearer ADMIN_API_TOKEN, the same shared secret promovote-api uses (it must also be set on dropolis-api).
const DRO_BASE = "https://dropolis-api.promovote.com";
const DRO_PAGE = 50;
const LANG_RE = /^[a-z]{2}(-[A-Z]{2})?$/;

export async function dropolisApi(env, method, path, body) {
  if (!env.ADMIN_API_TOKEN) return { ok: false, reason: "no_key" };
  if (!env.DROPOLIS) return { ok: false, reason: "no_binding", notLive: true };
  try {
    const res = await env.DROPOLIS.fetch(new Request(DRO_BASE + path, {
      method, headers: { Authorization: `Bearer ${env.ADMIN_API_TOKEN}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(8000),
    }));
    const data = await res.json().catch(() => null);
    if (res.ok && data && typeof data === "object") return { ok: true, data };
    const reason = data?.error?.code || "http_" + res.status;
    // Before the feedback version of dropolis-api is live, /v1/admin/* is an unknown route (404) or asks for a player
    // token (401); without migration 0005 the query fails (5xx). All of these mean "not live yet", never a page error.
    return { ok: false, reason, status: res.status, notLive: res.status === 401 || res.status === 404 || res.status >= 500 || !data };
  } catch { return { ok: false, reason: "fetch_failed", notLive: true }; }
}

// dropolis-api row (snake_case, diag JSON) to the shape admin-feedback.js draws. user_id is never passed on.
export function mapDropolisItem(r) {
  const d = r && typeof r.diag === "object" && r.diag ? r.diag : {};
  const s = (v, n) => (typeof v === "string" && v ? v.slice(0, n) : null);
  const num = (v) => (Number.isFinite(v) ? v : null);
  return {
    id: String(r.id || ""), category: r.category, text: String(r.text ?? ""), status: r.status,
    appVersion: s(r.app_version, 20), platform: s(r.platform, 10), osVersion: s(d.os, 60), deviceModel: s(d.device, 80),
    lang: s(r.lang, 10), mission: num(r.mission), level: num(d.level),
    reply: r.reply ?? null, replyLang: s(r.reply_lang, 10), repliedAt: r.replied_at ?? null, replySeenAt: r.reply_seen_at ?? null,
    createdAt: r.created_at ?? null, isTest: r.is_test === 1,
  };
}

async function dropolisList(env, url, headers) {
  const q = new URLSearchParams();
  const status = pick(DRO_STATUS, url.searchParams.get("status") || ""), category = pick(CATS, url.searchParams.get("category") || "");
  if (status) q.set("status", status);
  if (category) q.set("category", category);
  q.set("limit", "200");
  const r = await dropolisApi(env, "GET", `/v1/admin/feedback?${q}`);
  if (!r.ok) {
    if (r.notLive) return json({ ok: true, product: "dropolis", ready: false, why: r.reason }, 200, headers);
    return json({ ok: false, error: r.reason }, 502, headers);
  }
  // Test accounts stay out of the admin pages (CLAUDE.md, Dropolis is_test); only their number is shown.
  const all = (Array.isArray(r.data.items) ? r.data.items : []).map(mapDropolisItem);
  const items = all.filter((x) => !x.isTest && ID_RE.test(x.id));
  const pages = Math.max(1, Math.ceil(items.length / DRO_PAGE));
  const page = Math.min(pages, Math.max(1, Math.floor(+url.searchParams.get("page") || 1)));
  const c = r.data.counts && typeof r.data.counts === "object" ? r.data.counts : {};
  return json({
    ok: true, product: "dropolis", ready: true, items: items.slice((page - 1) * DRO_PAGE, page * DRO_PAGE),
    total: items.length, page, pages, hiddenTest: all.length - items.length, capped: all.length >= 200,
    counts: { new: +c.new || 0, answered: +c.answered || 0, closed: +c.closed || 0 },
  }, 200, headers);
}

async function dropolisWrite(request, env, url, id, what, headers) {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers });
  if (!ID_RE.test(id)) return json({ ok: false, error: "not_found" }, 404, headers);
  const { res, body } = await readBody(request, url, headers);
  if (res) return res;
  let payload;
  if (what === "reply") {
    const reply = typeof body?.reply === "string" ? body.reply.trim() : "";
    if (!reply || reply.length > 2000) return json({ ok: false, error: "bad_reply" }, 400, headers);
    payload = { reply, replyBy: "founder" };
    if (typeof body.replyLang === "string" && LANG_RE.test(body.replyLang)) payload.replyLang = body.replyLang;
  }
  const r = await dropolisApi(env, "POST", `/v1/admin/feedback/${id}/${what}`, payload || {});
  if (r.ok) return json({ ok: true }, 200, headers);
  // A 404 with the code not_found is a missing message; any other 401, 404 or 5xx means the server is not live yet.
  if (r.status === 404 && r.reason === "not_found") return json({ ok: false, error: "not_found" }, 404, headers);
  if (r.notLive) return json({ ok: false, error: "not_live" }, 503, headers);
  const code = { bad_reply: 400 }[r.reason] || 502;
  return json({ ok: false, error: r.reason }, code, headers);
}

/** Handles /admin/geri-bildirim*; returns null for other paths. The caller has already checked the admin login. */
export async function handleFeedbackAdmin(request, env, url, path, { adminPage, ADMIN_HEADERS, reviewApi }) {
  if (path === "/admin/geri-bildirim") {
    if (request.method !== "GET") return new Response("Method not allowed", { status: 405, headers: ADMIN_HEADERS });
    const p0 = url.searchParams.get("p");
    const prod = FB_PRODUCTS.some(([k]) => k === p0) ? p0 : "promovote";
    // With ?p=promovote or ?p=dropolis that product's group is lit in the navigation; without it, the Durum group.
    return adminPage(p0 === "promovote" || p0 === "dropolis" ? `${path}?p=${p0}` : path, "Geri bildirim", pageBody(prod, url));
  }
  if (path === "/admin/geri-bildirim.json") {
    if (url.searchParams.get("p") === "dropolis") return dropolisList(env, url, ADMIN_HEADERS);
    const q = new URLSearchParams();
    const status = pick(STATUS, url.searchParams.get("status") || ""), category = pick(CATS, url.searchParams.get("category") || "");
    if (status) q.set("status", status);
    if (category) q.set("category", category);
    q.set("page", String(Math.max(1, Math.min(1000, Math.floor(+url.searchParams.get("page") || 1)))));
    const r = await reviewApi(env, "GET", `/v1/admin/feedback?${q}`);
    return r.ok ? json({ ok: true, ...r.data }, 200, ADMIN_HEADERS) : json({ ok: false, error: r.reason }, 502, ADMIN_HEADERS);
  }
  const dm = path.match(/^\/admin\/geri-bildirim\/dropolis\/([^/]+)\/(reply|close)$/);
  if (dm) return dropolisWrite(request, env, url, dm[1], dm[2], ADMIN_HEADERS);
  const m = path.match(/^\/admin\/geri-bildirim\/([^/]+)\/(reply|status)$/);
  if (m) {
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: ADMIN_HEADERS });
    const [, id, what] = m;
    if (!ID_RE.test(id)) return json({ ok: false, error: "not_found" }, 404, ADMIN_HEADERS);
    const { res, body } = await readBody(request, url, ADMIN_HEADERS);
    if (res) return res;
    let payload;
    if (what === "reply") {
      const reply = typeof body?.reply === "string" ? body.reply.trim() : "";
      if (!reply || reply.length > 2000) return json({ ok: false, error: "bad_reply" }, 400, ADMIN_HEADERS);
      payload = { reply };
    } else {
      const status = typeof body?.status === "string" && STATUS.some(([k]) => k && k === body.status) ? body.status : null;
      if (!status) return json({ ok: false, error: "bad_status" }, 400, ADMIN_HEADERS);
      payload = { status };
    }
    const r = await reviewApi(env, "POST", `/v1/admin/feedback/${id}/${what}`, payload);
    if (r.ok) return json({ ok: true }, 200, ADMIN_HEADERS);
    const code = { not_found: 404, no_reply: 409, bad_reply: 400, bad_status: 400 }[r.reason] || 502;
    return json({ ok: false, error: r.reason }, code, ADMIN_HEADERS);
  }
  return null;
}
