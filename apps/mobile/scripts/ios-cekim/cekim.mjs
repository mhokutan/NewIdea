// Mağaza çekimleri için yerel veri. YALNIZ YEREL D1 (wrangler dev / --local). Canlıya asla: çıktıyı --remote ile koşma.
// Kullanım: node cekim.mjs <akis|duello|kesfet|zincir> <en|tr|es|pt|fr|de> <kaşif kullanıcı adı> > sahne.sql
// Tanıtımlar kendi videolarımız (videos/daily dalı, yerel sunucudan). Zincirdeki kişiler uydurma.
const [scene, lang, scout] = process.argv.slice(2);
const LANGS = ["en", "tr", "es", "pt", "fr", "de"], SCENES = ["akis", "duello", "kesfet", "zincir"];
const FILES = process.argv[2] === "dosyalar";
if (!FILES && (!SCENES.includes(scene) || !LANGS.includes(lang) || !/^[a-z][a-z0-9_]{2,23}$/.test(scout || ""))) { console.error("cekim.mjs <" + SCENES.join("|") + "> <" + LANGS.join("|") + "> <kasif>"); process.exit(1); }
// Sonradan eklenen dil sürümleri 24 Aralık klasöründe.
const dayOf = (k, l, day) => (l === "de" || (k === "paint" && (l === "pt" || l === "fr")) ? "2026-12-24" : day);
// [creator, topic, day, titles]
const P = [
  ["poleris", "week", "2026-12-16", { en: "Your week, a calm recap.", tr: "Haftan, sakin bir özet.", es: "Tu semana, un resumen tranquilo.", pt: "Sua semana, um resumo tranquilo.", fr: "Ta semaine, un récap tranquille.", de: "Deine Woche, ganz in Ruhe." }],
  ["poleris", "lockscreen", "2026-12-20", { en: "Your ritual on the Lock Screen.", tr: "Ritüelin Kilit Ekranında.", es: "Tu ritual en la pantalla de bloqueo.", pt: "Seu ritual na tela de bloqueio.", fr: "Ton rituel sur l'écran verrouillé.", de: "Dein Ritual auf dem Sperrbildschirm." }],
  ["poleris", "reminders", "2026-12-18", { en: "Gentle reminders, only if you want.", tr: "Nazik hatırlatıcılar, yalnızca istersen.", es: "Recordatorios suaves, cuando tú quieras.", pt: "Lembretes gentis, só se você quiser.", fr: "Rappels doux, seulement si tu veux." }],
  ["poleris", "newyear2", "2026-12-21", { en: "Start 2027 with one intention.", tr: "2027'ye tek bir niyetle başla.", es: "Empieza 2027 con una intención.", pt: "Comece 2027 com uma intenção.", fr: "Commence 2027 avec une intention." }],
  ["poleris", "newyear", "2026-12-08", { en: "Set your 2027 intention.", tr: "2027 niyetini belirle.", es: "Define tu intención para 2027.", pt: "Defina sua intenção para 2027.", fr: "Fixe ton intention pour 2027." }],
  ["poleris", "210", "2026-12-20", { en: "New in Poleris 2.10.", tr: "Poleris 2.10'da yenilikler.", es: "Novedad en Poleris 2.10.", pt: "Novo no Poleris 2.10.", fr: "Nouveau dans Poleris 2.10." }],
  ["poleris", "291", "2026-12-15", { en: "New in Poleris 2.9.1.", tr: "Poleris 2.9.1'de yenilikler.", es: "Novedad en Poleris 2.9.1.", pt: "Novo no Poleris 2.9.1.", fr: "Nouveau dans Poleris 2.9.1." }],
  ["haulingempire", "paint", "2026-12-14", { en: "Paint your trucks.", tr: "Kamyonlarını boya.", es: "Pinta tus camiones.", pt: "Pinte os seus caminhões.", fr: "Peins tes camions.", de: "Lackiere deine Trucks." }],
  ["haulingempire", "sea", "2026-12-11", { en: "Take your trucks to sea.", tr: "Kamyonlarını denize çıkar.", es: "Lleva tus camiones al mar." }],
  ["haulingempire", "grow", "2026-12-08", { en: "How do I grow faster?", tr: "Nasıl daha hızlı büyürüm?", es: "¿Cómo crezco más rápido?" }],
  ["dropolis", "handrobot", "2026-12-15", { en: "By hand, or robots.", tr: "Elle ya da robotlarla.", es: "A mano o con robots." }],
  ["dropolis", "goals", "2026-12-17", { en: "Goals tell you what to build.", tr: "Hedefler neyi kuracağını söyler.", es: "Las metas dicen qué construir." }],
];
if (FILES) { console.log(P.flatMap(([h, k, day, t]) => Object.keys(t).map((l) => `${dayOf(k, l, day)}/${h === "haulingempire" ? "hauling" : h}-${k}.${l}`)).join("\n")); process.exit(0); }
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const useOf = (t) => (t[lang] ? lang : lang === "de" ? "en" : null); // Almanca 3 video var, geri kalanı İngilizce
const have = P.filter((p) => useOf(p[3])).map(([h, k, day, t]) => ({ h, k, t, use: useOf(t), day: dayOf(k, useOf(t), day) })).sort((a, b) => (b.use === lang) - (a.use === lang)).map(({ h, k, t, use, day }) => ({ h, k, use, title: t[use], slug: `cekim-${h}-${k}-${use}`, base: `${process.env.MEDIA || 'http://localhost:8789/daily'}/${day}/${h === "haulingempire" ? "hauling" : h}-${k}.${use}` }));
const pick = (h, k) => have.find((p) => p.h === h && p.k === k);
// 24 Aralık dosyalarında ekran yazısı aşağıda, düelloda başlığın altına giriyor. Orada aynı görüntülerin İngilizce dosyası oynar.
if (scene === "duello") for (const p of have) if (p.base.includes("/2026-12-24/")) p.base = p.base.replace("2026-12-24", P.find((x) => x[0] === p.h && x[1] === p.k)[2]).replace(/\.[a-z]{2}$/, ".en");
const show = scene === "duello" ? [pick("poleris", "lockscreen"), pick("haulingempire", "paint") || pick("poleris", "reminders")]
  : scene === "akis" ? [pick("poleris", "week"), ...have.filter((p) => p.k !== "week")].slice(0, 7) : have;
