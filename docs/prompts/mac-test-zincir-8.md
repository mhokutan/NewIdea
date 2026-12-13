**YALNIZ MAC MINI. Windows'ta emülatör ya da simülatör ASLA başlatma. Bu kutu Windows'taki bir masaüstü Claude oturumundan çalışır: Mac mini'ye terminalden (SSH) bağlanırsın ve her şeyi orada çalıştırırsın. Mac mini'ye bağlanamazsan DUR, hiçbir şey başlatma ve bunu rapora yaz.** (Kurucu kuralı, 2026-12-07 ve 2026-12-08, kalıcı.)

# Masaüstü kutusu: PromoVote 1.1.0 Mac mini testi, sekizinci tur: YALNIZ KLAVYE (G4)

Hazırlandı 2026-12-12. Tek başına anlaşılır. Sadece sahip bunun sözünü verince başla (örneğin "zincir testi 8").
Sadece yerel: mağazaya gönderim yok, dağıtım yok, canlı veritabanına yazma yok, hiçbir commit mesajında `[build ...]`
ya da `[play ...]` yok, raporda gizli anahtar ya da giriş kodu yok. **Sahip kendi telefonunda test YAPMAZ.** Süre: 2 ile 2,5 saat.

7. tur (11 Aralık) GEÇMEDİ, tek satır: Pro Max girişte 30 denemenin 5'inde "Send code" klavyenin arkasında
(`docs/review/2026-12-mac-test-zincir-7/REPORT.md`). Kök neden `docs/review/2026-12-mac-test-zincir-7/KOK-NEDEN.md`:
taze açılan uygulamada odaktaki alan JavaScript'e klavyeden sonra ulaşınca bizim kaydırma döngümüz kapanıyordu, geriye
iOS'un kendi kaydırması kalıyordu. Düzeltme: iOS'un otomatik klavye boşluğu kapalı, boşluğu ve kaydırmayı tek sahip
(ortak kap) yapıyor, yalnız güncel klavye çerçevesine bakıyor, olay sırasından bağımsız. 8 yazı ekranının hepsi bu kapta.
G1, G2, G3 ve G5 7. turda geçti; bu turda yalnız klavye denenir.

**Test edilecek uç: `test/zincir-renk-b` ba05c47** (düzeltme). Dalın ucu bu kutuyu ekleyen commit olabilir; uygulama
kodu aynı. **Bu tur başladıktan sonra dal donar; yeni iş birleşmez.**
**Kural: herhangi bir satır GEÇMEDİ ise build alınmaz ve mağaza görüntüsü çekilmez.**

## 1. Kurulum (20 dakika), 7. turdaki gibi
1. Windows'ta terminal, Mac mini'ye SSH. Şifre yazdırma. Olmazsa dur ve yaz. `~/hq/BUILD.lock` al; yük ortalaması 20'nin altına inene kadar bekle.
2. `cd ~/NewIdea && git fetch origin test/zincir-renk-b && git checkout -B test/zincir-renk-b origin/test/zincir-renk-b && git log --oneline -3` (rapora; ba05c47 listede olmalı).
3. **Yerel API, 8788 kapısında** (8787 başka oturumun olabilir; dokunma): `cd services/api && npx wrangler dev --local --port 8788 --var CHAINS_ON:1 --var CHAIN_INTRO_ON:1 --var CHAIN_PUSH_ON:1 --var DEV_LOG_OTP:1`.
4. **Uygulamayı açmadan önce zorunlu:** `curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8788/health` **200** vermeli. Vermezse uygulamayı açma.
5. Derlemeler (Release, `EXPO_PUBLIC_TEST_DEVICE=1`), `~/mactest/z6-build.sh` ile, yalnız iOS: `EXPO_PUBLIC_API_URL=http://localhost:8788`.
   **Paket kontrolü:** `main.jsbundle` içinde `localhost:8788` 1 ya da fazla, `api.promovote.com` **0**. Tutmazsa AÇMA.
6. Cihazlar: iPhone SE ve iPhone Pro Max simülatörleri. AXe yardımcıları 7. turdaki gibi. Her komutta UDID; başka oturumun cihazına dokunma.

**Ölçüm (her denemede, yazdıktan 2 saniye sonra):** klavye üstü (erişilebilirlik ağacında klavye grubunun `y` değeri),
alanın alt kenarı ve düğmenin alt kenarı (`frame`). Üçünü de rapora yaz. **Geçer:** düğmenin alt kenarı klavye
üstünden küçük ya da eşit ve alanın üstü görünür.

