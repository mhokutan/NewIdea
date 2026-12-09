// Race news push (Zincir Yarışı notifications, 1.1.0). Founder 2026-12-09: notification reminders ship with 1.1.0.
// Rules (docs/zincir/duyuru-ve-hatirlatma.md, Apple 4.5.4, Google Play notification policy):
// * Only people who turned on "Race news" in the app settings and then allowed notifications have a token here;
//   turning it off deletes the token. Creators never get one.
// * At most one race notification per person per week, only for a real event: a friend they invited started to count,
//   the chain is within 2 of the next mark, or 7 days are left in the season. Each mark and each season once.
// * Quiet hours 21:00 to 09:00 in the person's time zone; without a time zone only 15:00 to 18:00 UTC.
// * Behind CHAINS_ON and its own switch CHAIN_PUSH_ON ("1" on, default off).
// Transport: the Expo push service (exp.host), which hands the message to APNs and FCM with the credentials stored on
// EAS. An optional Worker secret EXPO_ACCESS_TOKEN is sent when "enhanced push security" is on in the Expo project.
import { seasonOf, SEASON, TIERS, tierOf } from "./chains.js";

export const PUSH_WEEK_MS = 7 * 864e5;
const SEND_URL = "https://exp.host/--/api/v2/push/send";
const RECEIPTS_URL = "https://exp.host/--/api/v2/push/getReceipts";
const TOKEN_RE = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,180}\]$/;
const LANGS = ["en", "es", "tr", "pt", "de", "fr"];
const SEP = { en: ",", es: ".", tr: ".", pt: ".", de: ".", fr: " " };
const MAX_PEOPLE = 500; // per hourly run (Worker subrequest and time budget); the rest go next hour

// Short texts, no names (a lock screen is not private). {n} and {m} are numbers in the language's style.
export const TEXT = {
  en: { counted_1: ["Your chain grew", "A friend you invited now counts in the race."], counted_n: ["Your chain grew", "{n} friends you invited now count in the race."], close: ["Almost at the next mark", "Your chain is {n} away from {m} live members."], season: ["Last week of the season", "{n} days left in the chain race."], season_1: ["Last day of the season", "1 day left in the chain race."] },
  es: { counted_1: ["Tu cadena creció", "Un amigo que invitaste ya cuenta en la carrera."], counted_n: ["Tu cadena creció", "{n} amigos que invitaste ya cuentan en la carrera."], close: ["Casi en la próxima marca", "A tu cadena le faltan {n} para {m} miembros activos."], season: ["Última semana de la temporada", "Quedan {n} días de la carrera de cadenas."], season_1: ["Último día de la temporada", "Queda 1 día de la carrera de cadenas."] },
  tr: { counted_1: ["Zincirin büyüdü", "Davet ettiğin bir arkadaşın artık yarışta sayılıyor."], counted_n: ["Zincirin büyüdü", "Davet ettiğin {n} arkadaşın artık yarışta sayılıyor."], close: ["Sonraki hedefe az kaldı", "Zincirinin {m} canlı üyeye ulaşmasına {n} kaldı."], season: ["Sezonun son haftası", "Zincir yarışının bitmesine {n} gün kaldı."], season_1: ["Sezonun son günü", "Zincir yarışının bitmesine 1 gün kaldı."] },
  pt: { counted_1: ["Sua corrente cresceu", "Um amigo que você convidou já conta na corrida."], counted_n: ["Sua corrente cresceu", "{n} amigos que você convidou já contam na corrida."], close: ["Quase na próxima marca", "Faltam {n} para sua corrente chegar a {m} membros ativos."], season: ["Última semana da temporada", "Faltam {n} dias para o fim da corrida de correntes."], season_1: ["Último dia da temporada", "Falta 1 dia para o fim da corrida de correntes."] },
  de: { counted_1: ["Deine Kette wächst", "Ein Freund, den du eingeladen hast, zählt jetzt im Rennen."], counted_n: ["Deine Kette wächst", "{n} Freunde, die du eingeladen hast, zählen jetzt im Rennen."], close: ["Fast an der nächsten Marke", "Deiner Kette fehlen noch {n} bis {m} aktive Mitglieder."], season: ["Letzte Woche der Saison", "Noch {n} Tage im Kettenrennen."], season_1: ["Letzter Tag der Saison", "Noch 1 Tag im Kettenrennen."] },
  fr: { counted_1: ["Ta chaîne grandit", "Un ami que tu as invité compte maintenant dans la course."], counted_n: ["Ta chaîne grandit", "{n} amis que tu as invités comptent maintenant dans la course."], close: ["Presque au prochain palier", "Il manque {n} à ta chaîne pour atteindre {m} membres actifs."], season: ["Dernière semaine de la saison", "Plus que {n} jours dans la course des chaînes."], season_1: ["Dernier jour de la saison", "Plus qu'un jour dans la course des chaînes."] },
};
const num = (n, lang) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, SEP[lang] || ",");
export function messageFor(event, lang) {
  const l = LANGS.includes(lang) ? lang : "en";
  const [title, body] = TEXT[l][event.kind];
  const fill = (s) => s.replace("{n}", num(event.n || 0, l)).replace("{m}", num(event.m || 0, l));
  return { title: fill(title), body: fill(body) };
}

