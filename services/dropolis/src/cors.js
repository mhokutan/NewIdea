// CORS for the game's WebView (origins https://localhost on Android, capacitor://localhost on iOS; any origin is fine:
// no cookies, the bearer token is the auth). Kept in its own module so a contract test can read it (the Worker's entry
// module may export only handlers and Durable Object classes).
//
// GAME_HEADERS is the full list of request headers the game can send (game repo src/platform/online/apiRequest.ts;
// the same list is in the game's docs/prompts/iap-server.md). A header the game sends that is missing here makes the
// browser refuse EVERY request with it (2026-12-16: X-Dropolis-Test was missing, so emulators and tester phones
// reached nothing since 2026-12-12). test/cors.test.mjs keeps the two lists equal.
export const GAME_HEADERS = ["Content-Type", "Authorization", "X-Device-Id", "X-Dropolis-Test"];
export const GAME_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": [...GAME_METHODS, "OPTIONS"].join(", "),
  "Access-Control-Allow-Headers": GAME_HEADERS.join(", "),
  // Date is exposed so the game can read the server time.
  "Access-Control-Expose-Headers": "Date",
  "Access-Control-Max-Age": "86400",
};
