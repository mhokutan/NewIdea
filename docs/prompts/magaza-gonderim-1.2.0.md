# Masaüstü kutusu: PromoVote 1.2.0 mağaza gönderimi (TASLAK, 2026-12-21)

**Bu bir taslaktır. Build ve gönderim YOK.** Kutu, sahip "build al" ve "gönder" dediğinde CEO tarafından masaüstüne verilir.
Tarayıcıda sahibin oturumu açık App Store Connect ve Play Console ile çalışılır. **Şifre, kod ya da anahtar sohbete ve
rapora yazılmaz. Fiyat, abonelik, uygulama içi satın alma, reklam bütçesi YOK. CHAINS_ON ve diğer sunucu ayarlarına
dokunulmaz.** Hukuki tavsiye değildir.

## 0. Önce (geliştirici oturumu, gönderim gününden önce)
| Adım | Durum |
|---|---|
| Cihaz testi | Sahip simülatör turlarını iptal etti (CEO 2026-12-21); R14 yerine davet akışı için ana modelde çürütme denetimi yapıldı (sonuç ve düzeltmeler aşağıda F öncesi notta) |
| API | Canlı kod: feat/api-puanlama-beta (2026-12-21, puanlama beta). **Derlemeden önce bir API yayını gerekir:** feat/ui-1.2-codex'teki davet kodu düzeltmesi (services/api/src/chains.js, küçük harfli davet) feat/api-puanlama-beta ile birleşip, testler (`npm test`) geçince, sahibin sözüyle yayınlanır. Yeni migration yok |
| Build | Sahibin sözüyle, `claude/gracious-pasteur-nu8ssc` dalına feat/ui-1.2-codex birleşince `[build ios] [build android]` |
| Mağaza görselleri | Codex `codex/art` 6c0ccd7: 71 çerçeveli. Android es 05-zincirim eksik; CEO kararı: beklenmez, es 5 görüntüyle gider. 02/03 tarihli kalır (tarihsiz kare yok) |
| Davet sayfası (landing) | feat/davet-web yayın paketi `docs/urun/DAVET-WEB-YAYIN-PAKETI.md` (dal feat/davet-web), sahip evet'iyle, uygulamadan bağımsız |

## A. App Store Connect (iOS, uygulama kimliği 6819894584)
1. **Build:** TestFlight'ta 1.2.0 build'i "Ready to Submit" olsun. En yüksek build numaralı 1.2.0 build'ini seç.
2. **Yeni sürüm:** "+ Version" 1.2.0. What's New: aşağıdaki 6 dil.
3. **Ekran görüntüleri (6,9 inç):** `codex/art` dalı `design-refs/2026-12-16-magaza-1.2/cerceveli/ios/<dil>/01` ile `06`
   (1320 x 2868). Sıra: 01 akış, 02 tahmin, 03 drop sonu, 04 keşfet, 05 zincirim, 06 yarış. Eski görüntüleri yalnız bu
   sürümde değiştir.
