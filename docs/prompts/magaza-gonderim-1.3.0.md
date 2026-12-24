# PromoVote 1.3.0: yüklemeden önceki son nokta (promovote-dev, 2026-12-23)

> **DUR.** `docs/release/1.3.0/TAM-HAZIR.md` dolmadan ve sahip AYNI GÜN söz vermeden bu kutudaki hiçbir adım yapılmaz. Sunucu, derleme ve gönderme ayrı ayrı sorulur.

## 1. Sunucu: YAYINDA (808bb7f, sürüm bdeec36a, 2026-12-23)
Aşağısı kayıt içindir, yeniden yayın gerekmez.
* **Kod:** `feat/api-1.3`, 808bb7f. Yalnız `services/api`: `src/gift-words.js` (yeni), `src/age.js` (yeni), `src/index.js` (9 satır), `test/api-1.3.test.mjs` (yeni).
* **Ne değişir:** hediye yazısı kontrolü uygulamanın 6 dilinde çalışır; 18 yaş, kişinin kendi gününe göre sayılır.
* **Değişmeyen:** veritabanı (göç yok), ayarlar, anahtarlar, site. Mağazadaki 1.1.1 çalışmaya devam eder. Uygulama 1.3.0 eski sunucuyla da çalışır.
* **Yayın:** `npx wrangler deployments list` ile o anki sürümü yaz, sonra 808bb7f içindeki `services/api` klasöründen `npx wrangler deploy`. `/health` ok, akış ve giriş bakılır.
* **Geri dönüş:** `npx wrangler rollback <yazdığın sürüm>`. Sürüm numarası günlük video işiyle her gün değişir, eskisini kullanma.
* **Sahibe tek cümle:** "PromoVote sunucusunun küçük güncellemesini (hediye yazısı kontrolü 6 dilde, 18 yaş kendi gününe göre; veritabanı değişmez, geri dönüşü var) canlıya alalım mı?"

## 2. Birleştirme (denendi 2026-12-23)
`claude/gracious-pasteur-nu8ssc` üzerinde: `git merge --no-ff origin/feat/1.3.0` (sunucu kodu ortak dalda zaten var).
Burada `services/api/src/index.js` içinde tek satır çakışır (`officeActivity`). Çözüm: `git checkout --ours services/api && git add services/api && git commit`.
Kontrol, hepsi boş çıkmalı: `git diff 808bb7f -- services/api ':!services/api/scripts/test-seeds'`, `git diff 787cd71a -- apps/mobile`, `git diff <birleştirmeden önceki uç> -- web/landing`.
Sonra tip, kural ve testler (uygulama 391, sunucu 160). Uç değişirse numaralar burada güncellenir.

## 3. Derleme
Sahibin sözüyle, tek commit'te iki işaret. iOS `xcode-27` makinesinde (ücretsiz; `xcode-27-xlarge` ASLA) TestFlight'a, Android kapalı teste gider. Üretime kendiliğinden çıkmaz.
Sonra kapalı testten kurulan Android'de ve TestFlight'ta gerçek Google ve Apple girişi. Bunlar geçmeden gönderme yok.

## 4. Mağaza metni (iki mağaza, 6 dil)
Kaynak: `mhokutan/nakliye-patronu`, dal `claude/pazarlama-birimi-1207`.
| Ne | Yer | Durum |
|---|---|---|
| Yenilikler | Aşağıda, 6 dil | Hazır |
| Ad, kısa ve tam açıklama | Mağazada bugün duran | DEĞİŞTİRİLMEZ; sürümle çelişen cümle var mı, yüklemeden önce bak |
| Ekran resimleri | Yeni çekim, 5 ekran, 6 dil, iki mağaza | YOK. Eldeki 1.1.0 seti eski menüyü gösteriyor, önerilmez |
| Özellik grafiği (Play) | `PROMOVOTE-1.2.0-OZELLIK-GRAFIGI` | Yeni görünümle yeniden bakılacak |

### Yenilikler, 6 dil

**en** (403)
```text
Promos now show in full, with nothing cut off. Each right call comes back as a card with your points. A new look: Feed, Explore, Chain and Profile in the bottom menu, and Duel one tap away at the top of the feed. Grow a chain with friends and race other chains this season. Got an invite on the web? Type its code in the Chain tab and take your seat after you sign in. Clearer sign-up and smaller fixes.
```

**tr** (401)
```text
Tanıtımlar artık kesilmeden, tam görünüyor. Doğru tahminin, puanınla birlikte bir kart olarak karşına çıkıyor. Yeni görünüm: alt menüde Akış, Keşfet, Zincir ve Profil; Düello akışın üstünde, tek dokunuş uzağında. Bu sezon arkadaşlarınla zincirini büyüt, diğer zincirlerle yarış. Web'de davet mi aldın? Kodunu Zincir sekmesine yaz, giriş yapınca koltuğunu al. Daha anlaşılır kayıt ve küçük düzeltmeler.
```

