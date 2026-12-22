// A gift never asks for anything in return: no votes, follows, likes, reviews, calls, comments or shares, in any app
// language (it was English only). Whole words, or word starts marked with "*"; accents and Turkish letters are folded.
// Words with a second everyday meaning ("Folge 2", "5 Teile", "sigue jugando") count only in a phrase that asks.
const WORDS = {
  en: "vote votes voting follow follows following like likes subscribe review reviews rate rating call calls share shares comment comments",
  es: "vota votas votad votar voto votos sigueme siguenos seguirme seguirnos suscribe suscribete suscribir* resena* calificame calificanos comparte compartir comparteme compartelo comenta comentar comentario*",
  tr: "oy oyla oylay* oylar* takip abone begen begenin begenir* begenen* begeni* yorum* puanla puanlay* paylas*",
  pt: "votar voto votos siga-nos siga-me seguir-nos inscreva* inscrever* curtir curtida* avalie avaliar avaliacao avaliacoes compartilh* comente comentar comentario*",
  de: "stimm abstimm* folgen folgst folgt abonnier* bewerte* bewertung* rezension* teilen teilt kommentier* kommentar*",
  fr: "voter votez abonne-toi abonnez abonnez-vous suivez suivez-nous suis-nous aimez notez notez-nous partagez partager commentez commenter commentaire*",
};
const PHRASES = /\b(?:folge (?:uns|mir|unse\w*|mein\w*|dem|der)|teile (?:es|das|uns|den|diese\w*|die|mein\w*|unser\w*)|stimme (?:fur|ab)|sigue (?:a|mi|nuestr\w*|esta|este)|siga (?:o|a|nos|noss\w*|meu|minha)|vote[sz]? (?:pour|em)|suis (?:nous|moi|notre)|laisse[rz]? un avis|partage (?:le|la|cette|ce|avec|notre)|(?:bizi|beni|oyunu|uygulamayi) degerlendir\w*|oyun?u kullan|oy ver\w*)\b/;
const fold = (s) => s.toLowerCase().replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, " ");
const exact = new Set(), starts = [];
for (const list of Object.values(WORDS)) for (const w of list.split(" ")) if (w.endsWith("*")) starts.push(w.slice(0, -1)); else exact.add(w);
export function asksForSomething(text) {
  const plain = fold(text), words = plain.match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) || [];
  return PHRASES.test(words.join(" ")) || words.some((w) => exact.has(w) || w.split("-").some((x) => exact.has(x)) || starts.some((x) => w.startsWith(x)));
}
