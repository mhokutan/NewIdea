# İlk kullanım okuması: geliştirici notu (2026-12-16)

CEO'nun canlı okumasına (promovote-db, yalnız SELECT, kişisel veri yok) cevap. Sayılar kendi alan adımız ve inceleme hesabı hariç.

## 1. Google ile giren 11 hesabın hiçbiri profili bitirmedi
Kanıt (canlı, sayım düzeyinde):
* Google 11 hesap, profil 0, `account_private` 0. Apple 6 hesap, 5'i profilli. `onboarding_done` olayı toplam 5 (hepsi Apple dönemine denk).
* Oturumu hâlâ duran 4 Google hesabının istemcisi `okhttp/4.12.0`, yani Android. Süresi dolanların istemcisi okunamıyor. iOS'ta Google ile giren görünmüyor.
* 11'in 1'i Google Play'in otomatik test cihazı (`cloudtestlabaccounts.com` alan adı): ön lansman raporu robotu, gerçek kişi değil.
* Sunucu profil kaydı tek bir toplu yazımda (hesap, profil, ayarlar birlikte); "bitirdi ama işaret yazılmadı" durumu mümkün değil: profil yoksa `account_private` da yok.
Sonuç: sorun sunucuda değil, Android'de giriş sonrası profil ekranında (gerçek kişiler adımları bitirmiyor ya da bitiremiyor). Koddan bulunan ve düzeltilen bir sessiz kilit:
* Kullanıcı adı kontrolü (`/v1/handles/:handle`) hata verirse "Next" kapalı kalıyordu ve hiçbir yazı çıkmıyordu (Google adıyla otomatik dolan kullanıcı adı en sık bu yoldan geçer). Artık alanın altında bağlantı hatası yazıyor ve kontrol 3 saniyede bir yeniden deneniyor.
Kanıtlanamayan ama olası nedenler: Android doğum tarihi penceresi (18 yaş için yıllarca geri kaydırma), uzun adımlar. Bunu ölçmek için adım olayları eklendi (aşağıda); 1.2 yayınından sonra nerede durdukları görünür.
Mac satırı R11a: Android emülatörde (Google hesabı ekli Play imajı) Google ile gir, profili bitir, oy ver.

## 2. 17 hesabın 14'ü hiç oy vermedi
Oy vermek kaşif profili ister (kapı "Finish profile" der). 11 Google hesabı profil bitirmediği için oy veremez: büyük kısmı 1 ile aynı kök. Kalan Apple hesapları için ilk açılışta Today's Drop'ta 7 tanıtım var (canlıda drop_view 124); boş liste görülmüyor. Misafir oyu (3 tahmin, telefonda) 1.1'den beri var.

## 3. Olay seti (1.2)
`apps/mobile/src/lib/app-events.ts`. Sayaçlar, gün başına bir satır, kişisel veri yok; uygulama sürümü her olayla zaten gidiyor.
* app_open + platform_ios / platform_android
* tab_feed, tab_explore, tab_chain, tab_profile
* sign_in_apple, sign_in_google, sign_in_email (sign_in_done kalır)
* onb_view, onb_step_basics, onb_step_interests, onb_step_about, onb_step_links, onb_submit, onb_fail, onboarding_done
* first_call (vardı)
* invite_view, chain_invite_share (vardı), invite_accept
Sunucu kabul listesi `services/api/src/index.js` APP_EVENTS'e eklendi; liste dışı isim sayılmaz (`counted: false`). Canlı API yayını sahibin sözüyle (1.2.0 API adımına dahil); o güne kadar yeni isimler sessizce sayılmaz.

## 4. Misafir cihazlar (yaklaşık 6 kuruluma 99 cihaz)
Nedenler:
* HATA: yeni kurulumun ilk istekleri aynı anda çalışınca her biri kayıtlı kimlik bulamayıp kendi kimliğini üretiyordu; bir telefon birkaç cihaz sayılıyordu. Düzeltildi: bir çalışmada tek okuma, tek kimlik (`lib/api.ts` deviceId).
* Android'de kaldırıp yeniden kurmak yeni kimlik üretir (tasarım gereği, kişiye bağlanmaz).
* Test cihazları: emülatör ve simülatörler (Mac turları), Google Play ön lansman robotları, 1.1.0 öncesinde test işareti olmayan derlemeler. Düzeltme: emülatör ve simülatör her istekte test işareti (`X-PromoVote-Test: 1`) gönderiyor, sunucu bunları gerçek saymıyor (real-users.js). Test derlemeleri zaten işaretliydi (EXPO_PUBLIC_TEST_DEVICE=1). Sürüm her olayla gidiyor (app_version).
* Not: Play ön lansman robotları mağaza paketini gerçek cihazda çalıştırır; onları uygulama ayıramaz. Google hesabıyla girenler `cloudtestlabaccounts.com` alan adından ayrılabilir (admin sayımı için öneri).

## 5. PV-3 notu
"15 tahmin" düzeltildi: gerçek kullanıcılardan 4 tahmin (3 kişi); dal docs/pv3-oneri 1466d51.
