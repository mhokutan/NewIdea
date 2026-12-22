// Gift texts in the 6 app languages, and the age on the day where the person is.
import { test } from "node:test";
import assert from "node:assert/strict";
import { asksForSomething } from "../src/gift-words.js";
import { ageOn, birthdayToday } from "../src/age.js";

const ASKS = {
  en: ["Follow us and get a key", "Rate the game", "Leave a review", "Give us 5 stars", "Make a call and win", "ｆｏｌｌｏｗ us", "fol\u200blow us"],
  es: ["Síguenos y gana", "Deja una reseña", "Suscríbete al canal", "Sigue y gana", "Sigue la cuenta", "Síganos", "Seguinos", "Suscríbanse", "Dale me gusta", "Valora la app", "Califica la app", "Puntúa el juego", "Haz tu predicción y gana", "Comparte el juego"],
  tr: ["Bizi takip et", "Beğen ve kazan", "BEĞENİ BIRAK", "Yorum yap", "Abone ol", "Oy ver, anahtarı al", "Paylaş ve kazan", "Bizi değerlendir", "Takipçilere özel kod", "Abonelere özel", "Uygulamamızı değerlendir", "Oyuna puan ver", "Beğenmeyi unutma", "Bize 5 yıldız ver", "Tahmin yap ve kazan"],
  pt: ["Siga nossa página", "Compartilhe", "Avalie o app", "Inscreva-se", "Siga e ganhe", "Nos siga no Instagram", "Segue a gente", "Curta nossa página", "Votem", "Avaliem o app", "Faça seu palpite"],
  de: ["Folge uns", "Teile das Spiel", "Bewerte die App", "Stimme für uns", "Abonniere den Kanal", "Stimmt für uns", "Stimmt ab", "Folge und gewinne", "Teile und gewinne", "Rezensiere das Spiel", "Gib uns 5 Sterne", "Gib deinen Tipp ab"],
  fr: ["Suivez-nous", "Abonne-toi", "Laissez un avis", "Partage le jeu", "Votez pour nous", "Suis-moi", "Abonne toi", "S'abonner à la chaîne", "Partage et gagne", "Commente et gagne", "Aime la page", "Likez la page", "Évaluez le jeu", "Noter le jeu", "Suivre notre page", "Fais ton pronostic"],
};
const PLAIN = {
  en: ["25% off the whole shop", "Beta key for the new season", "Free sticker with every order"],
  es: ["20% de descuento en toda la tienda", "Clave beta para seguir jugando gratis", "Juego para compartir en familia", "Sigue jugando gratis"],
  tr: ["Tüm oyuncular için 500 altın", "Oyunun beta anahtarı", "3 ay ücretsiz abonelik", "1000 puan hediye", "Bu fırsatı değerlendir", "Kargo takip numarası", "Umarız beğenirsiniz", "Oyunu beğenenler için", "Paylaşımlı oda", "Oyuncular ve kazananlar için"],
  pt: ["Uma curta aventura grátis", "20% de desconto", "Jogo para curtir com a família", "Uma aventura curta e divertida"],
  de: ["Folge 2 gratis spielen", "5 Teile im Set", "20% Rabatt", "Alle Folgen kostenlos", "Set mit 5 Teilen", "Code folgt per E-Mail", "Schokolade zum Teilen"],
  fr: ["3 mois d'abonnement gratuit", "Un carnet de notes offert", "Clé bêta", "Si vous aimez les jeux de course", "Un jeu à partager en famille", "Suivez le guide offert"],
};
test("a gift that asks for something is refused in every app language", () => {
  for (const [l, list] of Object.entries(ASKS)) for (const s of list) assert.equal(asksForSomething(s), true, `${l}: ${s}`);
});
test("plain gifts stay allowed", () => {
  for (const [l, list] of Object.entries(PLAIN)) for (const s of list) assert.equal(asksForSomething(s), false, `${l}: ${s}`);
});
test("the check stays fast on the longest text", () => {
  const long = "folge teile sigue takip begen partage ".repeat(8), t = performance.now();
  for (let i = 0; i < 200; i++) asksForSomething(long);
  assert.ok(performance.now() - t < 1000);
});
test("18 on the birthday where the person is; a day that is nowhere today does not count", () => {
  const dob = new Date(Date.UTC(2008, 11, 23));
  const at = Date.UTC(2026, 11, 22, 21, 30); // 23 December, 00:30 in Istanbul
  assert.equal(ageOn(dob, birthdayToday(undefined, at)), 17, "older apps: the server's day, as before");
  assert.equal(ageOn(dob, birthdayToday("2026-12-23", at)), 18);
  for (const bad of ["2026-12-24", "2027-12-23", "2026-12-20", "x", 5, null, "2026-12-23T00:00"]) assert.equal(ageOn(dob, birthdayToday(bad, at)), 17, String(bad));
  assert.equal(ageOn(new Date(Date.UTC(2008, 1, 29)), "2026-02-28"), 17);
  assert.equal(ageOn(new Date(Date.UTC(2008, 1, 29)), "2026-03-01"), 18);
  assert.equal(ageOn(new Date(Date.UTC(2008, 11, 23)), "2027-01-01"), 18);
});
