// node yerel/ekran.mjs   Her sayfayı 390x844 ve 1280x900 açar, taşma, konsol hatası, küçük dokunma alanı arar, ekran/ içine resim koyar.
import { createRequire } from "node:module"; import { start } from "./sunucu.mjs"; import { cacheClear } from "./veri.mjs";
const { chromium } = createRequire("/opt/node-tools/node_modules/")("playwright");
const L = [["ana", "/admin"], ["bekleyen", "/admin/bekleyen"], ["uygulamalar", "/admin/uygulama"], ["uygulama-hauling", "/admin/uygulama/haulingempire"], ["uygulama-poleris", "/admin/uygulama/poleris"], ["uygulama-dovelet", "/admin/uygulama/lovelet"], ["uygulama-dropolis", "/admin/uygulama/dropolis"], ["uygulama-promovote", "/admin/uygulama/promovote"], ["uygulama-yeni", "/admin/uygulama/yeni1"], ["diger", "/admin/diger"], ["durum", "/admin/durum"], ["ofis", "/admin/office"], ["geri-bildirim", "/admin/geri-bildirim"], ["gercek", "/admin/gercek-kullanicilar"], ["onay", "/admin/onay"], ["zincir", "/admin/zincir"], ["bekleme", "/admin/bekleme"], ["ziyaretci", "/admin/visitors"], ["x", "/admin/x"], ["tiktok", "/admin/tiktok"], ["he-oyun", "/admin/hauling-empire/oyun"], ["he-rapor", "/admin/hauling-empire/rapor"], ["reklam", "/admin/unity-ads"], ["poleris-detay", "/admin/poleris/uygulama"], ["dovelet-detay", "/admin/lovelet/uygulama"], ["dropolis-detay", "/admin/dropolis/oyun"], ["app-store", "/admin/app-store?p=haulingempire"], ["google-play", "/admin/google-play?p=dropolis"], ["yorumlar", "/admin/yorumlar?p=haulingempire"]];
const only = process.argv.slice(2), S = await start(), b = await chromium.launch();
for (const [ek, w, h] of [["telefon", 390, 844], ["genis", 1280, 900]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: ek === "telefon", hasTouch: ek === "telefon" });
  for (const [n, u] of L) {
    if (only.length && !only.includes(n)) continue;
    cacheClear(); const p = await c.newPage(), err = []; p.on("pageerror", (e) => err.push(e.message)); p.on("console", (m) => m.type() === "error" && !/404|ERR_/.test(m.text()) && err.push(m.text().slice(0, 160)));
    const r = await p.goto(S.base + u); await p.waitForFunction(() => !document.querySelector("[aria-busy]"), null, { timeout: 15000 }).catch(() => err.push("bekleyen blok kaldı")); await p.waitForTimeout(150);
    if (/^uygulama-[a-z]/.test(n) && ek === "telefon") await p.screenshot({ path: `ekran/${n}-ilk-${ek}.png` });
    if (/^uygulama-[a-z]/.test(n)) await p.evaluate(() => document.querySelectorAll("details.p-box").forEach((d) => (d.open = true)));
    const m = await p.evaluate(() => ({ h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth, top: Math.round(document.querySelector("h1")?.getBoundingClientRect().top + scrollY), dash: /[\u2013\u2014]/.test(document.body.innerText), bos: /undefined|NaN|null|\[object/.test(document.body.innerText), minik: [...document.querySelectorAll(".admin a,.admin button,.admin summary,.tabbar a")].filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.height < 40 && !e.closest("td,p,table"); }).map((e) => e.textContent.trim().slice(0, 24)).slice(0, 5) }));
    await p.screenshot({ path: `ekran/${n}-${ek}.png`, fullPage: m.h < 9000 });
    console.log(ek, n, r.status(), (m.h / h).toFixed(1), "h1", m.top, m.w > w ? "TASMA " + m.w : "", m.dash ? "TIRE" : "", m.bos ? "BOS" : "", err.length ? "HATA " + err.join(" | ") : "", ek === "telefon" && m.minik.length ? "kucuk: " + m.minik.join("; ") : "");
    await p.close();
  }
}
await b.close(); S.close();
