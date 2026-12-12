# Mac mini zincir testi, 8. tur (yalnız klavye): GEÇTİ

**Kısa özet:** Geçerli denemelerin hepsinde düğme ve alan klavyenin üstünde. 5 satırın hiçbirinde uygulama kaynaklı başarısız deneme yok.

* **Geçersiz denemeler:** K5 Keşfet aramasında 2 deneme geçersiz sayıldı. İlk koşuda 7. deneme, tekrar koşuda 8. deneme. İkisinde de test aracı AXe dokunuşu reddetti ("The input was refused. No input was sent."). Alana hiç dokunulmadı, klavye açılmadı ve yazı yazılmadı. Ekran görüntüsü: `k5-search-gecersiz.jpg`. Arama ekranının geçerli 18 denemesinin 18'i geçti.
* **Mağaza ekran görüntüleri:** CEO kararıyla bu turda çekilmedi. Sahibin bilgisayarı yeniden başlatılacağı için sonraya bırakıldı.

## Kimlik

* **Test edilen commit:** `ea441a7` (`test/zincir-renk-b`), düzeltme `ba05c47` dahil.
* **Tarih:** 12 Aralık 2026, New York saati.
* **Ortam:** Mac mini, Windows'tan SSH. Windows'ta emülatör ya da simülatör açılmadı.
* **Cihazlar:**
  * iPhone 18 Pro Max simülatörü (440 x 956, klavye üstü 609);
  * iPhone SE 3 simülatörü (375 x 667, klavye üstü 407).
  * Release derlemesi, `EXPO_PUBLIC_TEST_DEVICE=1`, dil en.
* **Araçlar:**
  * macOS 27.0.1;
  * Xcode 27.1, iOS 27.0 çalışma ortamı (24A434);
  * AXe 2.2.0;
  * Node 24.22.1, yerel wrangler dev 8788 kapısında.
* **Paket kontrolü:** `main.jsbundle` içinde `localhost:8788` 1, `api.promovote.com` **0**.
* **Canlıdan ayrılık:** Canlı veritabanına yazma yok, mağazaya gönderim yok, dağıtım yok. Giriş kodları yalnız yerel günlükten okundu, rapora yazılmadı.

## Sonuç tablosu

| Adım | Cihaz | Geçen / deneme | Sonuç |
|---|---|---|---|
| K1 Giriş | Pro Max | 50 / 50 (ilk 15 temiz kurulum) | GEÇTİ |
| K2 Giriş | SE | 50 / 50 (ilk 15 temiz kurulum) | GEÇTİ |
| K3 Geri bildirim | Pro Max | 50 / 50 (soğuk açılış) | GEÇTİ |
| K4 Geri bildirim | SE | 50 / 50 (soğuk açılış) | GEÇTİ |
| K5 Diğer 6 ekran | Pro Max | 59 / 59 geçerli (60 denemenin 1'i araç reddi), arama tekrarı 9 / 9 geçerli | GEÇTİ |
| Mağaza görüntüleri | | | Bu turda çekilmedi (CEO kararı) |

Klavyeyi kapatıp açma her adımda 1 kez denendi; hepsi geçti (`reopen` satırları).

## Ölçülen değerler (her denemede aynı)

| Adım | Klavye üstü | Alan üst | Alan alt | Düğme alt |
|---|---|---|---|---|
| K1 Pro Max | 609 | 452 | 498 | 555 ("Send code") |
| K2 SE | 407 | 291 | 337 | 394 ("Send code") |
| K3 Pro Max | 609 | 327 | 445 | 526 ("Send") |
| K4 SE | 407 | 195 ile 196 | 313 ile 314 | 394 ile 395 ("Send") |
| K5 zincir | 609 | 441 | 485 | 563 ("Start a chain") |
| K5 bio | 609 | 460 | 554 | düğme yok |
| K5 yükleme (başlık) | 609 | 301 | 342 | düğme yok |
| K5 hediye (kod) | 609 | 358 | 400 | düğme yok |
| K5 Keşfet arama | 609 | 137 | 181 | düğme yok |
| K5 profil kurulumu (ad) | 609 | 267 | 309 | 575 ("Next") |

Her denemenin satırı bu klasörde:

* `k1-denemeler.txt`, `k2-denemeler.txt`, `k3-denemeler.txt`, `k4-denemeler.txt`;
* `k5-denemeler.txt`;
* arama tekrarı: `k5-search2-denemeler.txt`.

Biçim: adım, deneme no, açılış (temiz ya da soğuk), klavye üstü, alan üst ve alt, düğme alt, sonuç.

Ekranlar (her K5 ekranının 1. denemesi):

* `k5-chain.jpg`, `k5-bio.jpg`, `k5-upload.jpg`;
* `k5-gift.jpg`, `k5-search.jpg`, `k5-setup.jpg`.

Hepsi yalnız test değerleri içeriyor; e-posta ya da kod görünmüyor.

## Notlar

1. **Gece koşusu yarıda kaldı.** İlk koşu 11 ve 12 Aralık gecesiydi. AXe, simülatör görüntü akışı donunca dokunuşları karantinaya aldı: Pro Max 01.49'da, SE 02.12'de. Bu yüzden o gecenin K3 31 ile 50 ve K4 44 ile 50 denemeleri geçersiz oldu. K5 o gece hiç başlamadı. Bu rapordaki K1 ile K5 sayıları 12 Aralık gündüz koşusundan.
   * **Önlem:** Test boyunca `caffeinate -d -i` çalıştı ve her koşudan sonra karantina dosyası kontrol edildi. Gündüz koşusunda karantina 0.
2. **Kilit kesintisi.** Gündüz koşusu 08.16'da kilit alıp başladı. K1 ve K2 bitti, ama sonraki giriş adımı takıldı. 10.21'de kilit 2 saati geçmişti; Poleris oturumu kurala uygun olarak kilidi aldı. Bu turun işi durduruldu, kilit 11.06'da boşalınca 11.07'de yeniden alındı. K3, K4 ve K5 11.07'den sonra koştu.
   * **Önlem:** Kilit her 25 dakikada yenilendi, yalnız hâlâ bu oturumdaysa.
   * **Dürüst not:** Bu oturum aynı sabah 07.14'te Poleris'in kilidini yanlışlıkla bir kez üzerine yazdı. 07.18'de geri verildi ve CEO'ya bildirildi. Artık kilit yalnız dosya yokken alınıyor.
3. **Ölçüm aracı değişikliği.** Önceki `kbt` komutu SE geri bildirim ekranında klavye üstünü yanlış (254) okuyordu. Yeni `kbt2` komutu klavye üstünü şöyle buluyor: tuşları içeren, tam genişlikteki alt grubun en üst `y` değeri.
4. **Giriş adımı.** K3 öncesi Pro Max yerel hesapla girdi. SE'de giriş olmadı, çünkü e-posta eksik yazıldı ve sunucu 400 döndü. K4 bu yüzden SE'de girişsiz koştu. Geri bildirim formu girişsiz de açılıyor; ölçümler gece koşusunun girişli 43 denemesiyle aynı.
5. **Kozmetik gözlem (gece koşusu):** SE giriş sayfası klavyeyle yukarı kalkınca "Not now" madde metninin üstüne biniyor. Düğmeler klavyenin üstünde; işlevi etkilemiyor.

## Kapanış

* Yerel API durduruldu, iki simülatör kapatıldı, `~/hq/BUILD.lock` silindi.
* Mağaza ekran görüntüleri ve iki EAS anahtar adımı, CEO kararıyla bilgisayar yeniden başlatıldıktan sonraya kaldı.
