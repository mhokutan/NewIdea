// Remote config defaults (GET /v1/config). shop and feedback are off switches (Dropolis 1.2, audit D3): false stops
// selling (restore stays) or hides the feedback form. community stays off until GET /v1/community exists.
// A row in table live_config (migration 0006) overrides a default without a deploy.
// shopIos / shopAndroid stop selling in one store only (for example Android while the Google key is missing); the game
// sells on a platform only when shop AND that platform's switch are true.
export const LIVE_CONFIG = { community: false, shop: true, shopIos: true, shopAndroid: true, feedback: true };
export async function liveConfig(db) {
  const out = { ...LIVE_CONFIG };
  try {
    const { results } = await db.prepare("select key, value from live_config").all();
    for (const r of results) if (Object.hasOwn(LIVE_CONFIG, r.key)) out[r.key] = r.value === 1;
  } catch {
    // D1 down or the table missing: null, and GET /v1/config answers 503 (sixth audit M2: fail closed, never send the
    // "open" defaults when the switches could not be read). The game then keeps the values it already has.
    return null;
  }
  return out;
}
