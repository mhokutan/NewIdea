# Mac mini testi 2. tur: düzeltmelerin kanıtı (11 Aralık 2026)

Web derlemesi (Expo web, Chromium, 375x667, koyu), örnek verilerle (API cevapları tarayıcıda taklit edildi, gerçek
API'ye bir şey gitmedi). 6 dil. `<dil>-375-koyu.jpg` soldan sağa: Profil (zincir kartı "1 live link"), Zincir
ekranı bağlantıyla soğuk açılış (`/chain` doğrudan yüklendi), Koltuklar ("1 call to count"), başkasının daveti
("1 live link so far"), kendi davetin ("1 more hour"), Geri bildirim aşağı kaydırılmış, Profil internetsiz açılış.
`profil-kart-6-dil.jpg`: Profil kartı 6 dilde. `zincir-sekmeler-soguk-6-dil.jpg`: soğuk açılışta alt sekmeler.

| Hata | Durum | Kanıt |
|---|---|---|
| 1 TalkBack odağı başlıkta değil | düzeltildi, telefonda doğrulanmadı | `apps/mobile/tests/mac-test-2.test.mjs` (odak zamanlaması, başlık ilk odaklanan öğe, onShow sonrası); Mac mini 3. turda TalkBack ve VoiceOver ile bakılacak |
| 2 soğuk açılışta SEATS, BRANCH yanlış yazı tipi | düzeltildi | zincir yazı tipleri açılış ekranı kalkmadan yükleniyor; `zincir-sekmeler-soguk-6-dil.jpg` (beş sekme aynı yazı tipinde); test (fontGate, kök düzen) |
| 3 internetsiz açılışta misafir | düzeltildi | `*-375-koyu.jpg` son kare: "You are offline", hesap adı, "Try again", zincir kartı duruyor; test (decideMe) |
| 4 "1 live links" | düzeltildi, 6 dil | `profil-kart-6-dil.jpg` (live link, enlace activo, canlı halka, link ativo, aktives Glied, lien actif); test (CLDR çoğul kuralı, 8 sayılı metin) |
| 4 geri bildirim yazısı saatin altına giriyor | düzeltildi | `*-375-koyu.jpg` 6. kare: başlık çubuğu sabit, yazılar altında kesiliyor |

Not: web'de Android'deki yazı tipi hatası görünmez; burada kanıt, yazı tiplerinin ekran çizilmeden önce yüklenmesi.
Telefonda son söz Mac mini 3. turun.
