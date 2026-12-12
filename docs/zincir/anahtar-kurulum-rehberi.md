# Anahtar kurulum rehberi: yarış haberleri bildirimi (sahip yapar, 1.1.0)

Yazıldı 2026-12-09. Tek sayfa, sırayla yap. Süre: yaklaşık 1 saat. Hesaplar senin olduğu için bunu **sadece sen** yaparsın.
**Kural:** hiçbir anahtar, dosya içeriği ya da şifre sohbete, depoya ya da bir belgeye yazılmaz. Dosyaları depo
klasörünün içine koyma (`.p8` ve `google-services.json` zaten `.gitignore` içinde, yine de dışarıda tut).

Nasıl çalışır: API mesajı **Expo push servisine** verir; Expo iPhone için Apple'a (APNs), Android için Google'a (FCM)
iletir. Bu yüzden Apple ve Google anahtarları **Expo'ya (EAS)** yüklenir, API'ye değil.
Sıra: 1 ve 2 bitmeden iOS build **alınamaz** (imza hata verir). 3 ve 4 olmadan Android build alınır ama Android'de
bildirim olmaz (ayar gizlenir).

## 1. Apple Developer (developer.apple.com, 10 dakika)
1. **Account > Certificates, Identifiers & Profiles > Identifiers** > `com.miapera.promovote` satırına tıkla.
2. **Capabilities** listesinde **Push Notifications** kutusunu işaretle > sağ üstte **Save** > **Confirm**.
   Sertifika (Configure) kısmını atla; anahtar kullanacağız.
3. Sol menü **Keys** > mavi **+** > Key Name: `PromoVote APNs` > **Apple Push Notifications service (APNs)** kutusu >
   **Configure**: Environment **Sandbox & Production**, Key Restriction **Team Scoped (All Topics)** > **Save** >
   **Continue** > **Register**.
4. **Download** ile `AuthKey_XXXXXXXXXX.p8` dosyasını indir (**sadece bir kez** indirilebilir). Aynı sayfadaki
   **Key ID**'yi ve sağ üstteki **Team ID**'yi bir yere not et (sohbete yazma). Not: bir takımda en fazla 2 APNs anahtarı olur.

## 2. Expo / EAS (Mac'te terminal, 15 dakika)
`apps/mobile` klasöründe: `npx -y eas-cli@24.12.1 login` (Expo hesabın), sonra `npx -y eas-cli@24.12.1 credentials -p ios`
> profil **production** seç. Apple hesabınla giriş ister, evet de.
1. **Build Credentials** > **Provisioning Profile: Delete one from your project** > sil (eski profil push içermiyor).
2. Yine **Build Credentials** > **All: Set up all the required credentials to build your project** > EAS yeni profili
   Apple'da oluşturur (artık Push yeteneğini içerir). Dağıtım sertifikası aynen kalır.
3. Ana menüye dön > **Push Notifications: Manage your Apple Push Notifications Key** > **Add a new push key** (ya da
   "Set up your project to use Push Notifications") > **mevcut .p8'i yükle** seç > dosyanın yolu, Key ID, Team ID.
   (Alternatif: expo.dev > promovote projesi > **Credentials** > iOS > `com.miapera.promovote` > **Push Key** > Add.)
4. Kontrol: expo.dev > promovote > **Credentials** > iOS: "Push Key" var, provisioning profile yeni tarihli.
5. `.p8` dosyasını güvenli bir yerde sakla (parola yöneticisi) ya da sil; EAS'ta kopyası var.

**GitHub Actions iOS build'de ne değişir:** iş akışında (`.github/workflows/ios-build.yml`) ve `apps/mobile/eas.json`
içinde **hiçbir şey**. Build `eas build --local --non-interactive` ile imza bilgisini `EXPO_TOKEN` üzerinden EAS'tan
okur; 2. adımdaki yeni profil otomatik kullanılır. Bu modda Apple'a giriş yapılamadığı için profili sen yenilemelisin
(2. adım), yoksa build "provisioning profile push içermiyor" diye durur. APNs anahtarı build'de değil, gönderimde kullanılır.

