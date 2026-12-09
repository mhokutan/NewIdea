# Vendored skills

Copied on 2026-10-09 after a manual security read (no install scripts run, test files removed). Each folder keeps its LICENSE.

| Skills | Source | Commit | License |
|---|---|---|---|
| hyperframes, hyperframes-core, hyperframes-cli, hyperframes-animation, hyperframes-creative, hyperframes-audio, hyperframes-keyframes, product-launch-video, motion-graphics, general-video, slideshow, embedded-captions | github.com/heygen-com/hyperframes `skills/` | 5ec2dd2 | Apache 2.0 |
| launch-video, apple-launch-film, loop-cover, milestone-reveal, motion-effects, motion-brief-writer, brand-intake, reel-export, title-sequence-3d, animated-chart | github.com/charlie947/motion-graphics-skills | 4cd156a | MIT |
| product-launch-motion | github.com/AbubakrChan/product-launch-motion | 951d614 | MIT (NOTICE: the example film belongs to its client) |
| motion-design | github.com/LottieFiles/motion-design-skill | f9a8a04 | MIT |
| expo-animation, expo-app-clip, expo-brownfield, expo-data-fetching, expo-design-system, expo-dev-client, expo-dom, expo-examples, expo-module, expo-native-ui, expo-overview, expo-project-structure, expo-router, expo-ui, expo-upgrade, expo-web-to-native (2026-12-09) | github.com/expo/skills `plugins/expo/skills/` | d7589dd | MIT (`_licenses/expo-skills-MIT.txt`) |
| agents-sdk, artifacts, basin, cf-cli, cloudflare, cloudflare-app-bootstrap, cloudflare-email-service, cloudflare-one, cloudflare-one-migrations, durable-objects, flagship, frameworks-on-cloudflare, gateway-workers, k2, programmable-flow-protection, sandbox-migrate-to-next, sandbox-next, sandbox-stable, web-perf, workers-best-practices, workers-development, workers-profiling, wrangler (2026-12-09) | github.com/cloudflare/skills `skills/` | a1a43d2 | Apache 2.0 (`_licenses/cloudflare-skills-Apache-2.0.txt`) |
| assess-react-native-migration, create-react-native-library, github-actions, react-native-best-practices, react-native-brownfield-migration, react-native-tv-best-practices, react-navigation, upgrading-react-native, writing-user-docs (2026-12-09) | github.com/callstackincubator/agent-skills `skills/` | 59e9d17 | MIT (`_licenses/callstack-agent-skills-MIT.txt`) |
| threejs-animation, threejs-asset-pipeline, threejs-fundamentals, threejs-geometry, threejs-interaction, threejs-lighting, threejs-loaders, threejs-materials, threejs-performance, threejs-postprocessing, threejs-react-three-fiber, threejs-shaders, threejs-textures (2026-12-09) | github.com/CloudAI-X/threejs-skills `skills/` | 0e18186 | MIT (`_licenses/cloudai-x-threejs-skills-MIT.txt`) |

Notes:
* HyperFrames telemetry is off (`HYPERFRAMES_NO_TELEMETRY=1` in `.claude/settings.json`). Do not send the post render feedback reports.
* Helper scripts may ask to `npm install --ignore-scripts --no-save` pinned packages; that needs a yes each time.
* Cloud rendering (HeyGen API), paid TTS (ElevenLabs) and `motion-graphics/grounding` auto mode (Gemini key) are optional and need the founder's go. Local render needs Node 22+, FFmpeg and Chrome.
* 2026-12-09 set (founder "kurulsun hepsi", through the CEO): copied by hand after reading every SKILL.md and script; `npx skills add` was not run (it would run code at install). `allowed-tools` lines were removed so no command is pre-approved, the Expo "Submitting Feedback" sections were removed (the report sends project and environment details), `agents/openai.yaml` and test folders were left out. Skipped skills and reasons: `docs/BECERILER-2026-12-09.md`. Do not run `@expo/agent-cli` (unpinned remote package). The owner's rules (approvals, store, live database, deploy) always win over any skill.
* To update: clone the source, diff against these folders, read the changes, then copy.
