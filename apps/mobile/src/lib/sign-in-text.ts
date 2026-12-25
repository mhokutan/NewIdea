// What a failed Apple or Google sign in says (UI review 1.1.2, PV-15). Never the raw error (it read
// "RequestUnknownException: The authorization attempt failed ... AppleAuthenticationExceptions.swift:61"): a plain,
// translated sentence that names only a way the sign in screen really offers. The technical detail goes to the log.
// Pure, so node --test runs it (tests/ui-112.test.mjs).

export type SignInFailKey = 'apple_failed' | 'apple_failed_google' | 'apple_failed_email' | 'google_failed';

/**
 * provider: the button that failed. google: the Google button is on screen. email: email codes work for everyone
 * (EXPO_PUBLIC_EMAIL_LOGIN=1); until then the "Continue with email" link only works for the review account, so it is
 * never suggested.
 */
export function signInFailKey(provider: 'apple' | 'google', p: { google: boolean; email: boolean }): SignInFailKey {
  if (provider === 'google') return 'google_failed';
  if (p.google) return 'apple_failed_google';
  if (p.email) return 'apple_failed_email';
  return 'apple_failed';
}

export type CodeFailKey = 'email_wrong' | 'email_soon' | 'code_wrong' | 'code_old' | 'err_wait' | 'error';
/** What a failed email code sign in says: Better Auth's code, never its English sentence ("Invalid OTP"). */
export function codeFailKey(e: { code?: string; status?: number }): CodeFailKey {
  if (e.code === 'INVALID_OTP') return 'code_wrong';
  if (e.code === 'OTP_EXPIRED' || e.code === 'TOO_MANY_ATTEMPTS') return 'code_old';
  if (e.code === 'INVALID_EMAIL') return 'email_wrong';
  if (e.code === 'EMAIL_LOGIN_SOON') return 'email_soon';
  return e.status === 429 ? 'err_wait' : 'error';
}
