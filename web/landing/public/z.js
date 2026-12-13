// Invite page for the chain race: /z/<code>. Asks GET /v1/invites/:code on the API; every text goes in through
// textContent. iPhone sees only the App Store button, Android only Google Play.
(() => {
  const m = /^\/z\/([A-Z2-9]{8,16})\/?$/.exec(location.pathname);
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Number(n || 0).toLocaleString("en-US");
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) $("android").hidden = true;
  else if (/Android/.test(ua)) { $("ios").hidden = true; $("android").className = "btn"; }
  const closed = (title, text) => { $("title").textContent = title; $("text").textContent = text; $("stores").hidden = false; };
  if (m) $("open-app").href = `promovote://z/${m[1]}`; else $("open-app").hidden = true;
  if (!m) return closed("This invite link is not complete", "Ask your friend to send the link again.");
  fetch(`https://api.promovote.com/v1/invites/${m[1]}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      const i = d?.invite;
      if (!i) return closed("Invite not found", "It may be mistyped, or the race has not started yet.");
      if (!i.open) return closed(`This seat in ${i.chain} is gone`, "The invite was used, taken back or ran out after 48 hours. Ask your friend for a new one.");
      const h = Math.max(0, Math.round((Date.parse(i.expiresAt) - Date.now()) / 3600e3));
      $("title").textContent = `${i.inviter} saved you a seat`;
      $("pass-chain").textContent = i.chain;
      $("pass-h").textContent = `${h}h`;
      $("pass").hidden = false;
      $("text").textContent = `${fmt(i.live)} live links so far. Which chain reaches one million first? The seat is yours for ${h} more hours.`;
      $("stores").hidden = false;
    })
    .catch(() => closed("Could not load the invite", "Check your connection and try again."));
})();
