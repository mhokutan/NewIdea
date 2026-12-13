**YALNIZ MAC MINI. Windows'ta emülatör ya da simülatör ASLA başlatma. Bu kutu Windows'taki bir masaüstü Claude oturumundan çalışır: Mac mini'ye terminalden (SSH) bağlanırsın ve her şeyi orada çalıştırırsın. Mac mini'ye bağlanamazsan DUR, hiçbir şey başlatma ve bunu rapora yaz.** (Kurucu kuralı, 2026-12-07 ve 2026-12-08, kalıcı.)

# Masaüstü kutusu: PromoVote 1.1.0 Mac mini testi, beşinci tur: TAM TARAMA

Hazırlandı 2026-12-11. Tek başına anlaşılır. Sadece sahip bunun sözünü verince başla (örneğin "zincir testi 5").
Sadece yerel: mağazaya gönderim yok, dağıtım yok, canlı veritabanına yazma yok, hiçbir commit mesajında `[build ...]`
ya da `[play ...]` yok, raporda gizli anahtar yok. **Sahip kendi telefonunda test YAPMAZ.** Süre: 3 ile 4 saat.

4. tur (11 Aralık) GEÇMEDİ: `docs/review/2026-12-mac-test-zincir-4/REPORT.md`. İki bulgu düzeltildi: iOS'ta zincir
sekmesine dokununca bir sonraki sekme açılıyordu; iPhone SE'de es, de, fr dillerinde "SEND AN INVITE" düğmesinin alt
yarısı alt çubuğun arkasındaydı. Neden her turda yeni hata çıktığı: `docs/review/2026-12-mac-test-zincir-4/NEDEN.md`.
**Bu tur yalnız geçmeyenleri değil, uygulamanın TAMAMINI dokunarak tarar.**

**Kural: herhangi bir satır GEÇMEDİ ise build alınmaz.** Hata geliştirici oturumunda düzeltilir, o ekran ve ona bağlı
ekranlar yeniden taranır, sonra build.

## 0. Öncelik (süre yetmezse bu sırayla kes)
1. Zincir ekranı ve 5 sekmesi, tanıtım penceresi, davet ekranı: **6 dil** (en, es, tr, pt, de, fr), iPhone SE.
2. Uygulamanın geri kalanı: **en, tr, de** (de uzun dil), iPhone SE.
3. iPhone 17 Pro Max (ya da en büyük iPhone): en ve de, tüm ekranlar hızlı geçiş; zincir 6 dil yalnız ekran görüntüsü.
4. Android küçük ve büyük emülatör: en, tr, de; zincir 6 dil.
5. Koyu mod: zincir ve Profil, en, iki iPhone ve bir Android (ucuz olduğu için).

## 1. Yalnız cihazda görülebilenler (web ekran görüntüsü bunlara kanıt DEĞİL)
Her birini bu turda gerçek dokunuşla dene: (a) dokununca açılan sekme dokunulan sekme mi, (b) kaydırınca sekme
çubuğu doğru mu, (c) en alttaki düğme alt çubuğun ve ev çizgisinin üstünde tam mı, (d) üst yazılar saat ve pil
satırının altına giriyor mu, (e) klavye açılınca giriş alanı ve düğme görünüyor mu, (f) paylaşım penceresi açılıyor
mu, (g) bağlantıyla soğuk açılış (`promovote://chain`, `promovote://z/<kod>`), (h) açık ve koyu mod, (i) geri tuşu
(Android) ve geri kaydırma (iOS), (j) VoiceOver ve TalkBack odağı (yalnız tanıtım, 4. turda geçti; bir kez).

## 2. Kurulum (30 dakika)

### 2.1 Bağlan, kod, yerel API
1. Windows'ta terminal, Mac mini'ye SSH. Şifre yazdırma. Olmazsa dur ve yaz.
2. `cd ~/NewIdea && git fetch origin test/zincir-renk-b && git checkout -B test/zincir-renk-b origin/test/zincir-renk-b && git log --oneline -1` (rapora).
3. Yerel API 4. turdaki gibi (`docs/prompts/mac-test-zincir-renk-b.md` bölüm 2): yerel `.dev.vars`, yerel D1,
   `npx wrangler dev --local --port 8787 --var CHAINS_ON:1 --var CHAIN_INTRO_ON:1 --var CHAIN_PUSH_ON:1 --var DEV_LOG_OTP:1`.
   3. ve 4. turun yerel verisi (Fatma Ekibi: fatma, gul sayıldı, hale 2 tahmin; fatma için 6 cevaplı geri bildirim)
   duruyorsa kullan.

