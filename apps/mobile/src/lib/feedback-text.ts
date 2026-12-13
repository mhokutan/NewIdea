// Geri bildirim (in-app feedback, 2026-12-09): the screen's texts in the 6 app languages and the pure rules (checks
// before sending, the message for an API error, unread answers, the diagnostics line). Kept in its own file, apart
// from lib/i18n.ts, so other work on the app strings merges cleanly. No React, no native modules, so node --test
// runs it (apps/mobile/tests/feedback.test.mjs). The API checks the same rules again (services/api/src/feedback.js).

export type FbLang = 'en' | 'es' | 'tr' | 'pt' | 'de' | 'fr';
export const FB_CATEGORIES = ['idea', 'bug', 'question', 'complaint'] as const;
export type FbCategory = (typeof FB_CATEGORIES)[number];
export type FbStatus = 'new' | 'read' | 'answered' | 'closed';
export type FbItem = { id: string; category: FbCategory; text: string; status: FbStatus; createdAt: string; reply: string | null; repliedAt: string | null; replySeen: boolean };
export const TEXT_MAX = 2000;
export const PER_DAY = 5;

const en = {
  fb_entry: 'Feedback', fb_entry_sub: 'Ideas, bugs, questions', fb_entry_new: 'new answer',
  fb_title: 'Feedback', fb_intro: 'Tell us what to fix or what to add. We read every message.', fb_close: 'Close',
  fb_cat_label: 'What is it about?', fb_cat_idea: 'Idea', fb_cat_bug: 'Bug', fb_cat_question: 'Question', fb_cat_complaint: 'Complaint',
  fb_ph_idea: 'What would make PromoVote better for you?', fb_ph_bug: 'What happened, and what did you expect?',
  fb_ph_question: 'Ask us anything about PromoVote.', fb_ph_complaint: 'Tell us what went wrong. We will look into it.',
  fb_text_label: 'Your message', fb_counter: '{n} of {max}',
  fb_diag_label: 'Sent with your message:', fb_diag_note: 'No name, email or contacts.',
  fb_send: 'Send', fb_sending: 'Sending',
  fb_thanks_t: 'Thank you!', fb_thanks_p: 'We got your message. When we answer, it shows up here and on your Profile.', fb_again: 'Write another',
  fb_mine_t: 'Your messages', fb_mine_empty: 'Nothing sent yet.', fb_mine_offline: 'Your messages load when you are back online.',
  fb_status_new: 'Sent', fb_status_read: 'Read', fb_status_answered: 'Answered', fb_status_closed: 'Closed',
  fb_reply_from: 'PromoVote team', fb_reply_new: 'New answer',
  fb_err_category: 'Choose what it is about.', fb_err_empty: 'Write a few words first.', fb_err_too_long: 'Keep it under {max} characters.',
  fb_err_links: 'Tell us in words, not only links.', fb_err_too_fast: 'Wait a moment before sending again.',
  fb_err_daily: 'You sent {n} messages today. Try again tomorrow.', fb_err_busy: 'Too many messages right now. Try again later.',
  fb_err_offline: 'You are offline. Your message is still here. Send it when you are back online.',
  fb_err_generic: 'That did not work. Try again in a moment.',
};
type FbKey = keyof typeof en;

