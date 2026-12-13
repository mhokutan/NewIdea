**YALNIZ MAC MINI. Windows'ta emülatör ya da simülatör ASLA başlatma. Bu kutu Windows'taki bir masaüstü Claude oturumundan çalışır: Mac mini'ye terminalden (SSH) bağlanırsın ve her şeyi orada çalıştırırsın. Mac mini'ye bağlanamazsan DUR, hiçbir şey başlatma ve bunu rapora yaz.** (Kurucu kuralı, kalıcı.)

# Masaüstü kutusu: 1.1.1 yükleme testi, ikinci tur (yalnız Y5 ve Y9)

Hazırlandı 2026-12-13. Sadece sahip ya da CEO iletince başla. Sadece yerel: mağaza yok, dağıtım yok, canlı veritabanı yok,
commit mesajında `[build ...]` ya da `[play ...]` yok, raporda anahtar, kod ya da e-posta yok. **Sahip kendi telefonunda test YAPMAZ.**
Hedef: 15 dakika deneme (iOS ve Android Release yeniden derlemesi bunun dışında; süreyi rapora yaz).
**Kural: bir satır bile GEÇMEDİ ise 1.1.1 build'i alınmaz.**

## İlk turdan bu yana ne değişti (kök nedenler)
* **Y9 (iOS simge sonsuz dönüyordu):** `FileSystem.uploadAsync` iOS'ta varsayılan olarak "background" oturum kullanıyor;
  Expo belgesine göre bu oturum sunucu ya da bağlantı kapalıyken hata vermez, sonsuza kadar yeniden dener. Artık "foreground"
  oturum ve bir durma sayacı var: 20 saniye (5 MB üstü dosyada 45 saniye) hiç ilerleme olmazsa yükleme iptal edilir ve
  "Could not reach PromoVote. Check your connection and try again." (6 dilde) çıkar.
* **Y5 (iOS poster yoktu):** iOS'ta yeni oynatıcı videoyu arka planda yükler; `generateThumbnailsAsync` o ana kadar boş liste
  döndürür (expo-video `VideoModule.swift`). Artık önce oynatıcının hazır olması bekleniyor (en çok 10 saniye). Poster yine
  olmazsa tanıtım engellenmez, ama gönderim ekranında "Your video was sent, but its cover picture could not be made..." yazar
  ve `poster_make_failed` ya da `poster_upload_failed` olayı sayılır.
* **Android hata yeri:** fotoğraf hatası artık Profili düzenle ekranının en üstünde, başlığın altında.

## 1. Kurulum (ilk turdaki gibi)
1. SSH, `~/hq/BUILD.lock`, yük ortalaması 20 altı.
2. `cd ~/NewIdea && git fetch origin fix/profil-foto && git checkout -B fix/profil-foto origin/fix/profil-foto && git log --oneline -3` (rapora).
3. Yerel API 8788, ilk turdaki komutla (`LOCAL_ADMIN` o an üretilir, yazdırılmaz), günlük `~/mactest/yukleme2-api.log`.
   `curl` health **200**.
4. iOS ve Android Release derlemesi, ilk turdaki gibi (`localhost:8788`, `adb reverse tcp:8788 tcp:8788`, paket kontrolü).
5. Hesaplar: ilk turdaki `y1@local.test` (iOS üretici), `y2@local.test` (iOS izleyici), `y3@local.test` (Android). Yerel veritabanı
   silindiyse yeniden aç.

## 2. Denemeler

| Adım | Platform | Yap | Beklenen |
|---|---|---|---|
| R1 | iOS | Yeni tanıtım: `video.mp4`, gönder, yerel yöneticiyle onayla | Günlükte `PUT .../poster 201`; üretici sayfasında ve `y2`'den poster videonun ilk karesi (gri değil); kapat aç yine görünür |
| R2 | iOS | R1'i bir kez daha, farklı bir video ile (simülatörün kendi kaydı ya da `ffmpeg` ile 20 s) | Aynı |
| R3 | iOS, en | API'yi durdur (`Ctrl+C`), Profili düzenle, fotoğraf seç | En çok 25 saniyede, ekranın üstünde "Could not reach PromoVote..." çıkar, simge durur. Süreyi yaz |
| R4 | iOS, tr | R3'ü Türkçe (`-AppleLanguages "(tr)"`) | "PromoVote'a ulaşılamadı..." en çok 25 saniyede |
| R5 | iOS | API'yi aynı komutla aç, aynı ekranda fotoğrafı yeniden seç | `POST /v1/me/media 201`, fotoğraf görünür |
| R6 | iOS | API kapalıyken tanıtım gönder (`video.mp4`) | En çok 50 saniyede hata metni çıkar, uygulama donmaz; API açılınca "Gönder" yeniden çalışır |
| R7 | Android, en ve tr | API kapalı, Profili düzenle, fotoğraf seç | Hata metni ekranın üstünde, aşağı kaydırmadan görünür |

* Her adımda ekrandaki metni aynen ve kaç saniyede çıktığını yaz.
* Sonunda `grep upload_rejected ~/mactest/yukleme2-api.log`: satır olmamalı (varsa rapora kopyala).
* Ekran görüntüleri `docs/review/2026-12-mac-test-yukleme-2/`: R1 poster (kendi ve `y2`), R3, R4, R7. Kişisel bilgi yok.

## 3. Sonuç tablosu (rapora kopyala)

| Adım | Platform | Sonuç (GEÇTİ / GEÇMEDİ) | Süre | Metin ya da günlük satırı |
|---|---|---|---|---|
| R1 Poster | iOS | | | |
| R2 Poster, ikinci video | iOS | | | |
| R3 Hata metni en | iOS | | | |
| R4 Hata metni tr | iOS | | | |
| R5 API açılınca yükleme | iOS | | | |
| R6 Video, API kapalı | iOS | | | |
| R7 Hata yeri | Android | | | |

Rapor: `docs/review/2026-12-mac-test-yukleme-2/REPORT.md`, yalnız rapor ve ekran görüntüleri, dal `fix/profil-foto`'ya push.
Bitince süreçleri kapat, `~/hq/BUILD.lock` bırak. CEO'ya tek satır: kaç adım geçti, geçmeyenin metni ve süresi.
