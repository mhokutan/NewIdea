**YALNIZ MAC MINI. Windows'ta emülatör ya da simülatör ASLA başlatma. Windows masaüstü oturumu Mac mini'ye SSH ile bağlanır. Bağlanamazsan DUR ve rapora yaz.** (Kurucu kuralı, kalıcı.)

# Masaüstü kutusu: 1.1.2 arayüz düzeltmeleri (UI analizi 2026-12-14)

Sadece sahip ya da CEO iletince başla. Sadece yerel: mağaza yok, dağıtım yok, canlı veritabanı yok, commit mesajında `[build ...]` ya da `[play ...]` yok, raporda anahtar, kod ya da e-posta yok. **Sahip kendi telefonunda test YAPMAZ.** Hedef: 35 dakika deneme (derleme hariç).
**Kural: bir satır bile GEÇMEDİ ise 1.1.2 build'i alınmaz.**

## Kurulum
1. SSH, `~/hq/BUILD.lock`. `cd ~/NewIdea && git fetch origin feat/ui-1.1.2 && git checkout -B feat/ui-1.1.2 origin/feat/ui-1.1.2 && git log --oneline -3`.
2. Yerel API 8788, yarış açık: `cd services/api && npx wrangler dev --local --port 8788 --var DEV_LOG_OTP:1 --var CHAINS_ON:1 --var CHAIN_INTRO_ON:1 --var CHAIN_SEASON_START:2026-12-13`. health 200.
3. iOS (iPhone SE ve Pro Max) ve Android (Pixel) Release derlemesi, `localhost:8788` (Android `adb reverse tcp:8788 tcp:8788`).
4. Hata denemeleri için ikinci API: `node scripts/bad-api.mjs` (8. ve 7. turdaki gibi).

## Denemeler
| Adım | Ne | Beklenen |
|---|---|---|
| U1 | Temiz kurulum, misafir, uygulamayı aç | Yarış penceresi ÇIKMAZ |
| U2 | 3 tahmin yap | "Keep your calls" kazanç diliyle; kapatınca en az 20 sn pencere yok; sonra akış oynarken yarış penceresi bir kez çıkar |
| U3 | Temiz kurulum, 1 tahmin, uygulamayı kapat, 30 dk sonra aç (saat ileri alınabilir) | Pencere ikinci oturumda akış oynarken çıkar |
| U4 | Temiz kurulum, davet bağlantısı `promovote://z/<kod>` | Pencere ve koltuk akışı hemen (eski davranış) |
| U5 | Misafir, pencere ya da şeritte "Start your chain" | Giriş ekranı doğrudan açılır |
| U6 | Misafir, Zincir ekranı | Küçük çizim, tek cümle, giriş düğmesi; boş lacivert alan yok, ad kutusu yok |
| U7 | Drop sonu (7 tanıtım bitir), girişli kaşif, 6 dil | Tek zincir satırı, üstte şerit yok; "Bugün N tahmin. İlk sonuç <tarih>. Yeni seçki <bugün/yarın> <saat>" doğru |
| U8 | iOS, Apple girişini iptal et ya da hata ver | Sade çeviri metni; teknik yazı yok |
| U9 | bad-api ile: Keşfet, Düello, akış, zincir | "Bağlanamadık" ve "Tekrar dene"; API düzelince Tekrar dene çalışır; boş metin yalnız gerçek boşta |
| U10 | Android alt sekmeler | 4 etiket hep görünür |
| U11 | Duman: tahmin, kaydet, takip, profil fotoğrafı yükleme, Düello seçimi | 1.1.1 gibi çalışır |

Rapor: `docs/review/2026-12-mac-test-ui-1.1.2/REPORT.md`, ekran görüntüleriyle, dal `feat/ui-1.1.2`. CEO'ya tek satır.
