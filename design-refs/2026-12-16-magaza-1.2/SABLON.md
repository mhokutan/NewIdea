# PromoVote 1.2.0 · Mağaza şablonu

Kaynak feat/ui-1.2-codex, 6cfb3ea. İlk teslim [İngilizce iOS](cerceveli/ios/en/) altında altı görsel. Ham çekimler store/assets/1.2.0/ altında. Paket belgesinde görsel başlıkları yoktu. Başlıklar ekranların işlevlerine göre yazıldı. İki satırı ayıran | işareti başlığa basılmaz.

Tek düzen, #0B1B3A zemin, #132A55 ve #284777 yansıma, beyaz ve #FFD60A başlık. Instrument Sans 700 Latin ve Latin Extended. Başlık satırları iki kenardan en az %7,5 içeride. Betik yazı tiplerinin yüklenmesini ve satır sınırlarını kontrol eder. iOS 1320 × 2868, Android 1152 × 2048 (9:16). Başlık en çok 164 ve 116 px. Ham ekran tek parça ölçeklenir, çerçevede yalnız köşelere maske uygulanır. Arayüz içeriği yeniden çizilmez. Android es/05-zincirim.png yeniden çekilene kadar kapsam dışında.

## Yeniden üretim

Node.js 24, sharp, playwright ve Chromium kullanılır. Betiğin olduğu klasörde bağımlılıkları erişilebilir tutun. Sistem Chrome'u için CHROME_PATH ortam değişkenine çalıştırılabilir dosyanın yolunu verin. Kaynak klasörü feat/ui-1.2-codex sürümünün depo köküdür. Hem store/assets/1.2.0 hem web/landing/public/fonts/zincir bu klasörde bulunmalı.

```sh
node cerceve.cjs /path/to/source en
node cerceve.cjs /path/to/source rest
node cerceve.cjs /path/to/source all
```

en yalnız ilk altıyı, rest diğer 65 dosyayı, all tüm 71 dosyayı üretir. Çıktı betiğin yanında cerceveli/{ios,android}/{dil}/ altında orijinal dosya adıyla yazılır. Aynı küme tekrar çalıştırılırsa kendi çıktılarını yeniler. Yükleme veya derleme adımı yok.

## Teslim kontrolü

[iOS · 36 kare](IOS.png) ve [Android · 35 kare](ANDROID.png). Satırlar en, tr, es, de, fr, pt. Sütunlar akış, tahmin, seçki sonu, keşfet, zincir ve yarış. Android ön izlemesinde üçüncü satırın beşinci hücresi yeni çekim için boş. Bu hücreye ait mağaza dosyası üretilmedi.

71 PNG’nin piksel ölçüsü ve opaklığı denetlendi. Başlıklar betikteki sınırlar içinde. Bazı ham çekimlerde, özellikle Almanca 01 ve 02'de, videonun kendi metni İngilizce. Bu içerik korundu. Mağaza kabulü doğrulanmadı.

## Güncelleme 2026-12-16 (promovote-dev)
* Betik yeni ham 05'lerle (96e98e2, 13 üyeli zincir) yeniden çalıştırıldı; 70 dosya. Android es 05 R6 yeniden çekiminden sonra eklenecek.
* Başlıklar ana dil gözüyle düzeltildi: mağaza metni kuralı gereği "discover / keşfet / descubre / entdecke / découvre / descubra" kullanılmıyor (store/route-a-metadata.md), 04 artık "takip et" anlamında. Uygulamanın kendi terimleri: en "call", fr "prédiction" ve "liens", de/fr/pt/es "Drop".
* `SHARP_PATH` ortam değişkeni sharp modülünün yolunu verebilir.
* Açık: de 01 ve 02 ham çekimlerinde videonun İngilizce "Now Available" karesi var; Mac'te metinsiz bir tanıtım karesiyle yeniden çekilecek.
