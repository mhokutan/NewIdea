> **KULLANMA. Tek sürüm 1.3.0** (sahip kararı, 2026-12-22: iki sürüm aynı anda yürümez). 1.2.0 ayrı çıkmıyor; bu kutu yalnız kayıt olarak duruyor, çalıştırma. 1.3.0'ın kutusu ekranlar donunca yazılacak.

# Masaüstü kutusu: PromoVote 1.2.0, iPhone simülatörü (promovote-dev, 2026-12-22)

**Bekliyor.** Sıra: Hauling Mac denemesinden sonra, CEO "başla" deyince. Not: sahip daha önce simülatör işini istememişti; CEO başlatırken bunu bilerek kaldırmış olmalı.
Ücretsiz: yalnız Mac'teki Xcode simülatörü, EAS derlemesi YOK, mağaza derlemesi YOK, commit mesajında derleme işareti YOK.

## Kurulum
* Kod: `feat/ui-1.2-codex`, uygulama kodu 51e14ac (daha yeni uçta yalnız belge farkı var). Eski sürüm için 1.1.1 kaynağı.
* Yerel API: `services/api` içinde `npx wrangler dev --local --port 8788 --var DEV_LOG_OTP:1 --var CHAINS_ON:1 --var API_URL:http://localhost:8788 --var BETTER_AUTH_SECRET:<yerel deneme değeri>`, boş yerel D1, göçler uygulanmış. **Canlı sunucuya bağlanma.**
* Uygulama: `EXPO_PUBLIC_API_URL=http://localhost:8788 EXPO_PUBLIC_EMAIL_LOGIN=1`, Release yapılandırması, simülatör için. İki cihaz: iPhone SE (küçük) ve güncel bir iPhone.

## Denenecekler
| # | Ne | Beklenen |
|---|---|---|
| 1 | Doğum tarihi alanı: hiç dokunmadan İleri | "Tarih seç" soluk durur, neden yazısı çıkar, bugünün tarihi kendiliğinden kabul edilmez |
| 2 | Aynı alan: tarih seç, 17 yaş ve 18 yaş | 17 geçmez ve anlaşılır yazı çıkar, 18 geçer |
| 3 | E-posta ile kayıt (kod yerel konsoldan), 3 misafir tahmini ile | Son adım en üstten açılır, 3 tahmin hesaba geçer |
| 4 | Kısa ad ("Al") ve Japonca ad | Kısa adda neden yazar, Japonca ad geçer |
| 5 | 1.1.1'den güncelleme (önce 1.1.1 kur, giriş yap, tahmin yap, üstüne 1.2.0 kur) | Oturum, tahmin ve kayıtlar durur |
| 6 | Uygulamayı kapat, aç | Giriş durur |
| 7 | Akışta ve düelloda video, ses düğmesi | Oynar, akışta mağaza düğmesi YOK (yol A) |
| 8 | Paylaş | iPhone paylaşma penceresi açılır, metin ve bağlantı doğru |
| 9 | Davet bağlantısı: `xcrun simctl openurl booted promovote://z/<KOD>`, kapalıyken ve arka planda | Davet ekranı açılır |
| 10 | Günlük hatırlatmayı aç, saati ilerlet | Bildirim gelir, dokununca akış açılır |
| 11 | Üretici kaydı ve bir tanıtım yükleme (yerel); düzelt, dili ve düğmeyi değiştir | Kayıt biter, yeni dil ve düğme listede görünür |
| 12 | En büyük yazı boyutu, Türkçe ve Almanca, iPhone SE | Kesilen ya da basılamayan şey yok |

## Mağaza çekimi (store-aso isteği, CEO onaylı; aynı turda, denemelerden sonra)
iPhone 16 Pro Max, 1320x2868, 6 dil (en, tr, es, de, fr, pt), 4 ekran, toplam 24 resim. Klasör: `store/assets/1.2.0/ios-gercek/<dil>/<ad>.png`. Öncelik sırası:
1. `07-profil-sonuclar.png`: Profil, sonuçlar açık, puan ve en az iki doğru tahmin; yarış kutusu kapalı.
2. `08-duello.png`: iki farklı uygulama, iki kartta da sahne tam görünsün (yarım pencere ya da animasyon ortası olmasın).
3. `01-akis.png`: Poleris tanıtımı, iki tahmin düğmesi görünür.
4. `03-bilet.png`: Dropolis tanıtımı, tahmin kaydedildi, sonuç tarihi görünür (tarih gönderim gününden sonraya düşsün: cihaz saatini ocak ortasına al).
Kurallar: örnek hesap, yerel veri, saat 9:41, klavye ve hata yok, video aydınlık bir anda, birleştirme ve sonradan parlaklık yok, ekranda Google Play düğmesi yok. Yerel API'yi bu çekimde canlıdaki gibi aç (`CHAIN_INTRO_ON` verme). Bugünkü `store/assets/1.2.0/<dil>` dosyalarının üstüne yazma. Mağazaya yükleme yok. Resimler ayrı dala (`store/1.2.0-ios-gercek`).
Simülatör çalışmazsa: 1.2.0 iOS bugünkü canlı resimlerle gider, yalnız metinler değişir.

## Simülatörde DENENEMEYENLER (açıkça "denenmedi" kalır)
* Apple ile giriş ve Google ile giriş, gerçek hesapla.
* `https://promovote.com` bağlantısının uygulamayı açması: yalnız imzalı derlemede kesin.
* Yarış haberi bildirimi (sunucudan gelen bildirim).
* Gerçek telefon hızı, pil, kamera rulosundan gerçek video.

## Kurallar
* Örnek kişi ve ad; gerçek hesap, e-posta ve oyuncu adı yok, rapora da yazılmaz.
* Hata çıkarsa ekran görüntüsü ve adımlar geliştiriciye; kodu masaüstü değiştirmez.
* Rapor: her satır için geçti, kaldı ya da denenmedi.