// Local hour in an IANA time zone, or null when the zone is unknown.
export function localHour(tz, nowMs) {
  if (typeof tz !== "string" || !tz || tz.length > 64) return null;
  try {
    const h = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(new Date(nowMs));
    const n = Number(h);
    return Number.isFinite(n) ? n % 24 : null;
  } catch { return null; }
}
export function isQuiet(tz, nowMs) {
  const h = localHour(tz, nowMs);
  if (h === null) { const u = new Date(nowMs).getUTCHours(); return u < 15 || u >= 18; }
  return h >= 21 || h < 9;
}

// Which news a person has right now (or null). Priority: friends counted, next mark close, season ending.
export function raceEvent(row, env, nowMs) {
  if (row.friends > 0) return { kind: row.friends === 1 ? "counted_1" : "counted_n", n: row.friends };
  const t = tierOf(row.live || 0);
  if (t.next && t.next - (row.live || 0) <= 2 && row.close_for !== t.next) return { kind: "close", n: t.next - (row.live || 0), m: t.next, mark: t.next };
  const end = seasonOf(env).endsAt;
  if (end) {
    const left = Date.parse(end) - nowMs;
    if (left > 0 && left <= PUSH_WEEK_MS && row.season_sent !== SEASON.id) {
      const days = Math.max(1, Math.ceil(left / 864e5));
      return { kind: days === 1 ? "season_1" : "season", n: days, season: SEASON.id };
    }
  }
  return null;
}

