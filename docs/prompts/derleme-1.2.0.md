> **KULLANMA. Tek sürüm 1.3.0** (sahip kararı, 2026-12-22: iki sürüm aynı anda yürümez). 1.2.0 ayrı çıkmıyor; bu kutu yalnız kayıt olarak duruyor, çalıştırma. 1.3.0'ın kutusu ekranlar donunca yazılacak.

# Masaüstü kutusu: PromoVote 1.2.0 derleme ve göndermeden önceki son deneme (promovote-dev, 2026-12-22)

**Bekliyor.** Önce `docs/release/1.2.0/TAM-HAZIR.md` dolar (sahip kuralı 2026-12-22: tam hazır olmadan derleme ve gönderme yok), sonra yalnız sahibin "build al" sözüyle başlar. Hedef gün 28 Aralık Pazartesi. Mağazaya gönderme ayrı kutu: `docs/prompts/magaza-gonderim-1.2.0.md` (sahibin "gönder" sözüyle).
Şifre, kod, e-posta ve anahtar hiçbir rapora, commit'e ya da sohbete yazılmaz.

## 0. Donma
* Liste 25 Aralık Cuma akşamı kapanır. `feat/ui-1.2-codex` dalının o anki ucu donar; geliştirici commit numarasını buraya yazar: **DONAN UÇ: (25 Aralık'ta yazılacak)**.
* Bu iş oturum hatırlatmasına bağlı değildir (hatırlatmalar düşebiliyor). Masaüstünün son sonuçları gelince hemen yapılır, en geç 25 Aralık akşamı.
* Donma günü sırası: 1) son uçta testler, tsc, lint 2) 1. bölümdeki iki birleştirmenin provası 3) 6 dil ekran kontrolü 4) commit numarasını buraya ve `TAM-HAZIR.md` 1. satıra yaz 5) CEO'ya haber.
* Donduktan sonra yalnız derlemeyi durduran hata düzeltilir, onu da CEO onaylar.

## 1. Derlemeden önce (derleme işareti YOK)
1. `git fetch origin && git checkout claude/gracious-pasteur-nu8ssc && git pull`
2. Önce `git merge --no-ff origin/feat/api-ofis-2` (canlı sunucu kodu 8ed20e2), sonra `git merge --no-ff <DONAN UÇ>`. 22 Aralık provasında ikisinde de çakışma yoktu; uygulama kodu donan uçla, sunucu kodu canlıyla aynı çıktı; sunucu 154/154, uygulama 304/304, tsc temiz, lint 0 hata. Çakışma çıkarsa DUR, geliştiriciye yaz.
   SIRA ÖNEMLİ: donan uç önce birleştirilirse `services/api/src/index.js` çakışır (denendi). Canlı sunucu kodu 22 Aralık'ta ortak dala alındı (yalnız `services/api`), yine de ilk birleştirme atlanmaz.
3. `cd apps/mobile && npm ci && npx tsc --noEmit && npx expo lint && node --test tests/*.test.mjs`. tsc temiz, lint 0 hata, testlerin hepsi geçmeli.
4. `app.json` sürümü `1.2.0`. `git diff <DONAN UÇ> -- apps/mobile` boş olmalı.
5. Canlı sunucu: `https://api.promovote.com/health` ok; canlı kod 8ed20e2 (sürüm 9b467bb5, 22 Aralık; 76fdfcb bunun içinde) ya da yenisi olmalı.
   **SIRA (CEO 2026-12-22): ÖNCE sunucu, SONRA uygulama.** Yayında değilse derleme yok: eski sunucu, düzeltilen tanıtımın yeni dilini ve düğmesini sessizce yok sayar. Eski uygulama yeni sunucuyla çalışır: 1.1.1 web derlemesiyle kayıt, tahmin, takip, zincir, engelleme, profil ve Keşfet denendi, 10/10, sunucu hatası yok (2026-12-22, yerel sunucu). Tanıtımı eski uygulama gibi düzeltmek ayrı sunucu testinde (`neighbours-1222.test.mjs`).
6. İşaretsiz mesajla commit ve push.

## 2. Derleme (sahibin sözü alındıktan sonra)
Boş olmayan küçük bir commit (örnek: `docs/release/1.2.0/PLAN-DURUM.md` içine derleme günü) ve mesajında `[build ios] [build android]`. Tek push. GitHub Actions biter: iOS TestFlight'a, Android Play **kapalı teste (alpha)** gider. Üretime kendiliğinden çıkmaz.
Rapor: iki işin sonucu, iOS derleme numarası, Android sürüm kodu.

