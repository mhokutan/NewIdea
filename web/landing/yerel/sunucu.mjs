// node yerel/sunucu.mjs [port]   Yeni paneli uydurma veriyle açar: http://127.0.0.1:8787/admin  Canlıya istek atmaz.
import http from "node:http";
import { env as mk } from "./veri.mjs";
import worker from "../src/index.js";
export const AUTH = "Basic " + btoa("admin:yerel");
export function start(port = 0, E = mk(), w = worker) {
  const log = [];
  const srv = http.createServer(async (q, s) => {
    const parts = []; for await (const c of q) parts.push(c);
    log.push(q.method + " " + q.url);
    const h = new Headers(); for (const [k, v] of Object.entries(q.headers)) h.set(k, v); h.set("Authorization", AUTH);
    if (h.get("origin")) h.set("Origin", "https://promovote.com");
    const r = await w.fetch(new Request("https://promovote.com" + q.url, { method: q.method, headers: h, body: parts.length ? Buffer.concat(parts) : undefined }), E, { waitUntil() {}, passThroughOnException() {} });
    const o = Object.fromEntries(r.headers); delete o["strict-transport-security"]; if (o["content-security-policy"]) o["content-security-policy"] = o["content-security-policy"].replace("; upgrade-insecure-requests", "");
    if (o.location) o.location = o.location.replace("https://promovote.com", "");
    s.writeHead(r.status, o);
    if (r.body) { const rd = r.body.getReader(); s.on("close", () => rd.cancel().catch(() => {})); for (;;) { const { value, done } = await rd.read().catch(() => ({ done: true })); if (done) break; s.write(value); } }
    s.end();
  });
  return new Promise((ok) => srv.listen(port, "127.0.0.1", () => ok({ base: "http://127.0.0.1:" + srv.address().port, close: () => { srv.closeAllConnections(); srv.close(); }, log, E })));
}
if (process.argv[1]?.endsWith("sunucu.mjs")) { const s = await start(Number(process.argv[2]) || 8787); console.log(s.base + "/admin"); }
