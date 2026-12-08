# Mobil ürün tasarımcısı: 1.1.0 incelemesi (2026-12-08)

İki uzman: A görsel tasarım ve özgünlük, B kullanılabilirlik ve erişilebilirlik.
Okunan: brief, `ZINCIR-YARISI-TASARIM.md`, `RENKLER.md`, `theme.ts` (test/zincir-renk-b), `chain.tsx`, `ui/chain/`, `i18n.ts`, ekranlar `docs/zincir-onizleme/app/`, `design/brand/b/store-1`. Not: brief'teki `design/brand/b/ana-akis/`, `site/`, `magaza/` klasörleri diskte yok.

## A: Görsel tasarım

* Güçlü: dev sayı, kıvrılan zincir, bilet koltuklar, şerit yarış ve dal ağacı tek bir dil. Lacivert zemin, sarı sadece "sen" ve 1. sırada; kurala uyuyor. Kontrast tablosu ölçülmüş ve geçiyor.
* Sorun: zincir ekranları Big Shoulders ve Instrument Sans kullanıyor, uygulamanın geri kalanı Geist. Yön 1 kararı bunu kabul ediyor ama iki ayrı ürün gibi duruyor.
* Sorun: SVG içindeki yazılar ("you", dal ağacındaki isimler) web ekranlarında serif yedek fontla çıkıyor. Telefonda da kontrol edilmeli.
* Sorun: mağaza görseli "ONE MILLION" diyor, sezon hedefi 1.000. Ayrıca "you" yazısı bir halkanın üstüne biniyor.

## B: Kullanılabilirlik

* Türkçe büyük harf hatası: `toUpperCase()` "Zincir" sözcüğünü "ZINCIR" yapar, doğrusu "ZİNCİR". Sekmelerde, isimlerde ve düğmelerde var.
* "Race rules" bağlantısı 12 px, hitSlop 8 ile yaklaşık 32 pt yüksek; 44 altında.
* Koltuk biletinde alt satır tek satıra kesiliyor ("the seat comes back..."). Almancada ve Fransızcada anlam kayboluyor; 320 genişlikte "Live, called to..." da kesik.
* Yarış ekranında dikey "to 1,000" yazısı 320 genişlikte "to..." olarak kesiliyor.
* Sayı biçimi: TR, DE, FR metinlerinde "1,000" yazıyor; "1.000" ve "1 000" olmalı.
* 12 ile 13 px ikinci yazılar çok; sabit yükseklikler (düğme 54, hero 420) büyük yazı ayarında taşabilir, `maxFontSizeMultiplier` yok.
* İyi: sekme 52 pt, düğme 54 pt, paylaş 44 pt, ekran okuyucu etiketleri var, sönen halka bilgisi şekille de veriliyor.

## Puanlar

| Ölçüt | Puan | Kanıt |
|---|---|---|
| Elde tutma | 8 | 5 koltuk, 48 saat bilet ve "canlı" kuralı her gün dönme sebebi veriyor. |
| Oturum süresi | 8 | Beş sekme ve dal ağacında dokunma keşfi oturumu uzatıyor, ama asıl süre tahmin akışında. |
| Özgünlük | 9 | Skor tabelası ve bilet dili rakip uygulamalarda yok. |
| Marka ve görünüm güvenliği | 8 | Zincir ve lacivert sarı genel öğeler; kopya bir marka yok. |
| Kendi alanım (UX ve erişilebilirlik) | 7 | Türkçe büyük harf hatası, 44 altı bağlantı ve kesilen kural metinleri. |

## 8'e çıkarmak için en küçük değişiklikler (sırayla)

1. `apps/mobile/src/app/chain.tsx` ve `ui/chain/ChainViews.tsx`: her `toUpperCase()` yerine `toLocaleUpperCase(dil)` kullan.
2. `chain.tsx` `rules` stili: `minHeight: 44`, `justifyContent: 'center'`, `hitSlop` 14.
3. `ChainViews.tsx` `tkSub` ve bilet alt satırı: `numberOfLines={2}`.
4. `ChainViews.tsx` `finishText`: 320 genişlikte sadece sayıyı göster veya `width` değerini büyüt.
5. `i18n.ts`: sayıları `fmt` ile dile göre yaz ("1.000", "1 000").
6. `ChainArt.tsx`: SVG `fontWeight` kaldır, fontu telefonda doğrula; mağaza görselinde "one million" yerine sezon hedefi veya "efsane hedef" yazısı.

## Yeniden puan (2026-12-08 akşam)

106e959 kontrol edildi:
* Yapıldı: tüm `toUpperCase()` yerine `toLocaleUpperCase(lang)` (ZİNCİR doğru). "Yarış kuralları" 44 pt kutu. Bilet alt satırları 2 satır. `fmt` dile göre sayı yazıyor. Mağaza görseli artık "1,000". Erken sezonda yarış katılanları gösteriyor, Drop sonu kartında zincir satırı var.
* Eksik kaldı: i18n metinlerinde sabit "1,000" (TR "1,000'E İLK ULAŞAN", DE, FR, ES, PT) şerit sayısı "1.000" iken başlıkta virgül. `finishText` 320 genişlikte hâlâ kesilebilir. SVG `fontWeight` duruyor.

| Ölçüt | Puan | Kanıt |
|---|---|---|
| Elde tutma | 8 | Drop sonu zincir satırı her gün dönme sebebini akışa bağlıyor. |
| Oturum süresi | 8 | Erken sezonda boş yarış yerine katılan sayıları ve üretici bağlantısı keşfi uzatıyor. |
| Özgünlük | 9 | Skor tabelası ve bilet dili değişmedi, hâlâ benzersiz. |
| Marka ve görünüm güvenliği | 8 | Genel öğeler, kopya marka yok; mağaza metni artık doğru hedefi söylüyor. |
| Kendi alanım (UX ve erişilebilirlik) | 8 | Üç ana sorun (büyük harf, 44 altı bağlantı, kesilen bilet metni) çözüldü. |

Sonuç: geçti. Sonraki küçük iş: i18n içindeki "1,000" yerine `{m}` koyup `fmt` ile doldurmak.
