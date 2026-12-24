# PromoVote 1.3.0: yüklemeden önceki son nokta (promovote-dev, 2026-12-23)

> **DUR, 2026-12-24:** test kanallarındaki 20 (Android) ve 23 (iOS) yalnız giriş denemesi içindir, **üretime ve incelemeye GİTMEZ.** Gönderilecek sürüm yeni bir derlemedir (K3 düzeltmesi ve Google Play'den gelen davet kodu içinde). Mağaza metni, ekranlar ve bu kutu o derlemeyle yenilenir. CEO "kutu güncel" yazmadan gönderim yok.
>
> **DUR.** Sahip kararı (2026-12-24, CEO iletti, aynen): "PromoVote 1.3.0'ı bugünkü adıyla derle ve iki mağazaya gönder, iOS elle yayın. İkisinde de kutu hazır olmadan, kontroller geçmeden ve gereken onaylar tamamlanmadan başlama. Ücret çıkarsa dur."
> 1. **Derleme ve test kanalına yükleme:** sahip derleme cümlesini geliştirici penceresine kendisi yazınca.
> 2. **İncelemeye gönderme:** gerçek Google ve Apple girişi ile 1.1.1 üstüne güncelleme geçince, resimler hazır olunca.
> 3. **Ücret çıkaran her adımda DUR.**

## 1. Sunucu: YAYINDA, iş yok
808bb7f, 2026-12-23. Veritabanı değişmedi. Geri dönüş gerekirse `npx wrangler deployments list`, sonra bir önceki kod sürümüne `npx wrangler rollback`.

## 2. Birleştirme (denendi 2026-12-23)
`claude/gracious-pasteur-nu8ssc` üzerinde: `git merge --no-ff origin/feat/1.3.0` (sunucu kodu ortak dalda zaten var).
Burada `services/api/src/index.js` içinde tek satır çakışır (`officeActivity`). Çözüm: `git checkout --ours services/api && git add services/api && git commit`.
Kontrol, hepsi boş çıkmalı: `git diff 808bb7f -- services/api ':!services/api/scripts/test-seeds'`, `git diff 410e1ce3 -- apps/mobile`, `git diff <birleştirmeden önceki uç> -- web/landing`.
Sonra tip, kural ve testler (uygulama 395, sunucu 160). Uç değişirse numaralar burada güncellenir.

## 3. Derleme
Sahibin sözüyle, tek commit'te iki işaret. iOS `xcode-27` makinesinde (ücretsiz; `xcode-27-xlarge` ASLA) TestFlight'a, Android kapalı teste gider. Üretime kendiliğinden çıkmaz.
Sonra kapalı testten kurulan Android'de ve TestFlight'ta gerçek Google ve Apple girişi. Bunlar geçmeden gönderme yok.

## 4. Mağaza metni (iki mağaza, 6 dil)
Uygulamanın adı PromoVote, değişmez.
| Ne | Yer | Durum |
|---|---|---|
| Yenilikler | Aşağıda, 6 dil | Hazır |
| Ad | Mağazada bugün duran | DEĞİŞMEZ |
| Kısa ve tam açıklama | store-aso, commit CEO'dan | BEKLENİYOR, eski metin (627eea25) YÜKLENMEZ. 6 dil. Kısa açıklama yalnız Google Play |
| Alt başlık, anahtar kelimeler (App Store) | Aynı dosya | BEKLENİYOR, 6 dil. **Önce mağazada bugün duranı not et** (geri dönüş için), sonra değiştir |
| Tanıtım yazısı (App Store) | Aynı dosya | BEKLENİYOR, 6 dil. Önce bugün duranı not et |
| Ekran resimleri | Ham: dal `store/1.3.0-ekran`. Yerleşimi CEO yapar | BEKLENİYOR, 5 ekran, 6 dil, önce Android. Yarım set yüklenmez, eski 1.1.0 seti kullanılmaz |
| Özellik grafiği (Play) | Mağazada bugün duran | Değişmez |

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
| | iOS (6819894584) | Android (com.miapera.promovote) |
|---|---|---|
| Sürüm | 1.3.0, en yüksek numaralı derleme | Kapalı testteki 1.3.0, Üretime yükselt |
| Yayın | **Elle:** "Manually release this version" | **Yüzde 20 ile başlar.** Artırma sahibin sözüyle |
| Yenilikler | Bölüm 4, 6 dil | Bölüm 4, 6 dil. İş akışının koyduğu İngilizce not 6 dille değişir |
| Resim, metin | Bölüm 4 | Bölüm 4 |
| Gizlilik | Bölüm 5 | Bölüm 5 |
| İnceleme notu | Bölüm 6, inceleme hesabı aynı | Aynı hesap |

Gönderme kapısı, hepsi "geçti" olmalı:
- [ ] Android'de kapalı testten kurulan 1.3.0 ile gerçek Google girişi
- [ ] iPhone'da TestFlight 1.3.0 ile Apple ve Google girişi
- [x] 1.1.1 üstüne güncelleme, Android: giriş, tahmin, kayıt durdu (Mac, 787cd71a)
- [ ] 1.1.1 üstüne güncelleme, iOS
- [ ] Google Play'in iki imza anahtarı Google Cloud projesinde kayıtlı (sahip); yoksa Android'de Google girişi çalışmaz
- [ ] Mac kutusunun (`mac-son-tur-1.3.0.md`) bölüm 2 ile 5'i, orta ya da yüksek hata yok
- [ ] **Yeni 5 ekran olmadan gönderim YOK** (CEO, 2026-12-24): 6 dil, iki mağaza. App Store'da bugün duran 1.1.1 resimleri (en-US'de 6 tane) eski görünümü gösteriyor; yeni set girince hepsi kaldırılır. Öbür diller ve Google Play'de ne durduğuna yüklemeden önce bakılır
- [ ] Metin iki mağazada, 6 dil
- [ ] Canlıda (dal `feat/sikayet`, sahibin sözüyle, önce sunucu sonra site): panelde şikayet kapatma, gizlilik sayfasının üç cümlesi (yayın günü sayfanın tarihi güncellenir), inceleme hesabının eski şikayetleri kapatıldı
- [ ] **Apple yaş anketi girilmeden gönderme:** Contests Frequent; Guns or Other Weapons, Horror/Fear Themes, Profanity or Crude Humor, Mature or Suggestive Themes Infrequent. Öbür cevaplar ve elle 18+ kalır. Sahibin gönderim cümlesinde olmalı
- [ ] Gizlilik formlarının yeni satırları: App Store yayında (24 Aralık), Google Play taslakta ve bu gönderimle birlikte gider. Liste özel depoda, bölüm 5'teki "değişmez" satırlarının yerine geçer
- [ ] Kore: bugünkü ve yeni anket cevaplarıyla oyun derecelendirme numarası gerekmiyor görünüyor (Apple, App information sayfası: numara yalnız Kore'den KR-19 alan, Casino 17+ olan ya da kumar benzeri, cinsellik, alkol, gerçekçi şiddet satırlarından biri Frequent olan uygulamada isteniyor). Anket kaydedilmeden önce Kore satırına bakılır: numara zorunlu olursa ya da 19+ görünürse dur, sor. Numara uydurulmaz, alan boş kalır

Yayından sonra: site AASA'ya `/zincir`. Site yayını ayrı söz ister.