const out = ["-- YALNIZ YEREL. " + scene + " " + lang];
if (scene !== "zincir") {
  out.push("update promos set status = 'paused' where status = 'live';");
  for (const [i, p] of show.entries()) {
    // Akış: ana düğmesiz tanıtım (üretici gönderirken "düğme yok" seçebiliyor), böylece mağaza satırı çıkmaz.
    const cta = scene === "akis" ? "null, null" : p.h === "dropolis" ? "'google_play', 'https://play.google.com/store/apps/details?id=com.promovote.dropolis'" : `'app_store', 'https://apps.apple.com/app/id${p.h === "poleris" ? "6792844860" : "6815224121"}'`;
    out.push(`insert into promos (id, creator_profile_id, slug, lang, title, status, cta_kind, cta_url, cta_safety_status, live_at) select ${q(p.slug)}, id, ${q(p.slug)}, ${q(p.use)}, ${q(p.title)}, 'live', ${cta}, 'safe', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-${i} hours') from profiles where handle = ${q(p.h)}
  on conflict (id) do update set status = 'live', cta_kind = excluded.cta_kind, cta_url = excluded.cta_url, live_at = excluded.live_at;`);
    out.push(`insert into promo_videos (id, promo_id, mp4_url, poster_url, duration_ms, width, height) values (${q(p.slug)}, ${q(p.slug)}, ${q(p.base + ".mp4")}, ${q(p.base + ".jpg")}, 22400, 720, 1280) on conflict (id) do update set mp4_url = excluded.mp4_url, poster_url = excluded.poster_url;`);
  }
  out.push(`delete from calls where scout_profile_id in (select id from profiles where handle = ${q(scout)}) and outcome = 'pending';`);
} else {
  const at = (d) => `strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-${d} days')`;
  const me = `(select id from profiles where handle = ${q(scout)})`;
  // [handle, ad, davet eden, gün önce katıldı, sayıldı mı]
  const people = [["cekim_mira", "Mira", null, 9, 1], ["cekim_leo", "Leo", null, 7, 1], ["cekim_nora", "Nora", null, 5, 1], ["cekim_sam", "Sam", null, 1, 0],
    ["cekim_ada", "Ada", "cekim_mira", 6, 1], ["cekim_theo", "Theo", "cekim_mira", 5, 1], ["cekim_ivy", "Ivy", "cekim_leo", 4, 1], ["cekim_max", "Max", "cekim_leo", 4, 1], ["cekim_lena", "Lena", "cekim_nora", 1, 0]];
  const rivals = [["cekim_r1", "Rae", "Early Birds", 11], ["cekim_r2", "Finn", "Loop Club", 5]];
  const person = (h, name) => out.push(`insert or ignore into "user" (id, name, email, emailVerified, createdAt, updatedAt) values (${q(h)}, ${q(name)}, ${q(h + "@example.test")}, 1, ${at(20)}, ${at(20)});`,
    `insert or ignore into profiles (id, owner_user_id, type, handle, display_name, created_at) values (${q(h)}, ${q(h)}, 'scout', ${q(h)}, ${q(name)}, ${at(20)});`);
  out.push("delete from chain_invites;", "delete from chain_members;", "delete from chains;");
  out.push(`insert into chains (id, name, owner_profile_id, created_at) values ('cekim-ben', 'Night Owls', ${me}, ${at(10)});`);
  out.push(`insert into chain_members (profile_id, chain_id, depth, joined_at, counted_at, last_call_at, live, member_no, status) values (${me}, 'cekim-ben', 0, ${at(10)}, ${at(8)}, ${at(0)}, 1, 1, 'counted');`);
  let no = 2;
  for (const [h, name, by, d, ok] of people) {
    person(h, name);
    out.push(`insert into chain_members (profile_id, chain_id, inviter_profile_id, depth, joined_at, counted_at, last_call_at, live, member_no, status) values (${q(h)}, 'cekim-ben', ${by ? q(by) : me}, ${by ? 2 : 1}, ${at(d)}, ${ok ? at(d - 2) : "null"}, ${ok ? at(by ? 1 : 0) : "null"}, ${ok}, ${ok ? no++ : "null"}, ${ok ? "'counted'" : "'pending'"});`);
  }
  for (const [h, name, chain, n] of rivals) {
    out.push(`-- rakip zincir: ${chain}, ${n} canlı üye`);
    for (let i = 0; i < n; i++) {
      person(`${h}_${i}`, i ? `${name} ${i}` : name);
      if (!i) out.push(`insert into chains (id, name, owner_profile_id, created_at) values (${q(h)}, ${q(chain)}, ${q(h + "_0")}, ${at(9)});`);
      out.push(`insert into chain_members (profile_id, chain_id, inviter_profile_id, depth, joined_at, counted_at, last_call_at, live, member_no, status) values (${q(`${h}_${i}`)}, ${q(h)}, ${i ? q(h + "_0") : "null"}, ${i ? 1 : 0}, ${at(8)}, ${at(6)}, ${at(1)}, 1, ${i + 1}, 'counted');`);
    }
  }
}
console.log(out.join("\n"));
