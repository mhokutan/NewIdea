# Geri bildirim (uygulama içi)

Yazıldı: 9 Aralık 2026. Dal: `feat/geri-bildirim`. Hauling Empire'daki geri bildirim düzeninin PromoVote hali.
Durum: kod hazır, testler geçiyor. **Canlıda değil.** Göç, API dağıtımı ve site dağıtımı senin o günkü "evet"inle yapılır.

## Nasıl çalışıyor

1. Uygulamada **Profil** sekmesinde herkes (misafir de) "Geri bildirim" satırını görür (Yardım ve yasal bölümünün üstünde).
2. Satıra basınca ekran açılır: tür seçilir (Fikir, Hata, Soru, Şikayet), mesaj yazılır (en fazla 2000 karakter, sayaç var).
3. Mesajla birlikte giden küçük teknik satır kişiye **gönderimden önce gösterilir**: uygulama sürümü, platform ve sistem sürümü, telefon modeli, dil. Örnek: `PromoVote 1.1.0 · iOS 18.2 · iPhone 15 · TR`. Ad, e-posta, rehber, konum, IP gitmez.
4. "Gönder"e basınca teşekkür ekranı çıkar. İnternet yoksa mesaj ekranda kalır, "bağlanınca gönder" yazar.
5. Aynı ekranın altında "Mesajların" listesi var: kişinin kendi mesajları ve senin cevapların. Yeni bir cevap gelince Profil'deki satırda küçük bir **nokta** çıkar; ekran açılınca cevap "görüldü" olur.
6. Yeni mesaj gelince ofisteki Toplantı Odası'na (office-db, `office_messages`) tek satır düşer: `Yeni geri bildirim: hata, PromoVote 1.1.0, iOS`. **Kişinin yazdığı metin ofise gitmez.** Saatte en fazla 10 satır (fazlası sadece admin sayfasında görünür). **Bu uyarı kapalı gelir:** CLAUDE.md'ye göre office-db'ye sadece CEO oturumu yazar. Açmak için senin evet'in gerekir; sonra API Worker'ına `FEEDBACK_OFFICE_ALERT` = `1` değişkeni eklenir ve CLAUDE.md'deki ofis kuralına bu istisna yazılır. `office_messages` tablosu canlı office-db'de var (8 Aralık); göç kaydı `office-migrations/0006_office_messages.sql` başka dalda (`feat/zincir`).

Uygulama metinleri 6 dilde (en, es, tr, pt, de, fr), kendi dosyasında: `apps/mobile/src/lib/feedback-text.ts`.

## Sınırlar (kötüye kullanıma karşı)

* Kişi başına (hesap ya da telefon) **günde 5 mesaj**, iki mesaj arası en az **30 saniye**. Aynı telefondaki hesap ve misafir aynı sınırı paylaşır.
* Misafir için ağ başına (IP) günde en fazla **10 mesaj**. IP saklanmaz: tablo `feedback_limits` içinde günün tarihi ve gizli tuzla karıştırılmış özet tutulur, her gün değişir, 2 günden eski satırlar günlük işte silinir. Böylece tek bir kişi sahte kimliklerle herkesin hakkını bitiremez.
* Misafirlerin toplamı günde en fazla 500 mesaj (çok sayıda ağdan gelen saldırıya karşı son sınır).
* Bütün sınır kontrolleri kaydı yazan tek SQL cümlesinin içinde; aynı anda gönderilen istekler sınırı aşamaz.
* Metin 1 ile 2000 karakter. Sadece linkten oluşan metin ve 3'ten fazla link reddedilir.
* API'nin genel yazma sınırı da geçerli (IP başına dakikada 60 yazma).
* Teknik satırda tuhaf bir değer gelirse (ör. sürüm yerine HTML) o alan boş kaydedilir, mesaj reddedilmez.

## Ne saklanıyor

