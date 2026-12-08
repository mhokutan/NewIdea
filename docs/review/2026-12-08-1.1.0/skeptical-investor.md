# Şüpheci yatırımcı: 1.1.0 incelemesi (2026-12-08)

İki uzman: **A** (bugünkü küçük ölçekte DAU ve davet sayısını gerçekten oynatır mı), **B** (ilk iki haftada ne ters gidebilir).

## Gerçek durum
5 Aralık notuna göre uygulamada açılıştan beri toplam 17 tahmin, 3 kayıt, 4 takip var (`docs/visitors-check-2026-12-05.md`). Zincir yarışı bir büyüme motoru, ama motoru çalıştıracak ilk kıvılcım çok az. Sayılmak için hesabın 3 günlük olması ve iki ayrı günde 3 tahmin gerekiyor; bu hileye karşı doğru, ama **ilk 3 gün bütün zincirler 0 canlı halka** gösterecek.

## Puanlar

| Alan | A | B | Puan | Kanıt |
|---|---|---|---|---|
| Elde tutma | 8 | 8 | **8** | "Son 7 günde tahmin" kuralı haftalık geri dönüş sebebi veriyor ve koltuk ekranı eksik tahmini gösteriyor. |
| Oturum süresi | 8 | 8 | **8** | Yarış akışa dokunmuyor ama sayılmak için tahmin istiyor, yani izleme süresini artırma yönünde. |
| Özgünlük | 8 | 9 | **8** | 5 koltuk ve zincir çizimi, sıradan "arkadaşını davet et" ekranından açıkça farklı. |
| Marka ve görünüm güvenliği | 8 | 8 | **8** | Lacivert, beyaz ve sarı vurgu genel renkler, "Chain race" genel bir ad, mağaza benzeri düğme yok. |
| Kendi alanım (sayıları oynatır mı) | 7 | 7 | **7** | Davet linkinin açılması ölçülmüyor ve ilk günlerde yarış ekranı boş görünecek. |

## 8 altı: en küçük düzeltmeler (sırayla)

1. **Boş yarış ekranı.** `apps/mobile/src/ui/chain/ChainViews.tsx` yarış görünümü: bütün zincirlerin canlı sayısı 0 iken sıfır çubuklar yerine "katıldı" sayısını göster ve "Sayım X gün sonra başlar" satırı ekle. Yoksa ilk ziyaretçi "First to one thousand" başlığının altında ölü bir liste görür ve bir daha açmaz.
2. **Davet hunisinde kör nokta.** `services/api/src/chains.js` davet kodu okuma uç noktasına (`/z/<kod>` ve uygulamadaki davet ekranının çağırdığı GET) `ev(db, "chain_invite_open", ...)` ekle. Bugün `chain_invite` (kod oluşturma) ve `chain_join` var, ama arada link açıldı mı bilinmiyor. İki hafta sonra "davet çalışmadı mı, yoksa kimse paylaşmadı mı" sorusunun cevabı olmaz.
3. **Kurucunun kendi zincirleri.** Örnek ekranda ilk 5 sırada @haulingempire, @poleris, @nicheable, @dropolis var. Gerçekte de böyle olursa yarış "evin takımı kazanıyor" gibi görünür. Yarış listesinde kurucu creator zincirlerine küçük "PromoVote ekibi" etiketi koy ya da kurallar sayfasında (`web/landing/public/zincir-kurallar.html`) bu zincirlerin ödül almayacağını yaz.
4. **Küçük cila.** `apps/mobile/src/ui/chain/ChainArt.tsx`: zincirdeki "you" etiketi yazı tipi olmadan serif çıkıyor (390-ok-chain.png); fontFamily ver.

## B: ilk iki hafta riskleri
* Tohum az: yarış ancak dışarıdan gelen trafikle başlar. Hauling Empire oyun içi kartını ve haftalık videoları yarış günü zincir daveti için kullanın.
* Apple yarışı "gizli özellik" sayabilir; sunucu anahtarı ve inceleme hesabı notu doğru, notta açıkça kalsın.
* Ölçülecek tek sayı: 14 günde en az bir davetle gelmiş sayılır kaşif sayısı. Sıfırsa yarış değil, tohum sorunu var.

## Yeniden puan (2026-12-08 akşam)

106e959 kodunu okudum. Dört düzeltme de yerinde:
1. Boş yarış: `RaceView` bütün zincirler 0 canlıyken çubukları "katıldı" sayısıyla çiziyor ve "Sayım 2 günde 3 tahminden sonra başlar. Şimdiye kadar {n} kişi katıldı." satırı 6 dilde var.
2. Davet hunisi: `GET /v1/invites/:code` artık `chain_invite_open` yazıyor (kod başına günde bir, kişi ve IP yok), testte ve admin huni tablosunda görünüyor.
3. Kurucu zincirleri: kurallar sayfası bu zincirlerin yarışabileceğini ama kazanamayacağını yazıyor. Bu kural kodda değil, sezon sonunda elle uygulanmalı.
4. "you" etiketi `InstrumentSans-700` fontuyla çiziliyor.

| Alan | Puan | Kanıt |
|---|---|---|
| Elde tutma | **8** | Haftalık tahmin kuralı ve drop sonu kartındaki zincir satırı geri dönüş sebebi veriyor. |
| Oturum süresi | **8** | Sayılmak için tahmin gerekiyor, akış bozulmuyor. |
| Özgünlük | **8** | Koltuk biletleri ve zincir çizimi sıradan davet ekranından farklı. |
| Marka ve görünüm güvenliği | **8** | Genel renkler ve genel ad, mağaza benzeri öğe yok. |
| Kendi alanım (sayıları oynatır mı) | **8** | Davet açılışı artık ölçülüyor ve ilk günlerde yarış ekranı dolu görünüyor. |

Sonuç: geçti. Tek uyarı: 14 günde davetle gelip sayılan kaşif sayısını izleyin; sıfırsa sorun tohumdadır.
