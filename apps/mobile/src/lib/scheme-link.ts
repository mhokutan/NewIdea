// Custom scheme links that point at the feed with a promo (Android sent promovote:///?v=<slug>, empty host and three
// slashes, and the app opened the feed at 1/7 instead of that promo). Pure, so node --test runs it
// (tests/scheme-link.test.mjs); used by app/+native-intent.tsx. https links (promovote.com/?v=, /z/, /zincir) and any
// other path are returned unchanged.

const SLUG = /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/;

/** promovote:///?v=x, promovote://?v=x and promovote:/?v=x become /?v=x; everything else stays as it came. */
export function rewriteSchemeLink(path: string): string {
  if (typeof path !== 'string') return path;
  const m = /^promovote:\/{0,3}(?:\?([^#]*))?(?:#.*)?$/i.exec(path.trim());
  if (!m || m[1] === undefined) return path;
  let v: string | null = null;
  for (const part of m[1].split('&')) {
    const [k, raw = ''] = part.split('=');
    if (k !== 'v') continue;
    try { v = decodeURIComponent(raw.replace(/\+/g, ' ')); } catch { v = null; }
    break;
  }
  return v && SLUG.test(v) ? `/?v=${encodeURIComponent(v)}` : path;
}
