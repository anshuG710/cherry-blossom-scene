# The village

Thirty-eight people, ten households, nine rice paddies and a river. The village is a simulation first and a picture second: everything you see is read from it, and nothing in it appears from nowhere.

| Rice in early summer | Harvest | The summer dance |
| --- | --- | --- |
| ![Rice paddies beside a stone channel](village-fields.jpg) | ![Cutting rice by hand in autumn](village-harvest.jpg) | ![Villagers dancing under paper lanterns](village-feast.jpg) |

## What a visitor can do

- **Village** (top of the page) opens the village card: *Today* (weather, news, who needs a hand), *People*, and *Figures* (food, water, power, money and wild lives over the past days).
- **Tap a person** to see what they are doing and why, how they are, whom they are close to and what they did today. *Say hello* gets an answer that depends on all of that. *Walk along* follows them.
- **Time** runs by itself: a day takes 48 minutes and a year 32 days, eight to a season. Picking an hour runs the village forward to it, chores and all, and holds the light there until you let time go again.
- **Weather** follows the seasons, or can be pinned. Rain sends people indoors, fills the pond and lays the dust; it does not only change the picture.
- **Walking**: walls, furniture, fences, channels and stalls are solid. Shop, clinic, school, hall and workshop can be entered through their doors.
- **Meeting people**: nobody walks through anybody. Villagers look a few seconds ahead, step aside for each other and for visitors, and wait a moment where there is no room; the visitor steps round people too. Only the bodies on screen do this (`actor.js`, `passing.js`): the simulation itself, and so a village year, is unchanged apart from those short waits.
- **Every visit opens on today's date**, on a clear morning, in the season it really is. The date then counts on faster than outside: a village day covers about a week of spring and two weeks of winter.
- **Season** in the dock moves the valley to 10 April, 20 July, 10 November or 20 January, or back to today. Hour, light, weather and friendships stay as they are. Only that day's file is fetched, and `world.become()` changes the village in place (`src/village/seasons.js`).
- Friendships and what people have learned are remembered in the visitor's own browser. Fields, stores and weather start each visit as they are on that date.

## How it is put together

```
plan.js ──► landscape.js (terraces, paddies, channels) ──► land.js, meadow.js (ground, grass)
   │                    └► navigation.js, paths.js (where one can walk)
   ├──► world.js  ◄── calendar, climate, soil, herd, wild, works, market, people, minds, jobs
   │        │              the simulation: plain numbers, no graphics, runs in Node
   │        ▼
   └──► village.js: houses, yard, fields, crowd, beasts, life, feast, storm, sounds, panel
                    the view: reads the simulation and changes nothing in it (someone waiting for room holds up their own walk)
```

`src/village/plan.js` is the one place that says what stands where. The terrain, the path finder, the simulation and the builders all read it, so moving a building there moves its terrace, its door, its lamps and the people who work in it.

### The simulation

| File | What it decides |
| --- | --- |
| `world.js` | One object with `advance(minutes)`: bodies on every call, needs every minute, water and power every quarter of an hour, fields and wild lives every hour, wages and prices once a day. `save()` returns it as about 40 KB of JSON |
| `calendar.js`, `climate.js` | Seasons, daylight and feast days; weather fronts, and from them temperature, wind, soil moisture, snow and lightning |
| `people.js`, `minds.js`, `jobs.js` | Who lives here; how they choose (each wish is scored from needs, habits, weather, friends and what the village lacks, and the best one wins); and the work itself. A plan is a chain of steps, each one *walk there → do it → next*. Fire, storms and sickness can break the chain |
| `paths.js`, `navigation.js` | A* over a cost grid. Made paths are cheap, tall grass is dear, and wheelchairs keep to ways they can roll on |
| `soil.js` | Moisture, nitrogen, weeds and insects for every field; compost and straw go back in |
| `market.js` | Goods by the kilo in stores, pantries, carts and arms. Money only changes hands; the outside world is one account, reached by the bus |
| `works.js` | Spring, sand filter, tank and taps; reed bed; micro-hydro, solar panels and battery; bins and recycling |
| `herd.js`, `wild.js` | Livestock; and insects, frogs, swallows, voles, foxes, owls, deer and fish as numbers that lean on each other |
| `life-paths.js`, `talk.js` | Friendships and changes over the years; what people say |

Some of the loops that come out of this:

