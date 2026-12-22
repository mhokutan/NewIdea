# PromoVote 1.3.0: tek sürüm (sahip kararı, 2026-12-22)

Dal: `feat/1.3.0`. İçinde: Expo 58 + yeni görünüm + 1.2.0'ın tamamı. 1.2.0 ayrı çıkmıyor.
Kapsam 2026-12-22'de donduruldu (CEO). Kural: tam hazır olmadan derleme ve mağaza yok; derleme için sahibin sözü aynı gün gerekir.

## Giren işler
| İş | Durum | Kalan |
|---|---|---|
| Expo 58, React Native 0.88 (iOS 27.1 SDK için) | Kod birleşti | Gerçek derleme ve telefon |
| Yeni görünüm, bütün ekranlar, katlanan telefon; düelloda da "PromoVote kurucusunun yapımı" | Kod birleşti, iki bağımsız okuma yapıldı, bulgular kapandı | Telefon |
| 1.2.0'ın işleri (davet kodu, zincir, sonuç penceresi, hediyeler) | Kod birleşti | Telefonda sonuç penceresi |
| Küçük uygulama işleri: günlük hatırlatmayı yeniden kurma, yükleme hatasının yeri, kaydetmeyi geri alma, "Tekrar dene" işareti, uzun açık uygulamada yeni sonuç, pencereler arası bekleme, kayıtta yerel gün, sessiz yazma hatasına uyarı | Kod ve testler hazır (370 test) | Telefon |
| Android test cihazı işareti (Google Test Lab) | Başlamadı, yerel kod ister | İlk gerçek derleme geçtikten sonra |
| Sunucu: hediye metni süzgeci 6 dilde, yaşı kişinin gününe göre sayma (`feat/api-1.3`) | Kod ve testler hazır (158 test), yayında değil | Sahip onayıyla yayın, uygulamadan önce |
| Mağaza metni, ekran resimleri (6 dil), sürüm kutusu | Metin taslağı var | Ekranlar donunca çekim |

## Önerim: sonraki sürüme
Başka giriş yöntemi bağlama; Steam, itch ve canlı yayın düğmelerinin kendi adı (tablo göçü); yarış bildirimi sınırları; zincir ağacında ayrılanların adı. Yayını tutmaya değmez.

## Telefonda bakılacaklar (sırayla)
1. Uygulama açılıyor mu, açılış ekranı, üst boşluk, alt menü.
2. Akışta kaydırma, video, ses, sola çekme; iPhone ve orta seviye Android'de takılma.
3. Sonuç penceresi: yeni sonuçta bir kez, ikinci açılışta yok; ardından zincir penceresi.
4. Düello biletinde ikon yazının üstüne binmiyor; "Takip et"in biraz altına dokununca çalışıyor.
5. iPhone Duo: 6. tanıtımda katla, aç: video baştan başlamıyor, bilet kalıyor. Yan tutunca pencereler doğru yönde.
6. Android, 6 dil, yazı boyu 1.0 ve 1.15: iki cevap ve bilette son kelime kesilmiyor.
7. Uygulama açıkken hatırlatma saati gelince üstten bildirim ya da ses çıkmıyor.
8. Giriş ekranını kapatma, davet bağlantısıyla soğuk açılış, sekmeler arası geçiş (yönlendirme kütüphanesi değişti).
9. iOS: yükleme ekranında "Videoyu değiştir" sonrası video oynuyor.
10. Klavye (davet kodu, kayıt, yükleme), bildirim izni ve hatırlatma, Apple ve Google ile giriş.

## iOS derlemesi
Son derleme (13 Aralık) Xcode 26.6 ve iOS 26.5 SDK ile yapıldı. GitHub'ın `macos-26` makinesinde Xcode 27 yok. `xcode-27` adlı ayrı makinede Xcode 27.1 varsayılan. İlk derlemeden önce `ios-build.yml` ona geçirilecek; bu makinede daha hiç derleme denenmedi. GitHub belgesinde standart (küçük) makineler arasında ve herkese açık depolar için ücretsiz tabloda; ücretli olan `xcode-27-xlarge`, onu kullanmıyoruz (2026-12-22).
