# 1.2.0 kapısı, belge 1: PLAN-DURUM (ilk hal, 2026-12-21, promovote-dev)

Kapsam: 1.2.0 için ve daha önce "sonra" denen her madde. Tarama: belgeler (docs/07-todo.md, docs/store/1.1.x ve 1.2.0, YAYIN-GUNU, docs/urun, Mac kutuları ve raporu, docs/review) ve kod, feat/ui-1.2-codex b49f485. Tarayan: sonnet alt ajan (yalnız okuma); bu belgedeki iki kritik maddeyi (Google nonce, Apple revoke) kodda ben doğruladım. Canlı servis ve mağaza paneli okunmadı: o satırlar BELİRSİZ.
Durumlar: BİTTİ (commit ya da dosya kanıtı), ÇIKARILDI (karar var), AÇIK, BELİRSİZ.

## A. 1.2.0'a söz verilenler (uygulama ve API): hepsi BİTTİ
| Madde | Durum | Kanıt |
|---|---|---|
| 1.1.2 düzeltmeleri (PV-1, 2, 4, 7, 9, 15, 16, 20, çoğullar) | BİTTİ | 967a5fd; Mac raporu E1 ile E10 (E9 Android denenmedi) |
| Yeni tasarım: 4 sekme, Düello bağlantısı, Zincir 3 bölme, lacivert, tek yazı | BİTTİ | cbdfa32, efe525e, c6ea049 |
| promovote.com/zincir uygulama bağlantısı (Android) | BİTTİ | app.json intentFilters |
| PV-3 "Scout #N" ve "senden sonra N kaşif" | BİTTİ | 29a104e, d852e9f; API canlıda 30b32089 |
| "No chain yet" düzeni, Android `?v=` ilk tanıtım | BİTTİ | Mac raporu X3, X4 |
| Kullanılmayan metin anahtarları | BİTTİ | tests/i18n-keys.test.mjs |
| Xcode 27 UIScene kontrolü | BİTTİ | Mac raporu X6 |
| Olay seti, cihaz başına tek kimlik, test cihazı işareti | BİTTİ | 08298eb, 75563e9 |
| Kullanıcı adı kontrolü görünür, geri deneme, profil çevrimdışı kaybolmaz | BİTTİ | 105efce, 4666dcb |
| Hesap silme sözü (30 gün, geri girişte iptal) | BİTTİ | 90c5b61, 9a81fc7, API canlı |
| Davet: kod alanı, girişten sonra koltuk, eksik profil mesajı, tek adresli paylaşım, eski ekran | BİTTİ | 1764ee7, 40e2047, c4eec00 (denetim), b49f485 |
| Mağaza görselleri 6 dil | BİTTİ, bir eksik | codex/art 6c0ccd7; Android es 05 ÇIKARILDI (CEO: 5 görselle) ; 02/03 tarihli kalır (CEO) |
| Sürüm notu 6 dil, App Review notu | BİTTİ (taslak) | docs/prompts/magaza-gonderim-1.2.0.md; ana dil kontrolü yok |

## B. Testte denenmeyen satırlar (sahip kuralı: denenmeden "tam" sayılmaz)
| Satır | Durum | Not |
|---|---|---|
| Mac R10 (çevrimdışı davet, 401 gizlilik, yavaş ağ, üretici düzenleme), R11 (Google kayıt uçtan uca), R12, R13, R14 | **Tarayıcı testi + denetimle kapandı, cihazda denenmedi** (CEO kararı 2026-12-21; "geçti" değil) | Sahip simülatör turlarını iptal etti. Tek istisna: Android kayıt kanıtı kutusu (`docs/prompts/mac-android-kayit-kaniti-1.2.0.md`), CEO şartı |
| Mac raporunda denenmeyenler: E9 Android, iOS universal link (imzalı derleme ister), 1.1.1 hız karşılaştırması, T3 iOS en büyük yazı zincirle | AÇIK | imzalı derleme gerektirenler derlemeden sonra TestFlight ve iç testte |
| **Android Google kayıt sonu (R11a)** | **BÜYÜK KISMI KAPANDI** | Emülatörde kayıt sonuna kadar gitti (A, A2, B, D). Canlıdaki kök neden kanıtlanmadı; gerçek Google girişi imzalı derlemede denenecek |
| Android vitals bellek ölçümü | BELİRSİZ | emülatörde sabit; Play vitals okunmadı |

