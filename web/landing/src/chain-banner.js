// Chain race banner for the home page (1.1.0). Kept out of src/index.js: see the note above withChainBanner there.
// Text in the app's 6 languages (2026-12-13); the language comes from ?lang= or the browser (the same rule as the race rules page).
export const BANNER_TEXT = {
  en: ["The chain race is on. Invite 5 friends and race to 1,000 live members.", "See the race"],
  es: ["La carrera de cadenas empezó. Invita a 5 amigos y llega a 1.000 miembros activos.", "Ver la carrera"],
  tr: ["Zincir yarışı başladı. 5 arkadaşını davet et, 1.000 canlı üyeye ilk sen ulaş.", "Yarışı gör"],
  pt: ["A corrida de correntes começou. Convide 5 amigos e corra até 1.000 membros ativos.", "Ver a corrida"],
  de: ["Das Kettenrennen läuft. Lade 5 Freunde ein und erreiche als Erste 1.000 aktive Mitglieder.", "Zum Rennen"],
  fr: ["La course des chaînes est lancée. Invite 5 amis et atteins 1\u00a0000 membres actifs.", "Voir la course"],
};
const BANNER_HEAD = '<a class="chain-banner" href="/zincir" data-chain-banner style="position:fixed;z-index:31;left:50%;transform:translateX(-50%);top:calc(max(12px, env(safe-area-inset-top)) + 60px);width:max-content;max-width:calc(100% - 32px);box-sizing:border-box;display:flex;align-items:center;gap:8px;min-height:44px;padding:8px 14px;border-radius:12px;background:#0B1B3A;border:1px solid rgba(255,255,255,0.28);color:#fff;font:600 14px/1.35 Geist,system-ui,sans-serif;text-decoration:none;box-shadow:0 6px 20px rgba(0,0,0,0.35)">'
  + '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" style="flex:none"><path d="M5 13l7-7 7 7M5 20l7-7 7 7" fill="none" stroke="#FFD60A" stroke-width="3"/></svg>';
export function chainBanner(lang) {
  const [text, cta] = BANNER_TEXT[lang] || BANNER_TEXT.en;
  return BANNER_HEAD + `<span>${text} <span style="text-decoration:underline;text-underline-offset:3px;white-space:nowrap">${cta}</span></span></a>`;
}
// English, kept for the tests and as the default.
export const CHAIN_BANNER = chainBanner("en");
