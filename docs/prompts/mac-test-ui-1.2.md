**YALNIZ MAC MINI. Windows'ta emülatör ya da simülatör ASLA başlatma. Windows masaüstü oturumu Mac mini'ye SSH ile bağlanır. Bağlanamazsan DUR ve rapora yaz.** (Kurucu kuralı, kalıcı.)

# Masaüstü kutusu: PromoVote 1.2.0 (1.1.2 düzeltmeleri + Codex yeniden tasarımı) Mac mini testi

Hazırlandı 2026-12-14. 1.1.2 turu 2026-12-15'te geçti ama 1.1.2 ayrı gönderilmedi; onun satırları aşağıda 1b bölümünde, 1.2.0 ile tekrar denenir.
Sadece sahip ya da CEO iletince başla. Sadece yerel: mağaza yok, dağıtım yok, canlı veritabanı yok, commit mesajında `[build ...]` ya da `[play ...]` yok, raporda anahtar, kod ya da e-posta yok. **Sahip kendi telefonunda test YAPMAZ.**
Süre: yaklaşık 2,5 saat deneme (derleme hariç). **Kural: bir satır bile GEÇMEDİ ise 1.2 build'i alınmaz.**

## Kurulum
1. SSH, `~/hq/BUILD.lock`, yük ortalaması 20 altı.
2. `cd ~/NewIdea && git fetch origin feat/ui-1.2-codex && git checkout -B feat/ui-1.2-codex origin/feat/ui-1.2-codex && git log --oneline -3` (rapora).
3. Yerel API 8788, yarış açık: `cd services/api && npm ci && export LOCAL_ADMIN=$(openssl rand -hex 24) && npx wrangler dev --local --port 8788 --var DEV_LOG_OTP:1 --var API_URL:http://localhost:8788 --var ADMIN_API_TOKEN:$LOCAL_ADMIN --var CHAINS_ON:1 --var CHAIN_INTRO_ON:1 --var CHAIN_SEASON_START:2026-12-13 2>&1 | tee ~/mactest/u12-api.log`. health 200. Yönetici anahtarını yazdırma.
4. Release derlemeleri (`EXPO_PUBLIC_TEST_DEVICE=1`, `EXPO_PUBLIC_API_URL=http://localhost:8788`): iOS ve Android. Android `adb reverse tcp:8788 tcp:8788`. Paket kontrolü: `localhost:8788` var, `api.promovote.com` 0.
5. Cihazlar (3 boy): iPhone SE (320 pt genişlik sınıfı), iPhone 16 (390), iPhone 16 Pro Max (430); Android Pixel 4a boyu (küçük), Pixel 9 (orta), Pixel 9 Pro XL (büyük). Her komutta UDID / seri no.
6. Deneme dosyaları: `~/mactest/yukleme/` (kare.jpg, kare.heic, buyuk.jpg 10 MB+, ekran.png, video.mp4), yoksa yükleme kutusundaki komutlarla üret.
7. Bozuk API: `node scripts/bad-api.mjs` (ayrı kapı).

Ölçüm biçimi: her satırda cihaz, tema (açık/koyu), sonuç, ekran görüntüsü adı. Görüntüler `docs/review/2026-12-mac-test-ui-1.2/`, kişisel bilgi yok.

## 1. ANA İŞ: yükleme ve profil fotoğrafı (en üstte, iki platform)
| Adım | Ne | Beklenen |
|---|---|---|
| Y1 | Profil fotoğrafı: JPEG, HEIC (iOS), 10 MB+ | Yüklenir, profilde ve ikinci hesaptan görünür, kapat aç yine görünür |
| Y2 | Kapak görseli (üretici) | Aynı |
| Y3 | Tanıtım videosu + poster, yerel yöneticiyle onay | Video oynar, poster ilk kare (gri değil), ikinci hesaptan görünür |
| Y4 | API kapalıyken fotoğraf | 25 sn içinde ekranın üstünde anlaşılır hata, simge durur; API açılınca tekrar dene geçer |
| Y5 | `grep upload_rejected ~/mactest/u12-api.log` | Satır yok |

