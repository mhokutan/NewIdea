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
Kontrol, hepsi boş çıkmalı: `git diff 808bb7f -- services/api ':!services/api/scripts/test-seeds'`, `git diff cf91ba5d -- apps/mobile`, `git diff <birleştirmeden önceki uç> -- web/landing`.
Sonra tip, kural ve testler (uygulama 383, sunucu 160). Uç değişirse numaralar burada güncellenir.

## 3. Derleme
Sahibin sözüyle, tek commit'te iki işaret. iOS `xcode-27` makinesinde (ücretsiz; `xcode-27-xlarge` ASLA) TestFlight'a, Android kapalı teste gider. Üretime kendiliğinden çıkmaz.
Sonra kapalı testten kurulan Android'de ve TestFlight'ta gerçek Google ve Apple girişi. Bunlar geçmeden gönderme yok.

## 4. Mağaza metni (iki mağaza, 6 dil)
Kaynak: `mhokutan/nakliye-patronu`, dal `claude/pazarlama-birimi-1207`.
| Ne | Yer | Durum |
|---|---|---|
| Yenilikler | `docs/pazarlama/YENI-SURUM-HIKAYESI-2026-12-22.md` bölüm 3 | Hazır, 6 dil, 404 ile 475 karakter (sınır 500), ekranlarla aynı |
| Kısa ve tam açıklama | `docs/pazarlama/PROMOVOTE-1.2.0-SON-PAKET/<dil>/metin.md` | Geçerli. O dosyadaki "Sürüm notu" KULLANILMAZ |
| Ad | Aynı dosya | Yeni ad ayrı soru. Sahip "evet" demediyse `PromoVote` kalır |
| Ekran resimleri | `store/1.3.0-ekran` (henüz yok) | YOK. 5 ekran, 6 dil, iki mağaza: 60 resim. 1.2.0 resimleri kullanılmaz |
| Özellik grafiği (Play) | `PROMOVOTE-1.2.0-OZELLIK-GRAFIGI` | Yeni görünümle yeniden bakılacak |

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
PromoVote is a social video app built around a call game: viewers watch short promos and call which ones will blow up. New in 1.3.0: promos show in full, a right call comes back as a ticket with the points, the bottom menu is Feed, Explore, Chain and Profile, and Duel is a link at the top of the feed. The Chain tab holds the chain race (Your chain, Invites, Race); its rules are in the app and at https://promovote.com/zincir-kurallar. Apple and Google are not sponsors of the race. Points have no cash value and there are no prizes. Invites are shared as a promovote.com/z/<code> link; the code can also be typed in the Chain tab. Account deletion: Profile, Settings, Delete account; signing in again within 30 days cancels it. The review account is the same as before.

## 7. Gönderme
Sahibin "gönder" sözüyle. Yayın türü ve Android yüzdesi o gün sorulur. Yayından sonra: site AASA'ya `/zincir`.
