// promovote.com/links: one page for the link in our social profiles (CEO request 2026-12-24). Only apps that are live in
// a store, checked by opening every address. No cookies. ?from=ig, tiktok, x, fb or yt goes on to the store links:
// Apple as the campaign (App Store Connect, App Analytics, Campaigns), Google as the install referrer (Play Console).
// iPhone sees only the App Store and Android only Google Play (the same rule as everywhere on the site); a computer sees both.

export const LINK_APPS = [
  { id: "hauling-empire", name: "Hauling Empire", icon: "/media/hauling-empire-icon.jpg", line: "Truck tycoon game. Grow one van into a fleet.", apple: "6815224121", google: "com.mhokutan.haulingempire" },
  { id: "willhype", name: "WillHype", icon: "/favicon.svg", line: "Watch short promos and call which one blows up.", adult: true, note: "Still listed as PromoVote in the stores.", apple: "6819894584", google: "com.miapera.promovote" },
  { id: "dropolis", name: "Dropolis", icon: "/media/dropolis-icon.jpg", line: "Deliver parcels and grow a tiny town into a city.", google: "com.promovote.dropolis" },
  { id: "dovelet", name: "Dovelet", icon: "/media/dovelet-icon.jpg", line: "Couple widget with notes and photos for two.", adult: true, apple: "6824002542", google: "com.mhokutan.coupleapp" },
  { id: "poleris", name: "Poleris", icon: "/media/poleris-icon.jpg", line: "A calm two minute ritual for every day.", apple: "6792844860", google: "com.miapera.poleris" },
];

const SOURCES = { ig: "ig", instagram: "ig", tiktok: "tiktok", tt: "tiktok", x: "x", twitter: "x", fb: "fb", facebook: "fb", yt: "yt", youtube: "yt" };
/** Only known names pass, so nothing from the address ever reaches the page or a store link. */
export const linkSource = (raw) => { const k = String(raw || "").toLowerCase(); return Object.hasOwn(SOURCES, k) ? SOURCES[k] : "direct"; };

const PROVIDER = "118111111"; // the App Store Connect provider id, public in every campaign link
export const appleLink = (id, from) => `https://apps.apple.com/app/apple-store/id${id}?pt=${PROVIDER}&ct=links-${from}&mt=8`;
export const googleLink = (id, from) => `https://play.google.com/store/apps/details?id=${id}&referrer=${encodeURIComponent(`utm_source=${from}&utm_medium=social&utm_campaign=links`)}`;

export const deviceOf = (ua) => (/iPhone|iPad|iPod/.test(ua || "") ? "ios" : /Android/.test(ua || "") ? "android" : "other");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

function card(app, from, device) {
  const button = (store, label, href) => `<a class="b" href="${esc(href)}" data-tap="${app.id}/${store}" aria-label="${esc(app.name)} on ${label}">${label}</a>`;
  const buttons = [
    app.apple && device !== "android" ? button("ios", "App Store", appleLink(app.apple, from)) : "",
    app.google && device !== "ios" ? button("android", "Google Play", googleLink(app.google, from)) : "",
  ].join("");
  return `<li><img src="${app.icon}" width="64" height="64" alt=""><div class="t"><h2>${esc(app.name)}${app.adult ? ' <span class="age">18+</span>' : ""}</h2><p>${esc(app.line)}</p>${app.note ? `<p class="n">${esc(app.note)}</p>` : ""}</div>${buttons ? `<div class="bs">${buttons}</div>` : '<p class="n only">On Android only for now.</p>'}</li>`;
}

const font = (w) => `@font-face{font-family:"Instrument Sans";font-weight:${w};font-display:swap;src:url(/fonts/zincir/instrument-sans-latin-${w}-normal.woff2) format("woff2")}`;
const CSS = `${font(400)}${font(700)}
*{box-sizing:border-box;margin:0}body{background:#0B1B3A;color:#fff;font:400 16px/1.4 "Instrument Sans",system-ui,sans-serif;-webkit-text-size-adjust:100%}
main{max-width:480px;margin:0 auto;padding:28px 16px 40px}
header{display:flex;align-items:center;gap:12px;margin-bottom:20px}h1{font-size:28px;line-height:1.1;letter-spacing:-.02em}header img{border-radius:14px}header p{color:#B9C4DC}
ul{list-style:none;padding:0;display:grid;gap:12px}
li{background:#13294F;border-radius:18px;padding:14px;display:grid;grid-template-columns:64px 1fr;gap:12px;align-items:center}
li img{border-radius:14px;display:block}h2{font-size:18px;line-height:1.2}.t p{color:#D5DDEE;font-size:15px;margin-top:2px}
.n{color:#B9C4DC;font-size:13px}.t .n{color:#B9C4DC;font-size:13px}.age{font-size:12px;font-weight:700;border:1px solid #6F82A8;border-radius:6px;padding:1px 5px;vertical-align:2px;color:#D5DDEE}
.bs{grid-column:1/-1;display:flex;gap:10px}.only{grid-column:1/-1}
.b{flex:1;min-height:48px;display:flex;align-items:center;justify-content:center;border-radius:14px;background:#FFD60A;color:#0B1B3A;font-weight:700;text-decoration:none}
.b:active{background:#E6C000}a:focus-visible{outline:3px solid #fff;outline-offset:3px}
footer{margin-top:24px;color:#B9C4DC;font-size:13px;text-align:center}footer a{color:#fff;display:inline-block;padding:12px 8px}`;

export function linksPage(from, device) {
  // An app without a button on this phone goes last.
  const has = (a) => (device === "ios" ? !!a.apple : device === "android" ? !!a.google : true);
  const apps = [...LINK_APPS.filter(has), ...LINK_APPS.filter((a) => !has(a))];
  return `<!doctype html>
<html lang="en" data-page="/links/${from}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>WillHype: our games and apps</title>
<meta name="description" content="All our games and apps in one place, with their App Store and Google Play links.">
<link rel="canonical" href="https://promovote.com/links">
<meta property="og:title" content="WillHype: our games and apps"><meta property="og:description" content="All our games and apps in one place."><meta property="og:url" content="https://promovote.com/links"><meta property="og:type" content="website">
<meta name="theme-color" content="#0B1B3A">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>${CSS}</style>
<script src="/links.js" defer></script>
</head>
<body>
<main>
<header><img src="/favicon.svg" width="52" height="52" alt=""><div><h1>WillHype</h1><p>Our games and apps</p></div></header>
<ul>${apps.map((a) => card(a, from, device)).join("\n")}</ul>
<footer><a href="/">Website</a><a href="/support">Support</a><a href="/privacy">Privacy</a><p>No tracking cookies. We count visits and taps without names.</p></footer>
</main>
</body>
</html>`;
}

/** Rows of the visits table ("/links/ig", "/links/ig/tap/dovelet/ios") as one line per source for the admin page. */
export function linkStats(rows) {
  const by = {};
  for (const { k, n } of rows || []) {
    const m = /^\/links\/([a-z]+)(?:\/tap\/([a-z-]+)\/(ios|android))?$/.exec(k);
    if (!m) continue;
    const s = (by[m[1]] ||= { from: m[1], visitors: 0, taps: 0, apps: {} });
    if (!m[2]) s.visitors += n;
    else { s.taps += n; const a = LINK_APPS.find((x) => x.id === m[2])?.name || m[2]; s.apps[a] = (s.apps[a] || 0) + n; }
  }
  return Object.values(by).sort((a, b) => b.visitors - a.visitors);
}
