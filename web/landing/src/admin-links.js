// Extra buttons at the end of the admin product row, from the Worker secret ADMIN_EXTRA_LINKS (never in the repo):
//   [["Name","Small text","/admin/path"], ...]
// Only paths under /admin/ on this site. Missing or broken: no extra button, the menu stays as it is.
const PATH = /^\/admin\/[A-Za-z0-9_\-./?=&]+$/;
const text = (v, max) => (typeof v === "string" && v.trim() && v.length <= max ? v.trim() : null);

export function extraLinks(raw) {
  if (!raw) return [];
  let list;
  try { list = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(list)) return [];
  return list.slice(0, 6).flatMap((x) => {
    if (!Array.isArray(x)) return [];
    const name = text(x[0], 40), sub = text(x[1], 60) ?? "", href = text(x[2], 200);
    return name && href && PATH.test(href) && !href.includes("..") && !href.includes("//") ? [{ name, sub, href }] : [];
  });
}
