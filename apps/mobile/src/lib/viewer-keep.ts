// What a read of the signed in state leaves on the phone (review 2026-12-22): one failed read used to empty calls, saves,
// follows and blocks for the whole app run. Pure: tests/lost-answers.test.mjs.
export const STATE_RETRY_MS = [15e3, 60e3, 300e3];

/** Back in the app after this long: the calls are read again, so a result that came meanwhile shows without a restart. */
export const STATE_OLD_MS = 60 * 60e3;
export const stateIsOld = (readAt: number, now: number) => now - readAt >= STATE_OLD_MS;

/** `got` null: the read failed. The same account keeps what it had, another account starts empty. */
export function keepState<T>(got: T | null, had: T, sameAccount: boolean, empty: T): T {
  return got ?? (sameAccount ? had : empty);
}

/** What the server said (`base`) and, on top of it, the taps whose request is still on its way. A failed tap is taken away
 * again, so the screen goes back to what the server knows, whatever was read, tapped or confirmed in between; it never
 * writes a remembered old value over a newer answer (reviews 2026-12-22). */
export function keepWithTaps<T>(empty: T) {
  type Change = (s: T) => T;
  let base = empty, taps: { key: string; f: Change }[] = [];
  // One list per read that is on its way: what was confirmed since it started.
  let open: Change[][] = [];
  const now = () => taps.reduce((s, x) => x.f(s), base);
  /** Known to be true on the server. A read that started before this may not know it yet: it goes on top of its answer. */
  const confirm = (f: Change) => { base = f(base); open.forEach((x) => x.push(f)); };
  return {
    now, confirm,
    readStart() { const mine: Change[] = []; open.push(mine); return mine; },
    readEnd(mine: Change[]) { open = open.filter((x) => x !== mine); },
    /** A read arrived (null: it failed). */
    read(got: T | null, sameAccount: boolean, mine: Change[]) { base = mine.reduce((s, f) => f(s), keepState(got, base, sameAccount, empty)); if (!sameAccount) taps = []; },
    clear() { base = empty; taps = []; open = []; },
    /** A tap that no longer counts, whatever its request answers (a follow on its way when the creator is blocked). */
    drop(key: string) { taps = taps.filter((x) => x.key !== key); },
    /** Shown at once. `ok` once the server took it, `undo` when it did not. Taps with the same key are one switch: when a
     * later one is confirmed, the earlier ones no longer matter. */
    tap(key: string, f: Change) {
      const me = { key, f };
      taps.push(me);
      return {
        ok() { const i = taps.indexOf(me); if (i < 0) return; taps = taps.filter((x, k) => k > i || x.key !== key); confirm(f); },
        undo() { taps = taps.filter((x) => x !== me); },
      };
    },
  };
}