## 3. Gerçek Google girişi, Android (GÖNDERME ŞARTI)
Neden kapalı testten: Google girişi uygulamanın imzasına bakar. Mağaza imzası yalnız Play'den kurulan sürümde vardır. Elle kurulan APK bu denemeyi kanıtlamaz.
Hazırlık: Google Play olan telefon ya da emülatör imajı. Kapalı test listesinde olan ve PromoVote'ta hesabı OLMAYAN bir Google hesabı. Hesabı cihaza **sahip kendisi** ekler. Sahipten hesap, ancak geri kalan her şey tam hazır olunca CEO tarafından tek seferde istenir. Telefon yerine masaüstündeki Play yüklü emülatör kullanılıp kullanılamayacağı masaüstüne soruldu. Uygulama önce kaldırılır, sonra Play'deki test bağlantısından kurulur; sürüm 1.2.0 ve kurulum kaynağı Play olmalı.

| Adım | Beklenen |
|---|---|
| 1. Girişsiz 3 tahmin | 3. tahminden sonra "Tahminlerini sakla" penceresi |
| 2. Giriş yap, Google ile devam et | Hesap seçimi açılır; hata yazısı yok |
| 3. Hesabı seç | "Profilini tamamla" çıkar ya da profil adımları açılır |
| 4. Kaşif, ad, kullanıcı adı, doğum tarihi; aşağı kaydırıp İleri | Son adım EN BAŞTAN açılır, başlık ve ilgi alanları görünür |
| 5. Profili oluştur | Profil açılır, bekleyen tahmin sayısı 3 |
| 6. Uygulamayı tamamen kapat, yeniden aç | Giriş duruyor, tahminler duruyor |
| 7. Çıkış yap, yeniden Google ile gir | Aynı hesap ve profil gelir |

Not: bu deneme canlı sunucuda olur. 3 tahmin gerçek sayılır, başka tahmin yapmayın. Hesabı silmeyin; aşağıdaki ayıklama uygulanır.
**2, 3, 5 ya da 6 kalırsa gönderme DURUR.** Ekrandaki yazıyı aynen CEO'ya ve geliştiriciye yazın. "DEVELOPER_ERROR" ya da kod 10 çoğunlukla imza parmak izi eksiktir: Play Console, App signing içindeki SHA-1'in Google Cloud'daki Android istemcisinde olup olmadığına bakın, değeri kendiniz değiştirmeyin.

### Deneme hesabını sayılardan ayıklama (canlı yazma; önce CEO görür, sonra sahip onaylar)
Yalnız denemede açılan TEK hesap, kimliğiyle. Silme yok. promovote-db.
1. Bul (yalnız okuma). Deneme saat aralığında açılan ve 3 tahmini olan profil sayısı **tam 1** olmalı, değilse DUR:
   `select u.id, u.createdAt, (select count(*) from calls c where c.scout_profile_id = p.id) as tahmin from "user" u join profiles p on p.owner_user_id = u.id where u.createdAt between '<başlangıç>' and '<bitiş>'`
   E-posta ve ad okunmaz, rapora yazılmaz.
2. Yaz (üçü tek seferde, `<KIMLIK>` 1. adımdaki id):
   `update "user" set is_test = 1 where id = '<KIMLIK>' and is_test = 0;`
   `update app_events set is_test = 1 where viewer_key in (select 'p:' || id from profiles where owner_user_id = '<KIMLIK>');`
   `update calls set is_valid = 0, score_eligible = 0 where scout_profile_id in (select id from profiles where owner_user_id = '<KIMLIK>');`
   Beklenen: 1 hesap, 3 tahmin.
3. Etkisi: hesap "gerçek kullanıcı" sayısından çıkar; 3 tahmin tanıtım sayılarına, çoğunluğun kararına ve puanlamaya girmez. Hesabın kendi ekranında tahminler "bekliyor" kalır, sonuç gelmez.
4. Geri alma: aynı satırlar `is_test = 0`, `is_valid = 1` ile.
Yerelde boş veritabanında denendi: yalnız hedef hesap değişti, öteki hesap aynı kaldı.
Bilinen küçük fark: "son 7 günde tahmin yapan kaşif" sayısı bu hesabı 7 gün daha 1 kişi sayar.

## 4. iPhone girişi (TestFlight)
Simülatör işi istenmez. CEO 2026-12-22: ikisi de "denenmedi" diye açıkça kalır.
| Giriş | 1.2.0'da durum |
|---|---|
| Apple ile giriş | DENENMEDİ |
| Google ile giriş | DENENMEDİ |

Not: sahibin mevcut hesabıyla giriş yeterlidir. Sonuç "geçti" diye varsayılmaz.

## 5. Gönderme kapısı
| Şart (CEO 2026-12-22) | Durum |
|---|---|
| Android'de gerçek Google girişi (bölüm 3) | bekliyor, derleme sonrası |
| Son adımın baştan açılması emülatörde (51e14ac) | geçti, 22 Aralık |
| 1.1.1 karşılaştırması (yol C) | geçti, 22 Aralık |
| iPhone Apple ve Google girişi yazıldı | denenmedi diye yazılı |

Hepsi dolunca ve sahip "gönder" deyince mağaza kutusuna geçilir. Geri dönüş: gönderilmemiş derleme hiçbir kullanıcıya ulaşmaz.