4. **App Privacy** (aşağıdaki C bölümü). Değişiklik varsa "Publish".
5. **Yaş:** 18+ kalır (değişiklik yok; Age Suitability URL https://promovote.com/terms#age).
6. **App Review Information:** inceleme hesabı aynı (review@promovote.com; kod Apple'da, rapora yazma). Notes: aşağıdaki
   "App Review notu" (İngilizce).
7. **Version Release:** sahibin kararı (1.1.1'de otomatik). Karar yoksa "Manually release this version".
8. "Add for Review", sonra "Submit to App Review".

## B. Google Play Console (paket com.miapera.promovote)
1. Build iş akışı AAB'yi kapalı teste (alpha) yükler. Başarısızsa DUR, rapora yaz.
2. **Data safety:** C bölümü.
3. **Ana mağaza sayfası, 6 dil:** `cerceveli/android/<dil>/01` ile `06` (1152 x 2048). es için 5 görüntü (05 yok; Codex verirse sonra eklenir).
4. **Sürüm notları:** aşağıdaki 6 dil (Play sınırı dil başına 500 karakter; metinler bu sınırın altında).
5. **Üretime al:** alpha'daki 1.2.0 "Promote release" ile Production. Yüzde sahibin kararı (1.1.1'de %100).
6. **Managed publishing:** açık mı kapalı mı, rapora yaz; kendin değiştirme.
7. "Send for review".

## C. Gizlilik formları (1.1.0 listesine göre değişiklik)
Kaynak liste: `docs/YAYIN-GUNU.md` "App Store Connect ve Play Console: gizlilik beyanı". Hukuki tavsiye değildir.
* **Değişmeyen:** Device ID (bağlı, takip yok, App Functionality ve Analytics), Customer Support, Other Diagnostic Data,
  e-posta ve ad (hesap), kullanıcı kimliği, tahminler (ürün etkileşimi). Purchase History yok.
* **Kontrol edilecek (1.2'de yeni olay sayımları):** kayıt adımları (profil adı kontrolü, profil bitti), davet olayları
  (davet açıldı, paylaşıldı, koltuk alındı) ve Android'de kurulum kaynağı (Play install referrer: kurulum Hauling
  Empire kartından mı). Hepsi Analytics amaçlı uygulama etkileşimi, takip değil, reklam kimliği yok.
  * iOS: "Usage Data > Product Interaction" satırında **Analytics** amacı işaretli olmalı (yoksa ekle; Linked: Evet, Tracking: Hayır).
  * Play: "App activity > App interactions" satırında **Analytics** amacı işaretli olmalı.
* **Zincir davetleri:** davet eden adı ve zincir adı başkalarına görünür (uygulama içi kurallar sayfasında yazılı);
  yeni veri türü değil (profil adı zaten beyanlı).
* **Hesap silme:** uygulama içinde; 30 gün içinde geri girişle iptal edilir, sonra kalıcı silinir (Play "Data deletion"
  sorusu: Evet, uygulamada ve web adresi https://promovote.com/delete-account; adres değişmedi).

## D. App Review notu (İngilizce, Notes alanı)
PromoVote is a social video app built around a call game: viewers watch short promos and call which ones will blow up.
Version 1.2.0 changes: the bottom menu is now Feed, Explore, Chain and Profile; Duel moved to a link at the top of the
feed. The Chain tab holds the chain race (Your chain, Invites, Race) with its rules in the app (Race rules link) and at
https://promovote.com/zincir-kurallar. Apple and Google are not sponsors of the race. Invites are shared as a
promovote.com/z/<code> link; a code from that page can also be typed in the Chain tab. Deleting the account (Profile >
Settings > Delete account) signs out at once; signing in again within 30 days cancels the deletion, after that all data
is deleted. The review account is the same as before.

## E. Sürüm notları (What's New), iki mağaza
**en**
A new look: Feed, Explore, Chain and Profile in the bottom menu, and Duel one tap away at the top of the feed. Grow a chain with friends and race other chains this season. Got an invite on the web? Type its code in the Chain tab and take your seat after you sign in. Clearer sign up and smaller fixes.

**es**
Un nuevo diseño: Feed, Explorar, Cadena y Perfil en el menú inferior, y Duelo a un toque arriba del feed. Haz crecer una cadena con amigos y compite con otras cadenas esta temporada. ¿Te llegó una invitación en la web? Escribe su código en la pestaña Cadena y toma tu asiento al iniciar sesión. Registro más claro y pequeñas correcciones.

**tr**
Yeni görünüm: alt menüde Akış, Keşfet, Zincir ve Profil; Düello akışın üstünde tek dokunuşta. Bu sezon arkadaşlarınla zincir büyüt, diğer zincirlerle yarış. Web'de davet mi aldın? Kodunu Zincir sekmesine yaz, giriş yapınca koltuğun alınsın. Daha anlaşılır kayıt ve küçük düzeltmeler.

**pt (Brasil)**
Um novo visual: Feed, Explorar, Corrente e Perfil no menu inferior, e Duelo a um toque no topo do feed. Faça uma corrente crescer com amigos e dispute com outras correntes nesta temporada. Recebeu um convite na web? Digite o código na aba Corrente e garanta sua vaga ao entrar. Cadastro mais claro e pequenas correções.

**de**
Ein neuer Look: Feed, Entdecken, Kette und Profil im unteren Menü, Duell mit einem Tipp oben im Feed. Lass mit Freunden eine Kette wachsen und tritt diese Saison gegen andere Ketten an. Einladung im Web bekommen? Gib den Code im Tab Kette ein und dein Platz gehört dir nach der Anmeldung. Klarere Registrierung und kleinere Korrekturen.

**fr**
Un nouveau look : Feed, Explorer, Chaîne et Profil dans le menu du bas, et Duel à portée de main en haut du feed. Fais grandir une chaîne avec tes amis et affronte d'autres chaînes cette saison. Tu as reçu une invitation sur le web ? Tape son code dans l'onglet Chaîne et prends ta place après la connexion. Inscription plus claire et petites corrections.

Not: sekme adları uygulamanın i18n metinleriyle aynı (2026-12-21 karşılaştırıldı: Feed, Explore/Explorar/Keşfet/Entdecken/Explorer, Chain/Cadena/Zincir/Corrente/Kette/Chaîne, Profile/Perfil/Profil). Ana dil kontrolü doğrulanmadı.

## E2. Mağaza açıklaması: "7 gün" sözü (CEO 2026-12-21, 1.2.0 gönderimiyle birlikte)
Bir çağrı 7. günden itibaren sonuçlanır, yeterli sonraki çağrı yoksa 21. güne kadar bekler; "7 gün sonra" kesin söz değildir. Uygulama metinleri 1.2.0'da "en erken" diline çevrildi.
* **App Store ve Google Play, 6 dilin açıklamasında** (canlıdaki metin; İngilizce kaynak `store/route-a-metadata.md`): "Seven days later the crowd decides." cümlesini şununla değiştir:
  * en: "From day seven, the crowd decides."
  * es: "Desde el séptimo día, decide la comunidad."
  * tr: "Yedinci günden itibaren kalabalık karar verir."
  * pt (Brasil): "A partir do sétimo dia, a galera decide."
  * de: "Ab dem siebten Tag entscheidet die Community."
  * fr: "À partir du septième jour, la communauté décide."
  Dillerde aynı cümlenin karşılığı farklı yazılmışsa, anlamı "7 gün sonra kesin sonuç" olan yeri bul ve yukarıdakiyle değiştir. Başka "7 gün"/"seven days"/"a week" sözü varsa rapora yaz, değiştirme.
* Açıklamanın geri kalanına dokunma. Ana dil kontrolü yapılmadı.
* App Review notu (bu kutunun D bölümü) zaten 7 gün sözü içermiyor; eski nottaki "seven days later the call is scored" cümlesi kullanılmaz.

## Not: davet akışı çürütme denetimi (2026-12-21, ana model, ayrı ajan; cihaz turu yerine)
Düzeltilen 7 bulgu: (1) koltuk yalnız bu uygulama açılışında "Koltuğunu al"a basılmışsa ve 30 dakika içindeyse kendiliğinden alınır; telefonda bekleyen davet ya da kod yazmak tek başına koltuk almaz; çıkışta bekleyen davet ve istek silinir (başka hesaba geçmez). (2) Profil sonrası dönüşte hesap okunmadan davet ekranı açılmaz; kısa süre "eksik" görünse de beklenir. (3) Kapanmış davet "koltuk gitti" ekranını, zaten zincirde ve kendi davetin kendi cümlesini gösterir; ölü davet pencerede tekrar önerilmez. (4) Arkada kalan davet ekranı koltuk almaz (yalnız öndeyken). (5) Pencereden kod açarken kapanma bitince geçilir. (6) Üretici hesabı düğme yerine "Yalnızca Kaşif" notunu görür. (8) Çevrimdışı kopya hesapla istek gönderilmez.
(7) "Profilimi bitir" artık Profil sekmesine zincir sekmesiyle aynı yoldan gidiyor (nav.ts toProfileTab), eski davet ekranı yığında kalmaz.

## F. Rapor (tek mesaj, CEO'ya ve `office_messages`)
* iOS: build numarası, App Privacy değişti mi, manuel ya da otomatik yayın, gönderim saati, durum.
* Android: build sonucu, sürüm kodu, Data safety, yüzde, managed publishing, gönderim saati, durum.
* Yapılamayan her adım için neden. Kişisel bilgi görünen ekran görüntüsü yok.

## G. Yayından sonra
* Site AASA'ya `/zincir` (CLAUDE.md site kuralıyla, ayrı landing deploy).
* Davet sayfasındaki "Mağazadaki Aç düğmesi daveti taşımaz" adımı kalır; kod alanı artık uygulamada olduğundan sayfaya "Kodu Zincir sekmesine yaz" satırı eklenir (landing, ayrı iş).
