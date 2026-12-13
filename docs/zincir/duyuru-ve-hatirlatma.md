# Zincir yarışı: duyuru ve hatırlatmalar (1.1.0)

Yazıldı 2026-12-09. Ne zaman ne görünür, ne sıklıkla, nasıl kapanır. Hepsi sunucudaki anahtarlarla açılır ve kapanır;
kod dağıtımı gerekmez. Karar kuralları test edilen saf fonksiyonlarda: uygulamada `apps/mobile/src/lib/chain-intro.ts`
(testler `apps/mobile/tests/chain-intro.test.mjs`), API'de `services/api/src/push.js` (testler `services/api/test/push.test.mjs`).

## Anahtarlar (promovote-api Worker değişkenleri)
| Değişken | Ne yapar | Varsayılan |
|---|---|---|
| `CHAINS_ON=1` | Yarışın kendisi. Kapalıyken aşağıdakilerin hiçbiri görünmez. | kapalı |
| `CHAIN_INTRO_ON=1` | Tek seferlik tanıtım penceresi. Uygulama incelemesi sırasında kapalı kalabilsin diye ayrı. | kapalı |
| `CHAIN_PUSH_ON=1` | Yarış haberleri bildirimleri. | kapalı |
| `CHAIN_SEASON_START=YYYY-AA-GG` | Sezonun başladığı gün; bitiş bundan 90 gün sonra. "7 gün kaldı" bunu kullanır. | yok |

İnceleme hesabı (`REVIEW_EMAIL`): yarış için olduğu gibi, `CHAINS_ON` kapalıyken de yarışı açık görür; pencere ve
bildirim yine kendi anahtarlarına bağlıdır. Uygulama içi her şey `GET /v1/app/flags` cevabına bakar.

Site: promovote.com ana sayfasındaki ince şerit ("The chain race is on...", `/zincir`e gider) sadece promovote-landing'de
`CHAINS_ON=1` olunca çıkar. Ayrı bir ayarı yok.

## 1. Tanıtım penceresi
* **Kim görür:** herkes, misafirler de (üretici hesapları da, çünkü üreticiler de zincir başlatabilir). Hesap açma
  adımları sürerken açılmaz, bitince açılır.
* **Ne zaman:** uygulama ilk açıldığında ya da öne geldiğinde, `chainRace` ve `chainIntro` ikisi de açıksa.
* **Kaç kez:** cihaz başına **bir kez**. Açıldığı anda "görüldü" işareti yazılır (`chain_intro_s1`); "Sonra",
  ana düğme, Android geri tuşu ya da uygulamayı kapatmak fark etmez, bir daha kendiliğinden açılmaz. Yeni sezon
  yeni anahtar alır (`chain_intro_s2`) ve bir kez daha gösterilebilir.
* **İçerik:** zincir çizimi, başlık, tek cümle, ana düğme ve "Sonra". Ana düğme "Zincirini başlat" (zincir ekranına
  gider; oturum yoksa zincir ekranı giriş ister) ya da uygulama bir davet bağlantısıyla açıldıysa "Koltuğunu al"
  (davete gider).
* **Erişilebilirlik:** pencere rolü, odak başlıkta, düğmeler 44 pt, Reduce Motion açıkken animasyon yok.

## 2. Akış şeridi
* **Kim görür:** sadece giriş yapmış, **zinciri olmayan kaşifler**. Üreticiler ve misafirler görmez.
* **Sıklık:** en fazla **haftada bir** (son gösterim zamanı cihazda, `chain_strip_last`). X ile kapanır; ilk üç
  tanıtımdan sonra kendiliğinden gizlenir.

