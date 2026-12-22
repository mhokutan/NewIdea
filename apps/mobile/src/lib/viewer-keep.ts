// What a read of the signed in state leaves on the phone (review 2026-12-22): one failed read used to empty calls, saves,
// follows and blocks for the whole app run. Pure: tests/lost-answers.test.mjs.
export const STATE_RETRY_MS = [15e3, 60e3, 300e3];

/** `got` null: the read failed. The same account keeps what it had, another account starts empty. */
export function keepState<T>(got: T | null, had: T, sameAccount: boolean, empty: T): T {
  return got ?? (sameAccount ? had : empty);
}
