// Counts a tap on a store button of /links (no cookie, no name), like v.js counts a visit. Never slows the link down.
(() => {
  try { if (navigator.webdriver || localStorage.getItem("pv_ignore")) return; } catch {}
  document.addEventListener("click", (e) => {
    const a = e.target.closest?.("[data-tap]");
    if (a) navigator.sendBeacon?.("/api/v", JSON.stringify({ p: document.documentElement.dataset.page + "/tap/" + a.dataset.tap, r: "" }));
  });
})();
