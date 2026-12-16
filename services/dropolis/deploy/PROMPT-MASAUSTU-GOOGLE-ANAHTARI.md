# Görev: Dropolis Google Play anahtarını sunucuya koy (masaüstü oturumu için)

Sahip bu işi sana verdi (17 Aralık 2026). Sahibin bilgisayarında, sahibin açık oturumlarıyla (Google, Play Console,
Cloudflare) çalışırsın. Bir adımda giriş, iki adımlı doğrulama ya da emin olmadığın bir onay ekranı çıkarsa dur ve
sahibe sor.

## Neden
Dropolis oyununun sunucusu (Cloudflare Worker `dropolis-api`, kodu mhokutan/NewIdea deposunda, dal
`claude/dropolis-1.2-server`, klasör `services/dropolis`) Android satın almalarını Google'a sorarak doğrular. Bunun
için `GOOGLE_PLAY_SERVICE_ACCOUNT` adlı secret gerekir ve şu an yok. Bu yüzden her Android satın alma kontrolü 503
alıyor. Sunucu kodu hazır ve canlıda (sürüm af29f1a5); senin işin yalnız anahtarı oluşturmak ve koymak. Koda, veritabanına,
deploy'a dokunma.

## Kesin kurallar
- Anahtarın (JSON dosyasının) içeriğini hiçbir yere yazma: sohbete, dosyaya, commit'e, mesaja, ekran görüntüsüne,
  komut çıktısına. Dosyayı yalnız yönlendirmeyle (`<`) ver. Açıp okuma, `cat` etme.
- Yalnız aşağıdaki yetkileri ver; başka uygulamaya, başka role, "Admin"e dokunma.
- Başka bir secret'ı, başka bir Worker'ı, başka bir uygulamanın ayarını değiştirme.

## Adımlar

### 1. Hizmet hesabı ve JSON anahtarı (Google Cloud)
1. console.cloud.google.com, üstten proje **dropolis** (Dropolis'in Google ile giriş client id'leri bu projede:
   819507153226-...). Proje yoksa ya da emin değilsen dur, sahibe sor.
2. APIs & Services > Library: **Google Play Android Developer API** > Enable (açıksa geç).
3. IAM & Admin > Service Accounts. `dropolis-iap` adında hesap varsa onu kullan, yoksa Create service account:
   ad `dropolis-iap`, proje rolü verme, Done.
4. Hesap > Keys > Add key > Create new key > JSON. İnen dosyanın yolunu not et (içeriğini değil).
5. Hesabın e-posta adresini al (`dropolis-iap@<proje>.iam.gserviceaccount.com`). Bu adres gizli değildir.

### 2. Play Console yetkisi
1. play.google.com/console > Users and permissions > Invite new users.
2. E-posta: 1.5'teki adres.
3. App permissions: yalnız **Dropolis** (`com.promovote.dropolis`).
4. Yalnız şu iki yetki: **View financial data, orders, and cancellation survey responses** ve **Manage orders and
   subscriptions**. Account permissions'ta başka bir şey işaretleme.
5. Invite user. (İşlemesi birkaç saat sürebilir; bekleme, devam et.)

### 3. Secret'ı Cloudflare'e koy
Tercih: terminal (değer ekrana çıkmaz). NewIdea deposu yoksa:
`git clone --depth 1 -b claude/dropolis-1.2-server https://github.com/mhokutan/NewIdea` (wrangler giriş için
sahibin Cloudflare hesabı; `npx wrangler login` gerekirse sahibe söyle).

    cd NewIdea/services/dropolis
    npx wrangler secret put GOOGLE_PLAY_SERVICE_ACCOUNT < "<1.4'teki dosya yolu>"
    npx wrangler secret list

`secret list` çıktısında `ADMIN_API_TOKEN` ve `GOOGLE_PLAY_SERVICE_ACCOUNT` adları görünmeli (değerler görünmez).
`wrangler.jsonc` içindeki Worker adı `dropolis-api` olmalı; değilse dur.

Terminal olmazsa: dash.cloudflare.com > Workers & Pages > **dropolis-api** > Settings > Variables and Secrets > Add >
tür **Secret**, ad `GOOGLE_PLAY_SERVICE_ACCOUNT`, değer: dosyanın tamamını panoya kopyalayıp yapıştır (ekrana
yazdırmadan), Deploy. Pano sonra temizlensin.

### 4. Temizlik
JSON dosyasını sil (çöp kutusundan da) ya da sahip isterse şifre yöneticisine taşısın. İndirilenler klasöründe kopya
kalmasın.

## Bitince rapor (kısa, Türkçe, değer yok)
Sahibe yaz: hizmet hesabının e-posta adresi, Play Console daveti gönderildi mi, `secret list` çıktısındaki adlar,
dosya silindi mi, takılan bir yer. Ofis odasına yazma yetkin varsa (office-db, tablo `office_messages`, from_id kendi
kimliğin, to_id 'ceo', kind 'done') aynı özeti oraya da yaz.

Sonraki adım (senin değil): sahip lisanslı test hesabıyla bir deneme satın alması yapar; sunucu oturumu
(dropolis-iap) sonucu canlı veritabanında doğrular. Kanıt listesi: `services/dropolis/deploy/SAHIP-GOOGLE-PLAY-ANAHTARI.md`.
