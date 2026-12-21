// First screen line for a new guest (CEO 2026-12-21, 1.2.0 "first sign in" release): one line over the call bar that
// says what to do, until the first call. The 1.1.1 strip "Make your call. Results in 7 days." went away in the 1.2
// redesign (a17bb0d) and nothing on the first screen said what the two buttons are for. The result is never promised
// in 7 days: a call is checked from day 7 and waits for more scouts up to day 21 (services/api resolveCalls), so the
// text says "at the earliest". Pure, so node --test runs it (tests/call-hint.test.mjs).
export function showCallHint(p: { signedIn: boolean; callsMade: number; hasCallHere: boolean }): boolean {
  return !p.signedIn && p.callsMade === 0 && !p.hasCallHere;
}
