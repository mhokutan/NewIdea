# PromoVote | Önce tahmin, sonra zincir

14 Aralık 2026 • NewIdea • deploy/yayin-1.1.0 • 22a76ae

[Genel görünüm](GENEL.png) · [Boyutlar ve dosyalar](LISTE.csv) · [Altı dilde web metinleri](WEB-METINLERI.csv)

## Paketi kullanma

ekranlar/ altında 42 yeni ekran ve 42 yan yana karşılaştırma bulunur. Örneğin [ana sayfa](ekranlar/ana-tr-1440.png), [telefon](ekranlar/ana-tr-390.png), [zincir](ekranlar/zincir-tr-1440.png) ve [tahmin karşılaştırması](ekranlar/tahmin-390-yan-yana.png). Karşılaştırma adının sonuna -yan-yana eklenir. Web tasarımları tam sayfa, 390 ve 1440 px genişliğinde. Mobil uygulama önerileri Türkçe, 320 × 568, 390 × 844 ve 430 × 932 px.

Kaynaklar docs/RENKLER.md, apps/mobile/src/lib/theme.ts, web/landing/public içindeki index.html, zincir.html, zincir.js ve race-i18n.js. PV numaraları 14 Aralık arayüz analizine gider. Sol web panelleri depo sayfalarının yerel tarayıcı çıktısıdır. Dış istekler kapalı, oturum kapalı ziyaretçi görünümü. Ana sayfa İngilizce açıldığı için altı dilde aynı İngilizce kaynak kullanıldı. Zincir için her dilin kendi kaydı var. Canlı sürümle birebir eşleşme doğrulanmadı.

## Görsel dil

Arka plan #0B1B3A, bölüm #132A55, ikincil eylem #1A3566, ayraç #284777. Birincil yazı #FFFFFF, açıklama #DCE3EF, yardımcı yazı #B6C2D9. #FFD60A tahmin, ilerleme, seçili ekip ve marka vurgusu. Sarı zeminde yazı #0B1B3A. Hata #FF8A80 ve açıklama. Renk tek başına durum taşımaz. Cihazın mevcut tema tercihini koruyun. Bu paket önerilen lacivert görünümü gösterir.

Tek yazı ailesi önerisi mevcut Instrument Sans, 400/600/700. PNG örneklerinde Segoe UI kullanıldı. Uygulamada başlık 32/36, 320 genişlikte 26/29. Gövde 15/21, küçük ekranda 14/19. Alt gezinme 13/18. Sayaç 84/88, küçükte 54/57. Yatay kenar %5, blok içi 18, küçükte 12. Kart köşesi 18, video 21, düğme 13. Düğme yüksekliği 50, dar ekranda 46. En küçük hedef 44 × 44. Altta 76 px, kısa ekranda 61 px ve güvenli alan ayırın. Yazı büyüyünce içeriği kaydırın. Alt çubuk opak kalsın.

## Web

- **ana**. Mevcut akışta bir üreticinin videosu ürünün ne işe yaradığını gölgeliyor. Öneride başlık, yedi günlük sonuç süresi, iki seçim ve çalışan ilk video aynı alanda. Tahmin yap düğmesi ilk videodaki seçimlere odaklanır. Video izlemek için önce davet gösterilmez. Aşağıdaki üç adımı ilk kullanımdan sonra kısaltın. Mevcut Keşfet, Düello, üretici ve yasal bağlantılarını erişilebilir menüde tutun.
- **zincir**. Eski telefon sütununu masaüstünde iki bölüme ayırın. Solda katılım yolu, sağda tek sezon hedefi ve yeni zincir çizimi. Beş davet üst sınırdır. Hedefi ve sezon metnini güncel yarış verisiyle eşleştirin. Uygulamada aç işlemi kurulum yoksa ilgili mağaza seçimine gider. Yarış kuralları seçili dilde açılır. Yarış kapalıysa açıkmış gibi çağrı gösterilmez.
- 1440 px tuvalde başlık çubuğu 88, içerik kenarı %8, kolon oranı 1,2 / 1 ve ara 60. Başlık en çok 77/79, uzun satırda 50 px düzeyine iner. Gövde 22/34, azami 520 px. Poster 396 px. Telefon başlığı 68, kenar 20, ana yazı 32 ile 43, açıklama 16/23. Telefon tek sütun. Ara genişliklerde iki kolon sığmadığında alta akıtın. Metni kırpmayın.
- tr, en, de, fr, es, pt. WEB-METINLERI.csv içindeki metinler tasarım önerisidir. Ana dil kontrolü doğrulanmadı. Yüzde, saat ve binlik ayırıcı yerel biçimde gösterilir.

