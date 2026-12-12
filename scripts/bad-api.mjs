// Local test server that answers every API request with an empty or broken body (Mac mini test 7, finding 4 of
// round 6: a 200 with an empty body crashed the app on Explore). Only for local tests; it never talks to the real API.
//
// Run: node scripts/bad-api.mjs [port] [mode]     (default 8788 empty)
// Modes: empty (200, no body), null (200, "null"), obj (200, "{}"), wrong (200, every field the wrong type),
//        html (200, an HTML page), html500 (500, an HTML page), garbage (200, "{"), slow (200 {} after 8 s).
// Change the mode while it runs: curl -s http://localhost:<port>/__mode/<mode>
// /health always answers 200 "ok" so the box's "is the API up" check passes.
import { createServer } from "node:http";

const port = Number(process.argv[2] || 8788);
let mode = process.argv[3] || "empty";
const MODES = ["empty", "null", "obj", "wrong", "html", "html500", "garbage", "slow"];
const HTML = "<!doctype html><html><head><title>502</title></head><body><h1>Bad Gateway</h1></body></html>";
const WRONG = JSON.stringify({
  promos: "x", hashtags: { tag: 1 }, creators: 5, profile: [], user: "me", chain: "c", items: {}, calls: [], saves: "s",
  drawing: 1, seats: null, nodes: "n", edges: 3, chains: {}, invite: true, wallet: 1, own: "o", quota: [], links: {}, open: 2, results: "r",
});

createServer((req, res) => {
  const url = req.url || "/";
  const m = url.match(/^\/__mode\/(\w+)/);
  if (m && MODES.includes(m[1])) { mode = m[1]; res.writeHead(200).end(`mode ${mode}\n`); console.log("mode", mode); return; }
  if (url.startsWith("/health")) { res.writeHead(200, { "Content-Type": "text/plain" }).end("ok"); return; }
  console.log(mode, req.method, url.split("?")[0]);
  const send = (status, type, body) => res.writeHead(status, type ? { "Content-Type": type } : {}).end(body);
  switch (mode) {
    case "empty": return send(200, null, "");
    case "null": return send(200, "application/json", "null");
    case "obj": return send(200, "application/json", "{}");
    case "wrong": return send(200, "application/json", WRONG);
    case "html": return send(200, "text/html", HTML);
    case "html500": return send(500, "text/html", HTML);
    case "garbage": return send(200, "application/json", "{");
    case "slow": setTimeout(() => send(200, "application/json", "{}"), 8000); return;
    default: return send(200, null, "");
  }
}).listen(port, "0.0.0.0", () => console.log(`bad api on ${port}, mode ${mode} (modes: ${MODES.join(", ")})`));