## 3. Firebase (console.firebase.google.com, 10 dakika)
1. **Create a project** > ad `PromoVote` > Google Analytics **kapalı** > **Create project**.
2. Proje ana sayfası > **Add app** > **Android** simgesi > Android package name: `com.miapera.promovote` > **Register app**.
3. **Download google-services.json** > dosyayı indir. Kalan SDK adımlarını **Next / Continue to console** ile geç (Expo halleder).
4. Sol üst dişli > **Project settings** > **Cloud Messaging**: "Firebase Cloud Messaging API (V1)" **Enabled** görünmeli.
5. Aynı yerde **Service accounts** sekmesi > **Generate new private key** > **Generate key**: bir JSON dosyası iner
   (bu FCM V1 anahtarı, 4. adımda Expo'ya gider).

## 4. Expo'ya FCM V1 anahtarı (expo.dev, 5 dakika)
1. expo.dev > promovote projesi > **Credentials** > **Android** > `com.miapera.promovote` > **FCM V1 service account key**
   > **Add a service account key** > 3.5'teki JSON'u yükle. (Alternatif: `npx -y eas-cli@24.12.1 credentials -p android`
   > production > Google Service Account > Manage your Google Service Account Key for Push Notifications (FCM V1) > upload.)
2. Yükledikten sonra o JSON'u bilgisayarından **sil**.

## 5. GitHub secret: google-services.json (5 dakika)
1. Dosyanın base64 halini yerelde yap, panoya kopyalanır (dosyanın olduğu klasörde):
   * **Mac (Terminal):** `base64 -i google-services.json | tr -d '\n' | pbcopy`
   * **Windows (PowerShell):** `[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\google-services.json")) | Set-Clipboard`
2. github.com/mhokutan/NewIdea > **Settings** > **Secrets and variables** > **Actions** > **New repository secret** >
   Name: `GOOGLE_SERVICES_JSON_B64` > Secret: yapıştır > **Add secret**.
3. Android iş akışı bu secret'tan dosyayı kendisi yazar (`.github/workflows/android-build.yml`, "Firebase file for push"
   adımı). `google-services.json` dosyasını sonra yine lazım olursa diye güvenli yerde tut, depoya koyma.

## 6. İsteğe bağlı: Expo erişim anahtarı
Expo projesinde **Enhanced push security** açarsan: expo.dev > Account settings > **Access tokens** > yeni token >
Cloudflare dashboard > Workers > promovote-api > Settings > **Variables and Secrets** > **Secret** `EXPO_ACCESS_TOKEN`.
Açmazsan gerekmez.

## 7. Yayın günü Worker değişkenleri (promovote-api, senin "evet"inle, `docs/YAYIN-GUNU.md` bölüm 4 ile 6)
Cloudflare dashboard > Workers > promovote-api > Settings > **Variables and Secrets** > Add (tip **Text**):
* `CHAINS_ON` = `1`: yarış açılır (önce bu).
* `CHAIN_SEASON_START` = yarışın açıldığı gün, `YYYY-AA-GG` (örnek `2026-12-14`). Sezon sonu bundan 90 gün sonra.
* `CHAIN_INTRO_ON` = `1`: tek seferlik tanıtım penceresi. Apple incelemesi bitmeden **ekleme**.
* `CHAIN_PUSH_ON` = `1`: yarış haberleri gönderimi. Önce göç `0042_push_tokens.sql` uygulanmış olmalı. Acil kapatma: sil.
* `FEEDBACK_OFFICE_ALERT`: **ekleme** (kapalı kalır). Sadece sen ayrıca "aç" dersen `1` olur.

## Kontrol listesi (CEO işaretler)
* [ ] App ID'de Push Notifications açık, APNs `.p8` anahtarı oluşturuldu
* [ ] EAS iOS production: yeni provisioning profile ve Push Key var
* [ ] Firebase projesi ve Android uygulaması var, FCM V1 anahtarı EAS'ta
* [ ] GitHub secret `GOOGLE_SERVICES_JSON_B64` var
* [ ] (İsteğe bağlı) Worker secret `EXPO_ACCESS_TOKEN`
* [ ] Yayın günü: `CHAINS_ON`, `CHAIN_SEASON_START`, sonra `CHAIN_PUSH_ON`; `CHAIN_INTRO_ON` inceleme sonrası