## Uygulama

| Dosya kökü | Tasarım ve davranış |
|---|---|
| akis | PV-1/5. Video üzerindeki katmanları süre ve içerik bilgisine indir. İki tahmin düğmesi video altında sabit sırada. İlk açılışta davet yok. Düello üstte, kayıt ve paylaşım video işlemleri menüsünde korunur. |
| tahmin | PV-3. Başarılı kayıtta seçim, gerçek açıklanma tarihi ve sonraki video görünür. Topluluk oranı yalnız yeterli anonim veri ve ürün onayı varsa gösterilir. Oran yoksa tüm satırı kaldır. Kayıt başarısızsa onay göstermeden tekrar deneme sun. |
| drop | PV-9/16. Seçki tamamlanınca yapılan tahmin sayısı, sonraki seçki ve ilk sonuç tarihi gösterilir. Eksik tahminde gerçek sayıyı kullan. Yeni içerik zamanı bilinmiyorsa saat verme. Ağ hatası bu ekranı açmaz. Davet isteğe bağlı ve tek yerde, en erken üçüncü tahminden sonra. |
| zincirim | PV-2/10/11. Aktif halka sayısı ve sezon hedefi bir arada. Rozet ayrı bir alt cümle. Davetler ekranında beş yerin durumunu göster. Misafir doğrudan girişe, oturum açınca aynı adıma döner. |
| yaris | PV-12. Halkaları lidere göre ölçekle. Kullanıcının satırı sarı ve Sen etiketi taşır. Sayılar eşitse sunucunun sırasını koru. Boş listede hayali rakip gösterme. |
| kesfet | PV-18/23. Başlık ve kategori resmin dışında opak zeminde. Arama, iki sütun, alt çubuk ve metin kontrastı akışla tutarlı. |

Ana gezinme önerisi Akış, Keşfet, Zincir ve Profil. Düello üst bağlantıya taşındı. Zincir içinde Zincirim, Davetler, Yarış. Dal ve Tırmanış ayrıntıları Zincirim içinden açılır. Bu bilgi mimarisi ürün önerisidir. Gerçek işlevler değiştirilmedi.

## Kanıt ve sınırlar

Sol uygulama görselleri sırasıyla store/assets/1.1.0/tr/01-akis.png, docs/review/screens-r2 içinden 13-call-ticket, 05-drop-end-card, docs/zincir-onizleme/app içinden 390-ok-chain ve 390-ok-race, screens-r2 içinden 07-explore. Zincir kaydında yalnız üst bölüm kullanıldı. Önizleme ve eski arşivler güncel cihaz çekimi olarak doğrulanmadı.

gorseller/akis.webp yeni, markasız örnek video kapağıdır. zincir.png yeni saydam çizimdir. kesfet dosyaları depodaki mevcut gece rotası, şehir ve nefes posterlerinden kırpılmıştır. Kartlar örnek içeriktir. Tarihler, oranlar, sayılar ve takım sıralaması örnektir. Saat ve veri erişimi doğrulanmadı. Bu paket tasarım içindir. Uygulama kodu, site ve mağazalar değiştirilmedi.