const es: Record<FbKey, string> = {
  fb_entry: 'Comentarios', fb_entry_sub: 'Ideas, errores, preguntas', fb_entry_new: 'respuesta nueva',
  fb_title: 'Comentarios', fb_intro: 'Cuéntanos qué arreglar o qué añadir. Leemos todos los mensajes.', fb_close: 'Cerrar',
  fb_cat_label: '¿De qué se trata?', fb_cat_idea: 'Idea', fb_cat_bug: 'Error', fb_cat_question: 'Pregunta', fb_cat_complaint: 'Queja',
  fb_ph_idea: '¿Qué haría PromoVote mejor para ti?', fb_ph_bug: '¿Qué pasó y qué esperabas?',
  fb_ph_question: 'Pregúntanos lo que quieras sobre PromoVote.', fb_ph_complaint: 'Cuéntanos qué salió mal. Lo revisaremos.',
  fb_text_label: 'Tu mensaje', fb_counter: '{n} de {max}',
  fb_diag_label: 'Se envía con tu mensaje:', fb_diag_note: 'Sin nombre, correo ni contactos.',
  fb_send: 'Enviar', fb_sending: 'Enviando',
  fb_thanks_t: '¡Gracias!', fb_thanks_p: 'Recibimos tu mensaje. Cuando respondamos, lo verás aquí y en tu Perfil.', fb_again: 'Escribir otro',
  fb_mine_t: 'Tus mensajes', fb_mine_empty: 'Aún no has enviado nada.', fb_mine_offline: 'Tus mensajes se cargan cuando vuelvas a tener conexión.',
  fb_status_new: 'Enviado', fb_status_read: 'Leído', fb_status_answered: 'Respondido', fb_status_closed: 'Cerrado',
  fb_reply_from: 'Equipo de PromoVote', fb_reply_new: 'Respuesta nueva',
  fb_err_category: 'Elige de qué se trata.', fb_err_empty: 'Escribe algunas palabras primero.', fb_err_too_long: 'Usa menos de {max} caracteres.',
  fb_err_links: 'Cuéntanoslo con palabras, no solo con enlaces.', fb_err_too_fast: 'Espera un momento antes de enviar otro.',
  fb_err_daily: 'Hoy ya enviaste {n} mensajes. Vuelve a intentarlo mañana.', fb_err_busy: 'Hay demasiados mensajes ahora. Inténtalo más tarde.',
  fb_err_offline: 'No tienes conexión. Tu mensaje sigue aquí. Envíalo cuando vuelvas a estar en línea.',
  fb_err_generic: 'No funcionó. Inténtalo de nuevo en un momento.',
};
const tr: Record<FbKey, string> = {
  fb_entry: 'Geri bildirim', fb_entry_sub: 'Fikir, hata, soru', fb_entry_new: 'yeni cevap',
  fb_title: 'Geri bildirim', fb_intro: 'Neyi düzeltelim, neyi ekleyelim, yaz. Her mesajı okuyoruz.', fb_close: 'Kapat',
  fb_cat_label: 'Konu ne?', fb_cat_idea: 'Fikir', fb_cat_bug: 'Hata', fb_cat_question: 'Soru', fb_cat_complaint: 'Şikayet',
  fb_ph_idea: "PromoVote'u senin için ne daha iyi yapar?", fb_ph_bug: 'Ne oldu, ne olmasını bekliyordun?',
  fb_ph_question: 'PromoVote hakkında merak ettiğini sor.', fb_ph_complaint: 'Neyin ters gittiğini anlat. İnceleyeceğiz.',
  fb_text_label: 'Mesajın', fb_counter: '{n} / {max}',
  fb_diag_label: 'Mesajınla birlikte gider:', fb_diag_note: 'Ad, e-posta ya da rehber gitmez.',
  fb_send: 'Gönder', fb_sending: 'Gönderiliyor',
  fb_thanks_t: 'Teşekkürler!', fb_thanks_p: 'Mesajın bize ulaştı. Cevap verdiğimizde burada ve Profil sekmesinde görünür.', fb_again: 'Yeni mesaj yaz',
  fb_mine_t: 'Mesajların', fb_mine_empty: 'Henüz bir şey göndermedin.', fb_mine_offline: 'Mesajların internete bağlanınca yüklenir.',
  fb_status_new: 'Gönderildi', fb_status_read: 'Okundu', fb_status_answered: 'Cevaplandı', fb_status_closed: 'Kapandı',
  fb_reply_from: 'PromoVote ekibi', fb_reply_new: 'Yeni cevap',
  fb_err_category: 'Konuyu seç.', fb_err_empty: 'Önce birkaç kelime yaz.', fb_err_too_long: 'En fazla {max} karakter yazabilirsin.',
  fb_err_links: 'Sadece link değil, kelimelerle anlat.', fb_err_too_fast: 'Yeniden göndermeden önce biraz bekle.',
  fb_err_daily: 'Bugün {n} mesaj gönderdin. Yarın tekrar dene.', fb_err_busy: 'Şu an çok fazla mesaj var. Biraz sonra dene.',
  fb_err_offline: 'İnternet yok. Mesajın burada duruyor, bağlanınca gönder.',
  fb_err_generic: 'Olmadı. Biraz sonra tekrar dene.',
};
const pt: Record<FbKey, string> = {
  fb_entry: 'Feedback', fb_entry_sub: 'Ideias, erros, dúvidas', fb_entry_new: 'nova resposta',
  fb_title: 'Feedback', fb_intro: 'Conte o que devemos corrigir ou adicionar. Lemos todas as mensagens.', fb_close: 'Fechar',
  fb_cat_label: 'Sobre o que é?', fb_cat_idea: 'Ideia', fb_cat_bug: 'Erro', fb_cat_question: 'Dúvida', fb_cat_complaint: 'Reclamação',
  fb_ph_idea: 'O que deixaria o PromoVote melhor para você?', fb_ph_bug: 'O que aconteceu e o que você esperava?',
  fb_ph_question: 'Pergunte o que quiser sobre o PromoVote.', fb_ph_complaint: 'Conte o que deu errado. Vamos verificar.',
  fb_text_label: 'Sua mensagem', fb_counter: '{n} de {max}',
  fb_diag_label: 'Vai junto com sua mensagem:', fb_diag_note: 'Sem nome, e-mail ou contatos.',
  fb_send: 'Enviar', fb_sending: 'Enviando',
  fb_thanks_t: 'Obrigado!', fb_thanks_p: 'Recebemos sua mensagem. Quando respondermos, a resposta aparece aqui e no seu Perfil.', fb_again: 'Escrever outra',
  fb_mine_t: 'Suas mensagens', fb_mine_empty: 'Você ainda não enviou nada.', fb_mine_offline: 'Suas mensagens aparecem quando você voltar a ficar online.',
  fb_status_new: 'Enviada', fb_status_read: 'Lida', fb_status_answered: 'Respondida', fb_status_closed: 'Encerrada',
  fb_reply_from: 'Equipe PromoVote', fb_reply_new: 'Nova resposta',
  fb_err_category: 'Escolha sobre o que é.', fb_err_empty: 'Escreva algumas palavras primeiro.', fb_err_too_long: 'Use no máximo {max} caracteres.',
  fb_err_links: 'Conte com palavras, não só com links.', fb_err_too_fast: 'Espere um pouco antes de enviar de novo.',
  fb_err_daily: 'Você já enviou {n} mensagens hoje. Tente de novo amanhã.', fb_err_busy: 'Muitas mensagens agora. Tente mais tarde.',
  fb_err_offline: 'Você está sem internet. Sua mensagem continua aqui. Envie quando voltar a ficar online.',
  fb_err_generic: 'Não deu certo. Tente de novo daqui a pouco.',
};
const de: Record<FbKey, string> = {
  fb_entry: 'Feedback', fb_entry_sub: 'Ideen, Fehler, Fragen', fb_entry_new: 'neue Antwort',
  fb_title: 'Feedback', fb_intro: 'Sag uns, was wir verbessern oder ergänzen sollen. Wir lesen jede Nachricht.', fb_close: 'Schließen',
  fb_cat_label: 'Worum geht es?', fb_cat_idea: 'Idee', fb_cat_bug: 'Fehler', fb_cat_question: 'Frage', fb_cat_complaint: 'Beschwerde',
  fb_ph_idea: 'Was würde PromoVote für dich besser machen?', fb_ph_bug: 'Was ist passiert und was hast du erwartet?',
  fb_ph_question: 'Frag uns alles zu PromoVote.', fb_ph_complaint: 'Erzähl uns, was schiefgelaufen ist. Wir sehen es uns an.',
  fb_text_label: 'Deine Nachricht', fb_counter: '{n} von {max}',
  fb_diag_label: 'Wird mit deiner Nachricht gesendet:', fb_diag_note: 'Kein Name, keine E-Mail, keine Kontakte.',
  fb_send: 'Senden', fb_sending: 'Wird gesendet',
  fb_thanks_t: 'Danke!', fb_thanks_p: 'Deine Nachricht ist angekommen. Unsere Antwort erscheint hier und in deinem Profil.', fb_again: 'Noch eine schreiben',
  fb_mine_t: 'Deine Nachrichten', fb_mine_empty: 'Noch nichts gesendet.', fb_mine_offline: 'Deine Nachrichten laden, sobald du wieder online bist.',
  fb_status_new: 'Gesendet', fb_status_read: 'Gelesen', fb_status_answered: 'Beantwortet', fb_status_closed: 'Geschlossen',
  fb_reply_from: 'PromoVote-Team', fb_reply_new: 'Neue Antwort',
  fb_err_category: 'Wähle, worum es geht.', fb_err_empty: 'Schreib zuerst ein paar Worte.', fb_err_too_long: 'Höchstens {max} Zeichen.',
  fb_err_links: 'Beschreib es mit Worten, nicht nur mit Links.', fb_err_too_fast: 'Warte kurz, bevor du noch eine sendest.',
  fb_err_daily: 'Du hast heute {n} Nachrichten gesendet. Versuch es morgen wieder.', fb_err_busy: 'Gerade kommen zu viele Nachrichten an. Versuch es später.',
  fb_err_offline: 'Du bist offline. Deine Nachricht bleibt hier. Sende sie, sobald du wieder online bist.',
  fb_err_generic: 'Das hat nicht geklappt. Versuch es gleich noch einmal.',
};
// French: a no break space before ? ! : so the mark never starts a line on its own.
const fr: Record<FbKey, string> = {
  fb_entry: 'Ton avis', fb_entry_sub: 'Idées, bugs, questions', fb_entry_new: 'nouvelle réponse',
  fb_title: 'Ton avis', fb_intro: 'Dis-nous quoi corriger ou ajouter. On lit chaque message.', fb_close: 'Fermer',
  fb_cat_label: 'C’est à propos de quoi ?', fb_cat_idea: 'Idée', fb_cat_bug: 'Bug', fb_cat_question: 'Question', fb_cat_complaint: 'Réclamation',
  fb_ph_idea: 'Qu’est-ce qui rendrait PromoVote meilleur pour toi ?', fb_ph_bug: 'Que s’est-il passé, et à quoi tu t’attendais ?',
  fb_ph_question: 'Pose-nous toutes tes questions sur PromoVote.', fb_ph_complaint: 'Dis-nous ce qui n’a pas marché. On va regarder.',
  fb_text_label: 'Ton message', fb_counter: '{n} sur {max}',
  fb_diag_label: 'Envoyé avec ton message :', fb_diag_note: 'Ni nom, ni e-mail, ni contacts.',
  fb_send: 'Envoyer', fb_sending: 'Envoi en cours',
  fb_thanks_t: 'Merci !', fb_thanks_p: 'On a bien reçu ton message. Notre réponse apparaîtra ici et sur ton Profil.', fb_again: 'Écrire un autre',
  fb_mine_t: 'Tes messages', fb_mine_empty: 'Rien d’envoyé pour l’instant.', fb_mine_offline: 'Tes messages s’affichent quand tu es de nouveau en ligne.',
  fb_status_new: 'Envoyé', fb_status_read: 'Lu', fb_status_answered: 'Répondu', fb_status_closed: 'Fermé',
  fb_reply_from: 'L’équipe PromoVote', fb_reply_new: 'Nouvelle réponse',
  fb_err_category: 'Choisis le sujet.', fb_err_empty: 'Écris quelques mots d’abord.', fb_err_too_long: '{max} caractères maximum.',
  fb_err_links: 'Explique avec des mots, pas seulement des liens.', fb_err_too_fast: 'Attends un instant avant d’en envoyer un autre.',
  fb_err_daily: 'Tu as envoyé {n} messages aujourd’hui. Réessaie demain.', fb_err_busy: 'Trop de messages en ce moment. Réessaie plus tard.',
  fb_err_offline: 'Tu es hors ligne. Ton message reste ici. Envoie-le quand tu seras de nouveau en ligne.',
  fb_err_generic: 'Ça n’a pas marché. Réessaie dans un instant.',
};

