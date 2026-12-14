// Invite page for the chain race: /z/<code>. Asks GET /v1/invites/:code on the API; every text goes in through
// textContent. iPhone sees only the App Store button, Android only Google Play.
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
      $("pass-h").textContent = `${h}h`;
      $("pass").hidden = false;
      $("text").textContent = t("inv_text", { n: fmt(i.live), h });
      $("stores").hidden = false;
    })
    .catch(() => closed(t("inv_error_t"), t("inv_error_p")));
})();
