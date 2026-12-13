# Hauling Empire üretici yazısı: de, fr, pt (hazırlandı 9 Aralık 2026)

Sahip kararı (9 Aralık, CEO aracılığıyla): Hauling Empire'ın PromoVote üretici sayfasındaki tanıtım yazısı ve "Indie game" etiketi Almanca, Fransızca ve Portekizce (Brezilya) dillerine çevrilir. Canlı veritabanı yazması **yayın günü**, diğer canlı adımlarla ve sahibin o günkü sözüyle yapılır (`docs/YAYIN-GUNU.md`, yayın günü 3.3).

Kaynak: İngilizce yazı (`web/landing/content/promos.json`, `creators.haulingempire`) ve mağaza ekibinin metinleri (`mhokutan/nakliye-patronu`, dal `claude/aso-yeni-metinler`, `docs/aso/hauling-empire/v2/` ve uzun açıklamalar). İddialar İngilizce yazıyla aynı ve mağaza metinlerinde geçenlerle sınırlı: kamyon şirketi oyunu, iOS ve Android, yük seçme, rota planlama, şoför işe alma, bir van ile başlayıp büyüme, elmas yok, enerji barı yok. "Solo", "Online", "mod" kelimeleri yok; bilet, güverte kiralama gibi eklenmiş özellik yok.

| Dil | Etiket | Tanıtım yazısı |
|---|---|---|
| en (mevcut) | Indie game | A truck tycoon game for iOS and Android. Pick loads, plan routes, hire drivers and grow one van into a logistics empire. Fair play: no gems, no energy timers. |
| de | Indie-Spiel | Ein LKW-Tycoon-Spiel für iOS und Android. Aufträge wählen, Routen planen, Fahrer einstellen und aus einem Van ein Logistik-Imperium machen. Fair gebaut: keine Gems, keine Energieleisten. |
| fr | Jeu indé | Un jeu de camion et de gestion de transport pour iOS et Android. Choisissez vos chargements, planifiez vos trajets, recrutez des chauffeurs et faites d'une camionnette un empire logistique. Équitable par principe : pas de gemmes, pas de barre d'énergie. |
| pt (Brezilya) | Jogo indie | Um jogo de caminhão e transportadora para iOS e Android. Escolha cargas, planeje rotas, contrate motoristas e transforme uma van em um império logístico. Jogo justo: sem gemas, sem barra de energia. |

Mağaza metinlerinden alınan ifadeler: de "LKW Tycoon", "Aufträge wählen, Routen planen", "Fair gebaut: keine Gems, keine Energieleisten"; fr "jeu de camion", "gestion de transport", "Équitable par principe : pas de gemmes, pas de barre d'énergie"; pt "jogo de caminhão", "transportadora", "Escolha cargas, planeje rotas", "Jogo justo: sem gemas, sem barra de energia".

## Nerede, nasıl
* Uygulama bu yazıyı API'den alır: `profiles.i18n` içinde `bio.<dil>` ve `kind.<dil>`; dil yoksa İngilizce gösterilir. Bugün canlıda de, fr, pt yok, bu yüzden İngilizce görünüyor.
* Canlı yazma: `services/api/release/2026-12-hauling-de-fr-pt.sql` (sadece `haulingempire` satırı, sadece de, fr, pt anahtarları; tekrar çalışırsa aynı sonuç). Kontrol sorgusu dosyanın sonunda.
* Web sitesi bugün en, es, tr gösteriyor; `public/i18n.js` yeni metinleri taşıyor ama sitede görünmez. Site dağıtımı bu iş için gerekmez.
* Tohum üreticisi (`services/api/scripts/gen-seed-sql.py`) bütün dilleri zaten `promos.json`'dan okur; uygulanmış göç 0003 yeniden üretilmedi.
