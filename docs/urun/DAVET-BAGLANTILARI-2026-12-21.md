# PromoVote davet bağlantıları: doğrulama ve plan (2026-12-21)

CEO'nun salt okunur denetimine cevap. Her iddia koda bakılarak doğrulandı; bu oturumdan promovote.com'a ağ erişimi yok (vekil izin vermiyor), canlı davranış için ayrıca belirtildi.

## Doğrulama
| İddia | Sonuç |
|---|---|
| Kişiden kişiye tek gerçek davet zincir koltuğu `/z/<KOD>`; ayrıca promo, sonuç, profil paylaşımı | DOĞRU |
| iOS associated domain, Android autoVerify /z/, Worker AASA, assetlinks.json, uygulama içi davet ekranı var | DOĞRU (assetlinks yalnız paylaşılan dalda ve canlıda; 1.2.0 dalında yoktu, 9ba3767 ile birleştirildi) |
| HIGH iPhone'da sayfa App Store düğmesiyle açılıyor, daveti uygulamaya taşıyan düğme ikincil | DOĞRU (open-app `btn alt`) |
| HIGH App Store → Aç daveti kaybediyor | DOĞRU (ertelenmiş derin bağlantı yok) |
| HIGH Bağlantıyla kuran için yol yok, uygulamada kod girme alanı yok | DOĞRU |
| HIGH Davet bağlantıları landing CHAINS_ON'a bağlı | DOĞRU (kod). Canlı değer: landing Worker'da CHAINS_ON adlı secret VAR (değeri okunmadı). /zincir sayfası aynı anahtara bağlı ve 2026-12-13'ten beri canlı (CLAUDE.md, CSP düzeltmesi) olduğundan canlıda "1" olduğu çıkarımı; bu oturumdan sayfa açılamadığı için davranış masaüstünden doğrulanmalı: `curl -sI https://promovote.com/z/ABCD2345` 200 ve AASA'da `/z/*` |
| MEDIUM 1.1.1 girişte uygulama kapanırsa bekleyen daveti unutuyor | DOĞRU (1.1.1'de yalnız bellek; 1.2.0 48 saat saklıyor) |
| MEDIUM 1.2.0 dalının landing'i canlıdan eski | DOĞRU, düzeltildi: paylaşılan dal (canlı landing kaynağı) feat/ui-1.2-codex'e birleştirildi (9ba3767). Landing yalnız paylaşılan daldan deploy edilir (CLAUDE.md kuralı) |
| Girişten sonra koltuk otomatik alınmıyor | DOĞRU (1.2.0 listesinde) |
| Profili eksik hesap ham İngilizce sunucu cümlesi görüyor | DOĞRU (davet ekranında `onboarding_required` mesajı doğrudan gösteriliyor) |
| LOW /z/ yalnız temiz büyük harf | DOĞRU, düzeltildi (bu dal) |
| LOW assetlinks tek parmak izi | DOĞRU (Play uygulama imzalama anahtarı; yükleme anahtarı yok, yerel ve test derlemeleri App Link doğrulamaz) |
| LOW promo bağlantıları Android uygulamasını, profil bağlantıları hiçbir uygulamayı açmıyor | DOĞRU (Android intentFilters yalnız /z/ ve /zincir; AASA yalnız /?v= ve /z/*) |
| LOW iPhone paylaşımı adresi iki kez gönderiyor | DOĞRU (Share.share message içinde adres + url) |
| LOW önizleme görseli ve masaüstü QR yok | Önizleme DOĞRU, düzeltildi (Open Graph); QR yok (sonraki iş) |
Ek bulgu: davet sayfası metni 6 dilde "bir milyona ilk hangi zincir" diyordu; sezon hedefi 1.000. Düzeltildi.

## Bugün, güncelleme olmadan (dal feat/davet-web, DEPLOY YOK)
* Sayfa: "Uygulamam var: davetimi aç" (promovote://z/KOD) ilk ve ana düğme; mağaza düğmeleri ikincil.
* Kod büyük harfle ve "Kopyala" düğmesiyle; dürüst adımlar: "1. Uygulamayı indir. 2. Bu sayfaya geri dön ve Uygulamam var'a dokun. Mağazadaki Aç düğmesi daveti taşımaz." 6 dil.
* Worker: /z/<KOD> sayfasına Safari akıllı afişi (`apple-itunes-app`, `app-argument=https://promovote.com/z/KOD`; afişteki Aç daveti uygulamaya taşır), canonical ve Open Graph (og.png).
* Worker: küçük harf ve sondaki nokta, virgül, parantez, tırnak 301 ile temiz adrese.
* Testler: web/landing/tests/zincir.test.mjs (66/66, ofis testleri bu ortamda ağ yüzünden koşmuyor, ofise dokunulmadı).
* Yayın: CLAUDE.md landing kuralı (paylaşılan dalın güncel ucuna birleştir, build, test, deployments list, deploy), sahibin sözüyle.

## 1.2.0'a girecekler (uygulama)
1. Davet kodu girme alanı: Zincir sekmesinde ve tanıtım penceresinde "Davet kodun var mı?" (8 ile 16 karakter, büyük harfe çevirir, /z/<KOD> ekranını açar).
2. Girişten sonra koltuğun otomatik alınması: davet ekranından giriş istenip kaşif girişi bitince (profil tamamsa) koltuk alınır; profil eksikse önce profil, bitince davet ekranına dönüş.
3. Eksik profilde yerelleştirilmiş yönlendirme: `onboarding_required` için ham sunucu cümlesi yerine 6 dilde "Önce profilini bitir" + Profil'e giden düğme.
4. iPhone paylaşımında adres iki kez gitmesin (iOS'ta yalnız `url`, Android'de `message`).
5. (Sonra) Android intentFilters'a `/?v=` promo ve `/@handle` profil; AASA'ya profil; masaüstü sayfasına QR.

## Sahipten gereken bilgiler (gizli değil, ama yalnız panelde)
* Google Play Console > Test and release > Setup > App signing: "App signing key certificate" SHA-256 (assetlinks'teki ile aynı mı kontrol) ve "Upload key certificate" SHA-256 (eklenirse doğrudan yüklenen test derlemeleri de bağlantıyı açar).
* Apple Developer > Membership: Team ID (AASA'da `6WRT42YG28` var; doğrulanması).
* App Store Connect uygulama kimliği 6819894584 (afişte kullanılıyor; doğrulanması).
