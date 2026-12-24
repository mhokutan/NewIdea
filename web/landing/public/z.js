// Invite page for the chain race: /z/<code>. Asks GET /v1/invites/:code on the API; every text goes in through
// textContent. iPhone sees only the App Store button, Android only Google Play. "I have the app" comes first.
(() => {
  const m = /^\/z\/([A-Z2-9]{8,16})\/?$/.exec(location.pathname);
  const $ = (id) => document.getElementById(id);
  const R = window.PV_RACE || { t: (k) => k, num: (n) => String(n), rulesHref: "/zincir-kurallar" };
  const t = R.t, fmt = R.num;
  // Static texts in the visitor's language.
  document.querySelectorAll("[data-t]").forEach((el) => { el.textContent = t(el.dataset.t); });
  $("rules").href = R.rulesHref;
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) $("android").hidden = true;
  else if (/Android/.test(ua)) { $("ios").hidden = true; $("android").className = "btn"; }
  const closed = (title, text) => { $("title").textContent = title; $("text").textContent = text; $("stores").hidden = false; };
  if (m) $("open-app").href = `promovote://z/${m[1]}`; else $("open-app").hidden = true;
  if (m) {
    // Google Play keeps this and gives it to the app on the first open, so the invite can survive the install.
    const play = `https://play.google.com/store/apps/details?id=com.miapera.promovote&referrer=${encodeURIComponent(`utm_source=invite&utm_medium=chain&z=${m[1]}`)}`;
    $("android").href = play;
    // Android: the same button opens the app, or Google Play when the app is not on the phone.
    if (/Android/.test(ua)) $("open-app").href = `intent://z/${m[1]}#Intent;scheme=promovote;package=com.miapera.promovote;S.browser_fallback_url=${encodeURIComponent(play)};end`;
  }
  // Pages opened inside Instagram, TikTok and similar apps: their own browser may block the button, so say how to get out.
  if (m && /Instagram|FBAN|FBAV|FB_IAB|musical_ly|Bytedance|TikTok|Snapchat|Twitter|LinkedInApp/i.test(ua)) $("inapp").hidden = false;
  // The code, big and copyable (2026-12-21): if the store's Open button loses the invite, the person still has it.
  if (m) {
    $("code").textContent = m[1];
    $("code-box").hidden = false;
    $("copy").addEventListener("click", () => {
      const done = () => { $("copy").textContent = t("inv_copied"); };
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(m[1]).then(done).catch(() => {});
    });
  }
  if (!m) return closed(t("inv_incomplete_t"), t("inv_incomplete_p"));
  fetch(`https://api.promovote.com/v1/invites/${m[1]}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      const i = d?.invite;
      if (!i) return closed(t("inv_notfound_t"), t("inv_notfound_p"));
      if (!i.open) return closed(t("inv_gone_t", { chain: i.chain }), t("inv_gone_p"));
      const h = Math.max(0, Math.round((Date.parse(i.expiresAt) - Date.now()) / 3600e3));
      $("title").textContent = t("inv_saved", { name: i.inviter });
      $("pass-chain").textContent = i.chain;
      $("pass-h").textContent = t("inv_hours", { h });
      $("pass").hidden = false;
      $("text").textContent = t("inv_text", { n: fmt(i.live), h });
      $("stores").hidden = false;
    })
    .catch(() => closed(t("inv_error_t"), t("inv_error_p")));
})();
