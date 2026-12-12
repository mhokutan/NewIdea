# G4 kök neden: Pro Max girişte "Send code" klavyenin arkasında (30'da 5)

Yazıldı 12 Aralık 2026. Kaynaklar: bu klasördeki `REPORT.md` ve `g4-pm-fail.jpg`, React Native 0.86.3 kaynağı
(`RCTScrollViewComponentView.mm`, `RCTTextInputComponentView.mm`, `RCTKeyboardObserver.mm`, `TextInput.js`), 6. tur kodu
(`KeyboardSafe.tsx` ve `keyboard-seq.ts`, `d40cb6d`).

## Kanıt

1. **Başarısız konum tam olarak iOS'un kendi hareketi.** `automaticallyAdjustKeyboardInsets` açıkken React Native her
   `keyboardWillChangeFrame` anında içeriği kaydırır: odaktaki alanın imleç kutusu (tek satırda 15 nokta eklenir) klavyenin
   üstünden aşağıdaysa, tam klavye üstüne gelecek kadar (`contentDiff = klavye üstü - odak sonu`). Raporda alanın alt
   kenarı 608, klavye üstü 609: bu kural. Bizim hesabımız düğmeyi 609 eksi 12'ye koyar (geçen denemeler 596, 597).
2. **Ara değer yok.** 30 denemede ya 596 ya 665. Bizim döngümüz o denemelerde hiç kaydırmadı; kaydırıp ezilseydi ya da
   eski bir ofsetle kaydırsaydı ara değerler görülürdü.
3. **2 saniye sonra hâlâ yanlış.** 6. tur kodu her kaydırmadan sonra 320 ms arayla 4 kez yeniden denetler. Döngü canlı
   olsaydı düzeltirdi. Demek ki döngü klavye açıkken **kapanmıştı**.
4. **Döngüyü klavye açıkken kapatan iki yol vardı:** (a) her klavye olayında "odaktaki alan bu kabın mı?" sorusu; alan
   henüz bilinmiyorsa `hide()` çağrılıyordu. (b) Çerçevesiz bir çerçeve değişikliği de `hide()` çağırıyordu. Kapandıktan
   sonra 300 ms'lik odak yoklaması da çalışmıyordu (yalnız klavye açık sayılırken çalışıyordu).
5. **(a) neden oluyor:** JavaScript odaktaki alanı yalnız TextInput'un `onFocus` olayıyla öğrenir
   (`TextInputState.focusInput`). Bu bir Fabric olayıdır ve ana iş parçacığının olay vuruşunu bekler. Klavye olayları ise
   `RCTKeyboardObserver` üzerinden doğrudan gönderilir, beklemez. Her denemede uygulama taze açılmıştı (temiz kurulum ya
   da soğuk açılış); süreçteki ilk klavye yüklenirken ana iş parçacığı meşgul, `onFocus` bazen `keyboardDidShow`'dan sonra
   geliyor. O zaman `willShow` ve `didShow` ikisi de "bizim değil" der, döngü kapanır, iOS'un hareketi kalır: 608 ve 665.
6. **Model bunu üretiyor.** `apps/mobile/tests/mac-test-7.test.mjs` 6. tur kodunu (sıralayıcı ve yapıştırıcı) aynı dünyada
   çalıştırır: odak `didShow`'dan sonra bilinince eski kod **her seferinde** tam bu resimde (düğme 666, alan altı klavye
   üstünde) kalıyor; odak önce bilinince eski kod geçiyor (raporun 25'i). Yeni kod 1152 + 2304 + 4608 durumun hepsinde geçiyor.

Not: simülatör günlüğü olmadan (a) ile (b) ayrılamıyor; (b) ara değer (640) üretirdi, raporda yok, bu yüzden (a) en uygun
açıklama. Yeni tasarım ikisini de kaldırıyor.

## Tasarımın kökteki hatası

Son konum olayların sırasına bağlıydı: iki sahip (iOS'un otomatik boşluğu ve bizim kaydırmamız) aynı ofseti oynatıyordu,
klavye durumu olaylardan "aç, kapa" diye tutuluyordu, odak kontrolü olay anında yapılıyordu ve hedef "JavaScript'teki ofset
kopyası artı fark" idi.

## Yeni tasarım (round 8)

* **Tek sahip:** iOS'ta `automaticallyAdjustKeyboardInsets` kapalı (çağıran açsa da). Klavye boşluğunu iki platformda da kap
  alt boşluk olarak ekler.
* **Yalnız güncel çerçeve:** her gösterme ve çerçeve olayı klavye üstünü yazar; çerçevesiz değişiklik yok sayılır; yalnız
  gizleme olayı kapatır. "Bizim mi" sorusu her ölçümde sorulur; odak geç bilinirse yoklama 300 ms içinde yeniden ölçer.
* **Sabit nokta:** her ölçüm tek bir anlık görüntüden (kaydırma görünümü, içerik kabı, alan, grup) boşluğu ve **mutlak**
  kaydırma hedefini verir (`revealPlan`). Aynı görüntü aynı cevabı verir; hedefe gidip yeniden ölçünce "bir şey gerekmez"
  çıkar. Önce boşluk, yerleşince kaydırma; her çerçeve, görünüm, içerik boyu, grup ve odak değişiminde yeniden; üst üste
  iki sessiz denetime ya da 5 denetime kadar.
* 8 yazı ekranının hepsi ortak kabı kullanır; ekran başına yama yok.
