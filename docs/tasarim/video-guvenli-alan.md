# Dikey videoda güvenli alan (1080x1920)

Video ve mağaza ekipleri için. Ölçüler `feat/ui-modern` dalındaki yeni görünümden, 2026-12-22.

**Kural: önemli yazıyı ve kaynak satırlarını (harita, hava durumu, şehir verisi) en alttaki yüzde 20'ye, yani alttaki 384 piksele koymayın.** Orada uygulamanın başlığı, üretici adı ve butonları durur.

```
        1080
  +----------------+  0
  |  üst tamamen   |
  |  görünür       |     başlık burada olabilir
  |                |
  |                |  1200
  |            [ ] |     sağdaki 155 px: simgeler
  |            [ ] |     (yalnız üretici sayfasında)
  +- - - - - - - - +  1536
  |  yazı koyma    |     en alttaki 384 px
  +----------------+  1920
```

* **Akış:** video başlığın altında başlar ve denenen telefonlarda (360x640, 375x667, 390x844) tamamı görünür. Üst taraf açıktır. Simgeler videonun yanında durur.
* **Küçük telefon:** yazılarımız alttan yüzde 23'e (yaklaşık 450 px) kadar çıkabilir. Yer varsa 450 px boş bırakın.
* **Üretici sayfası:** büyük telefonda video tam genişliktedir. Alttan yüzde 15'i kesilir, üstüne yazılarımız gelir: toplam yaklaşık 540 px. Sağdaki 155 px'e de önemli yazı koymayın (simgeler). Akışta sağ taraf için bu gerekmez.
* **Kaynak satırı** okunmak zorundaysa 384 px sınırının üstüne koyun. Bugünkü Hauling Empire videosunda "Map data © OpenStreetMap" satırı en altta ve zor okunuyor.

## Yeni görünüm çıkana kadar (1.1.1 ve 1.2.0)

Bu sürümlerde akışın başlığı videonun üstüne de biner. **İki uç da güvenli değil.**

| Sürüm, telefon | Üstte kapanan | Piksel (1920 içinde) |
|---|---|---|
| 1.2.0, iPhone 390x844, ilk tanıtım | yüzde 15 | 290 |
| 1.2.0, iPhone 390x844, sonrakiler | yüzde 9 | 165 |
| 1.1.1, iPhone 390x844, ilk tanıtım | yüzde 13 | 250 |

* 1.2.0 tarayıcıda, iPhone ölçüsünde ölçüldü; 1.1.1 koddan hesaplandı. Gerçek telefonda ölçülmedi.
* Küçük Android'de (360x640) hesapla yüzde 27'ye kadar çıkar.
* Altta kapanan yer de daha büyük: 390x844'te yaklaşık yüzde 35 ile 40.
* O zamana kadar başlığı üstten en az 290 px aşağıya koyun.
