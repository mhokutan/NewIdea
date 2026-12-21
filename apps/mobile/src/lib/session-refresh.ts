// When to read the Better Auth session again (review 2026-12-21). Only Better Auth answers renew the session cookie
// kept on the phone; the app's own API calls do not. Pure, so node --test runs it (tests/session-refresh.test.mjs).
export const SESSION_REFRESH_MS = 3600e3;
export function sessionRefreshDue(lastMs: number, nowMs: number): boolean {
  return !lastMs || nowMs - lastMs >= SESSION_REFRESH_MS;
}
