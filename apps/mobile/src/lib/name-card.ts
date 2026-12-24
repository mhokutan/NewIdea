// When the "new name" card shows (ui/NameCard). Pure: tests/name-card.test.mjs.
export const NAME_CARD = 'pv_name_card';
/** `was`: the start counter of an earlier run on this phone. `seen`: what this card wrote before. */
export function nameCard(was: string | null, seen: string | null): 'show' | 'new' | 'done' {
  if (seen) return 'done';
  return was ? 'show' : 'new';
}
