# 1.2.0 mağaza görselleri: kabul (2026-12-21, promovote-dev)

Kaynak: `codex/art` 6c0ccd7 (`design-refs/2026-12-16-magaza-1.2/`), ham ekranlar `feat/ui-1.2-codex` 9ba3767 `store/assets/1.2.0/`.

## Sonuç: KABUL, bir eksikle
* 71 çerçeveli dosya: iOS 6 dil x 6 (1320 x 2868, App Store 6,9 inç boyu), Android 6 dil x 6 eksi es 05 (1152 x 2048, Play oranı içinde).
* KAYNAKLAR.md her çıktıyı ham dosyaya ve commit'e bağlıyor; 03-drop-sonu çıktısı ham `03-bilet.png`'den. Ham dosyalar 9ba3767'den sonra değişmedi (1764ee7 yalnız kod).
* Kontrol sayfaları (de, es, tr) ve iki tam boy (iOS tr 05, Android fr 02) incelendi: başlıklar 6 dilde uygulamadaki terimlerle uyumlu (tr "tahmin", "Üretici", "halka"; de "Tipp", "Kette"; es "predicción", "cadena"), kesik başlık yok, çerçeve iOS ve Android ayrı, iOS görüntülerinde Google Play düğmesi yok.

## Eksikler (Codex'e)
1. **Android es 05-zincirim** çerçevesiz kalmış. Ham dosya 855a86a'dan beri var: `store/assets/1.2.0/android/es/05-zincirim.png`. KAYNAKLAR.md "daha önce kapsam dışındaydı" diyor; artık çerçevelenebilir. CEO kararı (2026-12-21): beklenmez, Play es 5 görüntüyle gider (Play en az 2 ister); Codex verirse sonra eklenir.
2. (Küçük) 02 ve 03'te "Result on December 22/23" tarihi görünüyor. Tarihsiz kare arandı (2026-12-21): 02, 03-bilet ve eski 03-drop-sonu ("First result December 22", "December 15 / Today's Drop") hepsi tarihli; tarihsiz yedek kare YOK. CEO kararı: kalsın.
3. (Küçük) iOS 05'te alt kısımda "Davet gönder" altında yarım kart kenarı görünüyor (ham çekimden). Kabul edilebilir.

## 1.2.0'ın son davet işleri görselleri etkiler mi
Hayır. Kod girme alanı yalnız zinciri olmayan ve misafir Zincir ekranında ve tanıtım penceresinde; 05 (zinciri olan) ve 06 değişmez.
