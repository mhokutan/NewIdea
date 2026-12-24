// Fills the panel pages from ONE streamed answer (/admin/ozet.ndjson). Each line holds finished blocks made and escaped
// by the Worker: { h: { place: html } }. Holds no app names and no numbers of its own.
(() => {
  const root = document.getElementById("panel");
  const $ = (id) => document.getElementById(id);

  // Bar charts: touch, move or arrow keys show the day and its value.
  const pick = (bar) => {
    const fig = bar.closest("[data-bars]");
    fig.querySelectorAll("i.on").forEach((x) => x.classList.remove("on"));
    bar.classList.add("on");
    fig.querySelector("[data-say]").textContent = bar.dataset.t;
  };
  for (const ev of ["pointermove", "pointerdown"]) document.addEventListener(ev, (e) => { const b = e.target.closest?.(".bars-p i"); if (b) pick(b); });

  // Sections of the app page: remember what the owner opened, open the one a link points to.
  const boxes = [...document.querySelectorAll("details.p-box")];
  if (boxes.length) {
    const key = "acik:" + location.pathname;
    let open = null;
    try { open = JSON.parse(sessionStorage.getItem(key)); } catch { /* none */ }
    if (!Array.isArray(open)) open = matchMedia("(min-width:1000px)").matches ? ["oyuncu", "magaza"] : [];
    boxes.forEach((b) => {
      b.open = open.includes(b.id);
      b.addEventListener("toggle", () => { try { sessionStorage.setItem(key, JSON.stringify(boxes.filter((x) => x.open).map((x) => x.id))); } catch { /* private mode */ } });
    });
    const jump = () => { const t = $(location.hash.slice(1)); if (t) { if (t.tagName === "DETAILS") t.open = true; t.scrollIntoView(); } };
    addEventListener("hashchange", jump);
    document.querySelector(".jump")?.addEventListener("click", (e) => { const a = e.target.closest("a"); if (a && a.hash === location.hash) jump(); });
    if (location.hash) jump();
  }
  if (!root) return;

  const at = $("p-at"), btn = $("p-re");
  // "had": time of the numbers on the page, with its date, for the text of a failed refresh.
  let busy = false, last = 0, had = root.dataset.saved || "";
  const put = (h) => {
    for (const [k, html] of Object.entries(h)) {
      document.querySelectorAll(`[data-k="${CSS.escape(k)}"]`).forEach((el) => {
        if (el.innerHTML !== html) el.innerHTML = html;
        el.removeAttribute("aria-busy");
        el.classList.remove("late");
        delete el.dataset.part;
      });
    }
  };
  // Unfinished blocks: only where nothing older stands, so a full list is never swapped for a shorter one.
  const part = (p) => {
    for (const [k, html] of Object.entries(p)) document.querySelectorAll(`[data-k="${CSS.escape(k)}"][aria-busy]`).forEach((el) => { if (el.innerHTML !== html) el.innerHTML = html; el.dataset.part = "1"; el.classList.remove("late"); });
  };
  // The page stood open over midnight: yesterday is another day now, the old numbers go before the new day is written.
  const newDay = (day) => {
    if (root.dataset.day && day && root.dataset.day !== day) {
      document.querySelectorAll("[data-k]").forEach((el) => { if (el.dataset.k === "gun" || el.dataset.k === "badge") return; el.innerHTML = el.tagName === "DIV" ? '<span class="sk" aria-hidden="true"></span>' : ""; el.setAttribute("aria-busy", "true"); });
      had = "";
    }
    if (root.dataset.day && day) root.dataset.day = day;
  };
  const fail = (text) => {
    at.textContent = had ? `${text}. Eski veri: ${had}` : text;
    at.classList.add("bad");
    document.querySelectorAll("[data-k][aria-busy]").forEach((el) => { el.removeAttribute("aria-busy"); el.classList.remove("late");
      if (el.dataset.part) { delete el.dataset.part; el.insertAdjacentHTML("beforeend", '<p class="p-warn">Geri kalanı gelmedi. Yukarıdan yenile.</p>'); } else if (el.tagName === "DIV") el.innerHTML = '<p class="p-warn">Gelmedi. Yukarıdan yenile.</p>';
    });
  };
  const run = async () => {
    if (busy) return;
    busy = true;
    btn.classList.add("on");
    at.classList.remove("bad");
    if (last) at.textContent = "Yenileniyor";
    const late = setTimeout(() => { document.querySelectorAll("[data-k][aria-busy]").forEach((el) => { if (!el.dataset.part) el.classList.add("late"); }); at.textContent = "Bazıları geç geliyor"; }, 10000);
    const stop = new AbortController(), limit = setTimeout(() => stop.abort(), 45000);
    let done = false;
    try {
      const r = await fetch(root.dataset.src, { redirect: "manual", signal: stop.signal, headers: { Accept: "application/x-ndjson" } });
      const type = r.headers.get("Content-Type") || "";
      if (r.type === "opaqueredirect" || r.status === 401 || r.status === 403 || (r.ok && !type.includes("ndjson"))) return fail("Giriş süresi doldu, sayfayı yenile");
      if (r.status === 429) return fail("Çok sık yenilendi, 1 dakika bekle");
      if (!r.ok) return fail("Şu an açılamadı, biraz sonra yenile");
      const rd = r.body.getReader(), dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done: end } = await rd.read();
        buf += end ? dec.decode() : dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop();
        for (const l of lines) { if (!l) continue; const o = JSON.parse(l); if (o.start) newDay(o.day); if (o.h) put(o.h); if (o.p) part(o.p); if (o.end) { done = true; last = Date.now(); had = o.full; at.textContent = o.at; at.title = "New York saati"; } }
        if (end) break;
      }
      if (!done) fail("Yarıda kesildi, yenile");
    } catch {
      fail(navigator.onLine === false ? "İnternet yok" : "Yenilenemedi, tekrar dene");
    } finally {
      clearTimeout(late); clearTimeout(limit);
      btn.classList.remove("on");
      busy = false;
    }
  };
  btn.addEventListener("click", run);
  // The panel stays open on the phone for hours: refresh when it comes back after 5 minutes.
  document.addEventListener("visibilitychange", () => { if (!document.hidden && last && Date.now() - last > 300000) run(); });
  addEventListener("pageshow", (e) => { if (e.persisted && Date.now() - last > 60000) run(); });
  // Opened again within a minute: the saved numbers are enough. Saves one of the 20 requests a minute.
  const age = root.dataset.saved ? Number(root.dataset.age) : NaN;
  if (age < 60000 && !document.querySelector("[data-k] .p-warn")) { last = Date.now() - age; at.title = "New York saati"; } else run();
})();
