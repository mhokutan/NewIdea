// Home page (design hand-off 2026-12-14, TASARIM.md "ana"). The card plays today's real drop from the API
// (GET /v1/drop, the same 7 promos the app shows today). A shared link (/?v=<slug>) opens that promo first: from the
// promos built into the page, else GET /v1/promos/<slug>. No sample data: before the API answers the card says it is
// loading, and when it cannot, it says so. The website does not save calls: a call button never pretends it did;
// it explains that calls count in the app and offers the store for the device. Data text goes in through textContent.
(() => {
  const API = "https://api.promovote.com";
  const T = window.PV_T || ((k) => k);
  const lang = window.PV_LANG || "en";
  const t = (k, vars) => String(T(k)).replace(/\{(\w+)\}/g, (_, x) => (vars && x in vars ? String(vars[x]) : ""));
  const $ = (id) => document.getElementById(id);
  const q = new URLSearchParams(location.search);
  const wanted = (q.get("v") || "").slice(0, 120);
  const DATA = JSON.parse($("hm-data").textContent);
  const CREATORS = new Set(DATA.creators);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ua = navigator.userAgent || "";
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
  const SIZE = 7;
  const NS = "http://www.w3.org/2000/svg";
  const icon = (d) => { const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); p.setAttribute("fill", "none"); p.setAttribute("stroke", "currentColor"); p.setAttribute("stroke-width", "2.4"); s.append(p); return s; };
  const el = (tag, attrs = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); n.append(...kids.filter((k) => k !== null && k !== undefined)); return n; };

  // Language links: the current one is marked; each keeps a shared promo (?v=) open.
  document.querySelectorAll("[data-lang-link]").forEach((a) => {
    const l = a.dataset.langLink;
    if (l === lang) a.setAttribute("aria-current", "true");
    if (wanted) a.href = `/?lang=${l}&v=${encodeURIComponent(wanted)}`;
  });

  // Headline: as big as the design allows (77 px on a computer, 43 on a phone), smaller until both lines fit.
  function fitHeadline() {
    const h = $("hm-h1"); if (!h) return;
    const phone = innerWidth <= 860, max = phone ? 43 : 77, min = phone ? 30 : 46;
    h.classList.remove("wrap");
    let size = max; h.style.fontSize = size + "px";
    const fits = () => [...h.children].every((s) => s.scrollWidth <= h.clientWidth + 1);
    while (size > min && !fits()) { size -= 1; h.style.fontSize = size + "px"; }
    if (!fits()) h.classList.add("wrap");
  }
  fitHeadline();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitHeadline);
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(fitHeadline, 120); });

  // A promo from the page's own list (shared links to site promos work without the API).
  function fromPage(id) {
    const p = DATA.promos.find((x) => x.id === id);
    if (!p) return null;
    const tr = (window.PV_I18N && window.PV_I18N.promos[id]) || {};
    return {
      slug: p.id, title: (tr.title && (tr.title[lang] || tr.title.en)) || "",
      video: { mp4: `/media/${p.v}.mp4`, webm: `/media/${p.v}.webm`, poster: `/media/${p.v}-poster.jpg` },
      creator: { handle: p.c, name: p.n },
    };
  }
  const fromApi = (p) => ({ slug: p.slug || p.id, title: p.title || "", video: p.video || {}, creator: { handle: p.creator?.handle, name: p.creator?.name || "" } });

  let list = [], at = 0, muted = true, video = null;
  const stage = $("hm-stage"), calls = [...document.querySelectorAll("[data-call]")];

  function state(text, retry) {
    const p = el("p", { class: "hm-state", id: "hm-state" });
    const inner = el("span", {}, text);
    if (retry) { const b = el("button", { type: "button", class: "hm-btn" }, t("h_retry")); b.addEventListener("click", load); p.append(el("span", {}, inner, el("br"), b)); }
    else p.append(inner);
    stage.replaceChildren(p);
    $("hm-info").replaceChildren();
    calls.forEach((b) => { b.disabled = true; });
  }

  function show(i, moved) {
    at = Math.max(0, Math.min(list.length - 1, i));
    const p = list[at];
    const v = el("video", { playsinline: "", loop: "", preload: "metadata", "aria-label": p.title });
    v.muted = true; v.defaultMuted = true;
    if (p.video.poster) v.poster = p.video.poster;
    if (p.video.mp4) v.append(el("source", { src: p.video.mp4, type: "video/mp4" }));
    if (p.video.webm) v.append(el("source", { src: p.video.webm, type: "video/webm" }));
    video = v;
    const play = el("button", { type: "button", class: "hm-play", "aria-label": p.title });
    const toggle = () => { if (v.paused) v.play().catch(() => {}); else v.pause(); };
    play.addEventListener("click", toggle);
    v.addEventListener("play", () => play.classList.remove("paused"));
    v.addEventListener("pause", () => play.classList.add("paused"));
    const count = el("span", { class: "hm-count", "aria-label": t("h_count", { n: at + 1, total: list.length }) }, `${String(at + 1).padStart(2, "0")} / ${String(list.length).padStart(2, "0")}`);
    const prev = el("button", { type: "button", class: "hm-tool", "aria-label": t("h_prev") }, icon("M15 5l-7 7 7 7"));
    const next = el("button", { type: "button", class: "hm-tool", "aria-label": t("h_next") }, icon("M9 5l7 7-7 7"));
    const sound = el("button", { type: "button", class: "hm-tool", "aria-label": t(muted ? "h_sound_on" : "h_sound_off") });
    const drawSound = () => { sound.replaceChildren(icon(muted ? "M4 9v6h4l5 4V5L8 9zM17 9l4 6M21 9l-4 6" : "M4 9v6h4l5 4V5L8 9zM16 8a5 5 0 0 1 0 8M19 5a9 9 0 0 1 0 14")); sound.setAttribute("aria-label", t(muted ? "h_sound_on" : "h_sound_off")); };
    drawSound();
    sound.addEventListener("click", () => { muted = !muted; v.muted = muted; if (!muted && v.paused) v.play().catch(() => {}); drawSound(); });
    prev.disabled = at === 0; next.disabled = at === list.length - 1;
    prev.addEventListener("click", () => show(at - 1, true));
    next.addEventListener("click", () => show(at + 1, true));
    const who = p.creator.handle && CREATORS.has(p.creator.handle)
      ? el("a", { href: `/@${p.creator.handle}` }, p.creator.name)
      : el("span", { class: "hm-who" }, p.creator.name);
    const title = el("p", { class: "hm-title", id: "hm-title" }, p.title);
    stage.replaceChildren(v, play, count, el("div", { class: "hm-tools" }, prev, next, sound));
    $("hm-info").replaceChildren(who, title);
    calls.forEach((b) => { b.disabled = false; });
    $("hm-app").hidden = true;
    v.muted = muted;
    if (calm) play.classList.add("paused");
    else v.play().catch(() => play.classList.add("paused"));
    if (moved) {
      // Moving through the drop keeps the address shareable, like the old feed did.
      const u = new URL(location.href); u.searchParams.set("v", p.slug); history.replaceState(null, "", u);
      (next.disabled ? prev : next).focus({ preventScroll: true });
    }
  }

  async function getJson(path) {
    const r = await fetch(API + path).catch(() => null);
    if (!r || !r.ok) return null;
    return r.json().catch(() => null);
  }

  async function load() {
    state(t("h_loading"));
    let first = wanted ? fromPage(wanted) : null;
    const drop = await getJson(`/v1/drop?lang=${lang}`);
    if (wanted && !first) { const one = await getJson(`/v1/promos/${encodeURIComponent(wanted)}?lang=${lang}`); if (one && one.promo) first = fromApi(one.promo); }
    let items = drop && Array.isArray(drop.promos) ? drop.promos.slice(0, drop.size || SIZE).map(fromApi) : [];
    if (first) items = [first, ...items.filter((x) => x.slug !== first.slug)].slice(0, Math.max(SIZE, 1));
    if (!items.length) return state(drop ? t("h_empty") : t("h_error"), !drop);
    list = items;
    show(0);
  }

  // A call on the website: say plainly that it is not saved here, and offer the app for this device.
  if (ios) $("hm-android").hidden = true;
  else if (android) $("hm-ios").hidden = true;
  calls.forEach((b) => b.addEventListener("click", () => {
    const box = $("hm-app");
    box.hidden = false;
    if (video && !video.paused) video.pause();
    box.querySelector(".hm-store:not([hidden])").focus();
  }));
  $("hm-app-x").addEventListener("click", () => { $("hm-app").hidden = true; calls[1].focus(); });
  // "Make a call" brings the card into view and puts the focus on the call buttons.
  $("hm-cta").addEventListener("click", () => {
    $("hm-card").scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
    const b = calls.find((x) => !x.disabled); if (b) b.focus({ preventScroll: true });
  });
  load();
})();