Tablo `feedback` (promovote-db, göç `services/api/migrations/0041_feedback.sql`):
id, profile_id (giriş yapmışsa), device_hash (misafir için; uygulamanın sadece geri bildirim için ürettiği rastgele kimliğin tuzlu özeti, kimliğin kendisi değil; izlenme sayacının cihaz kimliğinden ayrı, URL'de hiç gitmez), category, text, app_version, platform, os_version, device_model, lang, status (new, read, answered, closed), reply, replied_at, reply_seen_at, created_at.

* **E-posta, ad, IP saklanmaz.**
* Hesap silme isteğinde (`DELETE /v1/me`) kişinin geri bildirimleri ve aynı telefondan misafirken gönderdikleri **hemen silinir**; 30 günlük kesin silmede de aynı silme bir kez daha çalışır (profil silinince hesabın satırları zaten gider, on delete cascade).
* Günlük iş 24 aydan eski tüm geri bildirimleri siler.
* Admin sayfası kişinin hesabını ya da cihaz özetini göstermez, sadece "Hesaplı" ya da "Misafir" yazar.

## Nasıl cevap verilir

1. `promovote.com/admin/geri-bildirim` (aynı admin girişi). Menüde hem **Durum** hem **PromoVote** grubunda "Geri bildirim" var.
2. Üstte ürün seçici: PromoVote, Hauling Empire, Poleris, Dovelet, Dropolis. PromoVote ve Dropolis bağlı (Dropolis aşağıda); diğerleri "bağlanmadı" yazar.
3. Durum ve türe göre süz. Her kartta: tarih (New York saati), tür, sürüm, platform, model, dil, metin.
4. Durumu seçiciden değiştir (Yeni, Okundu, Cevaplandı, Kapandı). "Cevaplandı" ancak cevap varsa seçilebilir.
5. Kutucuğa cevabı yaz, "Cevabı gönder". Cevap kişinin uygulamasında görünür ve Profil'de nokta çıkar. Cevabı değiştirirsen kişi yeniden "yeni cevap" olarak görür.
6. Cevaplar düz metindir; uygulamada ve sayfada HTML olarak işlenmez.

Teknik: sayfa aynı kökenden JSON gönderir (`/admin/geri-bildirim/<id>/reply` ve `/status`), site Worker'ı bunu `ADMIN_API_TOKEN` ile API'ye iletir (ofis notu gibi). API uçları: `GET /v1/admin/feedback`, `POST /v1/admin/feedback/:id/reply`, `POST /v1/admin/feedback/:id/status`. Uygulama uçları: `POST /v1/feedback`, `GET /v1/feedback/mine`, `POST /v1/feedback/:id/seen`.

## Dropolis bağlantısı (10 Aralık 2026, dal `feat/geri-bildirim-dropolis`, canlıda değil)

Dropolis oyun içi geri bildirimleri aynı sayfada: `promovote.com/admin/geri-bildirim?p=dropolis` (menüde Dropolis grubunda da "Geri bildirim" var). Sunucu tarafı başka dalda hazır: `claude/dropolis-iap-server`, commit c2dec5c (`services/dropolis/src/feedback.js`, göç `services/dropolis/migrations/0005_feedback.sql`). Bu dal o kodu değiştirmez, sadece uçlarını kullanır.

* **Nasıl bağlı:** site Worker'ı dropolis-api'ye **servis bağlantısıyla** (`DROPOLIS`, Worker'dan Worker'a, açık internetten değil) gider. Anahtar: `Authorization: Bearer <ADMIN_API_TOKEN>`, PromoVote API'nin kullandığı aynı ortak gizli değer (PromoVote API'ye `X-Admin-Token` başlığıyla gider, Dropolis'e Bearer ile). Bu değer dropolis-api üzerinde de Worker gizli değeri olarak tanımlı olmalı.
* **Uçlar:** liste `GET /v1/admin/feedback?status=&category=&limit=200`, cevap `POST /v1/admin/feedback/:id/reply` (`{ reply, replyLang, replyBy: "founder" }`), kapatma `POST /v1/admin/feedback/:id/close`. Sayfa aynı kökenden JSON gönderir: `/admin/geri-bildirim/dropolis/<id>/reply` ve `/close`; Origin ve JSON kontrolü PromoVote ile aynı.
* **Alanlar:** tür, metin, sürüm (`Dropolis 1.1.0`), platform, sistem sürümü ve cihaz (diag içinden), dil, görev ve seviye, durum, cevap, tarihler (New York saati). Oyuncu kimliği (`user_id`) tarayıcıya hiç gitmez. **Test hesaplarının mesajları gösterilmez** (CLAUDE.md, Dropolis `is_test` kuralı), sadece sayısı yazar.
* **Durumlar:** Dropolis'te sadece Yeni, Cevaplandı, Kapandı var ("Okundu" yok). Cevap yazınca durum Cevaplandı olur ve oyunda yeni cevap olarak görünür; "Kapat" düğmesi mesajı kapatır. Liste en yeni 200 mesajı alır, sayfada 50'şer gösterir.
* **Sunucu yayında değilse:** dropolis-api 404, 401, 5xx dönerse ya da hiç cevap vermezse sayfa hata yerine sakin bir "Dropolis sunucusu henüz yayında değil." yazar (bugünkü canlı sürüm `/v1/admin/...` için 401 döner). Sunucu yayında olduğu halde bu yazı çıkıyorsa ADMIN_API_TOKEN dropolis-api'de eksik demektir.
* **Testler:** `node --test web/landing/tests/feedback-admin.test.mjs` (servis bağlantısı sahte, Bearer anahtar, alan eşleme, test hesabı gizleme, "yayında değil" durumu, aynı köken kontrolü).

**Dropolis yayına alma sırası (her adım senin o günkü sözünle):**
1. dropolis-api tarafı (`claude/dropolis-iap-server`): önce göç 0005 (`cd services/dropolis && npx wrangler d1 migrations apply dropolis-db --remote`), sonra `npx wrangler secret put ADMIN_API_TOKEN` (promovote-api ile aynı değer), sonra `npx wrangler deploy`.
2. Ancak bundan sonra site: canlı commit'ten worktree, bu dalı üstüne birleştir, `cd web/landing && npx wrangler deploy`. Site önce çıkarsa da bozulmaz, Dropolis sekmesi "henüz yayında değil" yazar.
3. Kontrol: oyundan (test olmayan bir hesapla) bir mesaj gönder, sayfada görün, cevap yaz, oyunda cevap görünsün, "Kapat" ile kapat.

## Yayına alma adımları (her biri senin o günkü sözünle)

1. **Göç:** `cd services/api && npx wrangler d1 migrations apply promovote-db --remote` (0041 yeni ve boş bir tablo ekler). Geri alma: `services/api/rollback/0041_feedback.down.sql` (sadece senin evet'inle), sonra `d1_migrations` içindeki 0041 satırı silinir.
2. **API dağıtımı:** `cd services/api && npx wrangler deploy`. Göçten önce dağıtılırsa da bozulmaz: gönderim "henüz açık değil" der, liste boş döner, hesap silme çalışır.
3. **Site dağıtımı:** canlı commit'ten worktree, dalı üstüne birleştir, `cd web/landing && npx wrangler deploy` (admin sayfası ve gizlilik sayfası).
4. **Kontrol:** test telefonundan bir mesaj gönder, admin sayfasında görün, cevap yaz, telefonda nokta ve cevap görünsün; ofis uyarısı açıldıysa ofiste tek satır çıksın.
5. **Mağaza formları:** aşağıda.

**1.1.0'a girerse:** uygulama kısmı sadece bir build ile mağazaya çıkar. 1.1.0 build'i bu dal birleşmeden alınırsa özellik bir sonraki sürüme kalır; API ve site yine önceden yayına alınabilir (uygulama olmadan kimse göndermez).

## Gizlilik sayfası ve mağaza formları

**Gizlilik sayfası:** `web/landing/public/privacy.html` içine taslak eklendi (avukat incelemesi için): "When you send feedback in the app" bölümü (`#feedback`), saklama süresi maddesi ve California "User content" satırı. "Last updated" 9 Aralık. Site dağıtımıyla canlıya çıkar.

Bildirimlerle birlikte tek liste: `docs/YAYIN-GUNU.md`, "App Store Connect ve Play Console: gizlilik beyanı". Aşağısı geri bildirimin kendi payı.

**App Store, App Privacy (App Store Connect):**
* **User Content > Customer Support** ekle (mesaj metni ve cevaplar): Linked to the user: **Evet** (giriş yapanlarda profile bağlı), Used for tracking: **Hayır**, amaç: **App Functionality**.
* Apple'ın tanımına göre geri bildirim metni Customer Support sayılır; ayrıca **Other User Content** işaretlemek de olur (aynı cevaplarla), zararı yok.
* Cihaz modeli ve sistem sürümü için **Diagnostics > Other Diagnostic Data**: yoksa ekle, Linked: Evet, Tracking: Hayır, amaç: App Functionality.

**Google Play, Data safety:**
* Mesaj metni için **App activity > Other user-generated content**: Collected, not shared, amaç App functionality, isteğe bağlı (kullanıcı isterse gönderir). (Bazı uygulamalar bunu Messages > Other in-app messages altına yazıyor; o kalem daha çok kullanıcılar arası sohbet için. Mağaza ekranında son kararı sen ver.)
* **App info and performance > Diagnostics** (sürüm, model, sistem sürümü): Collected, not shared, App functionality.
* Veri silme: mevcut "kullanıcı silme isteyebilir" cevabı aynen kalır (hesap silme geri bildirimi de siler).

Not: bunlar hukuki tavsiye değildir; son metni avukat inceler.

## Diğer uygulamaları bağlama önerisi (güvenli ve salt okunur)

İki yol var:

**Yol A: her uygulama kendi salt okunur ucunu açar.** Hauling Empire'ın `store-stats` ucu gibi: her uygulama (Hauling Supabase, Poleris Supabase, Dovelet, Dropolis Worker) `GET .../feedback-feed` ucu açar, kendi anahtarıyla korunur. Anahtar promovote-landing üzerinde Worker gizli değeri olur (`HE_FEEDBACK_KEY`, `POLERIS_FEEDBACK_KEY` gibi, `HE_STATS_KEY` örneği). Uç bu sayfanın kullandığı JSON şeklini döner (`items`: id, category, text, appVersion, platform, osVersion, deviceModel, lang, status, reply, repliedAt, createdAt; `counts`, `page`, `pages`). Cevaplar ya o uygulamanın kendi yönetim ekranında kalır ya da her uygulama dar bir cevap ucu açar (sadece reply ve status yazar, başka hiçbir şey).
* Artı: veri her uygulamanın kendi veritabanında kalır, tek kopya, silme kuralları değişmez. Bir anahtar sızarsa sadece o uygulamanın geri bildirim listesi okunur.
* Eksi: her uygulamada bir uç yazmak gerekir (Hauling'de RPC zaten var: `admin_feedback_list`).

**Yol B: ortak D1'e kopya.** Her uygulama yeni geri bildirimin bir kopyasını uygulama başına ayrı bir anahtarla bir alım ucuna (`POST /v1/ingest/feedback`) yazar, hepsi tek tabloda toplanır.
* Artı: tek liste, tek arama.
* Eksi: kişisel veri iki yerde durur (iki silme yolu, iki gizlilik beyanı), kopyalar kayabilir, cevapları geri taşımak gerekir.

**Önerim: Yol A.** Kişisel veri tek yerde kalır, Hauling'de hazır RPC'ler var, bu sayfa ürün seçicide ilgili anahtar varsa o ucu okur, yoksa "bağlanmadı" yazar. İlk adım Hauling Empire: Hauling masaüstü oturumuna `store-stats` gibi bir `feedback-feed` (salt okunur, `admin_feedback_list` üstünde) yazdırmak; ardından bu sayfada Hauling sekmesini o uca bağlamak. Cevaplar şimdilik Hauling'in kendi ekranında kalır.

## Dosyalar

* API: `services/api/src/feedback.js`, göç `services/api/migrations/0041_feedback.sql`, testler `services/api/test/feedback.test.mjs`.
* Uygulama: `apps/mobile/src/app/feedback.tsx`, `apps/mobile/src/ui/FeedbackEntry.tsx`, `apps/mobile/src/lib/feedback-api.ts`, `apps/mobile/src/lib/feedback-text.ts`, testler `apps/mobile/tests/feedback.test.mjs`.
* Admin (PromoVote ve Dropolis): `web/landing/src/feedback-admin.js`, `web/landing/public/admin-feedback.js`, testler `web/landing/tests/feedback-admin.test.mjs`.
* Ekran görüntüleri: `docs/review/2026-12-geri-bildirim/` (6 dil, 375 genişlik açık ve koyu, 320 genişlik kontrolü, admin sayfası).
