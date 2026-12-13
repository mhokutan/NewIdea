# Ana akış, renk B (taslak görüntüler)

Uygulamanın web derlemesi (`feat/renk-b`), 390x844, koyu (`dark-*.png`) ve açık (`light-*.png`) tema: akış, Explore, Düello, profil (misafir), creator sayfası. Veriler canlı API'den okundu (sadece okuma, giriş yok).

Sınırlar:
* Bu ortam promovote.com'daki video ve posterlere ulaşamıyor, bu yüzden video alanları boş. Gerçek görüntü (mağaza için) Mac mini simülatöründe videolarla alınmalı.
* Uygulamada renkler tek yerden geliyor (`apps/mobile/src/lib/theme.ts`); elle yazılmış eski renk sadece creator sayfasındaki banner yedeğindeydi, temaya bağlandı.
* Açık karar: çağrı çubuğundaki "Will blow up" düğmesi hâlâ sarı dolgu. Renk B kuralına göre sarı vurgu içindir; bu düğme uygulamanın ana eylemi olduğu için sarı kalmasını öneriyorum (logo ile aynı dil). Sahip isterse lacivert ya da beyaz yapılır, tek satır.