- Pond → sluice → channel → paddies → frogs → fewer insects → more rice. Shut the sluice and no rice is planted.
- Paddy → rack → barn → mill (needs power) → shop → pantry → supper → scraps → compost → field.
- Drains → reed bed → river → fish. Neglected reeds cost the river its clarity.
- Leaves on the solar panels and debris at the turbine → a flat battery → the least needed lamps go out first, the clinic last.
- A lightning strike can start a fire. The bell rings, volunteers run, and the hoses drain the same tank that feeds the taps.

### The view

| File | What it draws |
| --- | --- |
| `houses.js`, `build.js`, `yard.js` | Buildings with real rooms, and everything between them. The desk is where the pupil sits; the counter is where the shopkeeper stands |
| `fields.js` | Rice, vegetables, reeds, orchard, pond and channels at the stage the soil says |
| `objects.js` | 73 photoscanned objects in one atlas and one material, with a lighter copy for the middle distance |
| `troupe.js`, `rig.js`, `crowd.js`, `beasts.js` | People and animals. Each body is a row in a float texture holding its joints, so a crowd costs a few draw calls. How people move has [its own chapter](#how-people-move) |
| `hours.js`, `storm.js`, `life.js`, `feast.js` | The sun on the village clock, lightning, smoke, washing, the bus, market produce, fire and hoses, lanterns |
| `sounds.js` | Placed sounds made from oscillators and noise. Distance, walls and the valley's echo are applied to each |
| `panel.js` | The village card |

### How people move

The simulation only says where somebody is and what they are doing. The body follows on foot, one step after the other:

| File | What it does |
| --- | --- |
| `motion.js` | 53 takes of real people (motion capture), brought onto the villagers' bones by `scripts/village/build-motion.py`. A walk is a blend of strides captured at different speeds, all in step. A change of movement enters the next take at the moment that lies closest to how the body already is |
| `skeleton.js`, `anatomy.js` | 27 joints; elbows and knees are solved from where hands and feet should be. Close up, hands have fingers that close round a handle, and faces have jaws, lips, lids and brows |
| `actor.js` | The way: a trail behind the simulation, speed that builds up and dies away, turns with inertia, stepping aside in time. Feet that bear weight stay where they were put, on slopes, steps and kerbs, and the hips stay over them |
| `seats.js` | Where hips rest. A ray finds the real height of the seat and of the ground before it; on the edge of the pier, where there is no ground, the legs hang |
| `poses.js`, `things.js` | Every activity, and what is held while doing it. Things are placed from the solved palms; food gets smaller with each bite, and cups empty |
| `chatter.js`, `manners.js` | Taking turns in talk, with mouths that move in the rhythm of the voices, nods, laughter and gestures; where the eyes go, blinking, yawns, scratching, shifting weight. All of it depends on age, mood, tiredness, work and weather |
| `angler.js` | Fishing: cast, wait, bite, strike, the fight, the catch. Rod, line and float are springs that pull on the same hands that hold them |
| `passing.js` | Visitors on foot, as somebody to walk round, and how a visitor's own steps lead round the villagers |
| `rooms.js` | Ways through rooms, round the furniture that `plan.js` lists |

`scripts/village/studio.html` (with `npm run dev`) shows any activity from any side.

## What it is based on, and what was assumed

| In the village | Source |
| --- | --- |
| Paddies, coppice, grassland, pond and houses close together, each kept by being used | [Ministry of the Environment on satoyama](https://www.env.go.jp/nature/satoyama/pamph/pamph2/full.pdf); [satoyama landscapes](https://www.mdpi.com/2071-1050/11/2/454/htm) |
| Ducks in the paddies weed and manure | [Hossain and Sugimoto 2005](https://ageconsearch.umn.edu/record/165782/files/AJAD_2005_2_1_2_7Hossain.pdf) report about a fifth more yield. A [trial in Karatsu](https://agris.fao.org/search/en/providers/122558/records/647242fe2c1d629bc9793c64) found slightly less, so the bonus here is small |
| Everyone plants together (*yui*); volunteers fight fires; thatch is renewed in turn | [Shirakawa-gō, Japan Tourism Agency](https://www.mlit.go.jp/tagengo-db/en/R3-00611.html); [fire prevention there](https://link.springer.com/10.1007/978-4-431-54246-9_9) |
| Drinking fountains within reach of every home | The [Sphere standards](https://interactive.spherestandards.org/) ask for at least 15 litres a person a day within 500 m. Every home here is within 120 m on foot, which a test checks |
| A small turbine owned by the village | [Itoshiro's community hydro](https://www.japanfs.org/en/news/archives/news_id034866.html). Power is worked out as 9.81 × flow × head × efficiency |
| How people walk, turn, sit down, get up, gesture and work | Motion capture: the [CMU Graphics Lab database](http://mocap.cs.cmu.edu) and the [100STYLE dataset](https://doi.org/10.1145/3522618). Fishing, milking, eating and hoeing are posed by hand and joined to captured movement |
| Older people have things to do and company | [Community participation and *ikigai*](https://www.mdpi.com/2071-1050/17/11/5174) |

Assumptions, made to fit a year into 32 days:

- Crops grow, animals breed and wear builds up on the short calendar. People eat, sleep and walk on the 24-hour one.
- Harvests are scaled so that nine small paddies matter to 38 people. In a test year about 57% of the food is grown here; the rest comes by bus and is paid for.
- Prices, wages and incidence of illness are plausible, not surveyed. The clinic is a story element, not medical advice.
- The village is invented. Its architecture borrows from several regions of Japan, and its people are nobody in particular.

## Objects: photoscans now, Rodin or others later

The furniture, tools, baskets, barrels, firewood, boulders and so on are CC0 photoscans from [Poly Haven](https://polyhaven.com). They were **not** made with Hyper3D Rodin. The pipeline takes a Rodin export, or any other textured `.glb`, in the same slots:

1. `python scripts/realism/fetch-models.py <empty folder>` downloads the current models.
2. Put your file at `<folder>/<slot>/anything.glb`. The slots are the keys in `scripts/realism/models.json` (`stool`, `basket`, `log-a`, `spade` …). It is used instead of the Poly Haven one.
3. `python -I scripts/realism/build-props.py <folder>` reduces it to two levels of detail, packs colour, normal, roughness, metalness and occlusion into the shared atlas, and works out its collision hull. It needs `numpy`, `pillow`, `scipy` and `bpy`.

A new kind of object needs a line in `models.json` (triangles for near and far, tile size in the atlas) and one `thing(...)` call where it should stand. Buildings are built in code from scanned materials, because their rooms, doors and lamps are tied to the simulation.

## Checks

The village as it stands on each morning of the year is lived through beforehand by `node scripts/village/bake-year.mjs` and kept in `src/assets/real/year/`; a visitor fetches only today's, about 10 KB. Run it again after changing how the village lives.

`npm test` runs the village for a year, a minute at a time, without a browser. It checks that every place can be reached, that nobody walks on the river, that no store goes below zero and no money is made or lost, that the paddies pass through all their stages, and that drought, rain, dark days and fire have the consequences they should. `test/passing.test.js` has people meet head-on on the bridge, sends a visitor running at them, and watches a village morning for anyone standing in somebody else.

It also measures the bodies: 38 villagers through a morning, noon and evening. Feet that bear weight must not slide or sink, hips must lie on their seats, nobody may jump, hover, or walk through anybody else or the furniture, and the fisher on the pier must sit on the deck with both hands on the rod.

After moving buildings, bake the sky map again: start `npm run dev`, then `node scripts/realism/bake-open.cjs <port>`.

`?capture=1` stops time and lets a script step the scene; `?quality=eco`, `balanced` or `high` fixes the level.

### Measured

At 960 × 540 in a headless browser, noon or the opening hour. Shadows are not redrawn on every frame; one that redraws them on High needs up to about 400 draw calls and 6 million triangles (measured at the summer dance).

| View | Light build | Balanced | High |
| --- | --- | --- | --- |
| Opening | 101 draw calls, 0.71 M triangles | 265, 2.8 M | 265, 4.6 M |
| Village square | 114, 0.67 M | 197, 2.2 M | 196, 3.8 M |

The bodies of all villagers together take about 1.5 ms of processor time a frame (3 ms at worst but one in a hundred), the simulation less than 0.1 ms. Frames per second on a real graphics card were not measured: the machine this was built on has none.

## Known limits

- Distant trees are photographs on cards. From high above they look flat.
- People have two body shapes, child and adult, varied by size, colour and clothes. Lips move with the rhythm of speech, not with single sounds.
- The closed farmhouses are only shells: people go in and out through a door that stays shut.
- Cloth is animated, not simulated, and nothing can be picked up by the visitor.
- Steep thatch does not turn white in snow.
- Villagers step round each other and let others go first, but they do not queue. Inside rooms they go round furniture but not round each other.
- Sounds were checked by measurement, not by ear.
- One visitor sees one village: it is not shared between browsers.

## Where to take it next

1. Measure on real phones and laptops, then set the triangle budgets from that.
2. Bring in modelled objects of regional kinds (kamado, tansu, sickle, straw sandals) through the slots above.
3. Let the visitor help: plant a row, carry a basket, open the sluice.
4. Keep the village on a server so that everyone walks through the same one.
5. Let households change over years: births, moves, apprentices.
