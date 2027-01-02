// promovote.com/games/v1.json: the one list behind the "our other games" button in our games. Format: docs/games-list.md.
// Games in the stores keep reading v1 for years: only add fields, never rename or remove one (that is a v2 at a new address).
// A store is listed only while the game can be opened there; a game in no store is not in this file at all.

export const LANGS = ["en", "tr", "es", "de", "fr", "pt", "ar", "ru"];
const SITE = "https://promovote.com";
// The game puts its own id in place of {from}. Google: install referrer. Apple: a plain link; a campaign (pt, ct) comes back only with a provider id checked in App Store Connect.
// Ages are read from the store pages (US, 2026-12-31), never guessed: null when unknown, and games then hide it.
const ios = (id, age = null) => ({ url: `https://apps.apple.com/app/id${id}`, age });
export const RATINGS = ["everyone", "everyone10", "teen", "mature17"]; // Google Play, youngest first
const android = (id, rating = null) => ({ url: `https://play.google.com/store/apps/details?id=${id}&referrer=utm_source%3D{from}%26utm_medium%3Dgame%26utm_campaign%3Dour-games`, rating });

export const GAMES = [
  { id: "haulingempire", name: "Hauling Empire", icon: "haulingempire-1.jpg", ios: ios("6815224121", 13), android: android("com.mhokutan.haulingempire", "everyone"),
    line: { en: "Grow one van into a fleet", tr: "Tek araçla başla, filonu kur", es: "De una camioneta a una flota", de: "Vom kleinen Van zur Flotte", fr: "D'une camionnette à une flotte", pt: "De uma van a uma frota", ar: "من شاحنة صغيرة إلى أسطول", ru: "От фургона до автопарка" } },
  { id: "dropolis", name: "Dropolis", icon: "dropolis-1.jpg", ios: ios("6829947695", 4), android: android("com.promovote.dropolis", "everyone"),
    line: { en: "Deliver parcels, build a city", tr: "Kargo dağıt, şehrini kur", es: "Reparte paquetes, crea tu ciudad", de: "Pakete liefern, Stadt bauen", fr: "Livre des colis, bâtis ta ville", pt: "Entregue pedidos, crie a cidade", ar: "وصّل الطرود وابنِ مدينتك", ru: "Доставляй посылки, строй город" } },
  { id: "cakelane", name: "Cake Lane", icon: "cakelane-1.jpg", ios: null, android: android("com.mhokutan.cakelane", "everyone"),
    line: { en: "Steady hands, fragile cargo", tr: "Devirme, dökme, uyandırma!", es: "Equilibrio y carga delicada", de: "Fahren, balancieren, liefern", fr: "Conduite, équilibre, livraison", pt: "Equilíbrio e carga delicada", ar: "أوصل الطلبات الهشة بهدوء", ru: "Спокойная езда и баланс" } },
  { id: "slidelow", name: "Slidelow", icon: "slidelow-1.jpg", ios: null, android: android("com.mhokutan.slidelow", "everyone10"),
    line: { en: "Beat traffic, slide in, hide", tr: "Sıyrıl, park et, saklan", es: "Esquiva, estaciona, escóndete", de: "Ausweichen, parken, Licht aus", fr: "Esquive, dérape, cache-toi", pt: "Desvie, derrape e se esconda", ar: "راوغ وانزلق ثم اختبئ", ru: "Уходи, скользи, прячься" } },
  { id: "otherleft", name: "Other Left", icon: "otherleft-1.jpg", ios: null, android: android("com.mhokutan.otherleft", "everyone10"),
    line: { en: "Funny driving. You're the GPS!", tr: "Navigasyon sensin, dede sürer", es: "Tú eres el GPS del abuelo", de: "Du bist Opas Navi. Platsch!", fr: "Le GPS de papi, c'est toi", pt: "Você é o GPS do vovô", ar: "أنت صوت الملاحة والجد يقود", ru: "Ты навигатор, дед за рулём" } },
  { id: "sneakymug", name: "Sneaky Mug", icon: "sneakymug-1.jpg", ios: null, android: android("com.mhokutan.sneakymug", "everyone"),
    line: { en: "Sneak while nobody's looking", tr: "Saklan, donakal, belli etme!", es: "Sigilo y escape en la cocina", de: "Schleichen, stillhalten, weg!", fr: "Jeu rigolo : fige-toi, file !", pt: "Disfarce, congele e escape!", ar: "تسلل ولا تدع أحدًا يراك!", ru: "Замри, притворись и удирай!" } },
];

/** The file. off: the main switch (Worker var GAMES_LIST = "off"): the list is empty and every game hides its button. */
export function gamesList(off = false) {
  const games = off ? [] : GAMES.filter((g) => g.ios || g.android).map((g, i) => ({ id: g.id, order: i + 1, name: g.name, line: g.line, icon: `${SITE}/games/icons/${g.icon}`, ios: g.ios, android: g.android }));
  return { v: 1, on: !off, games };
}

// Read from inside the games (capacitor://localhost, https://localhost, a test page), so any origin may read it. No
// cookie, no login and nothing about the reader; 5 minutes in the cache, so the switch works within minutes.
const CORS = { "Access-Control-Allow-Origin": "*", "Cross-Origin-Resource-Policy": "cross-origin", "X-Content-Type-Options": "nosniff" };
export async function serveGames(request, env, url) {
  const icon = /^\/games\/icons\/[a-z]+-\d+\.jpg$/.test(url.pathname);
  if (url.pathname !== "/games/v1.json" && !icon) return null;
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...CORS, "Access-Control-Allow-Methods": "GET, HEAD", "Access-Control-Allow-Headers": "*", "Access-Control-Max-Age": "86400" } });
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405, headers: { ...CORS, Allow: "GET, HEAD, OPTIONS" } });
  if (icon) {
    const res = await env.ASSETS.fetch(new Request(new URL(url.pathname, url), { method: request.method }));
    if (!res.ok) return new Response(null, { status: 404, headers: { ...CORS, "Cache-Control": "no-store" } });
    return new Response(res.body, { headers: { ...CORS, "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=604800" } });
  }
  const body = JSON.stringify(gamesList(String(env.GAMES_LIST || "").trim().toLowerCase() === "off"));
  return new Response(request.method === "HEAD" ? null : body, { headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
