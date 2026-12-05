// miaperatransportation.com: static pages from the assets binding (unchanged), plus the cookieless visit counter
// (founder 2026-12-05 "ekle"). HTML pages get a tiny inline script that posts the path and referrer once to
// promovote.com/api/sv; no cookies, no IP stored (daily salted hash there), bots and headless browsers ignored.
// Deploy: cd services/mia-site && npx wrangler deploy (pages in public/, run_worker_first in wrangler.jsonc).
const COUNTER = `<script>(()=>{try{if(navigator.webdriver)return}catch(e){}let s=0;const f=()=>{if(s||document.visibilityState!=="visible")return;s=1;const b=JSON.stringify({p:location.pathname,r:document.referrer});const u="https://promovote.com/api/sv";if(!(navigator.sendBeacon&&navigator.sendBeacon(u,b)))fetch(u,{method:"POST",body:b,keepalive:true,mode:"cors"}).catch(()=>{})};f();document.addEventListener("visibilitychange",f)})()</script>`;

export default {
  async fetch(request, env) {
    const res = await env.ASSETS.fetch(request);
    if (request.method !== "GET" || !(res.headers.get("Content-Type") || "").includes("text/html")) return res;
    return new HTMLRewriter().on("body", { element(el) { el.append(COUNTER, { html: true }); } }).transform(res);
  },
};
