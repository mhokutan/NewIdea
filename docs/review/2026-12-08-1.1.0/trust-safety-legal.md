# Güven, güvenlik ve hukuk incelemesi, 1.1.0 (2026-12-08)

İki uzman: A) App Store ve Google Play incelemesi, B) hile, kötüye kullanım ve gizlilik. Hukuki tavsiye değildir.

## Güçlü yanlar
* 5.3: ödül parasız, satın alma yok, ödül tahminin doğruluğuna bağlı değil. Uygulamada "Race rules" bağlantısı ve "Apple ve Google sponsor değil" cümlesi var (`ChainViews.tsx` `z_sponsor`). Kurallar sayfasında düzenleyen şirket, 18+, "yasak olduğu yerde geçersiz" yazıyor.
* 2.5.19 / 2.3.1: `CHAINS_ON` kapalıyken sadece inceleme hesabı yarışı görüyor ve inceleme notu yarışı açıkça anlatıyor.
* 1.2: zincir adında personel kelimesi, link ve küfür filtresi var; başka zincir bildirilebiliyor, moderatör yeniden adlandırıyor.
* Hile: ham cihaz kimliği saklanmıyor (tuzlu özet), aynı cihaz, 10 dakikada dolan koltuklar ve toplu tahmin incelemeye düşüyor, kimse silinmiyor. Hesap silinince üyelik `on delete cascade` ile gidiyor.

## Bulgular
1. **Gizlilik politikası yarışı hiç anmıyor** ve cihaz kimliği için "adınıza bağlı değil" diyor. Zincirde özet hesaba bağlanıyor; App Privacy taslağı da "linked: evet" öneriyor. Politika ile beyan çelişiyor (5.1.1, Play Veri güvenliği).
2. **Adlar zincire açık, haber verilmiyor.** Görünen ad ve kullanıcı adı yukarıdaki herkese (50 seviyeye kadar) ağaçta ve "Lately" akışında, katılma isteğinde de zincir sahibine gidiyor. Kurallarda ve katılma ekranında yazmıyor.
3. **Zincirden çıkma yolu yok.** Tek çıkış hesabı silmek. Yorum ve gizlilik açısından zayıf.
4. **Düzenleyenin kendi zincirleri.** Örnek ekranda @haulingempire, @poleris gibi kurucu hesapları bayrak. Kurallar, düzenleyene bağlı hesapların kazanıp kazanamayacağını söylemiyor; adillik itirazı açar.
5. Kurallar sayfası gönderimden önce canlı olmalı (bilinen iş, sahibin evet'i).

## Puanlar
* Tutunma: 8. Koltuk, canlı kalma ve sıralama her hafta geri dönme sebebi veriyor.
* Oturum süresi: 8. Beş sekme ve "Lately" akışı kısa ama sık ziyaret getiriyor; tahmin akışını bozmuyor.
* Özgünlük: 8. Canlı zincir yarışı tahmin oyununa bağlı, kopya bir davet ekranı değil.
* Marka ve görünüm güvenliği: 8. Lacivert, beyaz, kendi zincir çizimi ve açık lisanslı fontlar; başka markaya benzemiyor, "Chain race" genel bir ad.
* Güven, güvenlik ve hukuk: **7**. Mağaza kuralları iyi karşılanmış, ama gizlilik metni ile beyan çelişiyor ve ad paylaşımı habersiz.

## 8 için en küçük değişiklikler (sırayla)
1. `web/landing/public/privacy.html`: "Chain race" bölümü ekle (zincir adı, cihaz kimliğinin tek yönlü özeti hesaba bağlı saklanır, görünen ad ve kullanıcı adı zincirde yukarıdaki üyelere ve zincir sahibine görünür, hesap silinince hepsi silinir). 57. satırdaki "not linked to your name" cümlesini zincir istisnasıyla düzelt. App Privacy'de Device ID "linked: evet".
2. `web/landing/public/zincir-kurallar.html` ve katılma ekranı (`apps/mobile/src/app/z/[code].tsx`): tek satır "Görünen adın ve kullanıcı adın zincirinde senin üstündeki üyelere görünür."
3. `zincir-kurallar.html`: "PromoVote'un kendi hesaplarının kurduğu ya da bayrak olduğu zincirler sıralamada görünür ama rozet dışında kazanan sayılmaz" gibi bir satır (ya da o zincirleri yarış dışı tut).
4. `services/api/src/chains.js` ve `apps/mobile/src/app/chain.tsx`: "Zincirden ayrıl" (`DELETE /v1/me/chain`, alt dal davet edenin yerine bağlanır). Zaman yoksa kurallara "ayrılmak için support@promovote.com" yaz.

1 ve 2 yapılınca puanım 8 olur.

## Yeniden puan (2026-12-08 akşam)

106e959 kontrol edildi:
* Gizlilik politikasına "Chain race" bölümü eklendi: zincir verisi, kimin neyi gördüğü, cihaz kimliğinin tek yönlü kodu hesaba bağlı tutuluyor, üyelik ya da hesapla siliniyor. 57. satırdaki cümle düzeltildi: giriş yapınca cihaz kimliği hesaba bağlı sayılıyor. Beyan ile metin artık uyumlu.
* Katılma ekranında `z_names_shown` satırı 6 dilde var; kurallarda "Who sees what" bölümü var.
* Kurucu hesapların zincirleri yarışabilir ama sezonu kazanamaz; kurallarda yazıyor.
* Ayrılmak için support@promovote.com yazıyor (kod ile çıkış sonraya kaldı, kabul edilebilir).
* İnceleme altındaki üye başkalarına "bekliyor" görünüyor; teşhir yok, iyi.

Puanlar:
* Tutunma: 8. Koltuk, canlı kalma ve bitiş kartındaki zincir satırı her gün dönüş sebebi.
* Oturum süresi: 8. Sekmeler ve "Lately" kısa, sık ziyaret getiriyor.
* Özgünlük: 8. Tahmin oyununa bağlı zincir yarışı kopya değil.
* Marka ve görünüm güvenliği: 8. Kendi çizim ve renkler, genel ad.
* Güven, güvenlik ve hukuk: 8. Gizlilik çelişkisi kapandı, ad paylaşımı haber veriliyor, kurucu zincirleri adil.

Sonuç: geçti. Kalan iş: kurallar ve gizlilik sayfası gönderimden önce canlıya çıkmalı, App Privacy'de Device ID "linked: evet" seçilmeli.