export const FB_TEXTS: Record<FbLang, Record<FbKey, string>> = { en, es, tr, pt, de, fr };
export type { FbKey };

/** Text in the language, with {name} placeholders filled. Unknown languages fall back to English. */
export function fbText(key: FbKey, lang: string, vars: Record<string, string | number> = {}): string {
  const s = (FB_TEXTS[lang as FbLang] || en)[key] || en[key];
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

// Same link rule as the API (services/api/src/feedback.js), so the app explains the problem before sending.
const LINK_RE = /\bhttps?:\/\/\S+|\bwww\.\S+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|app|gg|ly|co|me|xyz|ru|cn|info|biz|link|site|online|shop|top)\b\S*/gi;
export const MAX_LINKS = 3;

/** The key of the problem that stops sending, or null when the message can go. */
export function checkFeedback(category: string | null, raw: string): FbKey | null {
  if (!category || !(FB_CATEGORIES as readonly string[]).includes(category)) return 'fb_err_category';
  const text = String(raw ?? '').trim();
  if (!text) return 'fb_err_empty';
  if (text.length > TEXT_MAX) return 'fb_err_too_long';
  const links = text.match(LINK_RE) || [];
  if (links.length > MAX_LINKS) return 'fb_err_links';
  const letters = (text.replace(LINK_RE, ' ').match(/[\p{L}\p{N}]/gu) || []).length;
  if (letters < 2) return links.length ? 'fb_err_links' : 'fb_err_empty';
  return null;
}

