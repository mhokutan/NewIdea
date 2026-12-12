# Gerçek kullanıcı sayıları

Kurucu isteği (2026-12-11): "admin panelinde uygulamaları indiren kişileri gösteren tabloları sadece gerçek insanları sayacak şekilde yapalım; insan mı test mi diye şaşırıyorum".

Bu belge iki şeyi anlatır: admin panelinde ne görüldüğü, ve Hauling Empire, Poleris ve Dovelet ekiplerinin kuracağı uç (sözleşme).

## 1. Panelde ne var

Sayfa: `promovote.com/admin/gercek-kullanicilar` (Durum grubunda bütün uygulamalar) ve `?p=<uygulama>` ile her ürün grubunda "Gerçek kullanıcılar". App Store ve Google Play sayfaları da artık en üstte aynı kartı gösterir, mağaza tabloları altında "Mağaza raporu ayrıntısı" başlığıyla durur.

Her uygulamada iki ayrı blok vardır, hiçbiri ötekine eklenmez:

**A) Gerçek kullanıcı (varsayılan, üstte)**

* Yeni gerçek hesap: son 7 gün ve son 30 gün.
* 2 ya da daha çok gün gelen: son 7 gün ve son 30 gün içinde en az 2 farklı günde (UTC) uygulamayı kullanan kişi.
* Sayılmayanlar (gri satır): test, mağaza inceleme, bizim hesap ve cihazlar, yayınlanmamış sürüm. Son 30 günde görülen hesap ve cihazlar, her hesap ya da cihaz bir kez ve ilk uyan nedende (aynı kişinin misafir cihazı ve hesabı iki kez sayılabilir) (inceleme, sonra bizim, sonra test, sonra sürüm). Bu sayılar hiçbir toplama eklenmez. "ölçülmüyor" o uygulamanın bu nedeni henüz ayıramadığı demektir.
* "7 gün" bugün dahil son 7 gündür.

**B) Mağaza indirmeleri (altta)**

* Apple: günlük satış raporundaki ilk indirme "units" (yeniden indirme ve güncelleme hariç).
* Google Play: aylık rapor dosyasındaki "installs" (edinme).
* Kaynak promovote-db `metrics_daily`, 1 ile 4 gün gecikmeli, kartta son veri günü yazar.
* Apple sayısına TestFlight ve inceleme kurulumları girmez. Google Play sayısına test kanalından (iç veya kapalı test) kuran testçiler girebilir. Mağaza indirmesi kişi değil kurulumdur.

Sayfaya sadece sayılar gelir. E-posta, isim, cihaz kimliği gibi kişisel bilgi hiçbir zaman gelmez.

## 2. Uygulama uygulama kaynak

### PromoVote

