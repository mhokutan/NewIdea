Model: claude-sonnet-5-6

# PromoVote arayüz çalışması, Aralık 2026

Bunlar örnek ekranlar. Uygulama koduna dokunulmadı. Öneri ekranlarındaki sayılar **örnek veri**dir.

Özet resim: [OZET.png](OZET.png)

## Bugün: 5 ana ekran ve sorunları

### 1. Seçki (ekran görüntüsü 1.2.0)

<img src="../../../store/assets/1.2.0/tr/01-akis.png" width="260">

1. Videonun kendi büyük başlığı sekmelerin, "Düello"nun ve "1 / 7"nin altından geçiyor. Yazı yazının üstünde, ikisi de zor okunuyor.
2. Tahmin vermeden önce ekranda 17 dokunulacak şey var (4 üst sekme, ses, Düello, Takip et, daha fazla, Kaydet, Paylaş, Diğer, 2 tahmin tuşu, 4 alt sekme). Asıl iş, yani tahmin, bunların arasında.
3. Günün 7 tanıtımında nerede olduğun yalnızca küçük "1 / 7" hapında yazıyor. Tahmin tuşlarının yanında ne zaman sonuç geleceği bu hesapta hiç yazmıyor (o satır yalnızca misafire ve ilk tahminden önce çıkıyor).

### 2. Keşfet (ekran görüntüsü 1.2.0)

<img src="../../../store/assets/1.2.0/tr/04-kesfet.png" width="260">

1. İlk tanıtım kartı ekranın yaklaşık yarısından sonra başlıyor: başlık, arama, iki sekme, üretici daireleri, etiket satırı.
2. "Hauling Empire" adı "Hauling Em..." diye kesiliyor, etiket satırı da üretici adlarına yapışık.
3. Hiçbir kartta tahmin durumu yok (tahmin ettin mi, bekliyor mu). Keşfetten oyuna giden bir iz görünmüyor.

### 3. Zincir (ekran görüntüsü 1.2.0)

<img src="../../../store/assets/1.2.0/tr/05-zincirim.png" width="260">

1. İlk ekranın büyük kısmı tek bir "10" ve boşluk. "canlı halka" ne demek, ekranda anlatılmıyor.
2. Yan yana çok sayı var: 10, 13, 11, 9, 10 / 1.000, 90, Sıra 1, 4 içinden. Hangisi önemli belli değil.
3. Mağaza görselleri birbiriyle çelişiyor: 05'te North Star 10 halka ve 1. sırada, 06'da North Star 64 halka ve "Sen" Early Birds 47 ile 3. sırada.

### 4. Düello (koddan çizildi)

<img src="png/bugun-duello-koddan.png" width="260">

1. Seçtikten sonra hiçbir karşılık yok: 1,1 saniye sonra yeni çift geliyor.
2. İki video birden oynuyor; adlar tek satırda kesiliyor, koyu şerit her videonun altını kapatıyor.
3. "Bu patlar" tuşu Seçki'deki "Patlayacak" gibi duruyor ama puana etkisi yok. Ekranda bunu söyleyen bir yazı yok.

### 5. Profil (koddan çizildi)

<img src="png/bugun-profil-koddan.png" width="260">

1. Seviye çubuğu yanlış hesaplanıyordu (100 puanlık seviye sanılıyordu, çoğu zaman boş kalıyordu). **Düzeltildi:** `feat/ui-1.2-codex` dalında 86f3456. Yukarıdaki çizim düzeltilmiş çubuğu gösteriyor; 1.2.0 telefonlarda henüz eski hali var.
2. Zincir kartı adın üstünde duruyor; puan kartında yaklaşık 8 satır bilgi neredeyse aynı ağırlıkta.
3. Bekleyen tahminde yalnızca tarih yazıyor; bekleyişin neresinde olduğun görünmüyor.

Sonuç paneli ve kayıt adımı aşağıdaki karşılaştırmalarda. Kayıtta bugün: Kaşif için 3 adım; "İleri" sönük ve neyin eksik olduğunu söylemiyor; hemen altında "Çıkış yap" ve "Hesabı sil" var.

## Tek yön: her tahmin bir bilet

Tanıtım ve tahmin tuşları tek bir biletin iki parçası: üstte video, delikli çizginin altında tuşlar. Tahmin verince alt parça kopuyor ("Patlayacak" sarı, "Bana göre değil" beyaz), bekleme iki tarihli bir yol oluyor, sonuç gelince bilet damgalanıp açılıyor. Profil biletlerin durduğu yer, kayıt da biletin üstüne adını yazmak.

