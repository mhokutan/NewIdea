-- Hauling Empire creator texts in de, fr, pt (bio and kind label "Indie game").
-- Owner approval 2026-12-09 ("evet uygulansin"). Run ONLY on release day, with the other live steps, after the owner's yes:
--   npx wrangler d1 execute promovote-db --remote --file services/api/release/2026-12-hauling-de-fr-pt.sql
-- Idempotent: json_patch merges only the de, fr, pt keys into profiles.i18n; en, es, tr and mono stay as they are.
-- Source of the texts: web/landing/content/promos.json (creators.haulingempire).
update profiles
set i18n = json_patch(case when json_valid(i18n) then i18n else '{}' end, '{"bio":{"de":"Ein LKW-Tycoon-Spiel für iOS und Android. Aufträge wählen, Routen planen, Fahrer einstellen und aus einem Van ein Logistik-Imperium machen. Fair gebaut: keine Gems, keine Energieleisten.","fr":"Un jeu de camion et de gestion de transport pour iOS et Android. Choisissez vos chargements, planifiez vos trajets, recrutez des chauffeurs et faites d''une camionnette un empire logistique. Équitable par principe : pas de gemmes, pas de barre d''énergie.","pt":"Um jogo de caminhão e transportadora para iOS e Android. Escolha cargas, planeje rotas, contrate motoristas e transforme uma van em um império logístico. Jogo justo: sem gemas, sem barra de energia."},"kind":{"de":"Indie-Spiel","fr":"Jeu indé","pt":"Jogo indie"}}'),
    updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
where handle = 'haulingempire' and type = 'creator';

-- Check (expect one row with the three bios and Indie-Spiel / Jeu indé / Jogo indie):
-- npx wrangler d1 execute promovote-db --remote --command "select handle, json_extract(i18n, '$.kind.de') as kind_de, json_extract(i18n, '$.kind.fr') as kind_fr, json_extract(i18n, '$.kind.pt') as kind_pt, substr(json_extract(i18n, '$.bio.de'), 1, 40) as bio_de, json_extract(i18n, '$.bio.en') is not null as en_kept from profiles where handle = 'haulingempire'"
