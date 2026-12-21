# Sahip ne yapacak: Google iade bildirimi (Dropolis, tek sayfa)

Neden: bir oyuncu parasını Google'dan geri alınca sunucumuz bunu bugün öğrenmiyor. Bu bağlantı kurulunca iade gelir sayılmaz ve ürün listeden düşer. Oyunda harcanmış taş geri alınmaz. Süre: yaklaşık 15 dakika. Sunucu kodu canlıda hazır.

Burada gizli anahtar yok. Yine de hiçbir `.json` anahtar dosyası oluşturmayın ve göndermeyin; gerekmiyor.

Kaynak: Play Console adımları Google'ın sayfasından 2026-12-21'de okundu. 3. adımdaki Google Cloud düğme adları o gün resmi sayfadan doğrulanamadı; ekranda ad biraz farklıysa en yakın olanı seçin, emin değilseniz bize yazın.

## 1. Konu (topic) açın: console.cloud.google.com, proje "dropolis"
1. Aramaya **Pub/Sub** yazın, açın. İstenirse API'yi etkinleştirin (Enable).
2. **Topics > Create topic**. Topic ID: `play-bildirim`. "Add a default subscription" işaretini kaldırın. Create.
3. Konunun **Permissions** bölümünde **Add principal**: `google-play-developer-notifications@system.gserviceaccount.com`, rol **Pub/Sub Publisher**, Save.

## 2. İmza için hizmet hesabı açın
**IAM & Admin > Service Accounts > Create service account**, ad: `play-bildirim-push`. Rol vermeyin, anahtar oluşturmayın. Oluşan e-posta adresini not edin.

## 3. Aboneliği açın
**Pub/Sub > Subscriptions > Create subscription**
* Subscription ID: `play-bildirim-dropolis`, konu: `play-bildirim`
* Delivery type: **Push**
* Endpoint URL: `https://dropolis-api.promovote.com/v1/store/google/rtdn`
* **Enable authentication** açık, hizmet hesabı: 2. adımdaki
* Audience: `https://dropolis-api.promovote.com/v1/store/google/rtdn` (adresle aynı)
* Google "rol eksik" derse ekrandaki **Grant** düğmesine basın. Sonra Create.

## 4. Play Console'da bağlayın
1. play.google.com/console, **Dropolis**, **Monetize with Play > Monetization setup**.
2. **Enable real-time notifications** seçin.
3. Default topic name: `projects/<proje-kimliği>/topics/play-bildirim` (proje kimliği Google Cloud'da proje adının yanındadır).
4. Notification content: **Subscriptions and voided purchases only** (iade için bu yeter).
5. **Save changes**. Deneme düğmesine henüz basmayın.

## 5. Bize yazın
"RTDN hazır" ve 2. adımdaki hizmet hesabı adresi. Bu adres şifre değildir.

Sonra geliştirici: `services/dropolis/wrangler.jsonc` vars içine `GOOGLE_RTDN_SA_EMAIL` ve `GOOGLE_RTDN_AUDIENCE` yazılır, testler, sahibin onayıyla dağıtım. O ana kadar sunucu 503 döner, Google bildirimi saklayıp yeniden dener.

## 6. Kanıt (dağıtımdan sonra)
Aynı Play Console ekranında **Send test notification**. Ekrandaki başarı yazısı yalnız konuya ulaştığını gösterir; geliştirici ayrıca sunucu kaydında `/v1/store/google/rtdn` isteğinin 200 aldığına bakar.

## Apple için aynı iş (2 dakika)
App Store Connect, Dropolis, **App Information > App Store Server Notifications**: Version 2, Production ve Sandbox adresi ikisi de `https://dropolis-api.promovote.com/v1/store/apple/notifications`. Dağıtım gerekmez.
