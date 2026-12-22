// Color of the clock and battery per screen. Navy screens (feed, chain, duel, creator player) need white and the white
// invite page needs dark in both themes; every other screen follows the theme. Pure: tests/small-130.test.mjs.
const FIXED: Record<string, 'light' | 'dark'> = { index: 'light', chain: 'light', duel: 'light', 'play/[handle]': 'light', 'z/[code]': 'dark' };
export const clockColor = (screen: string, scheme: string): 'light' | 'dark' => FIXED[screen] ?? (scheme === 'light' ? 'dark' : 'light');