## 3. Profil notu
* **Kim görür:** zinciri olan herkes, Profil'deki zincir kartının altında sarı tek satır.
* **Ne zaman:** zincir ekranının son açılışından beri bir şey değiştiyse, şu sırayla: dalından biri sayılmaya başladı;
  bir sonraki hedefe **2 veya daha az** kaldı (her hedef bir kez); sezonun bitmesine **7 gün veya daha az** kaldı (sezonda
  bir kez). Zincir ekranı açılınca not kaybolur. İlk bakışta not yok, sadece başlangıç kaydı yazılır.
* Arkadaş adı yazılmaz, sadece sayı.

## 4. Yarış haberleri bildirimleri (1.1.0'da geliyor; sahip kararı 2026-12-09, önce 1.1.1'e planlanmıştı)
* **İzin:** Ayarlar'da ayrı bir "Yarış haberleri" anahtarı, **başta kapalı**. Açmak isteyince önce bir kart çıkar:
  ne gelir, ne sıklıkla (haftada en fazla bir), nasıl kapanır (Ayarlar). Kişi kartta "Yarış haberlerini aç" derse
  **ondan sonra** telefonun izin sorusu gelir, izin verirse cihaz anahtarı (Expo push token) API'ye kaydedilir.
  Kapatınca anahtar sunucudan **silinir**. Çıkış yapınca ve hesap silinince de silinir. Telefon ayarlarından izin
  geri alınırsa bir sonraki açılışta sunucudan silinir. Telefon anahtarı hangi hesabın açtığını (kullanıcı kimliği)
  bilir; aynı telefonda başka bir hesap açılırsa eski anahtar sunucudan silinir, yeni hesaba asla geçmez. İnternetsiz
  çıkışta silme bir sonraki açılışta tekrar denenir.
* **Kim alır:** anahtarı açmış, izin vermiş, **zinciri olan kaşifler**. Üreticiler asla (ne anahtar görünür ne gönderim
  olur). Bekleyen bir davet (zincire henüz katılmamış kişi) için gönderim yok: davet bağlantısının kime gittiğini
  sunucu bilmiyor, bu yüzden "bekleyen davet" bildirimi yapılmadı.
* **Ne zaman:** sadece gerçek bir olayda: davet ettiğin bir arkadaşın sayılmaya başladı (son 7 gün içinde); zincirin bir
  sonraki hedefe 2 ya da daha az uzakta (her hedef bir kez); sezonun bitmesine 7 gün ya da daha az kaldı (sezonda bir kez).
* **Sıklık:** kişi başına **haftada en fazla bir**. Saatlik işte (`7 * * * *`, yeni cron yok) bakılır; her çalışmada en
  fazla 300 kişi (gecesi olanlar sırayı tutmaz, sabah gider).
* **Sessiz saatler:** kişinin saat diliminde 21:00 ile 09:00 arası gönderilmez (olay bekletilir, sabah gider). Saat
  dilimi bilinmiyorsa sadece 15:00 ile 18:00 UTC arası.
* **Metin:** kısa, isim yok (kilit ekranı herkese açık), 6 dil. Dokununca zincir ekranı açılır.
* **Temizlik:** Expo "DeviceNotRegistered" derse (uygulama silinmiş) anahtar silinir; bir saat sonra makbuzlar da
  kontrol edilir.
* **Kurallar:** Apple 4.5.4 (bildirimler tanıtım ya da reklam için kullanılacaksa açık onay ve uygulama içinde kapatma
  yolu gerekir; ikisi de var), Google Play bildirim kuralları ve Android 13 üstü `POST_NOTIFICATIONS` izni (izin sadece
  kişi kartta açınca sorulur). Para, ödül ya da satın alma çağrısı yok; reklam yok.
* **Kurulum:** Apple, Google ve Expo ayarları için `docs/zincir/anahtar-kurulum-rehberi.md`. Yayın günü adımları
  `docs/YAYIN-GUNU.md`.

## Ölçüm (app_events, kişi başına günde bir)
`chain_intro_view`, `chain_intro_go`, `chain_strip_view`, `chain_strip_go`, `race_news_on`, `race_news_off`.
