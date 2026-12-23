// Which game versions may take a cloud city (Dropolis 1.3). A game from before 1.3 shows only the part of a freely
// built city it can read, and lets the player build on ground that is taken: back on 1.3 those buildings lose their
// place. So the 1.3 game marks such a city itself (world.needs = 2) and says with ?format=2 what it can read; a game
// that says nothing reads format 1. No own request header: the CORS list stays as it is.
// An older game answers a 403 by going on with the city on its phone, and neither takes nor replaces the cloud's (tested
// with the real 1.2.0 code). It has no words for this, so the player gets a note through the feedback replies, which
// games since 1.1 show as a card.
export const formatOf = (url) => (Number(url.searchParams.get("format")) >= 2 ? 2 : 1);
export const neededFormat = (data) => (Number(data?.world?.needs) >= 2 ? 2 : 1);

const NOTE_DAYS = 7;
const NOTES = {
  en: "Your city was built with a newer version of Dropolis. Update the game on all your phones to play it everywhere. Your whole city is safe in the cloud.",
  tr: "Şehrin Dropolis'in daha yeni bir sürümüyle kuruldu. Her yerde oynamak için oyunu bütün telefonlarında güncelle. Şehrinin tamamı bulutta güvende.",
  es: "Tu ciudad se construyó con una versión más nueva de Dropolis. Actualiza el juego en todos tus teléfonos para jugar en cualquiera. Toda tu ciudad está a salvo en la nube.",
  fr: "Ta ville a été construite avec une version plus récente de Dropolis. Mets le jeu à jour sur tous tes téléphones pour y jouer partout. Toute ta ville est en sécurité dans le cloud.",
  de: "Deine Stadt wurde mit einer neueren Version von Dropolis gebaut. Aktualisiere das Spiel auf allen deinen Handys, um sie überall zu spielen. Deine ganze Stadt ist in der Cloud sicher.",
  pt: "Sua cidade foi construída com uma versão mais nova do Dropolis. Atualize o jogo em todos os seus celulares para jogar em qualquer um. Sua cidade inteira está segura na nuvem.",
};

// The language the player's game used last, from its newest event batch (the server's own batches have none); English
// when there is none.
async function langOf(db, userId) {
  const row = await db.prepare(`select payload from event_batches where user_id = ? and payload like '%"lang"%' order by id desc limit 1`).bind(userId).first();
  try {
    const lang = JSON.parse(row.payload).map((e) => e?.props?.lang).filter(Boolean).pop();
    return NOTES[lang] ? lang : "en";
  } catch { return "en"; }
}

// One note a week at most, and never two unread ones (games before 1.1 show no card). Closed from the start, so the team's list of new messages stays clean. A failure here never
// changes the answer to the game.
async function leaveNote(db, userId) {
  const t = new Date(), since = new Date(t.getTime() - NOTE_DAYS * 864e5).toISOString();
  if (await db.prepare("select 1 as x from feedback where user_id = ? and reply_by = 'save-format' and (created_at > ? or reply_seen_at is null)").bind(userId, since).first()) return;
  const lang = await langOf(db, userId), at = t.toISOString();
  await db.prepare(`insert into feedback (id, user_id, category, text, lang, created_at, status, reply, reply_lang, replied_at, reply_by)
    values (?, ?, 'question', 'Dropolis 1.3', ?, ?, 'closed', ?, ?, ?, 'save-format')`).bind(crypto.randomUUID(), userId, lang, at, NOTES[lang], lang, at).run();
}

// true when this game must not touch the player's cloud city. env.SAVE_FORMAT = "off" stops the check.
export async function isTooOld(env, url, userId, cloud) {
  if (env.SAVE_FORMAT === "off" || !cloud || formatOf(url) >= neededFormat(cloud)) return false;
  try { await leaveNote(env.DB, userId); } catch (e) { console.error("save_note_failed", e?.message); }
  return true;
}
