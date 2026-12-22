# Masaüstü kutusu: gerçek Google girişi, tek hesap girişiyle iki sürüm (promovote-dev, 2026-12-22)

**Bekliyor.** CEO "başla" deyince ve sahip hesabı kendi yazınca başlar. Mağaza işlemi yok, derleme yok (bölüm 2 hariç: o imzalı 1.2.0 kapalı testte olunca).

## Neden değişti
Canlıdaki 10 Google hesabının 9'u, Play'e Android derlemesi yüklendikten 29 ile 96 dakika sonra açılmış (7, 10, 10, 16, 16, 29 Ekim, 2, 2, 13 Aralık). İstemcisi ve ağı okunabilen son üçü Google'ın kendi ağından gelmiş. Bu, Play'in otomatik ön denemesidir. Yani "Google ile 10'da 0" gerçek kişilerin takıldığını göstermez. Gerçek kişi olabilecek en çok 1 hesap var (21 Kasım), profil açmamış.
Google girişinin gerçek bir kişide sonuna kadar çalıştığının da kanıtı yok. Deneme bu yüzden gerekli.

## Koddan karşılaştırma (1.1.1 ve 1.2.0)
* Apple ve Google aynı yolu kullanır: telefonun kendi hesap penceresi, sonra sunucuya kimlik belgesi, sonra oturum. Tarayıcı sekmesi ve geri dönüş bağlantısı YOK.
* Girişten sonrası (oturumun telefonda saklanması, hesabın okunması, profil adımları) e-posta girişiyle aynıdır; o yol emülatörde 1.2.0 ile geçti.
* 1.1.1'de olup 1.2.0'da düzelenler: ilk hesap okuması başarısız olursa kişi misafir gibi kalıyordu; "Tahminlerini sakla" sonrası profil adımı hatırlatılmıyordu; son adım ortasından açılıyordu.
* Yalnız Google'a özgü ve denenmemiş kısım: Google hesap penceresi ve hemen sonrasındaki ekran geçişi.

## Hazırlık (bir kez)
1. Ayrı yeni aygıt, "Google Play" imajı (android-34 google_apis_playstore), Play Store açık, dil Türkçe.
2. Aygıtı PENCEREYLE aç. Sahip Google hesabını kendisi yazar. O anda ekran görüntüsü, ekran kaydı, ekran okuma ve logcat KAPALI. Hesap PromoVote'ta kayıtlı olmamalı (geliştirici yalnız var/yok bakar).
3. Play Store ayarlarında aygıt sertifikasına bak ve yaz. Sertifikasızsa ya da Play uygulamayı bu aygıta göstermiyorsa deneme durur, yedek yol gerçek telefon.
4. Hesap eklendikten sonra kayıtlar açılabilir. Rapora e-posta, ad, kod yazılmaz.

## Bölüm 1: canlı 1.1.1
1. Play Store'dan PromoVote'u kur. `adb shell pm list packages -i com.miapera.promovote` kaynak `com.android.vending`, sürüm 1.1.1.
2. `adb logcat -c`, sonra `adb logcat ReactNativeJS:V GoogleSignin:V Auth:V CredentialManager:V CredManProvService:V ActivityTaskManager:I ActivityManager:I AndroidRuntime:E libc:F DEBUG:F '*:S'` (dosyaya, yalnız Mac'te; depoya konmaz, e-posta geçebilir, geliştiriciye yalnız temizlenmiş satır gider). ReactNativeJS satırının boş kalması hata değildir.
3. Girişsiz **1** tahmin. Profil sekmesi > Giriş yap > Google ile devam et > hesabı seç.
4. Bak ve yaz: (a) hesap penceresi açıldı mı, (b) seçince ne oldu: profil adımları mı, misafir ekranı mı, hata yazısı mı (aynen), (c) 30 saniye içinde değişiyor mu, (d) uygulamayı kapatıp açınca giriş duruyor mu, (e) uygulama bellekten atıldı mı (`adb shell dumpsys activity exit-info com.miapera.promovote`).
5. Profil adımlarını **bitirme**; doğum tarihi alanında bırak. Uygulamayı kapat.

## Sahibin onayına yazılacaklar
* Giriş canlıda gerçek bir hesap açar; girişsiz yapılan 1 tahmin bölüm 2'de bu hesaba yazılır, 3 yeni tahmin eklenir.
* Deneme bitince hesap SİLİNMEZ, test diye işaretlenir (`docs/prompts/derleme-1.2.0.md` bölüm 3). Sahip isterse uygulamadan silinir (30 gün sonra kalıcı).

## Bölüm 2: aynı aygıtta 1.2.0 (imzalı derleme kapalı testte olunca)
0. Katılımdan sonra Play'in yeni sürümü göstermesi saatler sürebilir; bölüm 1 ile aynı oturumda bitecek diye planlama.
1. Hesapla kapalı test katılımını kabul et, Play'den güncelle (kaldırma yok: 1.1.1'den yükseltme de denenmiş olur). Kaynak yine Play, sürüm 1.2.0.
2. Giriş duruyor mu? Çıkış yap, `docs/prompts/derleme-1.2.0.md` bölüm 3'teki 7 adımı uygula.

## Karar
* Bölüm 1 takılır, bölüm 2 geçer: 1.2.0 düzeltmiş demektir, gönderme kapısı açılır.
* Bölüm 2 takılır: gönderme DURUR; ekran yazısı ve logcat satırı (kişisel bilgi silinmiş) geliştiriciye.
