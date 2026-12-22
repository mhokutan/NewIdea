# Devir notu: PromoVote geliştirme (2026-12-22, 09:00 New York, mola öncesi)

Yarım iş yok, bütün dallar gönderildi. CEO "devam" yazınca buradan sürer.

## Dallar
* `feat/1.3.0`: tek sürüm. Son uygulama kodu b6f01e3, sonrası yalnız belge. 373 test, tsc temiz, lint 0 hata.
* `feat/api-1.3` edf88dc: sunucu (hediye metni süzgeci, yaş günü). 159 test. YAYINDA DEĞİL; sahibin sözünü CEO isteyecek.
* `tasarim/vitrin-1.3.0` c7106db: mağaza için ham ekranlar ve saydam parçalar.
* `feat/ui-1.2-codex` 82d5ac3: donmuş, yalnız geri dönüş için.

## Canlıda (bugün, sahibin sözüyle)
* API 3c0e5b8f (geri alma 9b467bb5), site 9be2b21f (geri alma ab803ed6). Kod ortak dalda, bcd8724. Ofiste gerçek bir Evet / Hayır henüz denenmedi.

## Sıradaki adımlar
1. Masaüstünün b6f01e3 davranış turu sonucu (iOS). İş molada değil, masaüstünün kendi sırasında; yeni iş verilmedi.
2. Çıkan hataları düzelt, masaüstü yeniden baksın.
3. iPhone Duo turu, Android derlemesi (`modules/test-lab` ilk kez derlenecek) ve emülatör turu, 1.1.1 üstüne güncelleme.
4. Son bağımsız okuma: 661e001 sonrası uygulama kodu ve `feat/api-1.3`.
5. `ios-build.yml` makinesini `xcode-27` yap (derleme başlatma).
6. Ekranlar donunca 5 ekran, 6 dil, iOS ve Android (`TAM-HAZIR.md` madde 11).
7. CEO'ya kanıtlarla tek mesaj.

## Zamanlı işler
Bu oturumun üç hatırlatması durduruldu: puanlama beta ilk sonuçları (dönünce elle okunacak: drop havuzu, 24 saatlik tahmin, sonuç dağılımı, Dropolis davetleri; yalnız sayı), 1.2.0 dondurma ve 1.1.0 Android okuması (ikisi artık gereksiz).