### 2.2 Derlemeler (Release) ve canlıya bağlanma önlemi
* iOS (4. turdaki gibi yerel ad hoc imza):
  `cd ~/NewIdea/apps/mobile && EXPO_PUBLIC_API_URL=http://localhost:8787 npx expo run:ios --configuration Release --device "iPhone SE (3rd generation)"`
  (gerekirse 4. turdaki `CODE_SIGN_IDENTITY=-` ayarı).
* Android: `EXPO_PUBLIC_API_URL=http://10.0.2.2:8787 npx expo run:android --variant release`
* **Açmadan önce zorunlu kontrol** (4. turda iOS 3 dakika canlı API'ye bağlandı):
  `grep -c "localhost:8787" <.app içindeki main.jsbundle>` 1 ya da fazla, `grep -c "api.promovote.com" <aynı dosya>` **0**.
  Android için `unzip -p <apk> assets/index.android.bundle | grep -c "10.0.2.2:8787"` ve `grep -c api.promovote.com` 0.
  Biri tutmazsa uygulamayı AÇMA, yeniden derle.

### 2.3 iOS dokunma aracı: AXe
* 4. turdan `~/.local/axe` içinde AXe v2.2.0 var: `export PATH="$HOME/.local/axe:$PATH"; axe --version`.
* Yoksa: `brew install cameroncooper/tap/axe` (Homebrew yoksa GitHub sürüm sayfasından `AXe-macOS-v<sürüm>-universal.tar.gz`
  indirip `~/.local/axe` içine aç; imza "Notarized Developer ID" olmalı, kurulumu sahibe onaylat).
* Simülatörler ve UDID: `xcrun simctl list devices available | grep -E "iPhone SE|Pro Max"` ya da `axe list-simulators`.
  Her komutta `--udid <UDID>` ver; "booted" kullanma (Mac mini'de başka oturumun simülatörü açık olabilir, ona dokunma).
* Yardımcılar (Mac'te bir kere tanımla; `jq` gerekir: `brew install jq` ya da `~/.local/bin`):
```bash
export U=<SE_UDID>; export OUT=~/NewIdea/docs/review/2026-12-mac-test-zincir-5; mkdir -p "$OUT"
APP=com.miapera.promovote
ui()   { axe describe-ui --udid "$U"; }
# Ekranda (x 0 ile ekran genişliği arası) görünen, etiketi tam bu olan ilk öğenin ortasına dokun.
tapl() { read X Y < <(ui | jq -r --arg l "$1" '[.. | objects | select((.AXLabel? // "") == $l) | select(.frame.x >= 0 and .frame.x < 500)][0].frame | if . then "\((.x + .width/2)|floor) \((.y + .height/2)|floor)" else "" end');
         if [ -n "$X" ]; then axe tap -x "$X" -y "$Y" --udid "$U"; sleep 1.2; else echo "YOK: $1"; fi; }
# Etiketi bu metni içeren bir öğe ekranda görünüyor mu (yatay kaydırmada ekran dışındaki sayfalar x < 0 ya da x >= genişlik)?
see()  { ui | jq -e --arg l "$1" '[.. | objects | select((.AXLabel? // "") | contains($l)) | select(.frame.x >= 0 and .frame.x < 500)] | length > 0' >/dev/null && echo "VAR: $1" || echo "YOK: $1"; }
# Bir öğenin alt kenarı ile diğerinin üst kenarı (en alttaki düğme alt sekmenin üstünde mi?)
gap()  { ui | jq -r --arg a "$1" --arg b "$2" '[.. | objects | select(.frame.x? >= 0 and .frame.x < 500)] as $e | ($e | map(select(.AXLabel == $a))[0].frame) as $A | ($e | map(select(.AXLabel == $b))[0].frame) as $B | "\($A.y + $A.height) <= \($B.y) : \(if ($A.y + $A.height) <= $B.y then "GEÇTİ" else "GEÇMEDİ" end)"'; }
shot() { xcrun simctl io "$U" screenshot "$OUT/$1.png" >/dev/null; }
lang() { xcrun simctl launch --terminate-running-process "$U" "$APP" -AppleLanguages "($1)" -AppleLocale "$2"; sleep 4; }   # lang de de_DE
dark() { xcrun simctl ui "$U" appearance "$1"; }   # dark ya da light
```
* Notlar: etiketi önce `ui | jq '..|.AXLabel? // empty' | sort -u` ile gör. Zincir sekmeleri ekranda BÜYÜK harfle
  yazılır ("SEATS", "KOLTUKLAR"); `tapl` ekranda görünen yazıyı ister. Etiketle bulunamayan bir şeye `axe tap -x -y`
  ile koordinatla dokun ve koordinatı rapora yaz. `axe swipe --start-x 330 --start-y 300 --end-x 40 --end-y 300 --udid "$U"`
  sola kaydırır. `axe type 'metin' --udid "$U"` yazar (4. turdaki gibi gerekirse `--layout us`).
* Dil: `lang` uygulamayı o dille yeniden başlatır. Arayüz İngilizce kalırsa yedek yol:
  `xcrun simctl spawn "$U" defaults write -g AppleLanguages -array de && xcrun simctl spawn "$U" defaults write -g AppleLocale de_DE`
  ve simülatörü yeniden başlat. Hangi yolu kullandığını rapora yaz.
* Tanıtımı yeniden görmek: uygulamayı sil, `xcrun simctl keychain "$U" reset`, yeniden kur (4. tur notu).

### 2.4 Android dokunma: adb
* İki emülatör: **küçük** (`avdmanager create avd -n small35 -k "system-images;android-35;google_apis;arm64-v8a" -d small_phone`,
  360 x 640 dp) ve **büyük** (Pixel 9 Pro XL ya da en büyük Pixel profili). `adb devices` ile seri numaraları al, her
  komutta `-s <seri>`; başka oturumun emülatörüne dokunma.
* Yardımcılar:
```bash
export S=<seri>; A="adb -s $S"
dump() { $A shell uiautomator dump /sdcard/ui.xml >/dev/null && $A pull /sdcard/ui.xml /tmp/ui.xml >/dev/null; }
cat > /tmp/ui.py <<'PY'
import sys, re, xml.etree.ElementTree as E
want, mode = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "tap")
for n in E.parse("/tmp/ui.xml").iter("node"):
    lab = n.get("text") or n.get("content-desc") or ""
    if (lab == want) if mode == "tap" else (want in lab):
        x1, y1, x2, y2 = map(int, re.findall(r"\d+", n.get("bounds")))
        if x1 < 0 or x1 >= 2000: continue
        print((x1 + x2) // 2, (y1 + y2) // 2, y2, y1); break
PY
tapa() { dump; read X Y _ < <(python3 /tmp/ui.py "$1"); if [ -n "$X" ]; then $A shell input tap "$X" "$Y"; sleep 1.2; else echo "YOK: $1"; fi; }
seea() { dump; [ -n "$(python3 /tmp/ui.py "$1" has)" ] && echo "VAR: $1" || echo "YOK: $1"; }
shota(){ $A exec-out screencap -p > "$OUT/$1.png"; }
langa(){ $A shell cmd locale set-app-locales com.miapera.promovote --locales "$1"; $A shell am force-stop com.miapera.promovote; $A shell monkey -p com.miapera.promovote 1 >/dev/null; sleep 4; }
darka(){ $A shell cmd uimode night "$1"; }   # yes ya da no
```
  `uiautomator dump` ekran dışındaki sayfaları da verebilir; `bounds` ekran genişliği dışında olanı sayma.
  Dil yolu tutmazsa: `adb root && adb shell setprop persist.sys.locale de-DE && adb shell setprop ctl.restart zygote`.
  Yazı: `$A shell input text 'Fatma'`. Geri tuşu: `$A shell input keyevent 4`.

### 2.5 Hesaplar
* Kaşif: fatma (zinciri olan, 3 katılan). Girişte kod yerel API konsoluna yazılır (`DEV_LOG_OTP:1`).
* Zinciri olmayan ikinci kaşif (yeni bir e-posta ile oluştur) "zincir başlat" ekranı için.
* Misafir (çıkış yapılmış) giriş penceresi, misafir tahmin sınırı ve "Keep your calls" için.

## 3. iOS tam tarama: iPhone SE (3. nesil), ~110 dakika

Her adımda: ne yapıldı, beklenen, GEÇTİ ya da GEÇMEDİ, ekran görüntüsü adı. Ekran görüntüsü adı:
`ios-se-<dil>-<adım>.png` (örnek `ios-se-de-Z3-seats.png`).

### 3.Z Zincir: 6 dil (sıra en, es, tr, pt, de, fr), her dilde ~8 dakika
`lang en en_US` (es es_ES, tr tr_TR, pt pt_BR, de de_DE, fr fr_FR), fatma girişli. Profil sekmesi, zincir kartına dokun.

| Adım | Yap | Beklenen |
|---|---|---|
| Z1 | Zincir ekranı açılır, CHAIN sekmesinde | Takım adı, büyük sayı, sayı satırı ("3 joined, 1 counted, 1 live through you" ve dildeki karşılığı) |
| Z2 | `gap "<davet düğmesi>" "<CHAIN sekmesi>"` (düğme etiketi: Send an invite, Enviar una invitación, Davet gönder, Enviar um convite, Einladung senden, Envoyer une invitation) | GEÇTİ: düğmenin alt kenarı sekme çubuğunun üstünde, düğme ilk bakışta tam görünür (4. tur bulgusu) |
| Z3 | **Dokunma matrisi:** CHAIN'den başla; sırayla SEATS, BRANCH, RACE, CLIMB, CHAIN, CLIMB, SEATS, RACE, CHAIN, BRANCH sekmesine `tapl` ile dokun. Her dokunuştan sonra `see` ile o sayfanın başlığı | Her dokunuşta **dokunulan** sekme açılır, sarı işaret onun üstünde. Başlıklar: SEATS "Five seats. That is all.", BRANCH "<n> live of <m>", RACE "First to one thousand", CLIMB "The climb" (dildeki karşılıkları büyük harfle). Bir sonraki sekme açılırsa GEÇMEDİ (4. tur bulgusu) |
| Z4 | Hızlı çift dokunuş: SEATS'e dokun ve 0,3 sn içinde RACE'e dokun | RACE açılır ve kalır, ekran geri zıplamaz |
| Z5 | Kaydırma: CHAIN'den 4 kez sola kaydır, sonra 4 kez sağa | Her kaydırmada sekme çubuğu bir yana geçer, sayfa ile çubuk aynı |
| Z6 | Kaydırmanın ortasında bırak (yarım sayfa, `axe swipe` kısa mesafe) | Sayfa en yakın sekmeye oturur, çubuk o sekmeyi gösterir |
| Z7 | SEATS: "share" satırına dokun | Paylaşım penceresi açılır; kapat. Boş koltukta "invite" dokunuşu bir davet yapar ya da koltuk yoksa uyarı |
| Z8 | BRANCH: ağaçta bir kişiye dokun | Alttaki satırda adı ve durumu; boşluğa dokunca "sen"e döner |
| Z9 | RACE: başka bir zincire dokun | Şikâyet penceresi, 4 seçenek ve İptal görünür; İptal kapatır |
| Z10 | CLIMB: aşağı kaydır | Son satır ("99 links to 100" ve sponsor notu) tam görünür, alt çubuğun arkasında kalmaz |
| Z11 | Her sekmede aşağı çek (yenile) | Yenilenir, sekme değişmez |
| Z12 | Üstteki "Race rules" | Uygulama içi tarayıcıda kurallar sayfası açılır (yerelde 404 olabilir: "açıldı" yeter); kapat, aynı sekmeye dönülür |
| Z13 | Sol üst geri oku | Profil'e döner |

Yalnız en dilinde ek: `xcrun simctl terminate "$U" $APP`, sonra `xcrun simctl openurl "$U" "promovote://chain?v=3"`: soğuk
açılış RACE sekmesinde, sekme çubuğu RACE'i gösterir; geri oku ana sayfaya götürür. `promovote://chain` ile CHAIN.

### 3.D Zincir başlat ve davet: 6 dil, her dilde ~3 dakika
| Adım | Yap | Beklenen |
|---|---|---|
| D1 | Zinciri olmayan kaşifle zincir ekranı | "Henüz zincir yok" durumu, ad alanı, "START A CHAIN" düğmesi tam görünür |
| D2 | Ad alanına dokun, `axe type` ile ad yaz | Klavye açılınca alan ve düğme görünür kalır (gerekirse kaydırılabilir) |
| D3 | fatma'nın bir davet kodunu (Koltuklar, share) `xcrun simctl openurl "$U" "promovote://z/<kod>"` ile aç, soğuk ve sıcak | Davet ekranı: başlık, bilet, "Take the seat" (dildeki karşılığı) düğmesi tam görünür; uzun adla da sayfa kayar, düğme kesilmez |
| D4 | fatma kendi davetini açar | "THIS IS YOUR INVITE" ve paylaş düğmesi |
| D5 | Geri oku | Bir önceki ekrana ya da ana sayfaya |

### 3.T Tanıtım penceresi: 6 dil, her dilde ~2 dakika
Her dil için: uygulamayı sil, `xcrun simctl keychain "$U" reset`, kur, `lang <dil> <yerel>`.
| Adım | Yap | Beklenen |
|---|---|---|
| T1 | Açılış | Tanıtım penceresi: zincir çizimi, başlık, cümle ("... 1,000 live members", dildeki sayı biçimi), "Start your chain", "Later"; hiçbir yazı kesik değil |
| T2 | "Later" | Pencere kapanır, akış görünür; uygulamayı kapat aç: pencere bir daha çıkmaz |
| T3 | (yalnız en ve de) yeniden kur, "Start your chain" | Misafirse giriş penceresi, girişliyse zincir ekranı |

### 3.A Uygulamanın geri kalanı: en, tr, de (her dil ~12 dakika)
| Adım | Ekran | Yap | Beklenen |
|---|---|---|---|
| A1 | Alt sekmeler | Feed, Duel, Explore, Profile sekmelerine sırayla dokun, sonra ters sırayla | Her dokunuşta dokunulan sekme açılır |
| A2 | Akış: Today's Drop | Videoyu izle, yukarı kaydır, 7 tanıtımı bitir | İlerleme, bitiş kartı ("keep watching"), alt tahmin çubuğu ev çizgisinin üstünde |
| A3 | Akış üst sekmeleri | Today's Drop, Following, New, Team picks | Her biri açılır; boşsa boş durum yazısı |
| A4 | Tahmin | "Will blow up" ya da "Not for me" | Bilet görünür. Misafirken 3 tahmin, 4.'de "Keep your calls" penceresi, "Sign in" giriş penceresini açar |
| A5 | Şikâyet | Sağdaki "more" düğmesi, "Report" | Şikâyet penceresi, seçenekler ve İptal; gönderince teşekkür |
| A6 | Sola kaydır | Aynı üreticinin diğer tanıtımları | Doğru üretici |
| A7 | Duel | İki video, birine dokun (ses), "This one blows up" | Seçim sonrası bir sonraki düello kendiliğinden gelir |
| A8 | Explore | Creators ve Charts bölümleri, bir kategori, bir üretici | Üretici sayfası açılır; bağlantılar yalnız üretici sayfasında |
| A9 | Profil (fatma) | Zincir kartı, Calls ve diğer bölüm sekmeleri, bir tahmine dokun | Kart sayıları doğru, dokunulan bölüm açılır, tahmin videoyu açar |
| A10 | Etkinlik | Zil simgesi | Etkinlik listesi, geri |
| A11 | Ayarlar | Çark simgesi | Pencere: Edit profile, hatırlatma, Race news, Appearance, Sign out, Delete account, Cancel; Cancel kapatır |
| A12 | Görünüm | Appearance: Dark, sonra Light, sonra System | Uygulama anında koyu ve açık olur |
| A13 | Profili düzenle | Ad alanına yaz, kaydetmeden geri | Klavye alanı örtmez |
| A14 | Geri bildirim | Profil'deki geri bildirim satırı, kategori seç, yaz, gönder; 6 cevaplı listeyi kaydır | Teşekkür; listede yazılar saat satırının altına girmez |
| A15 | Giriş penceresi | Çıkış yap, "Sign in" | Apple, Google ve e-posta seçenekleri tam görünür; kapat |
| A16 | Yasal | Profil altındaki Privacy ve Terms | Tarayıcıda açılır, geri |
| A17 | Hesap silme | Delete account | Onay sorusu çıkar; **İptal et** (silme) |

### 3.K Koyu mod (en, ~5 dakika)
`dark dark`: Z1, Z3 (yalnız 5 dokunuş), A9, A11 ekran görüntüsü. Yazılar okunur, beyaz zeminde beyaz yazı yok. `dark light`.

## 4. iOS: iPhone 17 Pro Max (ya da en büyük iPhone), ~35 dakika
`U=<PROMAX_UDID>`. en ve de: 3.Z (Z1 ile Z6), 3.A (A1, A2, A7, A8, A11). Diğer 4 dil: yalnız Z1 ve Z3 ekran görüntüsü.
Beklenen aynı; büyük ekranda çizim 420 yüksekliğinde kalır, düğme yine sekme çubuğunun üstünde.

## 5. Android, ~50 dakika
Küçük emülatör: 3.Z (6 dil, `tapa`, `seea`, `langa`), 3.D ve 3.T (en, tr, de), 3.A (en, tr, de; A1, A2, A4, A5, A7,
A8, A11, A14, A15). Büyük emülatör: en ve de, 3.Z ve 3.A hızlı geçiş. Ek beklenenler:
* Geri tuşu (`keyevent 4`): şikâyet penceresini, ayarlar penceresini ve tanıtımı kapatır; zincir ekranından Profil'e döner.
* Alt sistem çubuğu (üç düğme ya da hareket çizgisi) zincir sekme çubuğunun ve en alttaki düğmenin üstüne binmez.
* Koyu mod: `darka yes`, Z1 ve A9; `darka no`.

## 6. Doğrulanamayacaklar (yalnız not)
* iOS'ta internet kesilince ve gelince zincir kartı: simülatör Mac'in ağını kullanır, kesmek SSH'ı da keser. Android'de
  4. turda GEÇTİ. Bu turda yapılmaz, raporda "doğrulanamadı, neden" yazılır.
* Yarış haberleri: `apps/mobile/google-services.json` yoksa "ANAHTAR BEKLİYOR".

## 7. Sonuç tablosu (rapora kopyala, her hücre GEÇTİ, GEÇMEDİ, "doğrulanamadı" ya da "yapılmadı")

| Bölüm | iOS SE en | es | tr | pt | de | fr | iOS Pro Max en | de | And. küçük en | tr | de | And. büyük en | de |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Z1 Zincir açılış | | | | | | | | | | | | | |
| Z2 Davet düğmesi tam | | | | | | | | | | | | | |
| Z3 Dokunma matrisi (10 dokunuş) | | | | | | | | | | | | | |
| Z4 Hızlı çift dokunuş | | | | | | | | | | | | | |
| Z5 Z6 Kaydırma | | | | | | | | | | | | | |
| Z7 ile Z13 Sekme içi | | | | | | | | | | | | | |
| D Zincir başlat ve davet | | | | | | | | | | | | | |
| T Tanıtım | | | | | | | | | | | | | |
| A1 ile A17 (dilde yapıldıysa) | | | | | | | | | | | | | |
| K Koyu mod | | | | | | | | | | | | | |

Ayrıca her GEÇMEDİ için bir satır: adım, cihaz, dil, ne oldu, beklenen, ekran görüntüsü adı, varsa `describe-ui` ya da
`uiautomator` çıktısından ilgili satır (koordinatlar).

## 8. Rapor ve kapanış
* `docs/review/2026-12-mac-test-zincir-5/REPORT.md`, Türkçe, sade, tire yok: en üstte **GEÇTİ** ya da **GEÇMEDİ**,
  commit, cihazlar ve UDID'ler (yalnız model adı yeter), araç sürümleri (AXe, adb), sonuç tablosu, GEÇMEDİ satırları.
  Ekran görüntüleri aynı klasörde; çok kareyi bir araya getirirken her dil ya da adım için bir kare yeter.
* Commit ve push `test/zincir-renk-b` dalına (build işareti yok, gizli değer yok).
* Yerel API'yi durdur, kendi açtığın simülatör ve emülatörleri kapat (başka oturumunkilere dokunma).
* **GEÇTİ ise** mağaza ekran görüntülerini çek (4. tur kutusu bölüm 2: iPhone Pro Max 6 dil, Akış, Düello, Keşfet, bir
  üretici sayfası, Zincir, Yarış; `store/assets/1.1.0/<lang>/`; Android `store/assets/1.1.0/android/<lang>/`) ve sahibe tek
  satır: "Mac tam taraması geçti, geliştirici oturumuna 'build al' yazabilirsin."
* **GEÇMEDİ ise** build yok; rapor geliştirici oturumuna gider, düzeltme sonrası yalnız ilgili bölümler ve onlara bağlı
  ekranlar yeniden taranır.
