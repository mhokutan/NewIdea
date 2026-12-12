# Neden her turda yeni hata çıkıyor?

CEO'nun sorusu (11 Aralık 2026, 4. tur GEÇMEDİ sonrası). Kısa ve dürüst cevap.

## Ne oldu
* 1. tur 10 hata, 2. tur 4, 3. tur 3, 4. tur 1 yeni hata buldu. Sayı düşüyor ama sıfıra inmedi.
* 4. turun hatası (iOS'ta zincir sekmesine dokununca bir sonraki sekme) kodda 1. turdan beri vardı. Yeni yazılmadı, ilk kez **görüldü**.

## Nedenler
1. **Düzeltmeleri web ekran görüntüsüyle kanıtladık.** Geliştirici oturumu Linux'ta çalışıyor; iOS ve Android yok. Web derlemesi yazı, renk ve yerleşimi gösterir ama yerel (native) davranışı göstermez: iOS'ta kaydırma çubuğunun dokunuşla nasıl hareket ettiği, güvenli alan ve alt çubuk payı, TalkBack ve VoiceOver odağı, anahtar zinciri, ağ geri gelince yenileme. 4. turun iki bulgusu da bu türden.
2. **iOS'a 4. tura kadar hiç dokunulmadı.** 1 ile 3. turlarda SSH'tan simülatöre dokunma yolu yoktu; iOS'ta yalnız ekran görüntüsü ve bağlantıyla açma yapıldı. Sekmeye dokunma iOS'ta ilk kez 4. turda AXe ile denendi ve hata o an çıktı. Android'de aynı dokunuş 3. turda doğruydu, çünkü hata yalnız iOS'ta oluyor.
3. **Her kutu yalnız geçmeyen maddeleri yeniden denedi.** Bu, turu kısa tuttu ama yeni alanlar (iOS dokunuşları, küçük ekranda uzun diller) geç test edildi. Geçen bir madde bir daha bakılmadı, oysa sonraki düzeltmeler ortak kodu değiştirdi.
4. **Düzeltmeler ortak koda dokundu.** Yazı tipi, çoğul yazılar, çevrimdışı kart ve odak düzeltmeleri zincir ekranının ortak parçalarında. Bir yeri düzeltmek başka bir ekranı da etkileyebiliyor; bunu ancak tam tarama yakalar.
5. **Kodda aynı işi iki yer yapıyordu.** Sekme hatasının kökü: dokunuş hem kaydırmayı hem `contentOffset` değerini değiştiriyordu, kaydırma bitince de sekme bir daha ayarlanıyordu. Birim testler saf hesapları kapsıyordu, bu bağlantıyı değil.

## Şimdi ne değişiyor
* **Build'den önce tam tarama** (`docs/prompts/mac-test-zincir-5.md`): yalnız geçmeyenler değil, uygulamanın her sekmesi, her düğmesi ve her ekranı, iOS'ta AXe ile, Android'de adb ile **dokunarak**. Zincir ve tanıtım 6 dilde, diğer ekranlar en, tr ve de dillerinde; iPhone SE ve en büyük iPhone; küçük ve büyük Android.
* **Yalnız cihazda görülebilenler ayrı listede** (kutunun 1. bölümü): dokunma ile sekme değişimi, alt çubuk ve güvenli alan payı, ekran okuyucu odağı, klavye, paylaşım penceresi, bağlantıyla soğuk açılış, açık ve koyu mod. Web ekran görüntüsü bunlar için kanıt sayılmaz.
* **Tek kaynak kuralı:** sekme numarasını artık yalnız dokunuş ya da kullanıcının kendi kaydırması belirliyor; sayfa hesabı saf bir fonksiyon ve testli (`apps/mobile/src/lib/chain-pager.ts`).
* **Kural:** taramada tek bir hata bile çıkarsa önce düzeltilir, sonra o ekran ve ona bağlı ekranlar yeniden taranır, sonra build. "Build al" ancak tam tarama GEÇTİ olunca.
* **Canlıya bağlanma önlemi:** 4. turdaki gibi yanlışlıkla canlı API'ye bağlanmamak için kutu, uygulamayı açmadan önce pakette `localhost` olduğunu ve `api.promovote.com` olmadığını kontrol ettiriyor.
