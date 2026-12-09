**YALNIZ MAC MINI. Windows'ta emülatör ya da simülatör ASLA başlatma. Bu kutu Windows'taki bir masaüstü Claude oturumundan çalışır: Mac mini'ye terminalden (SSH) bağlanırsın ve her şeyi orada çalıştırırsın. Mac mini'ye bağlanamazsan DUR, hiçbir şey başlatma ve bunu rapora yaz.** (Kurucu kuralı, 2026-12-07 ve 2026-12-08, kalıcı.)

# Masaüstü kutusu: PromoVote 1.1.0 Mac mini testi, ikinci tur (zincir yarışı düzeltmeleri)

Hazırlandı 2026-12-09. Tek başına anlaşılır: önceki oturumlardan bir şey gerekmez.
Sadece sahip bunun sözünü verince başla (örneğin "zincir testi 2"). Sadece yerel: mağazaya gönderim yok, dağıtım yok,
canlı veritabanına yazma yok, hiçbir commit mesajında `[build ...]` ya da `[play ...]` yok, raporda gizli anahtar yok.
Sahip kendi telefonunda test YAPMAZ.

Birinci tur (8 Aralık) GEÇMEDİ: `docs/review/2026-12-mac-test-zincir/REPORT.md`. Bulunan hatalar düzeltildi
(`docs/review/2026-12-mac-test-zincir/fix/`, web derlemesinde 6 dil, iki ekran boyu, açık ve koyu). Bu turda **yalnız
geçmeyen kontroller** ve mağaza ekran görüntüleri var. Geçen kontroller (renkler, zincir girişi, davet, durumlar)
tekrar edilmez.

## 0. Bağlan
1. Windows'ta bir terminal aç ve Mac mini'ye SSH ile bağlan, 8 Aralık testindeki gibi
   (`docs/review/2026-12-mac-test-zincir/REPORT.md`, "Test edilen"). Elindeki host ve kullanıcıyı kullan, şifre yazdırma.
2. SSH olmazsa: burada dur, raporun başına "Mac mini'ye bağlanılamadı" ve hatayı yaz, başka bir şey yapma.
3. Aşağıdaki her şey Mac mini'de, o SSH oturumunda çalışır.

## 1. Kod
```bash
cd ~/NewIdea && git fetch origin test/zincir-renk-b && git checkout -B test/zincir-renk-b origin/test/zincir-renk-b
git log --oneline -1          # bu commit'i rapora yaz
```

## 2. Yerel API ve uygulama (birinci turla aynı)
* Yerel API: `docs/prompts/mac-test-zincir-renk-b.md` bölüm 2 (yerel `.dev.vars`, yerel D1, `--var CHAINS_ON:1`).
  Birinci turun yerel veritabanı duruyorsa (zeynep, mert, deniz, ece, can; "Gece Kuşları", "Review Rangers") onu kullan.
* Uygulama: aynı belge bölüm 3, **Release** derleme (iOS: iPhone SE 3. nesil ve iPhone Pro Max; Android: Pixel, Android 15).
* Birinci turdaki yerel ayarlar gerekiyorsa tekrar yap (Android derleme klasöründe `usesCleartextTraffic`, simülatör
  şema onayı). Hiçbiri depoya girmez.
* **Önemli (açılış):** iOS açılış ekranı önbellekte kalır. Koyu açılışı denemeden önce uygulamayı simülatörden sil,
  simülatörü kapatıp aç (`xcrun simctl shutdown booted && xcrun simctl boot "<cihaz>"`), sonra yeniden kur.

## 3. Kontroller (GEÇTİ, GEÇMEDİ ya da "doğrulanamadı" ve nedeni)
1. **İkon ve açılış (birinci tur kontrol 1, hata 9):** iOS koyu modda açılış: ilk kareden itibaren lacivert zemin ve
   logo, siyah ekran yok. 0,5 saniyede bir ekran görüntüsü al (`xcrun simctl io booted screenshot`), ilk 6 saniye.
   Açık modda beyaz zemin ve logo, Android koyu açılış lacivert. Ana ekran ikonu bir kez daha bak (değişmedi).
