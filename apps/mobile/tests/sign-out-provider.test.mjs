// Run: node --test tests/sign-out-provider.test.mjs
// Sign out also ends the Google session on the phone, and a Google sign in always starts from a clean Google session,
// so the next person on a shared phone picks their own account (review 2026-12-21).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

test('Google sign in clears the previous Google session first, never failing the sign in', () => {
  const s = src('lib/social-sign-in.ts');
  assert.match(s, /export async function googleSignOut\(\)/);
  const fn = s.slice(s.indexOf('export async function signInWithGoogle'));
  assert.ok(fn.indexOf('await googleSignOut()') > -1 && fn.indexOf('await googleSignOut()') < fn.indexOf('GoogleSignin.signIn()'), 'signOut before signIn');
  const g = s.slice(s.indexOf('export async function googleSignOut'), s.indexOf('export async function signInWithGoogle'));
  assert.match(g, /catch/);
});
test('app sign out ends the Google session too', () => {
  const u = src('lib/use-me.ts');
  const fn = u.slice(u.indexOf('export async function signOut'), u.indexOf('// A 401 anywhere'));
  assert.match(fn, /googleSignOut\(\)/);
});
