# PromoVote 1.2.0 gerçek emülatör ekranları (24 resim)

22 Aralık 2026. Android 14 emülatörü, 1344x2992, uygulama 1.2.0 (51e14ac), yerel derleme ve yerel sunucu. Birleştirme yok. Mağazaya yüklenmedi.

* 6 dil: en, tr, es, de, fr, pt. Uygulama dili o dile alındı. Saat 9:41, pil dolu.
* Örnek hesap (Nova Pine) ve örnek sayılar yerel veritabanına yazıldı; canlı kullanıcı verisi yok.
* 01 her dilde Poleris, 03 her dilde Dropolis. Tanıtım sırası yerel veride ayarlandı. Türkçe 01'de Poleris'in Türkçe tanıtımı görünsün diye yerel dil etiketi değiştirildi; canlıda günün listesi o gün farklı olabilir.
* 07 yarış anahtarı kapalıyken çekildi: üstteki yarış kutusu görünmez.
* 08'de tanıtımlar uygulamanın kendi rastgele eşleşmesidir, iki farklı uygulama çıkana kadar yenilendi.
* de, fr, pt için tanıtım çevirisi yok: tanıtım başlıkları ve videolar İngilizce. es ve tr 03'te video İngilizce.

Yeniden çekim, 22 Aralık: 01 en, tr, es; 03 tr, es, de, fr, pt; 08 en, tr, es, pt. Videonun aydınlık ya da sade anı beklenerek alındı, resme sonradan bir şey eklenmedi. Bu 12 ekranda üst çubukta yalnız sinyal ve pil var; öbür 12 ekranda Wi-Fi simgesi de var. 08'de Hauling videoları bilerek elendi: yazı kesikti, biri İspanyolca, birinin yazısında App Store geçiyordu.

## Yeniden çekim, 02 ve 03 mağaza resmi için (03-bilet ve 07-profil, 6 dil; 01 de aynı şeridi gösterir)
Neden: 180 puan 5 doğru tahminle olamaz (bir doğru en çok 30 puan) ve bilet tarihi 29 Aralık çabuk eskir.
Yalnız YEREL veritabanı, `--remote` asla. Dal `store/1.2.0-ornek-veri`.
1. Emülatörde otomatik saati kapat, tarihi **20 Ocak 2027, 9:41** yap. Sonra "Nova Pine" ile giriş yap (ad ekranda tam böyle olmalı, veri bu ada yazılır).
2. `cd services/api && npx wrangler d1 execute promovote-db --local --file scripts/test-seeds/magaza-1.2.0-bilet.sql` (yerel sunucuyu `--persist-to` ile açtıysan aynı `--persist-to` klasörünü ver).
   Uygulamayı kapat aç, 6 dilde **03-bilet** çek. Şeritte 180 puan, 3 hafta seri; bilette Dropolis ve **27 Ocak**. Bir dilden ötekine geçmeden bu dosyayı yeniden çalıştır (tahmini siler).
3. `... --file scripts/test-seeds/magaza-1.2.0-profil.sql`. Uygulamayı kapat aç, 6 dilde **07-profil-sonuclar** çek.
   Beklenen: 180, Seviye 3, 45 puan kaldı, 3 hafta seri, bu hafta 3 / 3, 4 bekleyen, 11 doğru, 2 erken isabet, isabet %69. Satırlar: Dropolis +30, Dovelet +20, Nicheable yanlış (puan düşmez), Poleris +20.
   "1 yedek hafta" artık yazmaz: yedek hafta ilk kez 4. haftada kazanılır, 3 haftalık seriyle birlikte olamaz.
4. 01-akis yeniden gerekmez: şerit aynı (180 puan, 3 hafta seri).
Veri `test/store-shots.test.mjs` ile gerçek API kodundan okunarak sınandı.
