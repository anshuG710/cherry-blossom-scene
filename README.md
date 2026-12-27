# Safe Place

A real-time cherry blossom valley in the browser, made with Three.js. You can orbit it, walk through it, sit on a bench and listen to music.

Visit: https://anshug710.github.io/cherry-blossom-scene/

![The valley at golden hour](docs/after-valley.jpg)

| Midday | Night | Rain |
| --- | --- | --- |
| ![Midday](docs/noon.jpg) | ![Night](docs/night.jpg) | ![Rain](docs/rain.jpg) |

## Run

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. `npm run build` creates the production bundle in `dist`, and `npm run preview` serves it. `npm test` runs the checks. WebGL2 and hardware acceleration are required.

## Controls

| What | How |
| --- | --- |
| Look around | Drag to orbit |
| Look closely | Scroll or pinch on anything: the camera travels there, close enough to count the stamens of a single blossom. Zoom out to return |
| Time of day | The five hour buttons in the dock: golden hour, midday, sunset, blue hour, night. The sun travels to the new hour |
| Weather | Clear, mist, petal storm or rain |
| Photo mode | The camera button or `P`; `Esc` leaves |
| Fine tuning | **Tune** opens wind, petals, river speed, time, fog, bloom, nature sounds, the slow cinematic camera (it drifts from side to side across the river) and Reset camera |
| Listen | Plays the songs while the visitor sits on the bench with headphones. Closing the player returns to the valley view |
| Walk | Press **Listen** first; once the visitor is seated, **Walk around** appears. Use WASD or arrow keys, tap the ground, or use the on-screen joystick |
| Fish | Appears next to **Walk around**. The visitor walks to the water by themselves and casts. When the float goes under, press **Strike**; then hold the round button (or Space) to reel, and let go when the fish runs. On a laptop one click starts reeling and another stops it. **Keep it** puts the catch into the bucket, **Let it go** sets it free; koi always go back |
| Fire | The visitor carries the bucket to the fire ring by the gate, lights it and grills the catch on skewers. **Turn** the fish when one side is golden, **Eat** when both are, **Add wood** when the fire burns low. How fast a fish browns depends on the fire, the wind and the rain |
| Benches | Choose a bench and listen with someone else |
| Review, Chat | The buttons at the top of the page |

**Photo mode** hides the page, and adds zoom, soft focus (tap what should be sharp) and a thirds grid. It saves a PNG up to 3200 pixels wide, or opens the share sheet on a phone.

**Nature sounds** start with the first click or tap: river, wind, leaves, rain, insects, and birds and frogs that change with the hour. They are made in code with Web Audio, become quieter under music, and can be turned off with the leaf button. The choice is remembered.

**Reviews** are saved only in the visitor's own browser. **Chat** and shared listening use Supabase, set up in `src/chat.js`.

## How it is made

| File | What it does |
| --- | --- |
| `src/main.js` | Renderer, light, camera, quality levels and the frame loop |
| `src/sky.js` | High-dynamic-range photographed skies, crossfaded by hour and weather. They light the scene and are reflected in it |
| `src/shared.js` | What every surface has in common: haze, wind, noise, lantern light, how much sky each spot can see |
| `src/shade.js` | Sun shadows that are sharp where a thing touches the ground and softer further away |
| `src/air.js` | Mist, river steam and dust with a body: they drift, and catch sun and lantern light between the trees |
| `src/film.js` | One film-like tone curve, and a colour grade for each hour and weather |
| `src/post.js` | Contact shadows, bloom, sun shafts, soft focus and grain (High only) |
| `src/land.js`, `src/meadow.js` | Ground, distant mountains and forest, grass, reeds and wildflowers |
| `src/cherry.js`, `src/petals.js`, `src/motes.js` | The two old cherry trees; falling, drifting and landed petals, petals carried by the river, raindrops; dust in the sunlight |
| `src/zoom.js`, `src/solids.js` | Zoom toward whatever is under the pointer or the fingers |
| `src/closeup.js` | Blossom within arm's reach: modelled petals, stamens, stalks and twigs |
| `src/river.js` | Water that mirrors the valley, a visible bed, ripples and rain rings |
| `src/weather.js` | Rain, mist, petal storm and wet surfaces |
| `src/creatures.js`, `src/ecosystem.js` | Deer, koi and cranes |
| `src/herd.js`, `src/shelter.js` | Where the deer go: they graze by day, and at night and in the rain they walk to a thatched shelter on their bank and stay until it is over |
| `src/listener.js` | The visitor who walks, sits and listens |
| `src/house.js`, `src/farmhouse.js`, `src/japan.js`, `src/bridge.js`, `src/bench.js`, `src/joinery.js` | Buildings, gate, pagoda, bridge and benches, built from jointed timber |
| `src/lanterns.js`, `src/haloes.js`, `src/night.js` | Lantern light, painted into one map so it costs almost nothing, the soft glow around each lantern, moon and stars, and fireflies along the river |
| `src/fire.js` | The two burning torches beside the gate: lit after dark only, flames that lean with the wind, sparks and their glow |
| `src/combustion.js`, `src/gas.js` | The campfire in numbers: logs that dry, char, glow and fall to ash, and the hot gas they give off, simulated thirty times a second on a small grid. It rises, swirls, splits, leans with the wind and shrinks in the rain |
| `src/flames.js`, `src/plume.js`, `src/hearth.js` | The campfire to look at: the gas drawn as thin layers in the colours of glowing soot, smoke, steam, sparks and ash, burning wood and embers, and the light all of this sheds |
| `src/cookout.js`, `src/roast.js` | Supper by the fire: the visitor's movements, and how the heat that reaches each side of a fish dries, browns or burns it |
| `src/ambience.js` | Nature sounds, made in code. The campfire is heard from where it stands, and each crack belongs to a log that bursts |
| `src/fishing.js`, `src/angling.js`, `src/tackle.js`, `src/koi.js`, `src/trout.js`, `src/pail.js`, `src/pad.js` | Fishing: the visitor's movements and the camera, the rules of a catch, rod, reel, line and float, the koi and the river fish seen up close, the bucket, and the round button |
| `src/controls.js` | Dock, weather and hour buttons, photo mode |
| `src/walking.js`, `src/navigation.js` | Walking, collisions and routes |

