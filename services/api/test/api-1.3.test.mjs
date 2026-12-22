// Gift texts in the 6 app languages, and the age on the day where the person is.
import { test } from "node:test";
import assert from "node:assert/strict";
import { asksForSomething } from "../src/gift-words.js";
import { ageOn, birthdayToday } from "../src/age.js";

test("a gift that asks for something is refused in every app language", () => {
  for (const s of ["Follow us and get a key", "Rate the game", "Leave a review", "Síguenos y gana", "Deja una reseña", "Suscríbete al canal", "Bizi takip et", "Beğen ve kazan", "BEĞENİ BIRAK", "Yorum yap", "Abone ol", "Oy ver, anahtarı al", "Paylaş ve kazan", "Bizi değerlendir",
    "Siga nossa página", "Curtir e compartilhar", "Avalie o app", "Inscreva-se", "Folge uns", "Teile das Spiel", "Bewerte die App", "Stimme für uns", "Abonniere den Kanal", "Suivez-nous", "Abonne-toi", "Laissez un avis", "Partage le jeu", "Votez pour nous"]) assert.equal(asksForSomething(s), true, s);
});
test("plain gifts stay allowed", () => {
  for (const s of ["25% off the whole shop", "Beta key for the new season", "20% de descuento en toda la tienda", "Clave beta para seguir jugando gratis", "Tüm oyuncular için 500 altın", "Oyunun beta anahtarı", "3 ay ücretsiz abonelik", "1000 puan hediye", "Bu fırsatı değerlendir",
    "Uma curta aventura grátis", "20% de desconto", "Folge 2 gratis spielen", "5 Teile im Set", "20% Rabatt", "3 mois d'abonnement gratuit", "Un carnet de notes offert", "Clé bêta"]) assert.equal(asksForSomething(s), false, s);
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
