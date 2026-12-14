# Web dağıtım öncesi kontrol listesi: yeni ana sayfa, /izle, /zincir (Codex tasarımı)

Dal: `feat/web-zincir-codex`. Dağıtım yalnız sahibin evet'iyle. Kontrolü dağıtımdan ÖNCE yerelde (wrangler dev + Playwright, gerçek api.promovote.com, salt okuma), dağıtımdan SONRA masaüstü tarayıcıda canlıda tekrarla. Her satır GEÇTİ olmadan dağıtım yok.

## Önce
| # | Kontrol | Nasıl | Geçer |
|---|---|---|---|
| 1 | Canlı taban | `wrangler deployments list`: son sürüm benim bildiğim mi (bugün 4e02398f); değilse aradaki değişikliği dala birleştir | Fark yok ya da birleşti |
| 2 | Geri alma sürümü | Son canlı sürüm numarasını yaz | Not edildi |
| 3 | Testler | `node --test tests/*.test.mjs` (ofis ayrı), canlı API uçtan uca dahil | Hepsi geçer |

## Sayfalar (6 dil x 2 boyut, gerçek tarayıcı)
| # | Sayfa | Boyut | Geçer |
|---|---|---|---|
| 4 | `/?lang=tr,en,es,pt,de,fr` | 390 ve 1440 | Taşma yok, kesik yazı yok, sayfa dilinde, gerçek seçki oynuyor, uydurma veri yok |
| 5 | `/zincir?lang=...` | 390 ve 1440 | Misafir sayfası, gerçek sıralama ya da dürüst boş hal, "zincir yüklenmedi" YOK |
| 6 | `/izle?lang=...` | 390 ve 1440 | Eski tam ekran akış çalışıyor; ana sayfadaki "Hepsini izle" buraya gidiyor |
| 7 | `/z/<gerçek kod>` ve `/z/ABCDEFGH2` | 390 | Gerçek davet ya da "Davet bulunamadı", sayfa dilinde |

## Teknik
| # | Kontrol | Geçer |
|---|---|---|
| 8 | `/?v=<slug>` paylaşım bağlantısı (bir site tanıtımı, bir yalnız API tanıtımı) | O tanıtım ilk sırada açılır |
| 9 | `/terms`, `/privacy`, `/copyright`, `/guidelines`, `/zincir-kurallar?lang=tr` | 200; terms'te "Draft" yok, `#age` ve `#race` var |
| 10 | `/.well-known/apple-app-site-association` | 200 JSON; `/z/*` var (CHAINS_ON açık); **`/zincir` YOK** (1.1.2 yayına girene kadar eklenmez) |
| 11 | `/.well-known/assetlinks.json` | 200 JSON, `com.miapera.promovote`, Play imza parmak izi |
| 12 | `/favicon.ico`, `/favicon.svg` | 200, yeni simge |
| 13 | CSP ile API çağrısı | Ana sayfa, /izle, /zincir, /z: konsolda CSP hatası yok, `connect-src` içinde `https://api.promovote.com` var (13 Aralık "zincir yüklenmedi" hatasının kökü buydu). Misafirde `/v1/me/chain` 401 konsolda görünebilir, beklenen |
| 14 | Ziyaret sayacı | Ana sayfa ve /izle'de `v.js` var; admin sayfasında sayılmıyor |
| 15 | Akıllı Uygulama Bandı | iPhone görünümünde var |
| 16 | Yarış anahtarı | CHAINS_ON açıkken menüde "Zincir yarışı" görünür; yerelde kapalıyken gizli ve /zincir 404 |

## Sonra
| # | Kontrol | Geçer |
|---|---|---|
| 17 | Masaüstü canlıda 4 ile 13'ü tekrarlar (en az tr ve en) | Hepsi geçer |
| 18 | Sorun olursa | `npx wrangler rollback <2. satırdaki sürüm>` |
| 19 | CEO'ya ve ofis odasına tek satır | Yazıldı |

## Sonraki sürüme kalan
* AASA'ya `/zincir` eklemek: 1.1.2 (dal `feat/ui-1.1.2` cae43cd: `app/zincir.tsx` yönlendirmesi ve Android app link) mağazada yayına girdikten sonra, küçük ayrı dağıtım. Erken eklenirse eski uygulamada iPhone kullanıcısı "bulunamadı" ekranı görür.
