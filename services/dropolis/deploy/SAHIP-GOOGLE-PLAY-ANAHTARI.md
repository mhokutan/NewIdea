# Sahip ne yapacak: Google Play anahtarı (tek sayfa)

Neden: canlı sunucuda `GOOGLE_PLAY_SERVICE_ACCOUNT` yok (16 Aralık kontrolü). Bu yüzden her Android satın alma
kontrolü 503 alır; oyun ödemeyi saklar, ama oyuncu ürününü alamaz ve sandbox testi yapılamaz.

Bu adım yalnız sizin elinizden geçer. Anahtarın değeri hiçbir sohbete, dosyaya, commit'e ya da mesaja yazılmaz.

## 1. Hizmet hesabını oluşturun (Google Cloud, "dropolis" projesi)
1. console.cloud.google.com, proje "dropolis".
2. APIs & Services > Library: **Google Play Android Developer API** açık olsun (Enable).
3. IAM & Admin > Service Accounts > Create service account. Ad: `dropolis-iap`. Proje rolü vermeyin.
4. Hesabı açın > Keys > Add key > Create new key > **JSON**. Bilgisayarınıza bir `.json` dosyası iner.

## 2. Play Console'da yetki verin
1. play.google.com/console > **Users and permissions** > Invite new users.
2. E-posta: az önce oluşan hizmet hesabının adresi (`dropolis-iap@...iam.gserviceaccount.com`).
3. App permissions: yalnız **Dropolis**.
4. Yetkiler: **View financial data, orders, and cancellation survey responses** ve **Manage orders and subscriptions**.
   Başka yetki vermeyin.
5. Invite user. (Yetkinin işlemesi bazen birkaç saat sürer.)

## 3. Anahtarı sunucuya koyun (kendi bilgisayarınızda)
    cd NewIdea/services/dropolis
    npx wrangler secret put GOOGLE_PLAY_SERVICE_ACCOUNT < ~/Downloads/<indirilen-dosya>.json
Dosya yönlendirmeyle (`<`) gider, ekrana yazılmaz. Sonra `.json` dosyasını silin ya da şifre yöneticinize taşıyın.
Deploy gerekmez: secret konunca sunucu yeni sürüme kendisi geçer.

## 4. Kanıt
1. `npx wrangler secret list` içinde `GOOGLE_PLAY_SERVICE_ACCOUNT` adı görünür (değer görünmez).
2. Play Console > Setup > License testing: kendi Google hesabınızı tester yapın; telefonda bir taş paketi alın
   (test kartı). Oyun "satın alındı" demeli.
3. Bana yazın: canlı veritabanında o satırı `sandbox = 1` olarak görür, sonucu odaya yazarım. Değeri asla bana
   göndermeyin; ben yalnız adın varlığına ve satıra bakarım.
4. Kanıtlar canlıya alınacak sürüme karşı yapılır (deploy adayı canlıya çıktıktan sonra, oyunun mağaza build'inden
   önce). Lisanslı test hesabıyla şu dört kanıt (her biri bir satın alma ya da bir istek; sonuçları bana yazın, ben
   canlı veritabanında doğrulayıp odaya yazarım):
   a. Ucuz paketin (gems_s) token'ı pahalı ürün (gems_xl) olarak gönderilince 402 (`product_id` ya da `not_found`). Bu isteği ben hazırlarım, siz yalnız test alımını yaparsınız.
   b. Aynı taş paketi token'ı ikinci bir hesaptan gönderilince 409 `owned_by_other`.
   c. Taş paketi 200 döner ve oyun onu consume eder: aynı paket hemen yeniden satın alınabilir.
   d. City Card ya da Starter Pack 200 döner ve Play Console > Order management'ta sipariş "acknowledged" görünür
      (sunucu onaylar).
   İsterseniz satış Android'de kapalı kalabilir: `shopAndroid` anahtarı (aşağıdaki not), anahtar konup bu dört kanıt
   geçene kadar.

Hata olursa: 503 sürerse yetki henüz işlememiştir (biraz bekleyin); 402 `not_found` ürün kimliği ya da paket adı
Play'dekiyle aynı değildir.

---

# Not: iade ve iptal bugün nasıl işliyor

**Bildirimler kuruluysa** (kod canlıda, ama mağaza tarafı henüz bağlanmadı: README "Refunds" adımları):
Apple `REFUND` / `REVOKE` ve Google "voided purchase" bildirimi gelince satır `refunded` olur ve iade listesine yazılır.
Sonra: o satın alma `GET /v1/purchases` listesinde görünmez, gelire sayılmaz, tekrar doğrulanınca 402 `refunded` alır
ve başka hesaba geri yüklenemez (1.2). Oyunda harcanmış taş geri alınmaz (1.1 ve 1.2 kuralı).

**Bildirimler kurulu değilken (şu anki durum)** sunucu iadeyi yalnız kontrol anında görür:
- Android: her ilk kontrolde Google'a sorulur; iptal ya da iade edilmişse 402 olur. Bir kez verildikten sonra gelen
  iadeyi sunucu bilmez: satır `granted` kalır, gelirde sayılır, tek seferlik ürün listede kalır. Taş paketleri tekrar
  kontrol edilmez (defterden cevap verilir).
- iOS: telefonun gönderdiği JWS'te `revocationDate` varsa 402. Defterde olan bir işlem tekrar Apple'a sorulmaz.
- 1.2 geri yüklemesi Google token'ını ve Apple JWS'ini her yeni hesapta yeniden kontrol eder, iade edilmişse vermez.
Sonuç: bildirimler bağlanana kadar iade edilen satın almalar gelir raporunda fazla görünebilir ve iade edilmiş tek
seferlik ürün eski hesapta kalır. Öneri: App Store Server Notifications V2 ve Google RTDN'yi 1.2 ile birlikte bağlayın.
