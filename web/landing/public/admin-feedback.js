// Geri bildirim admin list (promovote.com/admin/geri-bildirim). Loads /admin/geri-bildirim.json and draws each item.
// Every text from people (and the founder's own answers) is set with textContent, never parsed as HTML.
// Answer and status go as same origin JSON posts to /admin/geri-bildirim/<id>/reply and /status.
(() => {
  const list = document.getElementById("fb-list");
  if (!list) return;
  const counts = document.getElementById("fb-counts");
  const pager = document.getElementById("fb-pager");
  const CAT = { idea: "Fikir", bug: "Hata", question: "Soru", complaint: "Şikayet" };
  const STATUS = { new: "Yeni", read: "Okundu", answered: "Cevaplandı", closed: "Kapandı" };
  const PLAT = { ios: "iOS", android: "Android", web: "Web" };
  const ERR = { not_found: "Bulunamadı.", no_reply: "Önce bir cevap yaz.", bad_reply: "Cevap 1 ile 2000 karakter arası olmalı.", bad_status: "Bilinmeyen durum.", no_key: "Bağlantı anahtarı (ADMIN_API_TOKEN) yok.", forbidden: "İzin yok." };
  const ny = new Intl.DateTimeFormat("tr-TR", { timeZone: "America/New_York", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const when = (iso) => { const d = new Date(iso || ""); return isNaN(d) ? "-" : ny.format(d); };
  const el = (tag, props = {}, kids = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "text") n.textContent = v;
      else if (k === "class") n.className = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    for (const c of kids) if (c) n.append(c);
    return n;
  };
  const state = { status: list.dataset.status || "", category: list.dataset.category || "", page: Number(list.dataset.page) || 1 };

  async function post(path, body) {
    try {
      const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" });
      const j = await r.json().catch(() => ({}));
      return r.ok && j.ok ? { ok: true } : { ok: false, error: j.error || "http_" + r.status };
    } catch { return { ok: false, error: "fetch_failed" }; }
  }

  function item(x) {
    const msg = el("p", { class: "fb-msg", role: "status" });
    const say = (text, kind) => { msg.textContent = text; msg.className = "fb-msg" + (kind ? " " + kind : ""); };
    const meta = el("div", { class: "fb-meta" }, [
      el("span", { class: "fb-cat", text: CAT[x.category] || x.category }),
      el("span", { text: when(x.createdAt) }),
      el("span", { text: x.appVersion ? `PromoVote ${x.appVersion}` : "Sürüm yok" }),
      el("span", { text: [PLAT[x.platform] || x.platform, x.osVersion].filter(Boolean).join(" ") || "Platform yok" }),
      x.deviceModel ? el("span", { text: x.deviceModel }) : null,
      x.lang ? el("span", { text: String(x.lang).toUpperCase() }) : null,
      el("span", { text: x.account === "signed_in" ? "Hesaplı" : "Misafir" }),
    ]);
    const select = el("select", { "aria-label": "Durum" });
    for (const [k, l] of Object.entries(STATUS)) { const o = el("option", { value: k, text: l }); if (k === x.status) o.selected = true; select.append(o); }
    select.addEventListener("change", async () => {
      const before = x.status;
      say("Kaydediliyor");
      const r = await post(`/admin/geri-bildirim/${encodeURIComponent(x.id)}/status`, { status: select.value });
      if (r.ok) { x.status = select.value; say("Durum kaydedildi.", "ok"); } else { select.value = before; say(ERR[r.error] || "Kaydedilemedi, tekrar dene.", "err"); }
    });
    const replyBox = x.reply ? el("div", {}, [
      el("p", { class: "fb-meta", text: `Cevabın (${when(x.repliedAt)}), ${x.replySeenAt ? "kişi gördü" : "kişi henüz görmedi"}` }),
      el("p", { class: "fb-reply", text: x.reply }),
    ]) : null;
    const ta = el("textarea", { maxlength: "2000", "aria-label": "Cevap", placeholder: x.reply ? "Cevabı değiştir (kişi yeniden yeni cevap olarak görür)" : "Cevap yaz (uygulamada kişinin Profil sekmesinde görünür)" });
    const btn = el("button", { type: "button", text: x.reply ? "Cevabı güncelle" : "Cevabı gönder" });
    btn.addEventListener("click", async () => {
      const reply = ta.value.trim();
      if (!reply) { say("Önce bir cevap yaz.", "err"); return; }
      btn.disabled = true; say("Gönderiliyor");
      const r = await post(`/admin/geri-bildirim/${encodeURIComponent(x.id)}/reply`, { reply });
      btn.disabled = false;
      if (r.ok) load("Cevap gönderildi, uygulamada görünür."); else say(ERR[r.error] || "Gönderilemedi, tekrar dene.", "err");
    });
    return el("article", { class: "fb-item" + (x.status === "new" ? " fb-new" : "") }, [
      meta,
      el("p", { class: "fb-text", text: x.text }),
      replyBox,
      el("div", { class: "fb-row" }, [el("label", { class: "fb-meta", text: "Durum " }, [select])]),
      ta,
      el("div", { class: "fb-row" }, [btn]),
      msg,
    ]);
  }

  async function load(note = "") {
    const q = new URLSearchParams({ page: String(state.page) });
    if (state.status) q.set("status", state.status);
    if (state.category) q.set("category", state.category);
    let d;
    try { d = await (await fetch(`/admin/geri-bildirim.json?${q}`, { credentials: "same-origin" })).json(); } catch { d = { ok: false, error: "fetch_failed" }; }
    list.replaceChildren();
    pager.replaceChildren();
    if (!d.ok) { counts.textContent = ERR[d.error] || "Liste şu an okunamadı. Biraz sonra tekrar dene."; return; }
    if (d.ready === false) { counts.textContent = "Geri bildirim tablosu henüz canlı veritabanında yok (göç 0041 uygulanınca açılır)."; return; }
    const c = d.counts || {};
    counts.textContent = `Toplam ${d.total} (bu süzgeçte). Yeni ${c.new || 0}, okundu ${c.read || 0}, cevaplandı ${c.answered || 0}, kapandı ${c.closed || 0}.${note ? " " + note : ""}`;
    if (!d.items.length) list.append(el("p", { class: "empty", text: "Bu süzgeçte geri bildirim yok." }));
    for (const x of d.items) list.append(item(x));
    if (d.pages > 1) {
      const go = (p) => { state.page = p; const u = new URL(location.href); u.searchParams.set("page", String(p)); history.replaceState(null, "", u); load(); };
      if (state.page > 1) pager.append(el("button", { type: "button", text: "‹ Önceki", onclick: () => go(state.page - 1) }));
      pager.append(el("span", { class: "dim", text: `Sayfa ${state.page} / ${d.pages}` }));
      if (state.page < d.pages) pager.append(el("button", { type: "button", text: "Sonraki ›", onclick: () => go(state.page + 1) }));
    }
  }
  load();
})();
