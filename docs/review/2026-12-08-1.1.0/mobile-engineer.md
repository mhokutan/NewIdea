# Mobil mühendis incelemesi, 1.1.0 (2026-12-08)

İki uzman: A (çökme, performans, çevrimdışı ve hata durumları), B (mağaza build riski).

## Uzman A: çalışma zamanı

* Çökme riski düşük. Her API çağrısı try/catch içinde; 404 "kapalı", 401 "giriş", 403 "kapalı", ağ yoksa son iyi veri soluk gösteriliyor. `tsc --noEmit` temiz, `chain-draw` testli.
* SVG yükü sınırlı: `layout()` halka sayısını ekran boyuna göre kısıyor (1.000 üyede bile yüzlerce değil, onlarca şekil). Animasyonlar `useNativeDriver` ile.
* Zayıf yerler:
  1. Ağaç ve "You" etiketi SVG metni `fontFamily="InstrumentSans-600"` kullanıyor. Web görüntüsünde (`320-ok-branch.png`) isimler serif çıkıyor. react-native-svg, expo-font takma adını iOS'ta her zaman bulamaz; sonuç çökme değil ama yanlış yazı tipi.
  2. Kapalı durum (`390-closed-chain.png`): "No chain yet, start your own" başlığı ve altında "Coming soon". Davet linkiyle gelen kişi için çelişkili.
  3. `chain.tsx` beş sayfayı birden çiziyor; eski telefonda ilk açılış biraz ağır olabilir. Kabul edilebilir.
  4. `z/[code].tsx` içindeki `setTimeout` ekran kapanınca temizlenmiyor (küçük).
  5. iOS'ta `isInternetReachable` sık `null` döner; o zaman çevrimdışı yerine hata ekranı gelir (Tekrar dene var, sorun değil).

## Uzman B: build riski

* `react-native-svg` 15.15.4, SDK 57 `bundledNativeModules` ile birebir aynı. Yeni pod ve Gradle modülü var, bu yüzden yeni yerel build şart (OTA değil). Doğru plan.
* Yazı tipleri `require` ile pakete giriyor, ek plugin yok. Sorun yok.
* `expo-notifications` plugini (renk B dalında) artık açıkça listeleniyor. `notification-icon.png` 96x96, sadece beyaz ve saydam: Android kuralına uygun. `app.config.ts` içindeki `withoutPush` önce kaydedildiği için en son çalışır ve `aps-environment` siliniyor. Yine de build öncesi bir kez `npx expo prebuild --no-install` ile entitlements dosyasına bakılmalı.
* iOS 27 sahne desteği `expo-build-properties` `enableSceneSupport: true` ile 1.0.3'ten geliyor, değişmemiş.
* Risk: renk B dalı ile `feat/zincir` ayrı. Build tek dalda, birleşmiş kodla alınmalı; aksi halde ya simge ya zincir eksik gider.

## Puanlar

| Konu | Puan | Kanıt |
|---|---|---|
| Elde tutma | 8 | Haftalık geri dönüş sebebi (koltuklar, sıralama), "senin üzerinden canlandı" anı bir kez oynuyor. |
| Oturum süresi | 8 | Beş sekme ve dokunulabilir ağaç ek süre verir, ama akıştan ayrı bir ekran. |
| Özgünlük | 9 | Zincir halkası çizimi ve dal ağacı başka uygulamada yok. |
| Marka ve görünüm güvenliği | 9 | Kendi çevron dili, açık lisanslı Google yazı tipleri, başka markaya benzemiyor. |
| Mobil mühendislik (kendi alanım) | 8 | Hata ve çevrimdışı durumlar tam, yeni yerel bağımlılık SDK ile uyumlu; SVG yazı tipi ve dal birleşimi kontrol edilmeli. |

Hepsi 8 ve üstü; build ilerleyebilir.

## Önerilen küçük düzeltmeler (sırayla)

1. `apps/mobile/src/ui/chain/ChainArt.tsx` `Tree` ve `ChainDrawing`: SVG metin yerine isimleri RN `Text` ile üstte mutlak konumla çiz (ya da Mac testinde iOS ve Android'de yazı tipini gözle doğrula).
2. `feat/zincir` ve `test/zincir-renk-b` dallarını birleştir, sonra `npx expo prebuild --no-install` ile `aps-environment` yok mu bak.
3. `apps/mobile/src/app/chain.tsx` `closed` durumu: başlık "Yakında açılıyor" olsun, "start your own" metni gösterilmesin.
4. `apps/mobile/src/app/z/[code].tsx`: zamanlayıcıyı `useEffect` temizliğinde iptal et.
