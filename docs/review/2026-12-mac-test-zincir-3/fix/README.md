# Mac mini testi 3. tur: düzeltmelerin kanıtı (11 Aralık 2026)

Web derlemesi (Expo web, Chromium, 375x667, koyu), örnek verilerle (API cevapları tarayıcıda taklit edildi, gerçek
API'ye bir şey gitmedi). 6 dil. `<dil>-375-koyu.jpg` soldan sağa:
1. Tanıtım penceresi (başlık ve cümle artık tek okunan parça, görünüm aynı).
2. Zincir ekranı, çoğul: 3 katılan, 2 sayılan, 2 senin sayende canlı ("se unieron", "ont rejoint", "entraram").
3. Zincir ekranı, tekil: 1, 1, 1 ("se unió", "a rejoint", "entrou").
4. Profil internetsiz açılış: zincir kartında ve hesap kartında "You are offline".
5. İnternet geri geldi, "Try again"e basıldı: hesap geldi, **zincir kartındaki "You are offline" sekme değişmeden kalktı.**

| Bulgu (3. tur) | Durum | Kanıt |
|---|---|---|
| Kontrol 1: TalkBack ilk odağı cümlede (8 açılışın 6'sı) | düzeltildi, telefonda doğrulanmadı | Başlık ve cümle tek erişilebilir öğe oldu (`introA11y`): TalkBack'in konabileceği ayrı bir cümle yok, hep önce başlık okunur. Süreye bağlı değil. Test `apps/mobile/tests/mac-test-3.test.mjs` |
| Kontrol 3: internet gelince zincir kartında "You are offline" kalıyor | düzeltildi | Kart artık şu üç anda yeniden okunur: hesap geri gelince, ağ geri gelince (expo-network), uygulama öne gelince. İlk okuma yine düşerse 3 ve 10 saniye sonra tekrar. Hesap da öne gelişte yeniden okunur. Kare 5; test (`rereadMe`, `rereadChainCard`, `cameBack`) |
| Android 6 dil: büyük sayının altında "2 se unió", "2 entrou", "2 a rejoint" (ekran 05) | düzeltildi | `z_joined`, `z_counted`, `z_through` için tekil ve çoğul (es, pt, fr; en, de aynı; tr tek biçim). Kare 2 ve 3; test |
| Bağımsız inceleme bulguları | düzeltildi | Aynı anda iki okuma iyi cevabı silmesin (hesap ve kart), kartsız başarısız okuma da yeniden okunur, kayıtlı kopya başarısız okumadan sonra "offline" işaretli gelir, kartta da 3 ve 10 saniye tekrarı |

Not: web'de ağ dinleyicisi çalışmaz (yalnız telefonda), web'de görülen yol "hesap geri gelince kart yeniden okunur" yoludur.
TalkBack ve VoiceOver için son söz Mac mini 4. turun.