## C. Eskiden söz verilip AÇIK kalanlar (1.2.0'ı bekletmez, karar gerekir)
| Madde | Kaynak | Durum | Öneri |
|---|---|---|---|
| **Google girişinde nonce** ("bir sonraki derlemeden önce", 2026-10-09) | docs/07-todo.md:6, review/security-2026-10-09 | AÇIK, 1.2.0'a ALINAMADI | Ücretsiz @react-native-google-signin 16.1.5'te nonce yok (yalnız ücretli sürümde). CEO 2026-12-21: ücretli lisans yok; sonraki sürüm listesinde "ücretsiz yol çıkarsa"; bugünkü imza, alıcı ve süre doğrulaması yeterli kabul |
| **Apple hesap silmede token iptali** (Apple kuralı 5.1.1(v)) | docs/07-todo.md:49 | SONRAKİ SÜRÜM (CEO 2026-12-21) | Sahipten gereken: Apple Developer'da Sign in with Apple için bir Key (.p8, Key ID), Team ID, Services ID / client id; anahtar Worker secret olarak girilir, sohbete yazılmaz |
| Android uygulama bağlantıları `/?v=`, `/@handle`; masaüstü QR | DAVET:38 | AÇIK | sonraki sürüm |
| Misafir hatırlatması, "kalan çağrı" yazısı | review/2026-11-26-1.0.3 | AÇIK | sonraki sürüm |
| Sunucu bildirimi (takip, sonuç) | todo:46 | Kısmen (yarış haberleri bitti) | sonraki |
| Pro, hikâyeler, koleksiyonlar; Hits; "neden" notu | todo:45-48 | AÇIK | yol haritası, 1.2 ile ilgisi yok |
| Yükleme: Android sıkıştırma, ilerleme çubuğu, otomatik tarama | todo:31 | AÇIK | sonraki |
| Davet sayfasında zincir bayrağı, üretici stüdyosunda zincir ilgisi | review/2026-12-08-1.1.0 | AÇIK | sonraki |
| Düello ayrı sekme | todo:39 | ÇIKARILDI | 1.2'de akış bağlantısı |
| Maya ve Kai | todo:34 | ÇIKARILDI | |

## C2. Giriş ve oturum denetimi (CEO 2026-12-21, ayrıntı depoda değil)
| Madde | Durum |
|---|---|
| Çıkışta sağlayıcı oturumu, girişten sonraki hesap okumasının yeniden denenmesi, küçük harfli davet bağlantısı, misafir tahminlerinin tek hesaba gitmesi, oturumun tazelenmesi, giriş isteklerine süre sınırı | BİTTİ, 1.2.0 (testli; cihazda emülatör kutusu Yol D) |
| Farklı giriş sağlayıcılarıyla aynı kişinin hesabı; yaş kontrolünde gün; girişten önce bekleyen işlem | SONRAKİ SÜRÜM (öneri CEO'da) |
| İnceleme hesabının sabit kodu yalnız o hesaba bağlı mı | KONTROL EDİLDİ: evet |

## D. Mağaza ve hukuk
| Madde | Durum |
|---|---|
| App Privacy / Data safety'de Analytics amacı (yeni olay sayımları) | AÇIK, gönderim günü masaüstü (kutu C) |
| iOS yayın türü, Android yüzde | AÇIK, sahip kararı |
| Purchase History kaldırma, Photos/Videos | BELİRSİZ (panel) |
| Apple yeni yaş soruları (12 Ocak 2027'ye kadar) | BELİRSİZ (panel); 1.2.0 gönderiminde masaüstü baksın |
| Mağaza açıklamalarının sonunda Gizlilik ve Şartlar bağlantıları | BELİRSİZ; gönderim kutusuna eklenecek |
| DMCA ajan kaydı | AÇIK (büyük olasılıkla) |
| Şartlar, Gizlilik, kurallar avukat incelemesi | AÇIK (lansman öncesi) |
| Play imza ve yükleme SHA-256, Apple Team ID doğrulama | BELİRSİZ (sahip paneli) |

## E. Web (uygulamadan bağımsız)
| Madde | Durum |
|---|---|
| Yeni davet sayfası (feat/davet-web b967ac1) | AÇIK, yayın paketi hazır, sahip evet'i |
| AASA'ya `/zincir` | AÇIK, doğru: 1.2.0 App Store'da yayınlanınca |
| Davet sayfasına "Kodu Zincir sekmesine yaz" satırı | AÇIK, 1.2.0 yayınından sonra |
| Kampanya bağlantıları, mağaza tıklama sayacı, /get sayfası, bekleme listesine e-posta | AÇIK ya da BELİRSİZ, büyüme işi |

## F. 1.2.0 derlemesini gerçekten bekletenler (özet)
1. feat/ui-1.2-codex'in paylaşılan derleme dalına birleşmesi ve kontroller (tsc, lint, testler) derleme günü.
2. TEST belgesi (27 Aralık): tarayıcıda kayıt, oy, davet, zincir; 1.1.1'den yükseltme; 6 dil.
3. B bölümündeki denenmeyen satırlar için CEO kararı.
4. Karar istenen iki güvenlik sözü: Google nonce (1.2.0'a alınsın mı), Apple revoke (anahtar).
5. Davranış bulgusu (DAVRANIS 3): hiçbir çağrı puanlanamıyor; API kararı, derlemeyi bekletmez ama 1.2.0'ın "oyun" değeri buna bağlı.
