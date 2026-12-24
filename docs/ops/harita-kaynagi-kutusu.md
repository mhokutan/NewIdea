# Harita kaynağı satırı: kutu (2026-12-22, promovote-dev)

**CANLIDA: 22 Aralık 2026, sahibin "evet"i ile.** 54 canlı tanıtıma yazıldı, eksik 0, en uzun açıklama 275 karakter, API'de görüldü. Uygulama ekranında bakılmadı. Eski metinlerin yedeği promovote-dev oturumunda (repoda değil).

Not: "Auto refuel at your stations." metninden yer için "Search Hauling Empire on the App Store." cümlesi çıktı; geri alma dosyası bu cümleyi geri koymaz, yedek koyar.

Neden: Hauling Empire videolarında "Map data © OpenStreetMap" yazısı en altta ve uygulamada düğmelerin altında kalıyor. Kaynak satırı tanıtımın açıklamasına da eklenir ("daha fazla" ile açılır). Bu bir önlemdir, hukuk görüşü değildir; asıl düzeltme yeni videolarda yazının üst yarıda olması.

1. Bak: `select count(*) from promos pr join profiles p on p.id = pr.creator_profile_id where p.handle = 'haulingempire' and pr.status = 'live' and pr.description not like '%OpenStreetMap%'` (22 Aralık'ta 55 civarı).
2. Yedek: aynı koşulla `id, description, i18n` satırlarını oku ve özel yere kaydet.
3. Yaz: `services/api/scripts/osm-credit.sql` (promovote-db, D1 aracı, bir kez).
4. Kontrol: 1. adımdaki sayı 0; uygulamada bir Hauling tanıtımında "daha fazla" satırı görünür.
5. Geri alma: `services/api/scripts/osm-credit-undo.sql` ya da 2. adımdaki yedek.

Günlük videolar: `scripts/daily_ingest.py` yeni Hauling tanıtımlarına satırı kendisi ekler (bu dal birleşince). X metinleri değişmez.
Test: `node --test test/osm-credit.test.mjs`. Mağaza, derleme ve sunucu yayını gerekmez; 1.1.1 ve 1.2.0'da aynen görünür.