**Adil iki cevap:** iki tuş aynı en, boy, yazı boyu ve ağırlıkta; ikisinde de simge var; biri dolu sarı, öteki dolu beyaz. Sarı tuşu kıpırdatan canlandırma kaldırıldı. İki cevaptan sonraki bilet de aynı düzende.

Kurallar korundu: kaydırarak oy yok, "For you" yok, tahminden önce kalabalık oranı yok, "7 günde" sözü yok (en erken 7 gün, en geç 21), mevcut logo ve lacivert.

## Ekranlar

| Ekran | HTML ve durumlar (dil: `?lang=tr`, `en`, `de`) | Karşılaştırma ve tek cümle neden |
|---|---|---|
| a. Seçki | [a-secki](ekranlar/a-secki.html) | [resim](karsilastirma/a-secki.png): iki cevap aynı güçte, videonun yazısı menülerle çakışmıyor. |
| b. Tahmin anı | [b-tahmin](ekranlar/b-tahmin.html), `&call=no` | [resim](karsilastirma/b-tahmin.png): iki cevap da bilet oluyor, küçük telefonda da video görünüyor. |
| c. Sonuç | [c-sonuc](ekranlar/c-sonuc.html), `&r=void` (sayılmadı), `&r=miss` (bu sefer değil) | [resim](karsilastirma/c-sonuc.png): üç sonuç aynı biletle, kimseyi utandırmadan ve sıradaki adımla. |
| d. Profil | [d-profil](ekranlar/d-profil.html), `&state=new` (yeni kaşif) | [resim](karsilastirma/d-profil.png): yeni kaşif sıfır duvarı yerine tek boş bilet ve tek iş görüyor. |
| e. Kayıt | [e-kayit](ekranlar/e-kayit.html) | [resim](karsilastirma/e-kayit.png): 3 adım yerine tek ekran; iş doğum tarihi ve onay. |

PNG'ler `png/` klasöründe (390x844, 2x, TR ve EN; küçük telefon için iki TR resmi 320x568). Video alanındaki kareler sitedeki kendi tanıtımlarımızdan.

### Sonuçlar

Bugünkü az kullanıcıyla en sık iki sonuç büyük ihtimalle "sayılmadı" (21 günde yeterince tahmin gelmedi) ve "bu sefer değil". İkisinde de ilk büyük yazı "Puan kaybın yok", tek büyük tuş "Günün seçkisinde tahmin yap". Kırmızı ve ünlem yok, paylaşma tuşu yok.

### Örnek veri

Deniz adlı hayali bir Kaşif. Ana örnek +10: o tanıtımda 4. kaşif olmak. +30 en iyi durumdur (tanıtımdaki ilk yüzde 10, yani en az 10 tahmin varsa 1. kaşif). +10 için de sonucun sayılacak kadar sonraki tahmin gelmeli. Profildeki puan 10, seviye 1, 1 haftalık seri, 3 bekleyen tahmin; bir de 30 Kasım'dan "sayılmadı" bileti. Sonuç ekranındaki "sayılmadı" ve "bu sefer değil" halleri ayrı örneklerdir (puan 0). "4. kaşifsin" de örnek.

## Yapmak için gerekenler (kod, bu çalışmada yapılmadı)

* e: Kaşif varsayılan olsun, ilgi alanları sonraya kalsın. API, `bio`, `links` ve `interests` hiç gönderilmezse eski yoldan kabul ediyor (`services/api/src/index.js`, `legacy`). Yayından önce denenmeli ve ilgi alanlarının nerede sorulacağı seçilmeli.
* e: biletteki misafir tahmini telefondan okunmalı; 24 saat kuralı zaten var.
* c ve d: sonuçtaki kaşif sırası, önceki puan ve gün sayacı ekrana bağlanmalı.
* a: Takip, Yeni, Ekip seçimi "Günün seçkisi" başlığındaki menüye taşındı.

* c: "sayılmadı" ve "bu sefer değil" metinleri yeni; 6 dile eklenmeli (burada TR, EN, DE var).

## Çizilmeyenler

Birden çok sonucun birlikte gelmesi, Üretici kaydı, açıklamanın "daha fazla" hali, Android'deki mağaza tuşu, açık tema.

## Kontroller (ilk tur, ekler çizilmeden önce)

Bu tablo ilk turun sayılarıdır. Güncel sayılar aşağıdaki "Ek" bölümünde.

