// A gift never asks for anything in return: no votes, follows, likes, reviews, calls, comments or shares, in any app
// language (it was English only). A help for creators, not a wall: people can report a gift, so when in doubt a text is
// let through (a wrong refusal stops an honest creator). Title and description are checked apart, on folded text (small
// letters, no accents, hyphens or hidden characters; "@" and stars become words).
// Per language: words = mean only the ask, whole or as a word start with "*"; phrases = for words with a second everyday
// meaning ("Folge 2", "5 Teile", "kargo takip"); alone = an ask when it is the whole text; win = "<verb> and win".
const L = {
  en: {
    words: "vote votes voting upvote upvotes follow follows following followers like likes subscribe subscribers review reviews rate rating repost retweet call calls share shares comment comments",
    phrases: ["tag (?:a|your|some|two|2|three|3) friends?", "(?:give|leave|drop) (?:us |me |it )?(?:a )?(?:[1-5]|five) stars?"],
  },
  es: {
    words: "vota votas votad votar voto votos voten votanos sigueme siguenos siguelos siganos siguanos seguinos seguirnos seguirme seguid seguidores suscribe suscribete suscribir* suscriban* suscriptores resena resenas resenanos calificanos calificame comenta comentar comenten compartid compartelo comparteme compartenos",
    phrases: ["sigue (?:a|la|el|mi|nuestr\\w*|esta) (?:cuenta|pagina|canal|perfil\\w*|handle)", "sigue nuestr\\w*", "(?:sigue|sigan|seguir) (?:a )?handle", "comparte (?:el|la|este|esta|mi|nuestr\\w*|con)", "(?:deja|dejanos|escribe) (?:un )?comentario", "dale (?:me gusta|like)", "(?:valora|califica|puntua) (?:la|el|esta|este|nuestr\\w*|mi) (?:app|juego|aplicacion|pagina)", "danos (?:una valoracion|tu voto)", "(?:danos|dejanos|pon|ponnos) (?:[1-5]|cinco) estrellas", "(?:haz|da|deja|envia) (?:tu|una|un) (?:prediccion|pronostico)"],
    alone: "sigue comparte", verbs: "sigue|sigan|seguir|comparte|compartan|compartir|vota|comenta|suscribete", and: "y|e|para", win: "gana|ganas|ganar|ganad|gane|llevate|recibe|recibes|recibir|consigue|consigues|conseguir|obten|obtienes|obtener",
  },
  tr: {
    words: "oyla oylay* oylar* takipciler* takipcilerimiz* aboneler* yorumla* puanlay* begeni begenini begeniler begenilerin",
    phrases: ["takip (?:et|ettiginde|edin|ediniz|ederse\\w*|eden|edene|edenler\\w*|etmeyi|etmek|etmelisin\\w*)", "abone (?:ol|olun|olunuz|olursa\\w*|olan|olana|olanlar\\w*|olmak|olmayi)", "begenmeyi unutma\\w*", "(?:videoyu|sayfayi|tanitimi|uygulamayi|bizi|gonderiyi) begen(?:in|irse\\w*)?", "(?:bizi|bunu|videoyu|sayfayi|tanitimi|linki|gonderiyi|arkadaslarinla) paylas(?:in|irsa\\w*|an\\w*)?", "paylasan(?:a|lar\\w*)", "(?:bizi|beni|\\w*oyunu\\w*|uygulama\\w*) degerlendir(?:in|iniz|irse\\w*)?", "oy (?:ver|verin|veriniz|verirse\\w*|veren\\w*|kullan\\w*)", "oyu?nuzu kullan\\w*", "puan ver(?:in|irse\\w*|en\\w*)?", "yorum (?:yap|yapin|yapan\\w*|yaz|yazin|birak|birakin)", "yildiz ver(?:in|irse\\w*)?", "tahmin (?:yap|yapin|yapan\\w*|et|edin|edenler\\w*)"],
    alone: "begen begenin paylas paylasin", verbs: "takip et|takip edin|begen|begenin|paylas|paylasin|oyla|abone ol|yorum yap", and: "ve", win: "kazan|kazanin|kap|kapin|al|alin",
  },
  pt: {
    words: "votem votar votos inscreva* inscrever* avalie avaliem avaliar avaliacao avaliacoes compartilhe compartilhem comente comentem comentar seguidores inscritos sigam",
    phrases: ["siga (?:e|a|nos|me|noss\\w*|meu|minha|o) ?(?:pagina|perfil|canal|conta|gente|instagram|ganhe|handle|criador\\w*)", "siga (?:nos|me|noss\\w*|handle)", "nos siga\\w*", "segue (?:a gente|la|nos|noss\\w*|handle)", "curt[ae] (?:a|o|noss\\w*|minha|meu|este|esta) (?:pagina|video|perfil|post|app|canal)", "curtir (?:a pagina|o video|noss\\w*)", "compartilha (?:o|a|com|este|esta|noss\\w*)", "deixe (?:seu|um) (?:like|voto|comentario)", "vote (?:em|no|na)", "de (?:[1-5]|cinco) estrelas", "(?:faca|de|deixe) (?:seu|um) palpite"],
    alone: "siga curta", verbs: "siga|segue|seguir|curta|curtir|compartilhe|compartilhar|vote|comente", and: "e|para", win: "ganhe|ganha|ganhar|receba|receber|consiga",
  },
  de: {
    words: "abstimmen abonnier* abonnenten follower bewerte bewertet bewerten rezensier* kommentier* folg",
    phrases: ["folge (?:uns|mir|unse\\w*|mein\\w*|dem kanal|der seite|handle)", "folgt (?:uns|mir|handle)", "folgen sie (?:uns|mir)", "teile (?:es|uns|das (?:spiel|video)|den (?:link|post|beitrag)|diese\\w*|die (?:seite|app)|unser\\w*|mein\\w*)", "teilt (?:es|das|den|diese\\w*|unser\\w*)", "stimme? (?:fur|ab|jetzt ab)", "stimmt (?:fur|ab|jetzt ab)", "(?:schreib|hinterlasse|gib|lass) (?:uns )?(?:eine?n? )?(?:bewertung|rezension|kommentar)", "gib (?:uns |mir )?(?:[1-5]|funf) sternen?", "(?:deinen|euren|einen) tipp ab"],
    alone: "folgt teilt", verbs: "folge|folgt|teile|teilt|like|liken|stimme|kommentiere|abonniere", and: "und|um zu", win: "gewinne|gewinnt|gewinnen|erhalte|erhaltet|erhalten|bekomme|bekommt|bekommen|hol|hole|holt|sichere",
  },
  fr: {
    words: "votez abonnez abonnes likez commentez evaluez",
    phrases: ["sui(?:s|vez|vre) (?:nous|moi|notre|handle|(?:la|le|cette|ce) (?:page|compte|chaine|createur|jeu))", "abonne (?:toi|vous)", "s abonner", "aim(?:e|ez|er) (?:la|notre|cette|ma) (?:page|video|publication|chaine)", "partage[rz]? (?:le|la|cette|ce|notre) (?:jeu|video|page|lien|publication|post|promo)", "partage[rz]? avec (?:tes|vos)", "commente[rz]? (?:la|cette|notre|le|ce)", "not(?:e|ez|er) (?:nous|(?:le|la|notre|l) ?(?:jeu|app|application))", "(?:laisse|donne)[rz]? (?:nous )?(?:un|ton|votre) (?:avis|commentaire)", "(?:donne|mets|mettez)[rz]? (?:nous )?(?:[1-5]|cinq) etoiles", "vote[rz]? pour", "(?:fais|faites|donne|donnez) (?:ton|votre|un) pronostic"],
    alone: "partagez suivez partage", verbs: "partage|partagez|partager|commente|commenter|aime|aimez|suis|suivez|vote|note", and: "et|pour", win: "gagne|gagnez|gagner|recois|recevez|recevoir|obtiens|obtenez|obtenir",
  },
};
// Following a link or steps is how a gift is used, not an ask.
const USE = /\b(?:sig[ua]e? (?:o|el|los|os|as|las) (?:link|enlace|passos|pasos|instrucoes|instrucciones)|folge (?:dem|den|diesem) (?:link|schritten|anweisungen)|(?:suis|suivez) (?:le|les|ce) (?:lien|etapes|instructions)|follow (?:the|this) (?:link|steps))\b/g;
const rules = Object.values(L).map((l) => {
  const list = l.words.split(" ");
  return {
    exact: new Set(list.filter((w) => !w.endsWith("*"))), starts: list.filter((w) => w.endsWith("*")).map((w) => w.slice(0, -1)),
    phrase: new RegExp(`\\b(?:${l.phrases.join("|")})\\b`), alone: new Set((l.alone || "").split(" ").filter(Boolean)),
    // Nothing but a short object may stand between the verb and the reward; no number next to the verb ("Folge 3 und").
    win: l.verbs ? new RegExp(`(?:^|[.] )(?:${l.verbs})(?: (?!\\d)(?!\\w+(?:ando|iendo)\\b)\\w+){0,3} (?:${l.and}) (?:${l.win})\\b`) : null,
  };
});
const fold = (s) => s.normalize("NFKD").replace(/\p{Cf}/gu, "").toLowerCase().replace(/ı/g, "i").replace(/ß/g, "ss").replace(/[\u0300-\u036f]/g, "")
  .replace(/@[\w.]+/g, " handle ").replace(/★+/g, (x) => ` 5 stars ${x.length > 1 ? "rate " : ""}`).replace(/[.!?;:\n]+/g, " . ").replace(/[^a-z0-9.]+/g, " ").replace(/\s+/g, " ").trim();
function asks(text) {
  const plain = fold(text).replace(USE, " "), words = plain.split(/[ .]+/).filter(Boolean);
  if (/\d ?5 stars/.test(plain)) return true; // "5★"
  return rules.some((r) => words.some((w) => r.exact.has(w) || r.starts.some((x) => w.startsWith(x))) || r.phrase.test(plain)
    || (words.length === 1 && r.alone.has(words[0])) || !!r.win?.test(plain));
}
/** True when any of the texts (title, description) asks for something. */
export const asksForSomething = (...texts) => texts.some((x) => !!x && asks(String(x)));
