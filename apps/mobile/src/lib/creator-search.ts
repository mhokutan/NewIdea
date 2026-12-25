// The creators over the Explore grid while somebody searches: by name, or because one of their promos is in the answer.
// Pure: tests/code-errors.test.mjs.
type Who = { handle: string; name: string };
export function searchCreators<T extends Who>(creators: T[], q: string, promos: { creator: { handle: string } }[] | null): T[] {
  const words = q.toLowerCase().replace(/[#@]/g, '').split(/\s+/).filter(Boolean);
  if (!words.length) return creators;
  const found = new Set((promos || []).map((p) => p.creator.handle));
  return creators.filter((c) => found.has(c.handle) || words.every((w) => `${c.name} ${c.handle}`.toLowerCase().includes(w)));
}