* Hesap ve olaylar promovote-db içinde. Sayıları API hesaplar: `GET https://api.promovote.com/v1/admin/real-users?released=1.0.2,...` (başlık `X-Admin-Token: ADMIN_API_TOKEN`, sadece admin sitesi çağırır). Kod: `services/api/src/real-users.js`.
* Migration `services/api/migrations/0043_real_users.sql` (UYGULANMADI, kurucunun sözüyle uygulanır): `"user".is_test`, `app_events.is_test`, `app_events.app_version`.
* Test işareti: istek `X-PromoVote-Test: 1` başlığıyla ya da HeadlessChrome User-Agent ile gelirse giriş yapmış hesap `is_test = 1` olur (hiçbir zaman 0'a dönmez, Dropolis ile aynı kural). Misafir olaylarında satır `is_test = 1` yazılır; bir cihazın tek bir test satırı bile o cihazı test sayar.
* Uygulama bu başlığı sadece geliştirme derlemesinde (`__DEV__`) ya da `EXPO_PUBLIC_TEST_DEVICE=1` ile yapılan derlemede gönderir. EAS `development` ve `preview` profillerinde bu değişken açık, `production` (mağaza, TestFlight) profilinde yok. Mac mini Release testlerinde canlı API'ye bağlanırken komutun başına `EXPO_PUBLIC_TEST_DEVICE=1` eklenmeli. Kod: `apps/mobile/src/lib/test-device.ts`.
* Mağaza inceleme: `REVIEW_EMAIL` (review@promovote.com) hesabı ve onun profili.
* Bizim hesaplar: `@promovote.com` ile biten bütün hesaplar (`founder+<handle>@promovote.com` üretici hesapları ve onların profilleri dahil).
* Yayınlanmamış sürüm: uygulama olaylarla birlikte sürümünü (`appVersion`) gönderir. Admin tarafındaki `RELEASED_VERSIONS` değişkeninde (promovote-landing, `wrangler.jsonc`, şimdilik `1.0.0,1.0.1,1.0.2`) olmayan sürümden gelen günler sayılmaz. Sürüm bilgisi olmayan eski satırlar yayınlanmış sayılır. 1.1.0 mağazaya çıktığı gün listeye `1.1.0` eklenir.
* 2+ gün: `app_events` içinde farklı UTC günleri. Sürümsüz satırlar (0043 öncesi satırlar, eski mağaza derlemeleri, API'nin kendi yazdığı zincir olayları) kişinin sürümlü satırlarına uyar: sadece yayınlanmamış sürümde görülen birinin sürümsüz satırları da sayılmaz. Hesaplı kişi `p:<profil>`, misafir `d:<cihaz>`; misafir sonra hesap açarsa iki ayrı kişi gibi sayılabilir (kartta yazıyor).
* Migration uygulanmadan önce API eskisi gibi çalışır, sayfa "migration 0043 bekleniyor" der.

### Dropolis

* Doğrudan dropolis-db (`DROPOLIS_DB` bağlantısı). Test oyuncuları `users.is_test = 1` (migration 0003, canlıda) hiç sayılmaz, gri satırda "Test" olarak yazar.
* Yeni hesap `users.created_at`, 2+ gün `daily_active` (oyuncu başına günde bir satır).
* Dropolis'te inceleme hesabı, bizim hesap listesi ve olaylarda sürüm bilgisi yok: bu üçü "ölçülmüyor". Dropolis ekibi isterse aşağıdaki sözleşmeyle kendi ucunu kurabilir, o zaman bu kaynak değiştirilir.

### Hauling Empire, Poleris, Dovelet

Uç kurulana kadar kartta "bağlanmadı" yazar, sayfa bozulmaz. Ekipler aşağıdaki sözleşmeyi kurar, sonra kurucu iki değeri promovote-landing Worker'ına Secret olarak girer:

| Uygulama | Adres (Worker Secret) | Anahtar (Worker Secret) |
| --- | --- | --- |
| Hauling Empire | `HE_REAL_URL` | `HE_REAL_KEY` |
| Poleris | `POLERIS_REAL_URL` | `POLERIS_REAL_KEY` |
| Dovelet | `DOVELET_REAL_URL` | `DOVELET_REAL_KEY` |

Panelden girilen her değer Secret olmalı (CLAUDE.md kuralı: `keep_vars` açık, panel değerleri Secret). İstenirse adres `wrangler.jsonc` içindeki `vars` bölümüne de yazılabilir; anahtar her zaman Secret.

## 3. Sözleşme (ekipler için)

* Salt okunur bir uç: `GET <adres>`. Örnek: mevcut Supabase fonksiyonuna yeni bir besleme `store-stats?feed=real` ya da ayrı bir `GET /stats/real-users`. Adres `https://` ile başlamalı.
* Kimlik: `Authorization: Bearer <anahtar>`. Anahtar sadece bu uç için yeni ve rastgele olsun (mevcut `*_STATS_KEY` anahtarlarından ayrı). Yanlış anahtara 401.
* Cevap 8 saniye içinde gelmeli, 100 KB'tan küçük olmalı. Admin tarafı 15 dakika önbellekte tutar.
* JSON:

```json
{
  "as_of": "2026-12-11T15:00:00Z",
  "new_real_7d": 12,
  "new_real_30d": 40,
  "active2_7d": 9,
  "active2_30d": 31,
  "extra": { "payers_30d": 3 },
  "excluded": { "test": 5, "review": 1, "internal": 2, "unreleased": 0 }
}
```

* Alanlar:
  * `as_of`: hesap zamanı, ISO 8601.
  * `new_real_7d`, `new_real_30d`: bu pencerede ilk kez görülen gerçek hesap ya da oyuncu.
  * `active2_7d`, `active2_30d`: bu pencerede en az 2 farklı UTC gününde gelen gerçek kişi.
  * `extra`: isteğe bağlı ek sayılar. Anahtar sadece küçük harf, rakam ve alt çizgi (en çok 40 karakter), değer sayı; en çok 12 tane. Şimdilik panel bilinen anahtarları yazar, diğerleri sessizce atlanır.
  * `excluded`: son 30 günde görülüp sayılmayanlar, her kişi bir kez. Ölçemediğiniz alanı `null` gönderin (panelde "ölçülmüyor"), 0 değil.
* Kim gerçek sayılmaz:
  * `test`: test hesapları ve test cihazları (otomatik testler, HeadlessChrome, geliştirme derlemeleri, test başlığı gönderen cihazlar). PromoVote'taki gibi bir `is_test` işareti öneririz: bir kez 1 olunca 0'a dönmez.
  * `review`: Apple ve Google inceleme hesapları.
  * `internal`: bizim hesaplarımız ve cihazlarımız (kurucu, ekip).
  * `unreleased`: sadece mağazada olmayan bir sürümden (TestFlight, kapalı test) gelen kişiler.
* Kişisel bilgi yok: cevapta sadece sayılar. Kimlik, e-posta, isim, cihaz modeli, ülke listesi göndermeyin.
* Sayılar negatif ya da sayı değilse panel "veri yok" gösterir; uç hata verirse sadece o kart hata yazar.

## 4. Yayın adımları (kurucunun sözüyle)

1. API: migration 0043'ü uygula (`cd services/api && npx wrangler d1 migrations apply promovote-db --remote`), sonra `npx wrangler deploy`. Sıra önemli değil, iki yön de geri düşer; ama sayfa sayıları migration sonrası verir.
2. Site: `cd web/landing && npx wrangler deploy` (önce `wrangler deployments list` ve uzak dalı birleştir, CLAUDE.md kuralı).
3. Uygulama: test başlığı ve sürüm bilgisi 1.1.0 derlemesiyle gider. Bu değişiklik mağazaya çıkmadan, mağaza derlemeleri sürüm göndermez; o zamana kadar eski satırlar yayınlanmış sayılır.
4. 1.1.0 mağazada yayına girince `RELEASED_VERSIONS` değerine `1.1.0` ekle ve siteyi yeniden yayınla.
5. Ekiplerin ucu hazır olunca adres ve anahtar Worker'a girilir; kod değişikliği gerekmez.
