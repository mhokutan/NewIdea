// The one app list of the admin panel. Menu, home, app pages, store pages, reviews, feedback and real user pages all
// read it. A new app is ONE new entry here (plus its secret, when its numbers come from a "feed=ops" endpoint).
//
//  id      stays the same for ever (database product_id, page address)       name   what the owner sees
//  kind    "oyun" or "uygulama" (picks "oyuncu" or "kullanıcı" in texts)     live   false: "Henüz çıkmadı", nothing is read
//  stores  only the stores the app is really in: a store that is missing here is never drawn, even if rows exist
//  stats   null, or { type: "ops" | "dropolis" | "promovote" }. For "ops": url + key (the NAME of the Worker secret),
//          isNew (which day field means "new"), money ("usd" or "count"), skip (sections that never come)
//  ads     "levelplay" when the app shows ads: only decides the words when LevelPlay has no money for it yet
//  crash   "ops" when the feed measures crash free sessions, else null ("ölçülmüyor")
//  feedback "api" (promovote-api), "dropolis" or null; feedbackNote explains null on the feedback page
//  real    real user endpoint (names of the URL var and key secret), "api", "dropolis" or null
//  more    pages only this app has, shown under "Özel"
//  stats null on a live app: it sends no numbers yet, only the store reports are shown ("henüz veri yok" elsewhere)
// Only write the name of an unreleased app here when its own page is already public (test: admin-panel.test.mjs).
const HQ = "https://gcbcaunmxznaixwnnfux.supabase.co/functions/v1/";
export const APPS = [
  { id: "haulingempire", name: "Hauling Empire", kind: "oyun", live: true,
    stores: { apple: "6815224121", google: "com.mhokutan.haulingempire" },
    stats: { type: "ops", url: "https://bcwahdyqpbzyqllszeng.supabase.co/functions/v1/store-stats", key: "HE_STATS_KEY", isNew: "new_accounts", money: "usd" },
    crash: "ops", ads: "levelplay", real: { url: "HE_REAL_URL", key: "HE_REAL_KEY" }, feedback: null,
    feedbackNote: "Hauling Empire geri bildirimleri kendi Supabase tablosunda (public.feedback) ve oyunun kendi yönetim ekranında duruyor. Buraya salt okunur bağlama önerisi docs/geri-bildirim.md içinde.",
    detail: ["/admin/hauling-empire/oyun", "Oyun"],
    players: ["/admin/hauling-empire/oyun#tbl-recent", "Oyuncu listesi", "Kaç gün oynadı, kaç kez açtı, toplam süre, son görülme"],
    more: [["/admin/hauling-empire/rapor", "Raporlar"]] },
  { id: "poleris", name: "Poleris", kind: "uygulama", live: true,
    stores: { apple: "6792844860", google: "com.miapera.poleris" },
    stats: { type: "ops", url: HQ + "store-stats", key: "POLERIS_STATS_KEY", isNew: "installs", money: "count", noNow: true, skip: ["players", "sales.by_product_30d", "sales.test_purchases_30d"] },
    crash: null, ads: null, real: { url: "POLERIS_REAL_URL", key: "POLERIS_REAL_KEY" }, feedback: null,
    feedbackNote: "Poleris uygulamasında henüz bu sayfaya bağlı bir geri bildirim ucu yok. Bağlama önerisi docs/geri-bildirim.md içinde.",
    detail: ["/admin/poleris/uygulama", "Uygulama"], more: [] },
  // Dovelet was called Lovelet before (2026-10-25); the id stays "lovelet".
  { id: "lovelet", name: "Dovelet", kind: "uygulama", live: true,
    stores: { apple: "6824002542", google: "com.mhokutan.coupleapp" },
    stats: { type: "ops", url: HQ + "lovelet-store-stats", key: "LOVELET_STATS_KEY", isNew: "new_accounts", money: "usd", skip: ["players", "now", "online", "funnel", "sales.by_product_30d", "sales.test_purchases_30d"] },
    crash: null, ads: null, real: { url: "DOVELET_REAL_URL", key: "DOVELET_REAL_KEY" }, feedback: null,
    feedbackNote: "Dovelet uygulamasında henüz bu sayfaya bağlı bir geri bildirim ucu yok. Bağlama önerisi docs/geri-bildirim.md içinde.",
    detail: ["/admin/lovelet/uygulama", "Uygulama"], more: [] },
  { id: "dropolis", name: "Dropolis", kind: "oyun", live: true,
    stores: { apple: "6829947695", google: "com.promovote.dropolis" }, // App Store since 2026-12-29
    stats: { type: "dropolis" }, crash: null, ads: null, real: "dropolis", feedback: "dropolis",
    detail: ["/admin/dropolis/oyun", "Oyun"], more: [] },
  { id: "promovote", name: "PromoVote", kind: "uygulama", live: true,
    stores: { apple: "6819894584", google: "com.miapera.promovote" },
    stats: { type: "promovote" }, crash: null, ads: null, real: "api", feedback: "api", detail: null,
    more: [["/admin/onay", "Onay kuyruğu"], ["/admin/zincir", "Zincir yarışı"], ["/admin/x", "X"], ["/admin/tiktok", "TikTok"], ["/admin/instagram", "Instagram"], ["/admin/visitors", "Ziyaretçiler"], ["/admin/bekleme", "Bekleme listesi"]] },
  { id: "cakelane", name: "Cake Lane", kind: "oyun", live: true,
    stores: { google: "com.mhokutan.cakelane" }, // the App Store id goes here when it is live there
    stats: null, crash: null, ads: "levelplay", real: null, feedback: null, feedbackNote: "Cake Lane oyununda henüz uygulama içi mesaj yok. Destek adresi support@promovote.com.", detail: null, more: [] },
  { id: "slidelow", name: "Slidelow", kind: "oyun", live: true,
    stores: { google: "com.mhokutan.slidelow" }, // the App Store id goes here when it is live there
    stats: null, crash: null, ads: "levelplay", real: null, feedback: null, feedbackNote: "Slidelow oyununda henüz uygulama içi mesaj yok. Destek adresi support@promovote.com.", detail: null, more: [] },
  { id: "otherleft", name: "Other Left", kind: "oyun", live: true,
    stores: { google: "com.mhokutan.otherleft" }, // the App Store id goes here when it is live there
    stats: null, crash: null, ads: "levelplay", real: null, feedback: null, feedbackNote: "Other Left oyununda henüz uygulama içi mesaj yok. Destek adresi support@promovote.com.", detail: null, more: [] },
  { id: "sneakymug", name: "Sneaky Mug", kind: "oyun", live: true,
    stores: { google: "com.mhokutan.sneakymug" }, // the App Store id goes here when it is live there
    stats: null, crash: null, ads: "levelplay", real: null, feedback: null, feedbackNote: "Sneaky Mug oyununda henüz uygulama içi mesaj yok. Destek adresi support@promovote.com.", detail: null, more: [] },
];

