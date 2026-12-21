// Invite landing page (dropolis.promovote.com/i/<code>) and the two app link files of that domain. Pure functions:
// the request and env in, a Response out (tests: test/invite-page.test.mjs, plain node --test, no wrangler).
//
// Invite audit of 21 Dec (docs/ceo/DAVET-DENETIMI-2026-12-21.md in the game repo, branch ceo/davet-denetimi):
// D3 the real path in the game (Settings > Invite friends > Got a code from a friend?) in the game's own words, six
// languages; D6 one store button per device (both on a computer), the code copied when a store button is tapped, a
// fallback when copying is blocked, Open Graph; the Safari smart app banner only once the iPhone version is live
// (env.IOS_LIVE = "1"); D7 the well-known files as JSON, never the HTML page.

const PLAY_URL = "https://play.google.com/store/apps/details?id=com.promovote.dropolis";
const APPSTORE_ID = "6829947695";
const APPSTORE_URL = `https://apps.apple.com/app/id${APPSTORE_ID}`;
const HOST = "https://dropolis.promovote.com";
const BUNDLE = "com.promovote.dropolis";
const DAYS = 7;

// The in-game labels are copied from the game's locale files (src/shared/i18n/locales in mhokutan/NewRoboticGame), so
// the page names exactly what the player sees.
const TEXT = {
  en: { title: "Join me in Dropolis", lead: "Build a city, then a colony on Mars. My invite code gives you 10 free gems.", path: ["Settings", "Invite friends", "Got a code from a friend?"], step1: "Install Dropolis. Tapping the button copies the code for you.", step2: "In the game open", step2b: "and enter the code.", already: "Already playing? Open Dropolis and enter the code in the same place.", copy: "Copy code", copied: "Code copied", hold: "Copying did not work: hold the code to copy it.", days: `Codes work in a player's first ${DAYS} days.`, soon: "If the App Store page does not open yet, the iPhone version is on its way.", privacy: "Privacy", apple: "Download on the App Store", play: "Get it on Google Play" },
  tr: { title: "Dropolis'te bana katıl", lead: "Bir şehir kur, sonra Mars'ta bir koloni. Davet kodum sana 10 bedava elmas verir.", path: ["Ayarlar", "Arkadaşlarını davet et", "Arkadaşından kod mu aldın?"], step1: "Dropolis'i yükle. Düğmeye dokununca kod senin için kopyalanır.", step2: "Oyunda şunu aç:", step2b: "ve kodu gir.", already: "Zaten oynuyor musun? Dropolis'i aç ve kodu aynı yere gir.", copy: "Kodu kopyala", copied: "Kod kopyalandı", hold: "Kopyalanamadı: kodu kopyalamak için üzerine basılı tut.", days: `Kodlar bir oyuncunun ilk ${DAYS} gününde geçerli.`, soon: "App Store sayfası henüz açılmıyorsa iPhone sürümü yolda.", privacy: "Gizlilik", apple: "App Store'dan indir", play: "Google Play'den al" },
  es: { title: "Únete a mí en Dropolis", lead: "Construye una ciudad y luego una colonia en Marte. Mi código de invitación te da 10 gemas gratis.", path: ["Ajustes", "Invita a amigos", "¿Tienes un código de un amigo?"], step1: "Instala Dropolis. Al tocar el botón, el código se copia.", step2: "En el juego abre", step2b: "e introduce el código.", already: "¿Ya juegas? Abre Dropolis e introduce el código en el mismo lugar.", copy: "Copiar código", copied: "Código copiado", hold: "No se pudo copiar: mantén pulsado el código para copiarlo.", days: `Los códigos sirven en los primeros ${DAYS} días de un jugador.`, soon: "Si la página de la App Store aún no abre, la versión para iPhone está en camino.", privacy: "Privacidad", apple: "Descargar en la App Store", play: "Disponible en Google Play" },
  fr: { title: "Rejoins-moi dans Dropolis", lead: "Construis une ville, puis une colonie sur Mars. Mon code d'invitation te donne 10 gemmes gratuites.", path: ["Réglages", "Inviter des amis", "Tu as un code d’un ami ?"], step1: "Installe Dropolis. En touchant le bouton, le code est copié pour toi.", step2: "Dans le jeu, ouvre", step2b: "et saisis le code.", already: "Tu joues déjà ? Ouvre Dropolis et saisis le code au même endroit.", copy: "Copier le code", copied: "Code copié", hold: "La copie n'a pas marché : appuie longuement sur le code pour le copier.", days: `Les codes marchent pendant les ${DAYS} premiers jours d'un joueur.`, soon: "Si la page de l'App Store ne s'ouvre pas encore, la version iPhone arrive bientôt.", privacy: "Confidentialité", apple: "Télécharger dans l'App Store", play: "Disponible sur Google Play" },
  de: { title: "Komm zu mir nach Dropolis", lead: "Bau eine Stadt und dann eine Kolonie auf dem Mars. Mein Einladungscode gibt dir 10 Gratis-Edelsteine.", path: ["Einstellungen", "Freunde einladen", "Hast du einen Code von einem Freund?"], step1: "Installiere Dropolis. Beim Tippen auf den Knopf wird der Code kopiert.", step2: "Öffne im Spiel", step2b: "und gib den Code ein.", already: "Du spielst schon? Öffne Dropolis und gib den Code an derselben Stelle ein.", copy: "Code kopieren", copied: "Code kopiert", hold: "Kopieren hat nicht geklappt: halte den Code gedrückt, um ihn zu kopieren.", days: `Codes gelten in den ersten ${DAYS} Tagen eines Spielers.`, soon: "Wenn sich die App-Store-Seite noch nicht öffnet, kommt die iPhone-Version bald.", privacy: "Datenschutz", apple: "Laden im App Store", play: "Jetzt bei Google Play" },
  pt: { title: "Jogue comigo em Dropolis", lead: "Construa uma cidade e depois uma colônia em Marte. Meu código de convite te dá 10 gemas grátis.", path: ["Configurações", "Convidar amigos", "Ganhou um código de um amigo?"], step1: "Instale Dropolis. Ao tocar no botão, o código é copiado para você.", step2: "No jogo, abra", step2b: "e digite o código.", already: "Já joga? Abra Dropolis e digite o código no mesmo lugar.", copy: "Copiar código", copied: "Código copiado", hold: "Não deu para copiar: toque e segure o código para copiá-lo.", days: `Os códigos valem nos primeiros ${DAYS} dias de um jogador.`, soon: "Se a página da App Store ainda não abrir, a versão para iPhone está a caminho.", privacy: "Privacidade", apple: "Baixar na App Store", play: "Disponível no Google Play" },
};