2. **Beş ekran (kontrol 5, hata 5 ve 6 ve küçük bulgular):**
   * Yarış ekranında başka bir zincire dokun: alttan bir pencere açılır, 4 seçenek var ve **"İptal" (Cancel) görünür**.
     Android'de geri tuşu pencereyi kapatır. iOS'ta İptal ya da boşluğa dokunma kapatır.
   * Tırmanış ekranı: son satır ("97 ... links to 100" gibi) tam görünür; küçük ekranda aşağı kaydırılabilir.
   * Ekran açıkken yerel veritabanında birine 3 tahmin ver ve saatlik işi çalıştır
     (`curl "http://localhost:8787/__scheduled?cron=7+*+*+*+*"`): zincir ekranı 30 saniye içinde kendini yeniler.
     Aşağı çekince de yenilenir.
   * `promovote://chain` bağlantısıyla aç: sol üstteki geri oku ana sayfaya götürür.
   * İnternet kapalı (Profil'e bir kez girdikten sonra): Profil'deki zincir kartı **kalır**, altında "You are offline"
     yazar; karta dokununca çevrimdışı zincir görünümü açılır. Üst satırda "Race rules" tam yazılır.
   * Kendi davet bağlantını aç (`promovote://z/<kod>`, kodu Koltuklar ekranında "share" ile al): "THIS IS YOUR INVITE"
     ve "SHARE THE INVITE" görünür, "TAKE THE SEAT" görünmez.
3. **İmza anı (kontrol 6, hata 1 ve 2):**
   * Yeni bir yerel kaşifi zincire ekle (davetle), ona 2 günde 3 tahmin ver, saatlik işi çalıştır, zincir ekranını aç.
     **İlk sayımda (0'dan 1'e) animasyon oynar.**
   * Büyük sayı ve "live through you" önce eski değeri gösterir, halka takılınca **bir kez** artar ve API değerinde
     durur (2 kişi sayılmışsa 2, fazlası değil). API değerini `curl localhost:8787/v1/me/chain` ile karşılaştır
     (oturum çerezini yazdırma, sadece sayıyı yaz).
   * Reduce Motion açıkken: animasyon yok, sayı doğrudan API değeri.
4. **Diller (kontrol 8, hata 4, 7, 8, 10):** de, fr, pt-BR, tr, es (ve en):
   * Sayılar: "1.000" (tr, de, es, pt), "1 000" (fr, ince boşluk), "1,000" (en). Profil kartı alt yazısı, davet
     sayfası, Yarış başlığı.
   * Zincir çizimi alt yazının ("noch 97 bis 100", "encore 97 jusqu'à 100") üstüne binmez.
   * Profil sekmeleri (Tahminler, Kayıtlı, Takip, Hediyeler; es "Pronósticos"), akış sekmeleri (fr "Sélection",
     pt "Seleção"), Keşfet düğmesi (fr "Tops et catégories"): kelime ortadan bölünmez, kesilmez.
   * Türkçe Profil kartı: zincir yoksa "ZİNCİR YARIŞI" (noktalı İ).
5. **Hızlı tekrar (kontrol 3 ve 7 için, hata 3 ve 7):** iOS ve Android'de büyük başlıklarda harf üstü işaretler tam:
   "HENÜZ ZİNCİR YOK", "AÚN NO HAY CADENA", "PAS ENCORE DE CHAÎNE", "FÜNF PLÄTZE. MEHR NICHT.", "HEPSİ BU".
   Bir zinciri olmayan kaşifle Türkçe, İspanyolca, Fransızca birer ekran görüntüsü yeter.
6. **Zincir yarışı tanıtım penceresi (yeni, 1.1.0):** kodu `feat/zincir-duyuru` dalından al (CEO birleştirdiyse `test/zincir-renk-b`), yerel API'yi `--var CHAINS_ON:1 --var CHAIN_INTRO_ON:1` ile başlat.
   * Uygulamayı silip yeniden kur, aç: ilk açılışta **bir kez** lacivert pencere çıkar: zincir çizimi, "ZİNCİR YARIŞI
     BAŞLADI" (dile göre), tek cümle, "ZİNCİRİNİ BAŞLAT" düğmesi ve altında "Sonra".
   * "Sonra"ya bas: kapanır. Uygulamayı tamamen kapatıp aç: **bir daha çıkmaz.**
   * Yeniden kur, pencere açıkken Android'de geri tuşuna bas: kapanır, bir daha açılmaz.
   * Yeniden kur, "Zincirini başlat"a bas: zincir ekranı açılır (oturum yoksa zincir ekranı giriş ister).
   * Davetle açılış: uygulamayı yeniden kur, ilk açılışı `promovote://z/<kod>` ile yap (kodu Koltuklar ekranından al,
     başka bir kaşifin daveti olsun): pencerede düğme **"KOLTUĞUNU AL"** yazar ve davete götürür.
   * Yerel API'yi `CHAIN_INTRO_ON` olmadan yeniden başlat ve uygulamayı yeniden kur: pencere **çıkmaz** (yarış açık olsa da).
   * VoiceOver ve TalkBack: pencere açılınca odak başlıkta; "Sonra" ve ana düğme okunur; düğmeler en az 44 pt.
   * Reduce Motion açıkken pencere kayarak değil, doğrudan görünür.
   * 6 dilde ekran görüntüsü (iPhone SE ve Pro Max): kelime ortadan bölünmez, yazı kesilmez.
7. **Akış şeridi ve Profil notu (yeni):** zinciri olmayan kaşifle akışın üstünde küçük şerit "The chain race is on..."
   çıkar, X ile kapanır; uygulamayı yeniden açınca aynı hafta **tekrar çıkmaz** (üretici hesabında hiç çıkmaz).
   Zinciri olan kaşifte: dalından biri sayılınca (yerelde 3 tahmin ve saatlik iş) Profil'deki zincir kartının altında
   sarı tek satır not çıkar ("Dalındaki bir arkadaşın artık sayılıyor."); zincir ekranını açıp dönünce not kaybolur.
8. **Yarış haberleri bildirimi, izin akışı (yeni):** yerel API'yi ek olarak `--var CHAIN_PUSH_ON:1` ile başlat,
   yerel D1'e `services/api/migrations/0042_push_tokens.sql` göçünü uygula (sadece yerel, `--local`).
   * Kaşif hesabıyla Profil > Ayarlar: "Race news: off" (dile göre "Yarış haberleri: kapalı") görünür, **başta kapalı**.
     Üretici hesabında bu satır **hiç yok**.
   * Satıra dokun: önce açıklama kartı çıkar (ne gelir, haftada en fazla bir, nasıl kapanır), **telefonun izin sorusu
     henüz yok**. "Şimdi değil": kart kapanır, izin sorulmaz, anahtar kapalı kalır.
   * Tekrar dokun, "Yarış haberlerini aç": şimdi telefonun izin sorusu gelir (Android 13 üstü ve iOS). İzin ver: satır
     "açık" olur; yerel D1'de `select count(*) from push_tokens` 1 (token değerini rapora yazma, sadece sayıyı).
   * İzin verme durumunu da dene (uygulamayı silip kur): "Bildirimler kapalı..." uyarısı, satır kapalı kalır, D1'de satır yok.
   * Kapat: satır "kapalı" olur ve D1'de satır **silinir** (sayı 0). Çıkış yap: yine 0.
   * Ayarlar'dan izni geri al, uygulamayı aç: D1'deki satır silinir.
   * Bildirime dokununca zincir ekranı açılır: iOS simülatörde `race.apns` adlı bir dosya yaz:
     `{"Simulator Target Bundle":"com.miapera.promovote","aps":{"alert":{"title":"Your chain grew","body":"A friend you invited now counts in the race."}},"body":{"url":"/chain"}}`
     (Expo, bildirim verisini `body` alanından okur), sonra `xcrun simctl push booted race.apns`. Bildirime dokun: zincir
     ekranı açılmalı. Uygulama kapalıyken de dene.
   * **Bu ortamda doğrulanamayanlar (raporda "doğrulanamadı" yaz, hata sayma):** iOS simülatörü gerçek APNs'ten bildirim
     almaz (sadece `simctl push` ile taklit) ve Expo push token alamayabilir; Android emülatörü token için Google Play
     servisli bir sistem görüntüsü ve Firebase dosyası ister (yerel derlemede `google-services.json` yoksa Android'de
     anahtar gizlidir, bu doğru davranış). Uçtan uca gönderim (API > Expo > APNs/FCM > telefon), sessiz saatler ve haftada
     bir sınırı sadece API testleriyle doğrulanır (`node --test services/api/test/push.test.mjs`); bunu çalıştır ve sonucunu yaz.
9. **Mağaza ekran görüntüleri (yalnız 1 ile 8 geçerse):** iPhone 6.9 inç simülatör (iPhone Pro Max), 6 dil, bu sırayla:
   Akış, Düello, Keşfet, bir üretici sayfası, Zincir, Yarış. Sadece uygulama ekranı, cihaz çerçevesi yok.
   `store/assets/1.1.0/<lang>/` klasörüne koy. Android için de aynı altı ekran, Pixel emülatöründen,
   `store/assets/1.1.0/android/<lang>/`.

## 4. Rapor
`docs/review/2026-12-mac-test-zincir-2/REPORT.md`, Türkçe, sade, tire yok: en üstte sonuç satırı (GEÇTİ / GEÇMEDİ),
test edilen commit, yukarıdaki kontrollerin tablosu, ekran görüntüleri aynı klasörde. Commit ve push
`test/zincir-renk-b` dalına (build işareti yok). Sonunda yerel API'yi durdur (`kill %1`).
