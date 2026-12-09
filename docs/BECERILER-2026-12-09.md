# Beceriler (skills) kurulumu, 2026-12-09

Sahip kararı (8 Aralık akşam, CEO sohbetinde, aynen): "kurulsun hepsi". Dal: `feat/ofis-villa` (main değil). Yalnız dosya eklendi; canlıya, mağazaya ve build'e dokunulmadı, commit mesajında build işareti yok.

Nasıl kuruldu: dört depo ayrı bir klasöre indirildi, her SKILL.md ve her betik okundu, sonra onaylanan klasörler elle `.claude/skills/` altına kopyalandı. `npx skills add` çalıştırılmadı (kurulum sırasında kod çalıştırırdı). Kurulan kopyalarda:
* `allowed-tools` satırları silindi (hiçbir komut önceden onaylı olmasın).
* Expo becerilerindeki "Submitting Feedback" bölümleri silindi (rapor proje ve ortam bilgisini Expo'ya gönderir).
* `agents/openai.yaml` ve test klasörleri alınmadı. Lisanslar `.claude/skills/_licenses/` içinde, kaynak ve commit `.claude/skills/VENDORED.md` içinde.
* `expo-overview` başına proje notu eklendi: `@expo/agent-cli` çalıştırılmaz (sabitlenmemiş uzak paket), proje kendi `npx expo` ve `npx tsc` komutlarını kullanır, sahibin kuralları her zaman üstündür.

## Kurulanlar (61)
* **expo/skills** (MIT, d7589dd), 16: expo-animation, expo-app-clip, expo-brownfield, expo-data-fetching, expo-design-system, expo-dev-client, expo-dom, expo-examples, expo-module, expo-native-ui, expo-overview, expo-project-structure, expo-router, expo-ui, expo-upgrade, expo-web-to-native.
* **cloudflare/skills** (Apache 2.0, a1a43d2), 23: agents-sdk, artifacts, basin, cf-cli, cloudflare, cloudflare-app-bootstrap, cloudflare-email-service, cloudflare-one, cloudflare-one-migrations, durable-objects, flagship, frameworks-on-cloudflare, gateway-workers, k2, programmable-flow-protection, sandbox-migrate-to-next, sandbox-next, sandbox-stable, web-perf, workers-best-practices, workers-development, workers-profiling, wrangler.
* **callstackincubator/agent-skills** (MIT, 59e9d17), 9: assess-react-native-migration, create-react-native-library, github-actions, react-native-best-practices, react-native-brownfield-migration, react-native-tv-best-practices, react-navigation, upgrading-react-native, writing-user-docs.
* **CloudAI-X/threejs-skills** (MIT, 0e18186), 13: threejs-animation, threejs-asset-pipeline, threejs-fundamentals, threejs-geometry, threejs-interaction, threejs-lighting, threejs-loaders, threejs-materials, threejs-performance, threejs-postprocessing, threejs-react-three-fiber, threejs-shaders, threejs-textures.

## Atlananlar ve nedeni
| Beceri | Neden |
|---|---|
| expo `eas-app-stores` | Mağazaya gönderim akışı; "kullanıcının mevcut iznini taşı, yalnız hedef belirsizse sor" diyor. Bizde gönderim yalnız sahibin bu oturumda yazdığı sözle. EAS bulut build'i ücretli olabilir. |
| expo `eas-update` | Canlı kullanıcılara havadan güncelleme yayınlar (build kapısını atlayan bir dağıtım); `allowed-tools` ile komutları önceden onaylıyor. |
| expo `eas-workflows` | EAS bulut CI'da build ve gönderim; bizim build kuralı (GitHub Actions, sahibin sözü) ile çakışır. |
| expo `eas-simulator` | Yalnız ücretli EAS planı; bulut simülatör. Bizde emülatör yalnız Mac mini'de. |
| expo `eas-hosting` | Ücretli dağıtım ürünü, kullanmıyoruz (site Cloudflare Workers'ta). |
| expo `eas-observe` | Uygulamaya ölçüm SDK'sı ekler, kullanıcı ve cihaz verisi Expo'ya gider. |
| expo `eas-update-insights` | Yalnız EAS Update için; onu kullanmıyoruz. |
| expo `expo-experiments` (expo-mascot, expo-migrate-module) | Deneysel eklenti, gerek yok. |
| cloudflare `turnstile-spin` | Betikleri `CLOUDFLARE_API_TOKEN` okuyor, canlı hesapta deneme widget'ı oluşturup siliyor, sırrı Worker'a yazıyor. Turnstile zaten kurulu. |
| cloudflare `nextjs-on-cloudflare` | Başka bir depodan incelenmemiş becerileri `npx skills add` ile kurmayı söylüyor; Next.js kullanmıyoruz. |
| callstack `agent-device`, `dogfood`, `react-native-testing` (plugins/vendored) | Başka depolardan kopya, lisansı bu depoda yok; ilk ikisi `npx agent-device` ile emülatör sürüyor ve komutları önceden onaylıyor (emülatör yalnız Mac mini'de). |
| callstack `validate-skills` (.claude içinde) | Deponun kendi iç aracı. |
| Depo düzeyindeki `mcp.json`, `.mcp.json`, eklenti ve iş akışı dosyaları | Beceri değil; MCP sunucusu ya da CI eklemek ayrı bir karar. |

Becerilerdeki talimatlar sahibin kurallarının (onaylar, mağaza, canlı veritabanı, dağıtım) üstüne çıkamaz.
