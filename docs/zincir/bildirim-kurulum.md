# Yarış haberleri bildirimi: kurulum (sahibin yapacakları)

Yazıldı 2026-12-09. Uygulama 1.1.0 ile gelen "Yarış haberleri" bildirimleri için. Kod hazır (dal `feat/zincir-duyuru`),
ama bildirimin telefona ulaşması için Apple, Google ve Expo tarafında birkaç ayar gerekiyor. Bunları **sadece sen**
yapabilirsin, çünkü hesaplar senin. Hiçbir anahtar, dosya içeriği ya da şifre depoya, sohbete ya da bir belgeye
yazılmaz; aşağıda sadece **adlar** ve **nereye girileceği** var.

Bildirimler nasıl gidiyor: API (promovote-api) mesajı **Expo push servisine** verir, Expo onu iPhone için Apple'a (APNs),
Android için Google'a (FCM) iletir. Bu yüzden Apple ve Google anahtarları Expo hesabına (EAS) yüklenir, API'ye değil.

**Sıra önemli:** 1 ve 2 bitmeden iOS build alınamaz (build hata verir). 3 ve 4 olmadan Android build alınır ama
Android'de bildirim olmaz (ayar gizlenir).

## 1. Apple: App ID'ye Push Notifications yeteneği (yaklaşık 5 dakika)
1. developer.apple.com > Certificates, Identifiers & Profiles > Identifiers > `com.miapera.promovote`.
2. "Push Notifications" kutusunu işaretle, kaydet. (Sertifika oluşturma kısmını atla; anahtar kullanacağız.)

## 2. Expo (EAS): yeni provisioning profile ve APNs anahtarı (yaklaşık 15 ile 25 dakika)
Bilgisayarında, depo klasöründe (`apps/mobile`), Apple hesabınla giriş yaparak:
1. `npx eas-cli@24.12.1 credentials -p ios` çalıştır, `production` profilini seç.
2. "Build Credentials" altında provisioning profile'ı **yeniden oluştur** (yeni profil Push yeteneğini içerir).
   Neden: GitHub'daki build (`eas build --local --non-interactive`) Apple'a giriş yapamaz; eski profil push içermediği
   için build durur.
3. "Push Notifications" altında **APNs anahtarı kur**: EAS yeni bir anahtar oluşturabilir ya da developer.apple.com >
   Keys bölümünde oluşturduğun bir `.p8` anahtarını yükleyebilirsin. Anahtar EAS'ta kalır, kimseyle paylaşma.
4. Kontrol: expo.dev > promovote projesi > Credentials > iOS: "Push Key" ve yeni profil görünür.

## 3. Google: Firebase projesi ve google-services.json (yaklaşık 15 dakika)
1. console.firebase.google.com > proje ekle (adı örneğin "PromoVote"), Analytics gerekmez.
2. Projeye Android uygulaması ekle: paket adı `com.miapera.promovote`. İndirilen dosyanın adı `google-services.json`.
3. Bu dosya depoya **girmez** (`.gitignore` içinde). GitHub'da: depo > Settings > Secrets and variables > Actions >
   yeni secret: adı `GOOGLE_SERVICES_JSON_B64`, değeri dosyanın base64 hali (Mac'te: `base64 -i google-services.json | pbcopy`,
   sonra yapıştır). Android build iş akışı bu secret'tan dosyayı kendisi yazar.

## 4. Google: FCM v1 servis hesabı anahtarı Expo'ya (yaklaşık 10 dakika)
1. Firebase konsolu > Project settings > Service accounts > "Generate new private key" (bir JSON dosyası iner).
2. expo.dev > promovote projesi > Credentials > Android > `com.miapera.promovote` > "FCM V1 service account key" >
   bu JSON'u yükle. (Alternatif: `npx eas-cli credentials -p android` > Google Service Account > FCM V1.)
3. Dosyayı yükledikten sonra bilgisayarından sil.

## 5. İsteğe bağlı: Expo erişim anahtarı (yaklaşık 5 dakika)
Expo projesinde "Enhanced push security" açarsan, API'nin her gönderimde bir anahtar göstermesi gerekir:
expo.dev > Account settings > Access tokens ile bir token oluştur ve promovote-api Worker'ına **Secret** olarak
`EXPO_ACCESS_TOKEN` adıyla gir (Cloudflare dashboard > Workers > promovote-api > Settings > Variables and Secrets).
Açmazsan bu adım gerekmez; kod ikisiyle de çalışır.

## 6. Yayın günü (kodla ilgili, CEO oturumu yapar, senin "evet"inle)
* Göç: `services/api/migrations/0042_push_tokens.sql` canlı veritabanına uygulanır (0041 geri bildirim dalına ait).
* promovote-api değişkeni `CHAIN_PUSH_ON=1` (yalnız `CHAINS_ON=1` ile birlikte bir anlamı var). Kapatmak için silinir;
  telefonlardaki ayar kalır ama hiçbir şey gönderilmez.

## Toplam süre
Senin için yaklaşık **1 ile 1,5 saat** (1 ile 4 arası), bir oturuşta. Takılırsan hangi adımda olduğunu yazman yeter.

## Kontrol listesi (CEO işaretler)
* [ ] App ID'de Push Notifications açık
* [ ] EAS iOS production: yeni provisioning profile ve Push Key var
* [ ] GitHub secret `GOOGLE_SERVICES_JSON_B64` var
* [ ] EAS Android: FCM V1 service account key var
* [ ] (İsteğe bağlı) Worker secret `EXPO_ACCESS_TOKEN`
