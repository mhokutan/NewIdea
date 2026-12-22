# Dikey videoda güvenli alan (1080x1920)

**Tek kural (CEO 2026-12-22): üstte 300 piksel, altta 450 piksel boş. Yanlara bulanık şerit gömme, video tam genişlik olsun.**
Başlık, önemli yazı ve kaynak satırları (harita, hava durumu, şehir verisi) bu iki alanın ARASINDA durur: yukarıdan 300 ile 1470 arası.

```
        1080
  +----------------+  0
  |  yazı koyma    |     üstteki 300 px
  +- - - - - - - - +  300
  |                |
  |  önemli yazı   |
  |  ve kaynaklar  |     sağdaki 155 px'e de önemli
  |  burada        |     yazı koyma (simgeler)
  |                |
  +- - - - - - - - +  1470
  |  yazı koyma    |     alttaki 450 px
  +----------------+  1920
```

## Neden bu sayılar (ayrıntı, kural değil)
* **1.1.1 ve 1.2.0:** akışın başlığı videonun üstüne biner. iPhone 390x844'te ilk tanıtımda 1.2.0'da 290, 1.1.1'de yaklaşık 250 piksel. Altta da başlık, düğmeler ve yazılar var; 390x844'te videonun yaklaşık yüzde 35 ile 40'ı. Bu yüzden bu sürümlerde en önemli yazı orta ve üst yarıda olsun.
* **Yeni görünüm (sonraki sürüm):** video başlığın altından başlar ve akışta tam görünür; yazılarımız alttan 384 ile 450 piksele kadar çıkar. Üretici sayfasında büyük telefonda bu yaklaşık 540 pikseldir.
* Küçük Android'de (360x640) üstte kapanan yer hesapla yüzde 27'ye çıkabilir.
* 1.2.0 tarayıcıda iPhone ölçüsünde ölçüldü, 1.1.1 koddan hesaplandı. Gerçek telefonda ölçülmedi.
* Uygulamadaki yükleme ipucu üreticilere kısa hâlini söyler: "Önemli yazıyı videonun en alt beşte birine koyma."