Wind is shared: the same gust moves the branches, the grass, the petals, the rain and the mist. Rain darkens and wets the ground, the wood and the stone.

### Quality levels

Phones, tablets and weaker computers get the **light build**. Everything else gets the full one.

| Level | Resolution | Soft shadows, fog with a body, reflections, colour grade | Bloom, contact shadows, soft focus |
| --- | --- | --- | --- |
| Light build | 1.25× to 2×, whatever the device can hold (less only if it cannot keep 30 frames a second) | yes, with fewer samples | no |
| Balanced | up to 1× | yes | no |
| High | up to 1.5× | yes | yes |

**The light build** (`build.lite` in `src/performance.js`, helpers in `src/lite.js`) shows the same valley for about a quarter of the work:

- Smaller pictures: about 70 MB of textures, the river's mirror and the shadow map included.
- Blossoms, grass and distant trees are lit once per corner instead of once per pixel, and the haze in front of everything is worked out the same way.
- Wood, stone, tiles, bark and ground keep their true materials and relief; the sky they reflect is one small picture.
- Near things are drawn first, so nothing hidden behind them is ever shaded (in the full build too).
- Everything that stands still is gathered into a few draws. Far away it is drawn without its finest parts, and distant wildflowers become simple dabs of colour.
- Grass outside the picture is given up before any light is worked out for it.
- The river mirrors a simplified valley, on every fourth frame.
- The sun's shadows are drawn only when the light changes.
- Panels are tinted instead of frosted.

In both builds the blossoms are pictures until the camera is about two metres away. There they give way to modelled flowers, and only the ones in view are drawn.

It aims for 60 frames a second and lowers sharpness, grass and petals until the phone keeps up, but never below 1.25×: rather than show a blurred picture it settles on an even 30. Only a phone that cannot hold 30 goes lower. When there is room it recovers. **Tune** shows the current frames and sharpness.

In the full build, frames that stay slow lower the level instead. Add `?quality=eco` (light build), `?quality=balanced` or `?quality=high` to the address to fix a level.

These are budgets, not a frame-rate promise.

### Rebuilding the art

Everything the site needs is already in `src/assets/real`. The scripts that made it are in `scripts/realism`; each one starts with what it needs and how to run it.

| Script | Makes |
| --- | --- |
| `build-textures.py`, `build-rocks.py` | Web-sized versions of the scans listed below |
| `build-skies.py` | Each sky as a small glow with its full brightness range plus a sharp picture of the clouds, for both builds, and the light it sheds as nine numbers |
| `build-lite.py` | The smaller set for the light build |
| `bake-open.cjs` | A plan of how much sky each spot in the valley can see (`open.png`), measured in the running site |
| `render-impostors.py`, `pack-impostors.py` | Distant trees, photographed from eight sides |
| `render-blossoms.py` | Cherry flowers, petals and leaves (modelled, no photographs) |
| `build-cherry.py` | The two old trees, grown branch by branch |
| `build-mountains.py`, `erode.c` | Mountains and Mount Fuji, shaped by simulated rivers |
| `build-creatures.py` | The deer and the visitor, sculpted in code; no real person or animal was scanned |

