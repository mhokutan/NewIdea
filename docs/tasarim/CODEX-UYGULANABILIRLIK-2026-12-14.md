# Codex tasarım teslimi (codex/ui-gorsel d386f93e): uygulanabilirlik notu ve karar listesi

2026-12-14, promovote-dev. Kaynak: `design-refs/2026-12-14/` (TASARIM.md, 42 ekran). Bu belge kod değil; neyin aynen bağlanacağını, neyin veri istediğini ve neyin sahibin kararı olduğunu söyler.

## Genel uyumsuzluklar (bütün ekranlar)
* **Logo:** tasarımlar eski logoyu çiziyor (çembersiz sarı çift ok). Canlı marka B: lacivert daire, üstte sarı, altta beyaz ok (8 Aralık sahip kararı). Kodda B kalır.
* **Yazı tipi:** öneri Instrument Sans; görseller Segoe UI ile çizilmiş. Uygulama bugün başlık ve düğmelerde Geist (Bold, SemiBold), zincir ekranlarında kendi yazı tiplerini (Big Shoulders Display ve Instrument Sans), gövdede sistem yazı tipini kullanıyor. Yazı tipi değişimi ayrı karar (paket boyutu, 6 dil karakterleri).
* **Tema:** tasarım hep lacivert. Uygulamada açık ve koyu tema var (`theme.ts`, sistem tercihi); video ekranları zaten hep koyu. Bütün uygulamanın laciverte geçmesi karar listesinde.
* **Örnek veri:** tasarımdaki tarih, oran, saat ve takım adları örnek. Kodda hepsi API'den; yoksa satır gizlenir.

## Ekran ekran

| Ekran | Aynen bağlanır | Veri ister | Karar ister | feat/ui-1.1.2 ile çakışma |
|---|---|---|---|---|
| akis | Üstteki katmanların azaltılması, iki tahmin düğmesinin sabit sırası, ilk açılışta davet yok | Süre ve başlık: var | Videonun kart içine alınması (tam ekran yerine); üretici adı, Takip, Kaydet, Paylaş'ın akıştan kalkması; Düello'nun üst bağlantıya taşınması; Takip, Yeni, Ekip seçimi sekmelerinin kalkması | PV-1 (ilk açılış penceresi) 1.1.2'de yapıldı, aynı yönde |
| tahmin | Seçim + gerçek sonuç tarihi + "Sonraki video"; kayıt hatasında onay yok, tekrar dene | Sonuç tarihi: var (`resolvesAt`). Topluluk oranı: var ama eşik 5; canlıda 5+ tahminli tanıtım **0**, bu yüzden satır bugün hiç görünmez | Oranı eşik altında göstermek (gizlilik, önermiyorum; bkz. `docs/urun/PV-3-ONERI-2026-12-14.md`) | Yok |
| drop | 7/7 sayaç, "Bugünlük tamam", Yeni seçki ve İlk sonuç satırları, Keşfet düğmesi, tek davet satırı | Yeni seçki: sunucu UTC gece yarısı değiştiriyor; tasarımdaki "Yarın 10.00" doğru değil, New York'ta "bugün 19.00" (yerel saatle gösterilir). İlk sonuç: var | Yok | PV-9 1.1.2'de mantık olarak yapıldı (`drop-end.ts`); 1.2 dalı yalnız görünümü uyarlar |
| zincirim | Aktif halka + sezon hedefi bir arada, 5 koltuk durumu | Var (`/v1/me/chain`) | Ekranın Zincirim, Davetler, Yarış diye üç bölmeye inmesi; Dal ve Tırmanış'ın Zincirim içine alınması (bugün 5 sekme) | PV-2 misafir yolu 1.1.2'de yapıldı |
| yaris | Liderle ölçekli çubuklar, kendi satırın sarı ve "Sen", boşsa hayali rakip yok | Var (`/v1/chains/leaderboard`); bugün liste boş, dürüst boş hal gösterilir | Yok | Yok |
| kesfet | Başlık ve kategori resmin altında opak zeminde, kontrast | Var | Sağ üstte "Kategoriler" bağlantısı (bugün kategori hapları) küçük karar | PV-16 hata görünümü 1.1.2'de |
| web ana | Yok (bütün sayfa yeni kurgu) | Bugünün seçkisinden ilk video: var | **Ana sayfanın yeniden kurulması** | Yok |
| web zincir | İki kolon masaüstü, tek kolon telefon, 3 adım, kurallar seçili dilde | Sezon hedefi 1.000, gerçek liste API'den | Yok (misafir görünümü) | Canlı /zincir misafir sayfası 13 Aralık'ta yazıldı; üstüne kurulur |

## Sahibin kararı gerekenler (kodlanmadı)
1. **Ana gezinme:** Akış, Keşfet, Zincir, Profil; Düello alt sekmeden çıkıp üst bağlantıya. (Düello bugün sekme; sahibin 16 Ekim kararıyla sekme oldu.)
2. **Zincir ekranı:** beş sekme (Zincir, Koltuklar, Dal, Yarış, Tırmanış) yerine üç bölme (Zincirim, Davetler, Yarış); Dal ve Tırmanış Zincirim içinden açılır.
3. **Tema:** bütün uygulama lacivert mi olsun? Açık tema ne olacak: (a) kalksın, hep lacivert; (b) kalsın, lacivert yalnız koyu temada; (c) ayarlarda seçenek, varsayılan lacivert. Öneri (b): bugünkü sistem tercihine saygı, koyu tema laciverte çekilir.
4. **Web ana sayfanın yeniden kurulması:** üreticinin videosu yerine "Sence hangisi patlayacak?" başlığı, bugünün seçkisinden ilk video ve iki seçim. Keşfet, Düello, üretici ve yasal bağlantıları menüde kalır.
5. **Akışta tam ekran yerine kart video**, üretici adı ve Takip, Kaydet, Paylaş'ın akıştan kalkıp menüye girmesi; Takip, Yeni, Ekip seçimi sekmelerinin kalkması. (Kaydet ve Takip sayıları profilde gösteriliyor; kalkarsa bu sayılar düşer.)
6. **Yazı tipi:** bütün uygulamada tek aile (Instrument Sans) mı, yoksa bugünkü Geist başlıklar mı kalsın.

## Güvenli olarak bağlananlar (dallar)
* Uygulama: `feat/ui-1.2-codex` (1.1.2 dalının üstünde): akış katmanlarının azaltılması (tam ekran kalır), tahmin sonrası kart, drop sonu kartı görünümü, Keşfet kontrastı.
* Web: `feat/web-zincir-codex` (canlı site tabanı): /zincir misafir sayfası iki kolon, 6 dil, gerçek tarayıcıda 390 ve 1440 ekran görüntüleri.