export const appOf = (id, apps = APPS) => apps.find((a) => a.id === id) || null;
export const liveApps = (apps = APPS) => apps.filter((a) => a.live);
export const nameOf = (id, apps = APPS) => appOf(id, apps)?.name || id;
export const appHref = (id) => `/admin/uygulama/${id}`;
// [id, name] pairs of the released apps, the shape the older pages use.
export const pairs = (apps = APPS) => liveApps(apps).map((a) => [a.id, a.name]);
export const inStore = (id, store, apps = APPS) => !!appOf(id, apps)?.stores?.[store === "app_store" ? "apple" : store === "google_play" ? "google" : store];

// Every page of one app: [[address, label], ...].
export function appPages(a) {
  if (!a.live) return [];
  return [
    ...(a.detail ? [a.detail] : []),
    ...(a.stores.apple ? [[`/admin/app-store?p=${a.id}`, "App Store"]] : []),
    ...(a.stores.google ? [[`/admin/google-play?p=${a.id}`, "Google Play"]] : []),
    [`/admin/yorumlar?p=${a.id}`, "Yorumlar"],
    ...(a.feedback ? [[`/admin/geri-bildirim?p=${a.id}`, "Geri bildirim"]] : []),
    [`/admin/gercek-kullanicilar?p=${a.id}`, "Gerçek kullanıcılar"],
    ...(a.more || []),
  ];
}
// Pages that are not about one app, shown under "Diğer" in this order.
export const OTHER = [
  ["Her gün", [["/admin/office", "Ofis", "Ajanlar, onay kartları, notlar"], ["/admin/onay", "Onay kuyruğu", "Bekleyen videolar"], ["/admin/yorumlar", "Mağaza yorumları", "Hauling Empire açılır, uygulamayı üstten değiştir"], ["/admin/geri-bildirim", "Geri bildirim", "Uygulama içinden mesajlar"]]],
  ["Sayılar", [["/admin/gercek-kullanicilar", "Gerçek kullanıcılar", "Test hesapları hariç"], ["/admin/unity-ads", "Reklam geliri", "Bütün oyunlar"], ["/admin/hauling-empire/rapor", "Hauling Empire raporları", "Yazılı analizler"], ["/admin/durum", "Ayrıntılı durum", "Uygulama başına bütün kaynaklar"]]],
  ["PromoVote", [["/admin/x", "X paylaşımları", ""], ["/admin/tiktok", "TikTok", "Taslak gönder"], ["/admin/zincir", "Zincir yarışı", "Bayraklar"], ["/admin/visitors", "Ziyaretçiler", "İki site"], ["/admin/bekleme", "Bekleme listesi", "CSV indir"]]],
];

// Which app and which menu button a page belongs to. path may carry "?p=".
export function placeOf(path, apps = APPS) {
  if (path === "/admin") return { tab: "ozet", app: null, label: "Özet" };
  if (path.startsWith("/admin/bekleyen")) return { tab: "bekleyen", app: null, label: "Bekleyen" };
  if (path === "/admin/uygulama") return { tab: "uygulama", app: null, label: "Uygulamalar" };
  const m = path.match(/^\/admin\/uygulama\/([a-z0-9]+)$/);
  if (m && appOf(m[1], apps)) return { tab: "uygulama", app: appOf(m[1], apps), label: null };
  for (const a of apps) { const pg = appPages(a).find(([h]) => h === path); if (pg) return { tab: "uygulama", app: a, label: pg[1] }; }
  for (const [, items] of OTHER) { const it = items.find(([h]) => h === path); if (it) return { tab: "diger", app: null, label: it[1] }; }
  return { tab: "diger", app: null, label: null };
}