## 1b. 1.1.2 turundan devralınanlar (1.1.2 ayrı gönderilmedi, sahip 2026-12-15; satırlar 1.2'de tekrar)
Kaynak: `docs/review/2026-12-mac-test-ui-1.1.2/REPORT.md` (1.1.2 turu iki platformda geçti). 1.2 bu kodun üstünde, yeni gezinme ve zincir ekranıyla tekrar denenir.
| Adım | Ne | Beklenen |
|---|---|---|
| E1 | Temiz kurulum, misafir, aç | Yarış penceresi ilk açılışta yok |
| E2 | Misafir 3 tahmin | Önce yalnız "See your results" (Keep your calls); "Not now" sonrası en az 20 sn, akış oynarken yarış penceresi; iki pencere üst üste yok |
| E3 | Temiz kurulum, 1 tahmin, 30 dk sonra aç | Pencere 2. oturumda |
| E4 | Davet bağlantısı | Pencere ve koltuk hemen; misafir "Take the seat" girişe gider |
| E5 | Zinciri OLAN hesap, temiz kurulum, 3 tahmin | Pencere hiç çıkmaz |
| E6 | Yarış penceresi açıkken `promovote://chain` | Pencere kapanır, Zincir sekmesi görünür |
| E7 | Misafir Zincir sekmesi | Çizim + cümle + giriş düğmesi ortada, düğme alt güvenli alanın üstünde; "Sign in" ortak giriş penceresini açar |
| E8 | Drop sonu 6 dil (pt, de, fr dahil) | Tek nokta, doğru tarih ve yerel saat; pt'de sıfır "0 elos ativos" |
| E9 | Apple ve Google giriş iptali | Sade çeviri metni |
| E10 | `https://promovote.com/zincir` (Android app link) | Zincir sekmesi açılır |