## 2. Denemeler

| Adım | Cihaz | Yap | Deneme | Beklenen |
|---|---|---|---|---|
| K1 | Pro Max, en | Giriş: tanıtım "Later", Profil, "Sign in", "Continue with email", e-posta alanına dokun, yaz | **50** (ilk 15 temiz kurulum, gerisi soğuk açılış) | 50'nin 50'sinde "Send code" klavyenin üstünde |
| K2 | iPhone SE, en | K1 ile aynı | **50** (ilk 15 temiz kurulum, gerisi soğuk açılış) | 50'nin 50'sinde "Send code" klavyenin üstünde |
| K3 | Pro Max, en | Yerel hesapla gir (`k8@local.test`, kod yerel günlükten), Profil, geri bildirim, "Idea", alana dokun, 4 satır yaz | **50** (her denemede uygulamayı soğuk aç) | 50'nin 50'sinde "Send" klavyenin üstünde |
| K4 | iPhone SE, en | K3 ile aynı | **50** | 50'nin 50'sinde "Send" klavyenin üstünde |
| K5 | Pro Max, en | Diğer 6 ekran, her biri **10** deneme, soğuk açılış: zincir başlat (ad alanı ve düğmesi), profili düzenle (bio), yükleme (başlık), hediye (kod alanı), Keşfet arama, profil kurulumu (ad; her denemede yeni yerel hesap `k8s1@local.test` ile `k8s10@local.test`) | 60 | Alan her denemede klavyenin üstünde; düğmesi olanlarda düğme de |

* Temiz kurulumda simülatörün anahtar zincirini de sıfırla (7. turdaki gibi), yoksa eski oturum gelir.
* Kod gönderme: K1 ve K2'de kod gönderilmez, yalnız e-posta yazılır.
* Her denemenin satırı: deneme no, açılış (temiz ya da soğuk), klavye üstü, alan alt, düğme alt, sonuç.
* Klavye kapatıp açma (alan dışına dokun, sonra yeniden alana dokun) her adımda 1 kez denenir; o da geçmeli.

## 3. Mağaza ekran görüntüleri (yalnız 2. bölümün hepsi GEÇERSE)
7. turdaki kutunun 3. bölümü aynen (Android derlemesi bu bölüm için alınır): iPhone Pro Max, 6 dil, Akış, Düello, Keşfet,
bir üretici sayfası, Zincir, Yarış: `store/assets/1.1.0/<lang>/01-akis.png` ile `06-yaris.png`; Android Pixel 9 Pro XL'den
aynı altı ekran: `store/assets/1.1.0/android/<lang>/`. Açık mod, çerçeve yok; kişisel bilgi, e-posta ya da kod görünmemeli.

## 4. Sonuç tablosu (rapora kopyala)

| Adım | Cihaz | Geçen / deneme | Sonuç |
|---|---|---|---|
| K1 Giriş | Pro Max | / 50 | |
| K2 Giriş | SE | / 50 | |
| K3 Geri bildirim | Pro Max | / 50 | |
| K4 Geri bildirim | SE | / 50 | |
| K5 Diğer 6 ekran | Pro Max | / 60 | |
| Mağaza görüntüleri | | | |

**GEÇTİ = her satırda 0 başarısız.** Her başarısız deneme için: adım, deneme no, açılış, üç sayı, ekran görüntüsü adı.

## 5. Rapor ve kapanış
* `docs/review/2026-12-mac-test-zincir-8/REPORT.md`, Türkçe, sade, tire yok: en üstte **GEÇTİ** ya da **GEÇMEDİ**, test edilen commit, cihazlar, araç sürümleri, tablo, deneme satırları. Ekranlar aynı klasörde. Kod görünen ekranları hemen sil.
* Commit ve push `test/zincir-renk-b` dalına (build işareti yok, gizli değer yok).
* Yerel API'yi durdur, kendi açtığın simülatör ve emülatörleri kapat, `~/hq/BUILD.lock` sil.
* **GEÇTİ ise** sahibe tek satır: "Mac 8. tur geçti, mağaza görüntüleri hazır, geliştirici oturumuna 'build al' yazabilirsin."
* **GEÇMEDİ ise** build yok; rapor geliştirici oturumuna gider.
