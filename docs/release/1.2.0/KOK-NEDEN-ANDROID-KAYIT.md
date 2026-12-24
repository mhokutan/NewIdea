# Android Google kaydı: kök neden çalışması (2026-12-21, promovote-dev)

CEO isteği: "Düzeltme kodda" yetmez; canlıda nerede durduklarını, robotları ayır, eski kodda hatayı üreten yeni kodda geçen test.

## 1. Canlıdan ne biliniyor (yalnız SELECT, toplu)
* Google ile giren gerçek hesap 10: hepsi gmail; Google Play robotu (@cloudtestlabaccounts.com) olan 1 hesap ayrıca hariç. Kurucuya benzeyen adres yok, aynı e-postayla Apple hesabı olan yok. Kalan 10'un Play ön lansman robotu olması beklenmez (robotlar yalnız o alan adıyla girer).
* 10'un 0'ı profil oluşturdu. Sunucu profili tek toplu yazımla kaydediyor; "yarım profil" yok: hiçbiri profil gönderimine (POST /v1/onboarding) başarıyla ulaşmadı.
* Ekim'deki 6 hesabın oturumu süresi dolmuş (istemci okunamıyor). Kasım-Aralık'taki 4 hesabın istemcisi `okhttp/4.12.0` = Android uygulaması; her biri **tek oturum** açtı ve aynı gün bıraktı, hiç dönmedi.
* Canlı 1.1.1'de kayıt adımı olayı yok (onb_* olayları 1.2.0 ile geliyor); Worker günlükleri 3 günden eski değil. Bu yüzden canlıdan "hangi adımda" kesin okunamıyor. Olay sırası (30 gün, Android cihaz): Drop gördü 29, giriş ekranı 6, giriş bitti 3, profil bitti 0.

## 2. Tarayıcıda yeniden üretilen hata (taklit API, canlı veri yok)
Düzen: `apps/mobile/scripts/web-flow/onboarding-flow.mjs`. 1.1.1 (paylaşılan dal 7506311 = canlı uygulama; yalnız web'de açılsın diye KeyboardSafe'e 2 satır web koruması, Onboarding'e dokunulmadı) ve 1.2.0 (feat/ui-1.2-codex) web derlemeleri.
| Senaryo | 1.1.1 | 1.2.0 |
|---|---|---|
| Normal ad, kontrol çalışıyor | İleri açık, profil oluşuyor (POST 1) | aynı |
| Türkçe ad (Şükrü Öz) | `sukruoz`, açık | aynı |
| Ad boş | İleri kapalı, kullanıcı adı yazılmalı (ipucu "yourname") | aynı |
| **Kullanıcı adı kontrolü bir kez bağlantı hatası** | **İleri KAPALI, hiçbir yazı yok, kontrol bir daha denenmiyor (1 istek, 30 sn beklendi)** | uyarı "Bağlantını kontrol et", 3, 6, 12 sn sonra yeniden dener, 4. denemede İleri AÇIK |
| Kontrol hiç çalışmıyor | İleri kapalı, yazı yok | İleri kapalı, uyarı ve "Tekrar dene" |
Sonuç: kanıtlanmış tek sessiz kilit 1.2.0'da düzeldi. Ama web'de 1.1.1 iyi koşulda sonuna kadar gidiyor; Android'deki %0'ı tek başına açıklamaz (Android'de bu isteğin neden düşeceği de belli değil).

## 3. Yalnız cihazda görülebilecek şüpheliler
1. Doğum tarihi: Android'de sistem penceresi; 18+ için yıllarca geri gitmek gerekiyor (web'de ayrı kutular).
2. Klavye açıkken "İleri" düğmesinin örtülmesi.
3. Girişten sonra yönlendirme: "Tahminlerini sakla" penceresinden girişte beklenen eylem yok (`askToKeepCalls` kuyruğu boşaltıyor); giriş kapanınca kişi akışa dönüyor ve profil adımları kendiliğinden açılmıyor. Bir sonraki çağrıda "Profilini bitir" penceresi çıkıyor. 1.2.0'da da aynıydı (gate.tsx okundu). **Düzeltildi (1.2.0):** "Tahminlerini sakla" penceresinden girişte bekleyen boş bir adım kalıyor; profilsiz hesap girişten hemen sonra "Profilini bitir" penceresini görüyor, profil bitince kaldığı yere dönüyor (testli; cihazda kutuyla doğrulanacak). Misafir için asıl giriş yolu bu pencere (3 misafir tahmininden sonra).
Bunlar için tek dar masaüstü kutusu: `docs/prompts/mac-android-kayit-kaniti-1.2.0.md` (yerel API, sabit kodlu test e-postası, gerçek şifre yok; 1.1.1 ile karşılaştırma dahil).

## 4. 1.2.0'ın ölçeceği
Olaylar: onb_view, onb_step_basics, onb_step_interests, onb_submit, onboarding_done, onb_fail, platform_android. Yayından 7 gün sonra "nerede duruyorlar" doğrudan okunur.

## Masaüstü kanıtı (2026-12-22, Mac mini, Android 14 emülatör, 1.2.0 commit 2d3a8b8, yerel API)
* Misafir 3 tahmin, giriş, profil: bitti, 3 tahmin hesaba geçti. Profil sekmesinden kayıt da bitti. Ad alınmışsa alan alan geri dönüş çalıştı. İkinci hesaba önceki hesabın tahmini geçmedi.
* 1.2.0'da kilit görülmedi. Bu, canlıdaki nedeni kanıtlamaz. Google düğmesi bu derlemede yoktu, denenmedi.
* Bulundu ve düzeltildi: adım değişince sayfa ortasından açılıyordu, son adımda başlık ve seçenekler yukarıda kalıyordu (kişi neden devam edemediğini göremeyebilir; 1.1.1'de de aynı kod). Profildeki bekleyen tahmin sayısı ilk açılışta 0 görünüyordu.
