// Header "Get the app" (2026-12-14, replaces the old waitlist "Join"): App Store on iPhone and computers,
// Google Play on Android (iPhone never sees a Google Play link).
(() => {
  if (!/Android/.test(navigator.userAgent || "")) return;
  document.querySelectorAll("[data-store-link]").forEach((a) => { a.href = "https://play.google.com/store/apps/details?id=com.miapera.promovote"; });
})();