| Kontrol | Sonuç |
|---|---|
| Yerleşim: 5 ekran ve yeni durumlar, TR EN DE, 320x568, 320x693, 375x667, 390x844 | 108 koşu, taşma, kesilme ve üst üste binme 0 |
| Dokunma hedefi en az 44x44 | 972 hedef sayımı, küçük olan 0 |
| Yazı karşıtlığı (çizilen piksellerden, parlak ve koyu video karesi) | 1797 ölçüm, 4,5 altı 0, en düşük 7,86 |
| İki tahmin tuşu aynı en, boy, yazı boyu ve ağırlık | 12 koşu, farklı olan 0 (390'da ikisi de 171x66, 17 px) |
| "Bana göre değil" tek satır | TR, EN, DE, dört boyda tek satır |
| Tahminden sonra görünen video | en az 209 px (320x568), 390x844'te 309 px; "Sonraki tanıtım" her boyda görünür |
| Dış istek | 0 |
| Hareketi azalt açıkken canlandırma | 0 (normalde b: 2, c: 2) |

İlk turlarda kalanlar ve düzeltilenler: "+30" alttaki satıra değiyordu; dar ekranda Almanca damga sığmıyordu; kayıt başlığı 2 piksel kesiliyordu; tahminden sonra 320x568'de video 64 px idi (bilet küçük ekranda sıkıştırıldı); iki karşıtlık "hatası" ölçüm yöntemindendi (dönük damga, alt çubuğun altına kayan yazı), ölçüm düzeltildi.

Sınırlar ve zayıf yerler:
* Almanca "Wird explodieren" 390'da bile iki satır (tuş boyu aynı kalıyor).
* 320x568'de bilet sıkışık hale geçiyor: iki tarihli yol yerine tek satır "Sonuç en erken 28 Aralık". Sonuç, profil ve kayıt kaydırılarak görülüyor.
* Sarı ve beyaz eşit ağırlıkta olsun diye seçildi, ama hangisinin daha çok dikkat çektiği ölçülmedi. Sol ve sağ yerleşimin etkisi de denenmedi.
* Karşıtlık yalnızca yazı için ölçüldü, simgeler için ölçülmedi.
* Gerçek telefonda deneme yapılmadı.
* Örnek tarihler elle yazıldı; uygulamada `Intl` kullanılmalı.

## Ek: menü, büyük yazı ve kayıt halleri

Özet resim: [EKLER.png](EKLER.png). Tek tek resimler `png/ek-*.png` (TR ve EN; %200 olanlar TR). Yeni adresler: `a-secki.html?menu=1`, `&follow=0`, `&info=1`; `e-kayit.html?s=eksik`, `alinmis`, `yas`; her ekrana `&text=130` ya da `&text=200`.

### Başlık menüsü

Alttan açılan sayfa (uygulamadaki `Sheet` gibi), video karartılıyor. Dört satır: Günün seçkisi (işaretli, 3 / 7), Takip, Yeni, Ekip seçimi. Satır adları `i18n.ts` içindeki `home_drop`, `home_following`, `home_new`, `home_picks`; alttaki kısa açıklamalar yeni metin. Açılınca odak seçili satıra gider; X, dışarı dokunmak ya da Esc kapatır ve odak başlığa döner. Kimse takip edilmiyorsa satır yine basılabilir: "Kimse yok. Tanıtımda Takip et'e dokun."

### Kayıt halleri

* **Eksik:** "Biletimi kaydet" hep basılabilir. Basınca eksik doğum tarihi ve onayın yanında yazıyla söylenir, tuşun üstünde "Yukarıda eksik var" çıkar, odak ilk eksiğe gider. Bugünkü uygulamada tuş sönük duruyor.
* **Ad alınmış:** metin uygulamadaki `handle_taken`. Altında tek dokunuşluk öneri (@deniz_7).
* **18 yaş altı:** tek ekran, tek "Tamam" tuşu; tarih alanına dönüş yok. Metin API'nin mesajına ve `onb_birth_note`'a uyuyor. "Hesap açılmadı ve e-posta adresin saklanmadı" cümlesi API'nin bugünkü davranışına dayanıyor (kullanıcı kaydını siliyor). Yayından önce hukukçu baksın.

### %200 yazıda ekranlar nasıl diziliyor (%130'da da aynı düzen)

Yazı ve satır aralığı büyür; simgeler ve kenar boşlukları büyümez. Zaten çok büyük yazılar (28 px ve üstü: puan sayısı, damga, bazı başlıklar) ve alt sekme adları en çok %130'a çıkar.

* **Seçki:** iki tuş alt alta, tam genişlik, aynı boy. Ses ve Düello ikinci satıra iner. Kaydet, Paylaş, Diğer yan yana dizilir. 700 px'den kısa ekranda videoda yalnız üretici adı kalır.
* **Seçkide gizlenenler:** %200'de "Takip et", "Sonuç en erken 7 gün sonra" ve "Yanlış tahmin puan düşürmez". Kısa ekranda %130'dan itibaren ayrıca tanıtım başlığı, "kurucusunun yapımı" satırı ve "Tutacak mı?". Hepsine "..." tuşu ya da üretici adıyla açılan sayfadan ulaşılır ("Tutacak mı?" o sayfada yok).
* **Tahmin anı:** video 120 px'e iner, iki tarihli yol gizlenip yerine tarih cümlesi kalır, "Sonraki tanıtım" altta sabit.
* **Sonuç:** tanıtım adı resmin altına iner, asıl tuş altta sabit. Tuş kısa ekranda çok yer kaplayacaksa içerikle birlikte kayar.
* **Profil:** üç sayı alt alta, sekmeler 2x2 (320 px'de tek sütun), biletin puan kutusu karta alttan eklenir.
* **Kayıt:** tek sütun, "Biletimi kaydet" altta sabit; 320 px'de biletteki küçük resim kalkar.

### Kontroller (`kaynak/check.js`, son çalıştırma)

| Kontrol | Sonuç |
|---|---|
| Yerleşim: 15 durum, TR EN DE, 320x568, 375x667, 390x844, yazı %100 %130 %200 (kaydırılan ekranlarda başta ve sonda) | 608 koşu, taşma, kesilme, üst üste binme 0 |
| Dokunma hedefi en az 44x44 | 6815 hedef sayımı, küçük olan 0 |
| Yazı karşıtlığı (çizilen piksellerden) | 19527 ölçüm, 4,5 altı 0, en düşük 7,86 |
| İki tahmin tuşu aynı ve ekranda | 27 koşu, farklı ya da görünmeyen 0 |
| Asıl tuş ekrana getirilebiliyor ve üstü açık | 378 koşu, ulaşılamayan 0 |
| Menü, kayıt ve ayrıntı sayfası davranışı (390x844, %100 ve %200) | 90 adım, kalan 0 |
| Seçkide açıkta kalan video, %200 | 390x844'te en az 148 px, 375x667'de 213, 320x568'de 116 |
| Dış istek | 0 |
| %100'de eski ekranlar (320x568 ve 390x844, TR ve DE) | 36 resim karşılaştırıldı, piksel farkı 0 |

İlk turlarda çıkıp düzeltilenler: %200'de seçkide altyazı videonun tamamını kapatıyordu; kısa ekranda %130'da tahmin tuşları 31 px'e düşüyordu; 320 px'de Almanca onay metni ekrandan taşıyordu; puan sayısı ada biniyordu; "Entdecken" sekmeye sığmıyordu.

### Denenmeyenler ve zayıf yerler

* Gerçek telefon, iOS Dynamic Type, Android yazı boyutu, ekran okuyucu ve gerçek klavye denenmedi. `?text=` yalnız bir taklit.
* %200 yazıda 320x568 sıkışık: tahmin ekranında biletin altı, kayıtta ise alanların çoğu ancak kaydırınca görünüyor. Kayıtta eksik halinde ikinci uyarı sabit tuşun altında kalabiliyor.
* Seçkide açıkta kalan video ölçüsü, üstteki tuş sırasının altından üretici adına kadar; videonun kendi yazısı bu alanda kalıyor.
* Kurucu satırı kısa ekranda büyük yazıda bir dokunuş geride kalıyor. Bu bir açıklama satırı olduğu için sahibinin onayı gerekir.
* Menüde satıra dokunmak yalnız menüyü kapatıyor; öteki akışlar çizilmedi.
* Almanca uzun kelimeler büyük yazıda iki satıra bölünüyor. Yeni TR, EN, DE metinleri ana dili konuşan biri tarafından okunmadı; ES, PT, FR yok.

Kod için gerekenler (yapılmadı): kullanıcı adı önerisi (API'de yok). Bugünkü tarih seçici 18 yaş altını hiç seçtirmiyor (`Onboarding.tsx`, `maximumDate`), yani 18 yaş ekranı telefonda ancak seçici bütün tarihlere açılırsa görünür. Aynı kişinin yeniden giriş yapıp başka tarih yazmasını engelleyen bir şey de gerekir.

## Yeniden üretmek

`kaynak/` içinde: `FONT_DIR=.../@expo-google-fonts/instrument-sans python3 -I build.py`, `node shot.js`, `node compare.js`, `python3 -I kucult.py`, `node ekler.js`, `python3 -I kucult.py`. Kontroller: `node check.js <320x568|375x667|390x844> <100|130|200>` (9 parça, paralel çalışabilir), sonra `node check.js flows` ve `node check.js report`.

Yazı tipi: Instrument Sans (SIL OFL), HTML dosyalarına gömülü.