/** The message for a failed send: API error code (or a network failure, status null) to a text key. */
export function sendErrorKey(status: number | null, code: string | undefined): FbKey {
  if (status === null) return 'fb_err_offline';
  switch (code) {
    case 'too_fast': return 'fb_err_too_fast';
    case 'daily_limit': return 'fb_err_daily';
    case 'busy': return 'fb_err_busy';
    case 'too_long': return 'fb_err_too_long';
    case 'links_only': case 'too_many_links': return 'fb_err_links';
    case 'empty': return 'fb_err_empty';
    case 'bad_category': return 'fb_err_category';
    default: return 'fb_err_generic';
  }
}

/** Answers that arrived and were not opened yet (the dot on the Profile row). */
export function unseenCount(items: Pick<FbItem, 'reply' | 'replySeen'>[] | null | undefined): number {
  return (items || []).filter((x) => !!x.reply && !x.replySeen).length;
}

/** Characters used, as the counter shows them; over the limit is flagged. */
export function counter(text: string, lang: string): { label: string; over: boolean } {
  const n = String(text ?? '').length;
  return { label: fbText('fb_counter', lang, { n, max: TEXT_MAX }), over: n > TEXT_MAX };
}

export type Diag = { appVersion: string | null; platform: 'ios' | 'android' | 'web' | null; osVersion: string | null; deviceModel: string | null; lang: string };
const PLAT: Record<string, string> = { ios: 'iOS', android: 'Android', web: 'Web' };
/** One short line the person sees before sending, e.g. "PromoVote 1.1.0 · iOS 18.2 · iPhone 15 · EN". */
export function diagLine(d: Diag): string {
  const os = d.platform ? [PLAT[d.platform], d.osVersion].filter(Boolean).join(' ') : d.osVersion;
  return [d.appVersion ? `PromoVote ${d.appVersion}` : 'PromoVote', os, d.deviceModel, d.lang ? d.lang.toUpperCase() : null].filter(Boolean).join(' · ');
}
