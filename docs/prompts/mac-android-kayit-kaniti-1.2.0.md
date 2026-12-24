> **KULLANMA. Tek sürüm 1.3.0** (sahip kararı, 2026-12-22: iki sürüm aynı anda yürümez). 1.2.0 ayrı çıkmıyor; bu kutu yalnız kayıt olarak duruyor, çalıştırma. 1.3.0'ın kutusu ekranlar donunca yazılacak.

# Masaüstü kutusu (tek dar iş): Android'de girişten sonra profil adımlarının sonuna kadar gitmek (1.2.0 kapısı)

Hazırlayan promovote-dev, 2026-12-21. CEO kararı: bu kanıt olmadan 1.2.0 derlenmez. Mac mini, Android emülatörü. **Gerçek hesap şifresi YOK, canlı veri YOK**: yerel API (wrangler dev) ve sabit kodlu test e-postası. Mağaza, build marker, deploy YOK. Süre: yaklaşık 60 dakika (derleme dahil).

## Neden
Canlıda Google ile giren 10 gerçek hesabın (hepsi gmail, Play robotu değil) 0'ı profili bitirdi; Android'deki 3 yeni hesabın her biri tek oturum açıp hiç dönmedi. 1.1.1'de adım olayı yok, sunucu günlüğü 3 günden eski değil; kök neden canlıdan okunamıyor. Tarayıcıda kanıtlanan tek kilit (kullanıcı adı kontrolü bir kez bağlantı hatası alınca "İleri" yazısız kapalı kalıyordu) 1.2.0'da düzeldi. Web'de tarih alanları ayrı kutular; Android'e özgü şüpheliler yalnız cihazda görülür: **doğum tarihi penceresi**, **klavyenin "İleri"yi örtmesi**, **girişten sonra profile yönlendirme**.

## Kurulum (bir kez)
1. Depo `mhokutan/NewIdea`, dal `feat/ui-1.2-codex`, en az commit `727b2af` (`git pull`; `git log --oneline -1` bunu ya da daha yenisini göstermeli). İçinde: kullanıcı adı kontrolü hata verirse İleri açık, gönderimde ad alınmışsa kullanıcı adı adımına dönüş, "Tahminlerini sakla" sonrası profil, misafir satırı.
2. Yerel API: `cd services/api && npm ci && npx wrangler d1 migrations apply promovote-db --local` sonra
   `npx wrangler dev --local --port 8788 --var REVIEW_EMAIL:onbtest@example.test --var REVIEW_CODE:246810 --var BETTER_AUTH_SECRET:yerel-test-anahtari-32-karakterlik-xx`
   (bu değerler yalnız yerel; canlı Worker'a dokunulmaz. Kod ve e-posta gerçek değil.)
3. Uygulama (Android emülatör, Pixel imajı, Türkçe dil): `cd apps/mobile && npm ci` sonra
   `EXPO_PUBLIC_TEST_DEVICE=1 EXPO_PUBLIC_EMAIL_LOGIN=1 EXPO_PUBLIC_API_URL=http://10.0.2.2:8788 npx expo run:android --variant release`
4. "Google adı" taklidi: giriş yaptıktan hemen sonra, profil adımlarına başlamadan
   `npx wrangler d1 execute promovote-db --local --command "update user set name = 'Ayşe Yılmaz' where email = 'onbtest@example.test'"`
   ve uygulamada Profil sekmesine dön (Google'ın verdiği ad gibi önceden dolsun).

## Yol A: akıştan (gerçek kullanıcının en sık yolu)
1. Uygulamayı ilk kez aç, Akış'ta 3 misafir tahmini yap; "Tahminlerini sakla" penceresinde **Giriş yap** > "E-posta ile devam et" > onbtest@example.test > kod 246810.
2. Giriş penceresi kapanınca NE OLUYOR? (Profil adımları kendiliğinden açılıyor mu, bir pencere "Profilini bitir" diyor mu, yoksa sessizce akışa mı dönüyor?) Ekran görüntüsü.
3. Profil adımlarını bitir: Kaşif > ad ve kullanıcı adı (önceden dolu mu? kontrol yazısı ne diyor?) > **doğum tarihi düğmesi**: pencere hangi tarihte açılıyor, 18 yaş üstü bir yıla kaç dokunuşta gidiliyor, "Tamam"dan sonra tarih alanda görünüyor mu > klavye açıkken **"İleri" görünüyor mu** > ilgi alanları > Profil oluştur.
4. Profil oluşunca bekleyen 3 misafir tahmini hesaba geçti mi (Profil'de tahmin sayısı).

## Yol B: Profil sekmesinden (temiz hesap)
Yerel veritabanını sil ve yeniden başlat (`rm -rf services/api/.wrangler/state` sonra adım 2), uygulama verisini temizle, Profil > Giriş yap > aynı e-posta. Profil adımlarını aynı şekilde bitir.

## Yol A2: kullanıcı adı alınmış (1 dakika, Yol A'dan sonra)
Yol B'ye geçmeden önce: yerel veritabanında başka bir profile `ayseyilmaz` adını ver (`npx wrangler d1 execute promovote-db --local --command "update profiles set handle = 'ayseyilmaz' where handle <> 'ayseyilmaz' limit 1"` çalışmazsa atla), yeni hesapla aynı adı seçip Profil oluştur: kullanıcı adı adımına dönmeli, "Bu kullanıcı adı alınmış" yazmalı, ad ve doğum tarihi silinmemeli.

## Yol D: çıkış ve başka hesap (3 dakika, A ve B'den sonra)
Profil > Çıkış yap. Sonra tekrar "Giriş yap": giriş ekranı açılmalı ve hesap seçimi istenmeli (önceki hesaba kendiliğinden girmemeli). Misafir olarak 1 tahmin yap, sonra farklı bir test e-postasıyla gir (yerelde REVIEW_EMAIL'i değiştirip API'yi yeniden başlatmak gerekirse atla): önceki hesabın misafir tahmini yeni hesaba geçmemeli.

## Yol C (karşılaştırma, isteğe bağlı ama değerli): aynı A yolu 1.1.1'de
`git checkout origin/claude/gracious-pasteur-nu8ssc` (1.1.1), aynı komutlarla derle, A yolunu tekrarla. 1.1.1'de nerede takılındığını yaz.

## Kanıt (rapora)
* Her adımın ekran görüntüsü (kişisel bilgi yok; e-posta örnek adres).
* Yerel olay sayımı: `npx wrangler d1 execute promovote-db --local --command "select name, count(*) from app_events group by name order by name"` (onb_view, onb_step_basics, onb_step_interests, onb_submit, onboarding_done, onb_fail).
* Tablo: Yol A, B (ve C) için: girişten sonra profil adımlarına nasıl gelindi, doğum tarihi kaç dokunuş, klavye "İleri"yi örttü mü, profil oluştu mu, misafir tahminleri geçti mi, toplam süre.
* Takılınan yer varsa tam adım ve ekran. "Geçti" yalnız profil gerçekten oluştuysa yazılır.

## Rapor
Tek mesaj: CEO'ya ve `office_messages` (from_id kendi kimliğin, to_id 'ceo', kind done ya da blocked). Şifre, kod, gerçek e-posta yazma.