const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

// ?lang= first, then the browser's languages, else English.
export function pickLang(url, acceptLanguage) {
  const asked = [url.searchParams.get("lang") || "", ...String(acceptLanguage || "").split(",").map((p) => p.split(";")[0])];
  for (const a of asked) { const l = a.trim().slice(0, 2).toLowerCase(); if (TEXT[l]) return l; }
  return "en";
}

// iPhone and iPad (also iPadOS that says Macintosh but has touch: decided in the page), Android, or other.
export function pickDevice(userAgent) {
  const ua = String(userAgent || "");
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "other";
}

export function invitePage(code, req, env = {}) {
  const url = new URL(req.url);
  const c = /^[A-Z2-9]{6,8}$/.test(code) ? code : "";
  const lang = pickLang(url, req.headers.get("Accept-Language"));
  const t = TEXT[lang];
  const device = pickDevice(req.headers.get("User-Agent"));
  const iosLive = env.IOS_LIVE === "1";
  const link = `${HOST}/i/${c}`;
  const play = `${PLAY_URL}${c ? `&referrer=${encodeURIComponent(`code=${c}`)}` : ""}`;
  const apple = `<a class="btn apple" href="${APPSTORE_URL}" data-copy>${esc(t.apple)}</a>`;
  const google = `<a class="btn play" href="${esc(play)}" data-copy>${esc(t.play)}</a>`;
  const buttons = device === "ios" ? apple : device === "android" ? google : apple + google;
  const path = t.path.map((p) => `<b>${esc(p)}</b>`).join(" › ");
  const og = env.OG_IMAGE_URL ? `<meta property="og:image" content="${esc(env.OG_IMAGE_URL)}"><meta name="twitter:card" content="summary_large_image">` : `<meta name="twitter:card" content="summary">`;
  // the smart app banner shows Open for players who have the game: only once the iPhone version is live everywhere
  const banner = iosLive && c ? `<meta name="apple-itunes-app" content="app-id=${APPSTORE_ID}, app-argument=${esc(link)}">` : "";
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.title)}</title><meta name="description" content="${esc(t.lead)}">${banner}
<meta property="og:type" content="website"><meta property="og:site_name" content="Dropolis"><meta property="og:title" content="${esc(t.title)}">
<meta property="og:description" content="${esc(t.lead)}"><meta property="og:url" content="${esc(c ? link : HOST)}">${og}
<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#0b0d14;color:#f5f5f7;font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
main{max-width:440px;padding:32px 20px;text-align:center}h1{font-size:30px;margin:0 0 8px}p{color:#b0b3c0;margin:0 0 16px}ol{text-align:left;color:#d6d8e0;padding-left:22px;margin:0 0 18px}li{margin:6px 0}b{color:#fff}
.code{display:inline-block;margin:6px 0 18px;padding:14px 22px;border-radius:14px;background:#171a26;border:1px solid #2a2e3f;font:700 30px ui-monospace,Menlo,monospace;letter-spacing:4px;user-select:all;-webkit-user-select:all}
.btns{display:grid;gap:10px}a.btn,button{display:block;padding:14px 18px;border-radius:12px;font-weight:700;text-decoration:none;border:0;font-size:16px;cursor:pointer}
.btn.apple{background:#f5f5f7;color:#0b0d14}.btn.play{background:#ffd60a;color:#0b0d14}button{background:transparent;color:#b0b3c0;border:1px solid #2a2e3f}
#m{min-height:1.5em;color:#ffd60a;margin:10px 0 0}small{display:block;margin-top:18px;color:#6f7385}small a{color:#b0b3c0}</style></head><body><main>
<h1>${esc(t.title)}</h1><p>${esc(t.lead)}</p>
${c ? `<div class="code" id="c">${c}</div>` : ""}
<ol><li>${esc(t.step1)}</li><li>${esc(t.step2)} ${path} ${esc(t.step2b)}</li></ol>
<div class="btns">${buttons}${c ? `<button type="button" id="b">${esc(t.copy)}</button>` : ""}</div>
<p id="m" role="status"></p>
<p>${esc(t.already)}</p>
<small>${esc(t.days)}${device !== "android" && !iosLive ? ` ${esc(t.soon)}` : ""} <a href="https://promovote.com/dropolis/privacy">${esc(t.privacy)}</a></small></main>
${c ? `<script>(function(){var code=${JSON.stringify(c)},m=document.getElementById("m");
function done(ok){m.textContent=ok?${JSON.stringify(t.copied)}:${JSON.stringify(t.hold)};}
function old(){try{var a=document.createElement("textarea");a.value=code;a.setAttribute("readonly","");a.style.position="fixed";a.style.opacity="0";document.body.appendChild(a);a.select();var ok=document.execCommand("copy");document.body.removeChild(a);return ok;}catch(e){return false;}}
function copy(){if(navigator.clipboard&&window.isSecureContext){navigator.clipboard.writeText(code).then(function(){done(true);},function(){done(old());});}else{done(old());}}
document.getElementById("b").addEventListener("click",copy);
Array.prototype.forEach.call(document.querySelectorAll("[data-copy]"),function(a){a.addEventListener("click",copy);});
})();</script>` : ""}</body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Content-Language": lang, Vary: "Accept-Language, User-Agent" } });
}

// The app link files, JSON with status 200 and no redirect, limited to /i/*. They need the owner's facts as Worker vars:
// APPLE_TEAM_ID (10 characters) and ANDROID_SHA256 (comma separated SHA-256 fingerprints of the Play app signing key and
// the upload key, "AA:BB:..."). Until both are set the paths answer 404 JSON, never the HTML page and never a file with
// a placeholder that Apple or Google would cache as wrong. The files do nothing until an app version claims the domain.
const WELL_KNOWN = new Set(["/.well-known/apple-app-site-association", "/apple-app-site-association", "/.well-known/assetlinks.json"]);
export const isWellKnown = (path) => WELL_KNOWN.has(path) || path.startsWith("/.well-known/");

export function wellKnown(path, env = {}) {
  const send = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" } });
  const team = /^[A-Z0-9]{10}$/.test(env.APPLE_TEAM_ID || "") ? env.APPLE_TEAM_ID : "";
  const prints = String(env.ANDROID_SHA256 || "").split(",").map((s) => s.trim().toUpperCase()).filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
  if (path === "/.well-known/apple-app-site-association" || path === "/apple-app-site-association") {
    if (!team) return send({ error: "not_configured" }, 404);
    return send({ applinks: { details: [{ appIDs: [`${team}.${BUNDLE}`], components: [{ "/": "/i/*", comment: "friend invite" }] }] } });
  }
  if (path === "/.well-known/assetlinks.json") {
    if (!prints.length) return send({ error: "not_configured" }, 404);
    return send([{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: BUNDLE, sha256_cert_fingerprints: prints } }]);
  }
  return send({ error: "not_found" }, 404);
}
