// The invite code typed by hand (1.2.0): the app store loses the invite link, so someone who installs from the store
// types the code shown on the web page, or pastes the whole link (docs/urun/DAVET-BAGLANTILARI-2026-12-21.md).
// Pure, so node --test can import it. Returns the code in capitals, or null when it cannot be one.
export function cleanInviteCode(raw: string): string | null {
  let s = String(raw || '').trim();
  const link = s.match(/\/z\/\s*([^\s?#]*)/i);
  if (link) s = link[1];
  s = s.replace(/[.,;:!?)\]}>'"’”/]+$/, '');
  // İ: a Turkish keyboard writes the capital of i with a dot.
  s = s.replace(/[\s\-\u2010-\u2015]/g, '').toUpperCase().replace(/\u0130/g, 'I');
  return /^[A-Z2-9]{8,16}$/.test(s) ? s : null;
}
