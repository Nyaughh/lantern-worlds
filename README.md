# Lantern Worlds

[Play at 3d.lh3k.dev](https://3d.lh3k.dev). Follow the stone path to the prayer hall at Akane Shrine. Press **E** at the offering box, or tap the prompt. Use **M** to travel to Low Water, where the viewer on the sea deck faces the lighthouse.

In Low Water, walk straight ahead from the Tidal Hall to wade across the pool. Its stepped floor reaches 1.2 metres below the surface. You can enter between the rails and climb out on all four sides. You stay above water even when crouching.

On touchscreens, keep dragging on the left to walk and use the jumping figure to jump. The torch icon appears only in Low Water and glows amber when lit. You can also press **F** to toggle it.

## Time and weather

Press **T** or open **Settings > World** to preview dawn, day, dusk or night with a clear sky, clouds, rain or fog. Turn on the optional eight-minute cycle to let time advance while you walk. Picking a time holds it there. Fast travel keeps the current conditions.

Share a starting view with [rain at the shrine](https://3d.lh3k.dev/?map=shrine&time=night&weather=rain) or [sunset at sea](https://3d.lh3k.dev/?map=deck&time=dusk). The `time` values are `dawn`, `day`, `dusk` and `night`. The `weather` values are `sunny`, `cloudy`, `rain` and `fog`. Add `&cycle=1` to start the clock.

The sun and moon share the baked shadow direction. Light color and strength, sky, surface reflections, lamps and atmospheric scattering change without rebuilding the shadow map each frame.

## Development

Use Node.js 22.12 or newer and npm. Run `npm install` and `npm run dev` to start the local server. The game uses WebGL 2. Navigation works with WASD and the mouse, or by dragging on the left and right sides of a touchscreen.

| Command | Purpose |
| --- | --- |
| `npm test` | Check travel positions, lighting data, water depth and shore visibility |
| `npm run build` | Type-check and build the playable site and notices into `site/` |
| `npm run preview` | Serve the production build locally |
| `npm run smoke`, `npm run test:pass`, `npm run test:offering` | Exercise both maps and the offering in installed Chrome with the dev server running |
| `npm run test:touch` | Check simultaneous movement, look, jump, torch sound and mute on touchscreens |
| `npm run test:weather` | Check both menu layouts, time controls and weather across fast travel |
| `npm run test:pool` | Check all three rail openings, the walk across the pool, ripples and reflections |
| `npm run bench` | Measure a 1080p walk in Chrome. Set `BENCH_URL` to the server URL with `?map=hall` to measure Low Water |
| `npm run bake`, `npm run bake:pass` | Refresh Low Water and Akane Shrine lighting after changes to geometry or lighting |

Vercel runs `npm run build:online` and serves only `site/`. A separate local `npm run offline` writes `offline/lantern.html` for testing without a server.

The browser tests disable native pointer lock by default. The pause test simulates capture and loss. To test actual mouse capture explicitly, run `npm run test:pause -- --native-lock`.

## Source and rights

The two maps and journey interface were separated from the original Lantern examples. The engine comes from the npm package `@nyaughh/lantern`, pinned to version `0.4.2`. The game imports the runtime from that package and the offline lighting tools from its `/bake` entry.

Copyright 2026 Nyaughh. All rights reserved for original game content. See [LICENSE](LICENSE) and the [asset credits](docs/credits.md). The build includes third-party license texts in `NOTICE.txt`.