## 2. Gezinme ve derin bağlantılar
| Adım | Ne | Beklenen |
|---|---|---|
| N1 | Alt menü, 6 cihaz | Akış, Keşfet, Zincir, Profil; Android'de 4 etiket hep; Düello alt menüde yok |
| N2 | Akışta "Düello" bağlantısı | Düello ekranı açılır, geri ile akışa döner; 44 px dokunma alanı |
| N3 | Soğuk açılış: `promovote://duel`, `promovote://chain`, `promovote://chain?v=3`, `https://promovote.com/z/<kod>` (iOS universal, Android app link), `https://promovote.com/zincir` (Android app link; iOS AASA'da henüz yok, tarayıcıda açılması doğru) | Doğru ekran, çökme yok; eski `?v=` doğru bölmeye eşlenir |
| N4 | Android geri tuşu: Zincir sekmesinde Dal/Tırmanış ayrıntısı açıkken | Ayrıntı kapanır, sonra sekmeden çıkar |
| N5 | Yarış tanıtım penceresi zamanı (1.1.2 kuralı aynen) | İlk açılışta yok; 3. tahminden sonra ya da 2. oturumda; davetle gelende hemen |

## 3. Zincir ekranı (3 bölme)
| Adım | Ne | Beklenen |
|---|---|---|
| Z1 | Misafir | Çizim + 1 cümle + giriş düğmesi; ad kutusu yok |
| Z2 | Girişli, zincir yok | Zincir başlat yolu çalışır |
| Z3 | Zincirim | Canlı halka ve "Sezon hedefi N / 1.000" çubuğu, rozet ayrı cümle, Dal ve Tırmanış satırları açılır |
| Z4 | Davetler | 5 koltuk durumu, davet gönder, bağlantı kopyalanır |
| Z5 | Yarış | Lidere ölçekli çubuklar, kendi satırın sarı ve "Sen"; boşsa dürüst boş metin, hayali rakip yok |

## 4. Akış, tahmin, drop sonu, Keşfet
| Adım | Ne | Beklenen |
|---|---|---|
| A1 | Akış üst katmanı | Sekme ve sayaç dışında en çok 1 satır; üretici, Takip, Kaydet, Paylaş yerinde |
| A2 | Tahmin | Kısa simge, sonra seçim + gerçek sonuç tarihi + "Sonraki tanıtım"; oran yalnız 5+ tahminde |
| A3 | Tahmin, API kapalı | Onay yok, tekrar dene satırı |
| A4 | Drop sonu | N/7, Yeni seçki ve İlk sonuç (yerel saat, doğru), Keşfet ana düğme, İzlemeye devam |
| A5 | Keşfet | Başlık ve üretici resmin altında, okunur; iki sütun |
| A6 | Bozuk API: Keşfet, Düello, akış, zincir | "Bağlanamadık" + "Tekrar dene"; boş metin yalnız gerçek boşta |

## 5. Tema, yazı tipi, büyük yazı
| Adım | Ne | Beklenen |
|---|---|---|
| T1 | Açık ve koyu tema (cihaz ayarı), her ana ekran | Koyu tema lacivert; açık tema bozulmadan; okunurluk iyi |
| T2 | Yazı tipi | Her yerde Instrument Sans; kutu ya da eksik karakter yok (6 dil: tr, es, pt, de, fr özel harfleri) |
| T3 | Büyük yazı: iOS Ayarlar Ekran ve Metin Boyutu en büyük (Erişilebilir boyutlar kapalı ve açık), Android Yazı tipi boyutu en büyük | Kesik yazı yok, düğmeler taşmaz, gerekirse kaydırılır; drop sonu kartı kayar ve akış kaydırması bozulmaz |
| T4 | 320 genişlik (iPhone SE) | Başlıklar 26/29, düğmeler 46; hiçbir şey kesilmez |

## 6. Akıcılık
| Adım | Ne | Beklenen |
|---|---|---|
| P1 | Akışta 30 tanıtım hızlı kaydır (iPhone SE ve Pixel küçük) | Takılma yok; Xcode Instruments ya da `adb shell dumpsys gfxinfo com.miapera.promovote` ile kare süresi: 16 ms üstü kare oranı rapora |
| P2 | Keşfet ızgarasında 60 öğe kaydır | Akıcı; aynı ölçüm |
| P3 | Uygulama açılış süresi (soğuk) | 1.1.1 ile karşılaştır, fark rapora |

## 7. 1.2.0 paketine eklenenler (2026-12-15)
| Adım | Ne | Beklenen |
|---|---|---|
| X1 | PV-3: bir tanıtıma tahmin yap (yerel API) | Bilette seçim, sonuç tarihi ve "Scout #N" (6 dil) |
| X2 | PV-3: aynı tanıtıma 2 ve 3 başka hesapla tahmin ekle; ilk hesabın tahmin zamanını yerel veritabanında 25 saat geriye al (`npx wrangler d1 execute promovote-db --local --command "update calls set created_at = datetime('now','-25 hours') where ..."`), uygulamayı kapat aç | Bilette "2 scouts called after you" (oran yok); 5 tahmine ulaşınca oran görünür, sayı satırı kalkar |
| X3 | Zinciri olmayan girişli kaşif, Zincir sekmesi | Çizim, başlık, ad kutusu ve düğme ortada; klavye açılınca kutu ve düğme klavyenin üstünde (iPhone SE ve Pro Max, Android) |
| X4 | Android `adb shell am start -a android.intent.action.VIEW -d "promovote:///?v=<slug>"` ve `promovote://?v=<slug>` | O tanıtım ilk sırada |
| X5 | Android bellek: 10 dk akış kaydır, sonra `adb shell dumpsys meminfo com.miapera.promovote` (TOTAL PSS) | 1.1.1 ile aynı akışla karşılaştır, fark rapora; sürekli artış yok |
| X6 | iOS UIScene: Xcode derleme günlüğünde ve çalışırken konsolda "UIScene lifecycle" uyarısı (`xcrun simctl spawn <UDID> log stream --predicate 'eventMessage CONTAINS "UIScene"'`) | Uyarı varsa aynen rapora (Xcode 27 ile zorunlu olacak); yoksa "yok" |
| X7 | Metin anahtarı temizliği sonrası 6 dilde her ana ekran | Hiçbir yerde ham anahtar adı (ör. `drop_end_t`) görünmez |
| X8 | Mağaza görüntüleri: `docs/store/1.2.0-gonderim.md` çekim listesi (iPhone 16 Pro Max 1320x2868, Pixel 9 Pro XL 1344x2992; 6 dil; ham, çerçevesiz; durum çubuğu 9:41) | `store/assets/1.2.0/` altında 6 dil x 6 ekran x 2 mağaza; kişisel bilgi yok |

## Rapor
`docs/review/2026-12-mac-test-ui-1.2/REPORT.md`: önce özet (GEÇTİ / GEÇMEDİ sayıları), sonra iki liste: **Geçti** ve **Denenmedi** (sebebiyle), sonra GEÇMEDİ satırlar (metin, ekran görüntüsü, adım). Dal `feat/ui-1.2-codex`'e yalnız rapor ve görüntüler. CEO'ya tek satır. Bitince süreçleri kapat, `~/hq/BUILD.lock` bırak.