The older `scripts/build-blender-assets.py`, `scripts/bake-surfaces.py` and `scripts/build-web-assets.mjs` still make the files in `src/assets/blender`. The site now takes only the garden lantern from there (`lantern.json`, a part of `geometry.json`).

## Share a single HTML file

`npm run export:html` creates `share/Safe Place.html` with everything inside, songs included (about 70 MB). Open it in a WebGL2-capable browser. Phone document previews may not run it, so the website link is better for phones.

## Credits

All scanned materials are from [Poly Haven](https://polyhaven.com) and are [CC0](https://polyhaven.com/license) (public domain, free for any use). Thank you to the people who made them.

**Skies**

| Used for | Source | By |
| --- | --- | --- |
| Golden hour | [Belfast Sunset (Pure Sky)](https://polyhaven.com/a/belfast_sunset_puresky) | Greg Zaal, Dimitrios Savva, Jarod Guest |
| Midday | [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) | Greg Zaal, Jarod Guest |
| Sunset | [Kloppenheim 06 (Pure Sky)](https://polyhaven.com/a/kloppenheim_06_puresky) | Greg Zaal, Jarod Guest |
| Blue hour | [Qwantani Dusk 2 (Pure Sky)](https://polyhaven.com/a/qwantani_dusk_2_puresky) | Greg Zaal, Jarod Guest |
| Night | [Kloppenheim 02 (Pure Sky)](https://polyhaven.com/a/kloppenheim_02_puresky) | Greg Zaal, Jarod Guest |
| Rain | [Kloofendal Overcast (Pure Sky)](https://polyhaven.com/a/kloofendal_overcast_puresky) | Greg Zaal |
| Mist | [Kloofendal Misty Morning (Pure Sky)](https://polyhaven.com/a/kloofendal_misty_morning_puresky) | Greg Zaal |

**Surfaces**

| Used for | Source | By |
| --- | --- | --- |
| Cherry bark | [Sakura Bark](https://polyhaven.com/a/sakura_bark) | Charlotte Baglioni |
| Meadow | [Leafy Grass](https://polyhaven.com/a/leafy_grass) | Charlotte Baglioni |
| Turf | [Forest Ground 01](https://polyhaven.com/a/forrest_ground_01) | Rob Tuytel |
| Soil and paths | [Forest Ground 04](https://polyhaven.com/a/forest_ground_04) | Rob Tuytel, Rico Cilliers |
| River bed | [Ganges River Pebbles](https://polyhaven.com/a/ganges_river_pebbles) | Amal Kumar |
| River bank | [River Small Rocks](https://polyhaven.com/a/river_small_rocks) | Rob Tuytel, Rico Cilliers |
| Mountain rock | [Aerial Rocks 02](https://polyhaven.com/a/aerial_rocks_02) | Rob Tuytel |
| Old timber | [Weathered Planks](https://polyhaven.com/a/weathered_planks) | Dario Barresi, Dimitrios Savva |
| Cypress timber | [Hinoki Planks](https://polyhaven.com/a/hinoki_planks) | Charlotte Baglioni |
| Wall boards | [Japanese Wooden Wall](https://polyhaven.com/a/japanese_wooden_wall) | Charlotte Baglioni |
| Thatch | [Thatch Roof Angled](https://polyhaven.com/a/thatch_roof_angled) | Rob Tuytel, Dimitrios Savva |
| Stone footings | [Dry Riverbed Rock](https://polyhaven.com/a/dry_riverbed_rock) | Amal Kumar |

**Trees and rocks**

| Used for | Source | By |
| --- | --- | --- |
| Conifers | [Fir Tree 01](https://polyhaven.com/a/fir_tree_01), [Pine Tree 01](https://polyhaven.com/a/pine_tree_01), [Fir Sapling Medium](https://polyhaven.com/a/fir_sapling_medium) | Rob Tuytel, Rico Cilliers |
| Broadleaf trees and distant cherries | [Island Tree 01](https://polyhaven.com/a/island_tree_01), [Jacaranda Tree](https://polyhaven.com/a/jacaranda_tree) | Rob Tuytel, Rico Cilliers |
| | [Tree Small 02](https://polyhaven.com/a/tree_small_02) | Rico Cilliers |
| | [Searsia Lucida](https://polyhaven.com/a/searsia_lucida) | James Ray Cock, Jenelle van Heerden |
| Mossy rocks | [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01), [Rock Moss Set 02](https://polyhaven.com/a/rock_moss_set_02) | Kless Gyzen |

The songs in `src/assets` belong to their own artists and labels; they are not covered by CC0.
