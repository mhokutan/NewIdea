# PromoVote renk sistemi B (lacivert ve beyaz)

## SAHİBE TEK SORU: yeni görünüm canlı promovote.com'a ne zaman çıksın? (2026-12-08)

**Önce dürüst durum:** promovote.com bugün değişmedi, çünkü hiçbir şey dağıtılmadı (dağıtım sizin evet'inizle olur). Ayrıca sitenin yeni görünümü henüz tamam değil: hazır olanlar simge B (favicon, paylaşım görseli `og.png`, admin simgeleri; dal `feat/renk-b`) ve zincir yarışı sayfaları (dal `feat/zincir`). Ana sayfa, akış, Explore, Duel ve creator sayfalarının lacivert ve beyaza geçişi (`styles.css`, `feed.css`, `explore.css`, `profile.css`, `duel.css`, `build.py` ve ürettiği sayfalar) yaklaşık 1,5 iş günü, `feat/renk-b` dalında sıradaki işlerimden biri.

**Seçenekler:**
* **(a) Site şimdi (hazır olunca), uygulama sonra.** Site lacivert ve beyaz olur, uygulama mağazada bir sonraki build'e kadar eski renkte (siyah ve sarı) ve eski simgede kalır. Kısa süre iki görünüm yan yana durur; reklam ve paylaşım görselleri yeni, indirilen uygulama eski görünür.
* **(b) Site ve uygulamanın yeni build'i aynı gün.** Kullanıcı her yerde aynı görünümü görür. Bekleme: build ve mağaza onayı (Apple genelde 1 ile 2 gün).

**Önerim: (b).** Gerekçe: tutarsızlık yok, simge B ile mağaza görselleri aynı gün değişir, ve dağıtım tek seferde test edilir. Site bu arada hazır bekler.

**Dağıtım tam olarak neyi değiştirir (promovote-landing Worker):**
* Değişen: ana sayfa, akış, Explore, Duel, creator sayfaları (`/@handle`), gizlilik ve şartlar sayfalarının renkleri ve logo; favicon, paylaşım görseli, admin simgeleri. İçerik, metin, bağlantılar ve bekleme listesi formu değişmez.
* Zincir sayfaları (`/zincir`, `/z/<kod>`, `/zincir-kurallar`) **görünmez**: Worker'da `CHAINS_ON` değişkeni "1" olmadıkça 404 döner (test: `web/landing/tests/zincir.test.mjs`). Yarış 1.0.3 yayınından sonraki ilk Pazartesi açılır, o gün ayrı bir evet ile anahtar açılır.
* Admin sayfaları (ofis, istatistikler) değişmez.
* **Geri alma:** dağıtımdan önce o anki canlı sürüm numarası yazılır; sorun olursa `npx wrangler rollback <sürüm>` ile bir dakika içinde eski sürüme dönülür. Dağıtım her zaman o anki canlı sürümün üstüne, başka oturumların işi birleştirilerek yapılır (CLAUDE.md kuralı).
* **Ziyaret sayacı:** sayaç her HTML sayfaya Worker tarafından eklenir (`withCounter`); bu değişiklik ona dokunmuyor ve test bunu kontrol ediyor. 5 Aralık'taki "kayıt durdu" incelemesinde kodda hata bulunmamıştı (`docs/visitors-counters-2026-12-07.md`). Yine de dağıtımdan sonra 10 dakika içinde kendi ziyaretimizi değil, sayacın `/api/v` isteğini kontrol edip size yazarım; kayıt gelmezse hemen geri alırım.

Karar: sahip, 2026-12-08, seçenek "b". Lacivert ve beyaz ana renk. Sarı sadece vurgu: kazanma, kademe, 1. sıra, kurucu rozeti, logo ve "sen" işareti (zincirde kendi halkan, dalda kendi düğümün; sahip Yön 1'i seçince eklendi, 2026-12-08).
Durum: zincir yarışı ekranları B ve tasarım Yön 1 "Skor Tabelası" ile yazıldı (`web/landing/public/zincir.html`, `zincir.js`, davet sayfası `z.html`). Uygulama ve sitenin geri kalanı henüz eski renkte (siyah, beyaz, sarı). Geçiş ayrı dalda hazırlanır, canlıya ve mağazaya sahibin aynı gün "evet"i ile çıkar.

## 1. Renkler (token)

| Token | Açık tema | Koyu tema | Ne için |
|---|---|---|---|
| page | #0B1B3A | #0B1B3A | Sayfa zemini (lacivert, iki temada da) |
| surface | #FFFFFF | #132A55 | Kart |
| surface2 | #F4F6FA | #1A3566 | İç kutu, istatistik |
| line | #DDE3EE | #284777 | Çizgi, kenar |
| text | #0B1B3A | #FFFFFF | Ana yazı |
| muted | #51607A | #B6C2D9 | İkinci yazı |
| onpage | #FFFFFF | #FFFFFF | Lacivert zemin üstü yazı |
| onpage-muted | #B6C2D9 | #B6C2D9 | Lacivert zemin üstü ikinci yazı |
| primary | #1D3B7A | #FFFFFF | Ana düğme, ilerleme çubuğu |
| onprimary | #FFFFFF | #0B1B3A | Ana düğme yazısı |
| accent | #FFD60A | #FFD60A | Sadece vurgu (kazanma, kademe, rozet, logo, odak halkası) |
| onaccent | #0B1B3A | #0B1B3A | Sarı üstü yazı |
| ok / okbg | #15803D / #DCFCE7 | #4ADE80 / yeşil %14 | Başarı, "Live" |
| warn / warnbg | #8A5300 / #FEF3C7 | #FBBF24 / sarı %14 | Bekleyen |
| err | #B42318 | #FF8A80 | Hata |
| soft | #E6ECF7 | #1A3566 | Seçili satır, boş çubuk |
| dim | #3A527F | #3A527F | Sadece lacivert zemin üstünde çizim: sönen halka ve bağ, boş koltuk halkası. Bilerek soluk (2,2:1), yazı için kullanılmaz; bilgi ayrıca şekille verilir |

## 2. Kurallar

1. Sarı asla beyaz üstünde yazı olmaz (1,4:1, geçmez). Sarı ya dolgu olur (üstünde lacivert yazı), ya lacivert zemin üstünde yazı olur.
2. Sarı ekran başına az olur: kazanma anı (imza anındaki halka dalgası), ulaşılan kademe, 1. sıra, kurucu rozeti, logo, "sen" işareti (kendi halkanın çerçevesi, "you" yazısı ve dal ağacında kendi kökün; sadece lacivert zemin üstünde), alt çubukta seçili sekmenin oku, davet biletindeki kalan saat. Genel düğmeler lacivert (açık) veya beyaz (koyu).
3. Yazı için en az 4,5:1. Aşağıdaki tüm çiftler ölçüldü ve geçiyor.
4. Video üstündeki ekranlar (akış, oynatıcı) koyu kalır, yazı beyaz, arkada gölge.
5. Mor ve neon yok. Gradyan yok (hikaye halkası düz sarı kalır).

## 3. Ölçülen kontrast (WCAG göreli parlaklık formülü)

| Tema | Çift | Oran |
|---|---|---|
| Açık | text #0B1B3A / surface #FFFFFF | 17,0:1 |
| Açık | muted #51607A / surface #FFFFFF | 6,4:1 |
| Açık | muted #51607A / surface2 #F4F6FA | 5,9:1 |
| Açık | beyaz / primary #1D3B7A (düğme) | 10,7:1 |
| Açık | ok #15803D / okbg #DCFCE7 | 4,6:1 |
| Açık | warn #8A5300 / warnbg #FEF3C7 | 5,7:1 |
| Açık | err #B42318 / beyaz | 6,6:1 |
| İkisi | lacivert #0B1B3A / sarı #FFD60A | 12,1:1 |
| İkisi | beyaz / page #0B1B3A | 17,0:1 |
| İkisi | onpage-muted #B6C2D9 / page | 9,5:1 |
| İkisi | sarı #FFD60A / page | 12,1:1 |
| Koyu | beyaz / surface #132A55 | 14,1:1 |
| Koyu | muted #B6C2D9 / surface #132A55 | 7,9:1 |
| Koyu | muted #B6C2D9 / surface2 #1A3566 | 6,7:1 |
| Koyu | lacivert / primary beyaz (düğme) | 17,0:1 |
| Koyu | ok #4ADE80 / surface | 8,1:1 |
| Koyu | warn #FBBF24 / surface | 8,4:1 |
| Koyu | err #FF8A80 / surface | 6,2:1 |
| YASAK | sarı #FFD60A / beyaz | 1,4:1 |

## 4. Telefon boyu ekranlar (zincir yarışı, Yön 1, örnek veri)

390x844, açık tema (koltuk sayfası beyaz):

| Zincir | Koltuklar | Dal | Yarış | Kademeler |
|---|---|---|---|---|
| ![](zincir-onizleme/y1-390-light-chain.png) | ![](zincir-onizleme/y1-390-light-seats.png) | ![](zincir-onizleme/y1-390-light-branch.png) | ![](zincir-onizleme/y1-390-light-race.png) | ![](zincir-onizleme/y1-390-light-climb.png) |

390x844, koyu tema:

| Zincir | Koltuklar | Dal | Yarış | Kademeler |
|---|---|---|---|---|
| ![](zincir-onizleme/y1-390-dark-chain.png) | ![](zincir-onizleme/y1-390-dark-seats.png) | ![](zincir-onizleme/y1-390-dark-branch.png) | ![](zincir-onizleme/y1-390-dark-race.png) | ![](zincir-onizleme/y1-390-dark-climb.png) |

320x568 (küçük telefon): `zincir-onizleme/y1-320-light-*.png`. İmza anının sonu: `y1-imza-sonu.png`. Durumlar: `y1-durum-signin.png`, `y1-durum-none.png`, `y1-durum-error.png`, kısa zincir `y1-kucuk-zincir.png`. Davet sayfası: `z-open.png`, `z-gone.png`, `z-missing.png`.

Yazı tipleri: Big Shoulders Display (başlık ve sayılar) ve Instrument Sans (gövde), ikisi de SIL Open Font License 1.1, `web/landing/public/fonts/zincir/` içinde lisans dosyalarıyla.

## 5. Simge: B seçildi (sahip 2026-12-08, "logo b olsun")

Bütün boyutlar, Android katmanları, bildirim simgesi, açılış ekranı, site favicon ve paylaşım görseli `feat/renk-b` dalında; liste `design/brand/b/SIMGE-B.md`. Mağazada değişmesi bir sonraki build ile. A ve C aşağıda kayıt için duruyor, kullanılmaz.

### Önceki öneriler

* Öneri A: `design/brand/b/icon-a.svg` ve `icon-a-1024.png`. Lacivert kare, üstte beyaz, altta sarı ok. Bugünkü logonun aynısı, sadece zemin lacivert. Önerim bu: küçük boyda en net okunan.
* Öneri C (Yön 1 dili): `design/brand/b/icon-c.svg` ve `icon-c-1024.png`. Lacivert kare, beyaz bir zincir halkası, içinde beyaz ve sarı çift ok. Zincir yarışıyla bağı en güçlü olan; ama halka marka ile kalıcı bağ kurar, yarış bir sezon özelliğiyse bu bağ fazla olabilir.
* Öneri B: `design/brand/b/icon-b.svg` ve `icon-b-1024.png`. Beyaz zemin, lacivert daire, üstte sarı ok. Ana ekranda daha açık durur, ama küçük boyda ok küçülür.
* Mağaza ekran görüntüsü taslağı: `design/brand/b/store-1-1290x2796.png` (iPhone 6,9 inç boyu, kaynak `store-1.html`). Başlık "Which chain reaches one million first?" (Yön 1 yazı tipi), altında Yön 1 zincir ekranı.
* Mağazada simge veya görsel değiştirmek sahibin ayrı kararı. Android uyarlanabilir simge (ön ve arka katman) seçimden sonra yapılır.

## 6. Geçiş listesi (dokunulacak yerler ve iş günü)

| Yer | Dosyalar | İş günü |
|---|---|---|
| Uygulama renkleri | `apps/mobile/src/lib/theme.ts` (LIGHT ve DARK paletler, 24 renk satırı). Taslak hazır: dal `feat/renk-b` | 0,5 |
| Uygulama ekran kontrolü | sarının vurgu dışında kaldığı yerler (genel düğmeler, seçili sekme, çağrı çubuğu), 6 dil, açık ve koyu; Mac mini simülatörde ekran görüntüleri | 1,5 |
| Uygulama simgesi ve açılış ekranı | `apps/mobile/assets/images` (icon, android-icon ön/arka/tek renk, splash, favicon), `app.json` splash rengi | 0,5 |
| Site ortak stil | `web/landing/public/styles.css`, `feed.css`, `explore.css`, `profile.css`, `duel.css` | 1 |
| Site sayfa üreticisi | `web/landing/build.py` (gömülü renkler, meta theme-color) ve üretilen 10 HTML sayfa | 0,5 |
| Admin ve ofis | `web/landing/public/admin-office.js` ve admin sayfa stilleri (isteğe bağlı, sadece sahip görür) | 0,5 |
| Sosyal görseller ve videolar | `videos/promovote-x-launch`, `promovote-x-duel`, `promovote-x-nov`, haftalık şablon `videos/promovote-weekly`; og:image görselleri | 1 |
| Mağaza görselleri | `store/assets` ekran görüntüleri (6 dil), özellik grafiği (Google Play) | 1,5 |
| E-posta şablonları | `services/api/src/auth.js` (kod e-postası; şu an gönderim kapalı) | 0,25 |
| Kurallar | `CLAUDE.md` marka kuralı (siyah, beyaz, sarı yerine B), `design/brand/` | 0,25 |
| Toplam | | yaklaşık 7,5 iş günü |

Sıra önerisi: 1) uygulama renkleri ve ekran kontrolü (bir sonraki build ile çıkar), 2) site, 3) simge ve mağaza görselleri (sahibin kararı), 4) videolar ve sosyal görseller (haftalık işle birlikte).