const iso = (ms) => new Date(ms).toISOString();
const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const expoHeaders = (env) => ({ "Content-Type": "application/json", Accept: "application/json", ...(env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}` } : {}) });

export function mountPush(app, { viewer, fail }) {
  // Register this phone for race news. Only after the person turned the switch on and the phone allowed
  // notifications (the app asks in that order). Scouts only: creators never get race notifications.
  app.post("/v1/me/push", async (c) => {
    const v = await viewer(c);
    if (!v) return fail(c, 401, "auth_required", "Sign in first.");
    if (!v.profile || v.profile.status !== "active") return fail(c, 403, "onboarding_required", "Finish creating your profile first.");
    if (v.profile.type !== "scout") return fail(c, 403, "scout_only", "Only scout accounts get race news.");
    const b = await c.req.json().catch(() => ({}));
    if (typeof b.token !== "string" || !TOKEN_RE.test(b.token)) return fail(c, 400, "bad_token", "Not a push token.");
    if (!["ios", "android"].includes(b.platform)) return fail(c, 400, "bad_platform", "iOS or Android only.");
    const lang = LANGS.includes(b.lang) ? b.lang : "en";
    const tz = localHour(b.tz, Date.now()) === null ? null : b.tz;
    const db = c.env.DB, t = iso(Date.now());
    // News counts from the moment race news is turned on: a fresh opt in (no phone registered yet) starts the count
    // again, so nothing from a time when it was off is sent.
    const had = await db.prepare("select 1 from push_tokens where profile_id = ? limit 1").bind(v.profile.id).first();
    await db.batch([
      // A token moves to the account signed in on that phone now (one phone, one owner).
      db.prepare(`insert into push_tokens (token, profile_id, platform, lang, tz, opt_in, created_at, updated_at) values (?1, ?2, ?3, ?4, ?5, 1, ?6, ?6)
        on conflict (token) do update set profile_id = excluded.profile_id, platform = excluded.platform, lang = excluded.lang, tz = excluded.tz, opt_in = 1, updated_at = excluded.updated_at`).bind(b.token, v.profile.id, b.platform, lang, tz, t),
      had
        ? db.prepare("insert or ignore into push_race_state (profile_id, since) values (?, ?)").bind(v.profile.id, t)
        : db.prepare("insert into push_race_state (profile_id, since) values (?, ?) on conflict (profile_id) do update set since = excluded.since").bind(v.profile.id, t),
    ]);
    return c.json({ ok: true });
  });

  // Turn race news off: removes this phone's token (or every token of the account when none is given).
  // Works for any signed in account, also during the deletion grace period.
  app.delete("/v1/me/push", async (c) => {
    const v = await viewer(c);
    if (!v) return fail(c, 401, "auth_required", "Sign in first.");
    if (!v.profile) return c.json({ ok: true, removed: 0 });
    const b = await c.req.json().catch(() => ({}));
    const db = c.env.DB;
    const r = typeof b.token === "string" && b.token
      ? await db.prepare("delete from push_tokens where profile_id = ? and token = ?").bind(v.profile.id, b.token).run()
      : await db.prepare("delete from push_tokens where profile_id = ?").bind(v.profile.id).run();
    return c.json({ ok: true, removed: r.meta.changes || 0 });
  });
}

// Expo receipts from earlier sends: a token whose device is gone (DeviceNotRegistered) is removed.
async function checkReceipts(env, nowMs, fetchFn) {
  const db = env.DB;
  const { results } = await db.prepare("select id, token from push_receipts where created_at < ? order by created_at limit 1000").bind(iso(nowMs - 15 * 60e3)).all();
  for (const part of chunks(results, 300)) {
    let data = null;
    try {
      const r = await fetchFn(RECEIPTS_URL, { method: "POST", headers: expoHeaders(env), body: JSON.stringify({ ids: part.map((x) => x.id) }) });
      if (r.ok) data = (await r.json())?.data || {};
    } catch { /* try again next hour */ }
    if (!data) continue;
    // Only receipts Expo answered are done; the others are asked again next hour (until the one day cleanup).
    const done = part.filter((x) => data[x.id]);
    const gone = done.filter((x) => data[x.id].status === "error" && data[x.id].details?.error === "DeviceNotRegistered").map((x) => x.token);
    if (done.length) await db.batch([
      ...gone.map((tok) => db.prepare("delete from push_tokens where token = ?").bind(tok)),
      ...done.map((x) => db.prepare("delete from push_receipts where id = ?").bind(x.id)),
    ]);
  }
  // Receipts Expo no longer keeps (older than a day) are dropped.
  await db.prepare("delete from push_receipts where created_at < ?").bind(iso(nowMs - 864e5)).run();
}

// Hourly (with the chain count). Returns how many notifications Expo accepted.
export async function sendRacePush(env, nowMs = Date.now(), fetchFn = fetch) {
  if (env.CHAINS_ON !== "1" || env.CHAIN_PUSH_ON !== "1") return 0;
  const db = env.DB;
  await checkReceipts(env, nowMs, fetchFn).catch((e) => console.error("push_receipts_failed", e?.message));
  const weekAgo = iso(nowMs - PUSH_WEEK_MS);
  // Only people who have news right now are picked (before the limit), so a crowd without news never blocks the
  // rest: a friend counted since the last message, the chain within 2 of a mark not told yet, or the season's last
  // week not told yet. Active, non test chains only. Never sent first, then the longest ago, ties at random.
  const end = seasonOf(env).endsAt, left = end ? Date.parse(end) - nowMs : -1;
  const seasonDue = left > 0 && left <= PUSH_WEEK_MS ? 1 : 0;
  const markRows = TIERS.map((v) => `select ${Number(v)} as v`).join(" union all ");
  const { results: people } = await db.prepare(
    `select * from (
       select p.id as profile_id, s.since, s.close_for, s.season_sent, s.last_sent_at,
         (select count(*) from chain_members f where f.inviter_profile_id = p.id and f.counted_at is not null and f.counted_at > s.since and f.counted_at >= ?1) as friends,
         (select coalesce(sum(x.status = 'counted' and x.live = 1), 0) from chain_members x where x.chain_id = m.chain_id) as live
       from push_race_state s join profiles p on p.id = s.profile_id join chain_members m on m.profile_id = p.id join chains c on c.id = m.chain_id
       where p.type = 'scout' and p.status = 'active' and c.status = 'active' and c.is_test = 0
         and (s.last_sent_at is null or s.last_sent_at <= ?1)
         and exists (select 1 from push_tokens t where t.profile_id = p.id and t.opt_in = 1))
     where friends > 0
       or exists (select 1 from (${markRows}) k where k.v > live and k.v - live <= 2 and close_for is not k.v)
       or (?2 = 1 and season_sent is not ?3)
     order by last_sent_at is not null, last_sent_at, random() limit ${MAX_PEOPLE}`,
  ).bind(weekAgo, seasonDue, SEASON.id).all();
  const news = people.map((r) => ({ r, e: raceEvent(r, env, nowMs) })).filter((x) => x.e);
  if (!news.length) return 0;
  const tokens = new Map();
  for (const part of chunks(news.map((x) => x.r.profile_id), 90)) {
    const { results } = await db.prepare(`select token, profile_id, lang, tz from push_tokens where opt_in = 1 and profile_id in (${part.map(() => "?").join(",")})`).bind(...part).all();
    for (const t of results) tokens.set(t.profile_id, [...(tokens.get(t.profile_id) || []), t]);
  }
  // One message per phone; a phone in its quiet hours waits for the next run (the person keeps the news).
  const out = [];
  for (const { r, e } of news) {
    for (const t of tokens.get(r.profile_id) || []) {
      if (isQuiet(t.tz, nowMs)) continue;
      const m = messageFor(e, t.lang);
      out.push({ who: r.profile_id, e, token: t.token, msg: { to: t.token, title: m.title, body: m.body, sound: "default", channelId: "race", priority: "default", data: { url: "/chain" } } });
    }
  }
  const t = iso(nowMs), sentTo = new Map();
  for (const part of chunks(out, 100)) {
    let tickets = null;
    try {
      const r = await fetchFn(SEND_URL, { method: "POST", headers: expoHeaders(env), body: JSON.stringify(part.map((x) => x.msg)) });
      if (r.ok) tickets = (await r.json())?.data;
      else console.error("push_send_http", r.status);
    } catch (err) { console.error("push_send_failed", err?.message); }
    if (!Array.isArray(tickets)) continue;
    const writes = [];
    part.forEach((x, i) => {
      const k = tickets[i];
      if (k?.status === "ok" && k.id) { writes.push(db.prepare("insert or ignore into push_receipts (id, token, created_at) values (?, ?, ?)").bind(k.id, x.token, t)); sentTo.set(x.who, x.e); }
      else if (k?.details?.error === "DeviceNotRegistered") writes.push(db.prepare("delete from push_tokens where token = ?").bind(x.token));
    });
    if (writes.length) await db.batch(writes);
  }
  // The week starts again for everyone who got one; the news they got is marked told.
  const marks = [...sentTo].map(([who, e]) => db.prepare(
    `update push_race_state set last_sent_at = ?2, since = case when ?3 then ?2 else since end,
       close_for = coalesce(?4, close_for), season_sent = coalesce(?5, season_sent) where profile_id = ?1`,
  ).bind(who, t, e.kind.startsWith("counted") ? 1 : 0, e.mark ?? null, e.season ?? null));
  const tokenMarks = [...sentTo.keys()].map((who) => db.prepare("update push_tokens set last_sent_at = ? where profile_id = ?").bind(t, who));
  for (const part of chunks([...marks, ...tokenMarks], 50)) await db.batch(part);
  return sentTo.size;
}
