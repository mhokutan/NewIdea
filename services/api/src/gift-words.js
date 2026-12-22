// A gift never asks for anything in return: no votes, follows, likes, reviews, calls, comments or shares, in any app
// language (it was English only). A help for creators, not a wall: reports and the review of new accounts stay.
// Three rules on folded text (small letters, no accents, no hyphens or hidden characters):
// 1. WORDS that mean only the ask. Whole words, or word starts marked with "*".
// 2. PHRASES for words with a second everyday meaning ("Folge 2", "5 Teile", "kargo takip", "un jeu a partager").
// 3. "<verb> and win": an ask joined to a reward.
const WORDS = [
  "vote votes voting follow follows following like likes subscribe review reviews rate rating call calls share shares comment comments",
  "vota votas votad votar voto votos voten sigueme siguenos siganos siguanos seguinos seguirnos seguirme suscribe suscribete suscribir* suscriban* resena* calificanos calificame comenta comentar comenten comentario*",
  "oyla oylay* oylar* takipciler* aboneler* yorum yorumla* puanlay* begeni begenini begeniler begenilerin",
  "votem inscreva* inscrever* avalie avaliem avaliar avaliacao avaliacoes compartilhe* comente comentem comentar",
  "abstimm* abonnier* bewerte bewertet bewerten bewertung* rezension* rezensier* kommentier* kommentar*",
  "votez abonnez likez commentez commentaire* evaluez",
];
const P = [
  // Spanish
  "sigue (?:a|la|el|mi|nuestr\\w*|esta) (?:cuenta|pagina|canal|perfil\\w*)", "sigue nuestr\\w*", "comparte (?:el|la|este|esta|con|en|mi|nuestr\\w*)", "comparte(?:lo|la|me|nos)", "dale (?:me gusta|like)", "(?:valora|califica|puntua) (?:la|el|esta|este|nuestr\\w*|mi)", "tu (?:prediccion|pronostico)",
  // Turkish
  "takip (?:et\\w*|edin\\w*|eder\\w*|ederse\\w*)", "abone ol\\w*", "begen(?:in|meyi|mek|irsen kazan\\w*)? ?(?:ve|unutma\\w*|yap\\w*|butonu\\w*)", "(?:videoyu|sayfayi|tanitimi|uygulamayi|bizi|gonderiyi) begen\\w*", "paylas (?:ve|kazan\\w*)", "(?:bizi|bunu|videoyu|sayfayi|tanitimi|linki|gonderiyi|arkadaslarinla) paylas\\w*", "(?:bizi|beni|\\w*oyunu\\w*|uygulama\\w*|mizi) degerlendir\\w*", "oy (?:ver\\w*|kullan\\w*)", "oyu?nuzu kullan\\w*", "oyunu kullan", "puan ver\\w*", "tahmin (?:yap\\w*|et\\w*)",
  // Portuguese
  "siga (?:e|o|a|nos|me|noss\\w*|meu|minha|no|na)", "nos siga\\w*", "segue (?:a gente|la|nos|noss\\w*)", "curta (?:e|a|o|noss\\w*|minha|meu|este|esta) (?:pagina|video|perfil|ganhe|compartilhe|post|app|canal)", "curtir (?:e|a pagina|o video|noss\\w*)", "deixe (?:seu|um) (?:like|voto|comentario)", "vote (?:em|no|na)", "seu palpite",
  // German
  "folge (?:uns|mir|unse\\w*|mein\\w*|dem kanal|der seite|auf)", "folgt (?:uns|mir)", "folgen sie", "teile? (?:es|das|uns|den|diese\\w*|die|mein\\w*|unser\\w*) (?!im|in|sind)\\w+", "stimme? (?:fur|ab)", "stimmt (?:fur|ab)", "(?:deinen|euren|einen) tipp ab",
  // French
  "sui(?:s|vez|vre) (?:nous|moi|notre|la page|le compte|la chaine)", "abonne (?:toi|vous)", "s abonner", "aim(?:e|ez) (?:la|notre|cette|ma) (?:page|video|publication)", "partage[sz]? (?:le|la|cette|ce|avec|notre) (?:jeu|video|page|lien|publication|post|promo|tes|vos)\\w*", "not(?:ez|er) (?:le|la|nous|notre|l) ?(?:jeu|app\\w*)?", "(?:laisse[rz]?|donne[rz]?) (?:un|ton|votre) avis", "vote[rz]? pour", "(?:ton|votre) pronostic", "fais un pronostic",
];
const STARS = /\b(?:[1-5]|five|funf|cinco|cinq|bes) (?:stars?|yildiz\w*|estrellas|estrelas|sternen?|etoiles)\b/;
const VERB = "folge|folgt|folgen|teile|teilt|teilen|like|liken|stimme|siga|sigam|segue|curta|curtam|compartilhar|sigue|sigan|comparte|compartan|partage|partagez|commente|aime|aimez|suis|suivez|vote|note|takip|begen|begenin|paylas|paylasin|oyla|abone|puanla|yorumla";
const WIN = "gewinn\\w*|erhalt\\w*|bekomm\\w*|hol\\w*|gan[ae]\\w*|consig\\w*|recib\\w*|receb\\w*|gagn\\w*|recoi\\w*|recevez|obtien\\w*|obten\\w*|kazan\\w*|al|alin|kap\\w*|win|get|earn";
const AND_WIN = new RegExp(`\\b(?:${VERB})(?: \\w+){0,4} (?:und|y|e|et|ve|and|para|pour|um) (?:\\w+ )?(?:${WIN})\\b`);
const PHRASES = new RegExp(`\\b(?:${P.join("|")})(?!\\w)`);
const HIDDEN = /[\u00ad\u200b-\u200f\u2060\ufeff]/g;
const fold = (s) => s.replace(HIDDEN, "").toLowerCase().replace(/ı/g, "i").replace(/ß/g, "ss").normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
const exact = new Set(), starts = [];
for (const list of WORDS) for (const w of list.split(" ")) if (w.endsWith("*")) starts.push(w.slice(0, -1)); else exact.add(w);
export function asksForSomething(text) {
  const words = fold(String(text)).match(/[a-z0-9]+/g) || [], plain = words.join(" ");
  return words.some((w) => exact.has(w) || starts.some((x) => w.startsWith(x))) || STARS.test(plain) || PHRASES.test(plain) || AND_WIN.test(plain);
}
