// Geri bildirim (in-app feedback) admin page, 2026-12-09: promovote.com/admin/geri-bildirim. Docs: docs/geri-bildirim.md.
// Behind the same admin login as the other admin pages. A product switcher sits at the top; only PromoVote is
// connected (its API, GET /v1/admin/feedback with ADMIN_API_TOKEN), the other apps show "bağlanmadı".
// The page itself carries no user text: public/admin-feedback.js loads /admin/geri-bildirim.json and draws every item
// with textContent (never innerHTML). Writes (answer, status) are same origin JSON posts to this Worker, which passes
// them on to the API with ADMIN_API_TOKEN, like the office note flow.

export const FB_PRODUCTS = [
  ["promovote", "PromoVote", null],
  ["haulingempire", "Hauling Empire", "Hauling Empire geri bildirimleri kendi Supabase tablosunda (public.feedback) ve oyunun kendi yönetim ekranında duruyor. Buraya salt okunur bağlama önerisi docs/geri-bildirim.md içinde."],
  ["poleris", "Poleris", "Poleris uygulamasında henüz bu sayfaya bağlı bir geri bildirim ucu yok. Bağlama önerisi docs/geri-bildirim.md içinde."],
  ["lovelet", "Dovelet", "Dovelet uygulamasında henüz bu sayfaya bağlı bir geri bildirim ucu yok. Bağlama önerisi docs/geri-bildirim.md içinde."],
  ["dropolis", "Dropolis", "Dropolis oyununda henüz bu sayfaya bağlı bir geri bildirim ucu yok. Bağlama önerisi docs/geri-bildirim.md içinde."],
];
const STATUS = [["", "Hepsi"], ["new", "Yeni"], ["read", "Okundu"], ["answered", "Cevaplandı"], ["closed", "Kapandı"]];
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
.fb-cat{padding:3px 10px;border-radius:99px;font-size:12px;font-weight:700;background:var(--surface-2);color:#fff}.fb-new{border-color:var(--lime)}
</style>`;

function switcher(prod) {
  return `<nav class="fb-sw" aria-label="Ürün">${FB_PRODUCTS.map(([k, n, off]) => `<a href="/admin/geri-bildirim?p=${k}" class="${k === prod ? "on" : ""}"${k === prod ? ' aria-current="page"' : ""}>${esc(n)}${off ? ' <span class="dim">(bağlanmadı)</span>' : ""}</a>`).join("")}</nav>`;
}

function pageBody(prod, url) {
  const p = FB_PRODUCTS.find(([k]) => k === prod);
  const head = `${CSS}<div class="top"><h1>Geri bildirim</h1></div><p class="countries" style="margin-top:-12px">Uygulama içinden gelen fikir, hata, soru ve şikayetler. Saatler New York saati. Cevabın uygulamada kişinin Profil sekmesinde görünür.</p>${switcher(prod)}`;
  if (p[2]) return `${head}<p class="empty"><b>${esc(p[1])}: bağlanmadı.</b> ${esc(p[2])}</p>`;
  const status = pick(STATUS, url.searchParams.get("status") || "");
  const category = pick(CATS, url.searchParams.get("category") || "");
  const page = Math.max(1, Math.min(1000, Math.floor(+url.searchParams.get("page") || 1)));
  const sel = (name, label, list, v) => `<label>${label}<select name="${name}">${list.map(([k, l]) => `<option value="${k}"${k === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>`;
  return `${head}<form class="fb-filters" method="get" action="/admin/geri-bildirim"><input type="hidden" name="p" value="promovote">${sel("status", "Durum", STATUS, status)}${sel("category", "Tür", CATS, category)}<button type="submit">Süz</button></form>
<p class="countries" id="fb-counts" aria-live="polite">Yükleniyor</p>
<div id="fb-list" class="fb-list" data-status="${esc(status)}" data-category="${esc(category)}" data-page="${page}"></div>
<div class="fb-pager" id="fb-pager"></div>
<noscript><p class="empty">Bu sayfa için JavaScript gerekli.</p></noscript>
<script src="/admin-feedback.js?v=1" defer></script>`;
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

/** Handles /admin/geri-bildirim*; returns null for other paths. The caller has already checked the admin login. */
export async function handleFeedbackAdmin(request, env, url, path, { adminPage, ADMIN_HEADERS, reviewApi }) {
  if (path === "/admin/geri-bildirim") {
    if (request.method !== "GET") return new Response("Method not allowed", { status: 405, headers: ADMIN_HEADERS });
    const p0 = url.searchParams.get("p");
    const prod = FB_PRODUCTS.some(([k]) => k === p0) ? p0 : "promovote";
    // With ?p=promovote the PromoVote group is lit in the navigation; without it, the Durum group.
    return adminPage(p0 === "promovote" ? `${path}?p=promovote` : path, "Geri bildirim", pageBody(prod, url));
  }
  if (path === "/admin/geri-bildirim.json") {
    const q = new URLSearchParams();
    const status = pick(STATUS, url.searchParams.get("status") || ""), category = pick(CATS, url.searchParams.get("category") || "");
    if (status) q.set("status", status);
    if (category) q.set("category", category);
    q.set("page", String(Math.max(1, Math.min(1000, Math.floor(+url.searchParams.get("page") || 1)))));
    const r = await reviewApi(env, "GET", `/v1/admin/feedback?${q}`);
    return r.ok ? json({ ok: true, ...r.data }, 200, ADMIN_HEADERS) : json({ ok: false, error: r.reason }, 502, ADMIN_HEADERS);
  }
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
