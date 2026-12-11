// When a screen may draw text: after its fonts loaded, or after loading failed (then the system font is the honest
// fallback and the app still opens). Pure, tested in apps/mobile/tests/mac-test-2.test.mjs.
export function fontGate(loaded: boolean, error: unknown): boolean {
  return loaded === true || (error !== null && error !== undefined && error !== false);
}