**es** (461)
```text
Los videos promo ahora se ven completos, sin cortes. Tu acierto aparece como una tarjeta con tus puntos. Un nuevo diseño: Feed, Explorar, Cadena y Perfil en el menú inferior, y Duelo a un toque, en la parte superior del feed. Haz crecer una cadena con amigos y compite contra otras cadenas esta temporada. ¿Te llegó una invitación en la web? Escribe su código en la pestaña Cadena y toma tu asiento al iniciar sesión. Registro más claro y pequeñas correcciones.
```

**de** (460)
```text
Promos sind jetzt ganz zu sehen, nichts wird abgeschnitten. Deine richtige Vorhersage erscheint als Karte mit deinen Punkten. Ein neuer Look: Feed, Entdecken, Kette und Profil im unteren Menü, das Duell direkt oben im Feed. Lass mit Freunden eine Kette wachsen und tritt in dieser Saison gegen andere Ketten an. Einladung im Web bekommen? Gib den Code im Tab Kette ein und sichere dir nach der Anmeldung deinen Platz. Klarere Registrierung, kleine Korrekturen.
```

**fr** (446)
```text
Les vidéos promo s'affichent en entier, sans coupure. Ta bonne prédiction devient une carte avec tes points. Un nouveau look : Feed, Explorer, Chaîne et Profil dans le menu du bas, et Duel à portée de doigt en haut du feed. Fais grandir ta chaîne d’amis et affronte d'autres chaînes cette saison. Tu as reçu une invitation sur le web ? Saisis son code dans l'onglet Chaîne et prends ta place après connexion. Inscription plus claire, corrections.
```

**pt** (429)
```text
Os vídeos promo agora aparecem inteiros, sem cortes. Seu acerto aparece como um cartão com seus pontos. Um novo visual: Feed, Explorar, Corrente e Perfil no menu inferior, e Duelo a um toque, no topo do feed. Faça uma corrente crescer com amigos e dispute com outras correntes nesta temporada. Recebeu um convite na web? Digite o código na aba Corrente e garanta sua vaga ao fazer login. Cadastro mais claro e pequenas correções.
```

## 5. Gizlilik ve veri formu
1.1.1'e göre **yeni veri türü yok, yeni izin yok, yeni dış hizmet yok.** Aşağıdaki cevaplar kalır, yalnız iki satırın amacı kontrol edilir. Hukuki tavsiye değildir.
| Form | Satır | Cevap |
|---|---|---|
| Apple, App Privacy | Usage Data, Product Interaction | Bağlı: evet. Takip: hayır. Amaç: App Functionality **ve Analytics** (yoksa ekle) |
| Apple | Device ID, Name, Email, User ID, Photos or Videos, Customer Support, Other Diagnostic Data | Değişmez |
| Apple | Purchases | Yok |
| Play, Data safety | App activity, App interactions | Toplanır, paylaşılmaz. Amaç: App functionality **ve Analytics** (yoksa ekle) |
| Play | Diğer satırlar, silme adresi | Değişmez, https://promovote.com/delete-account |
| Yaş | 18+ | Değişmez |

**Gizlilik sayfası:** uygulama içi sayımlar (açılan sekme, kayıt adımı, davet, düello seçimi, uygulama sürümü, Android'de kurulum kaynağı) sayfada açıkça yazmıyor. Önerilen cümle, avukat ve sahip görecek, site yayını ayrı söz ister:
> App usage counts: which tab was opened, sign up steps, invites opened or sent, your Duel picks (once per pair a day), the app version and, on Android, whether the install came from one of our own games. Every other count is kept at most once a day, with the same random device id or your profile. We do not use an advertising id.

## 6. App Review notu (İngilizce)
PromoVote is a social video app built around a call game: viewers watch short promos and call which ones will blow up. New in 1.3.0: promos show in full, a right call comes back as a card with the points, the bottom menu is Feed, Explore, Chain and Profile, and Duel is a link at the top of the feed. The Chain tab holds the chain race (Your chain, Invites, Race); its rules are in the app and at https://promovote.com/zincir-kurallar. Apple and Google are not sponsors of the race. Points have no cash value and there are no prizes. Invites are shared as a promovote.com/z/<code> link; the code can also be typed in the Chain tab. Account deletion: Profile, Settings, Delete account; signing in again within 30 days cancels it. The review account is the same as before.

## 7. Gönderme
Sahibin "gönder" sözüyle. Yayın türü ve Android yüzdesi o gün sorulur. Yayından sonra: site AASA'ya `/zincir`.
