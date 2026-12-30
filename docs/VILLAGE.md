# The village

Forty-five people, twelve households, nine rice paddies, a market without money, a power station, a temple and a river. The village is a simulation first and a picture second: everything you see is read from it, and nothing in it appears from nowhere.

| Rice in early summer | Harvest | The summer dance |
| --- | --- | --- |
| ![Rice paddies beside a stone channel](village-fields.jpg) | ![Cutting rice by hand in autumn](village-harvest.jpg) | ![Villagers dancing under paper lanterns](village-feast.jpg) |

| Market day | Evening worship | The power station |
| --- | --- | --- |
| ![People swapping vegetables and fruit at the stalls](village-market.jpg) | ![The Shiva temple at dusk](village-temple.jpg) | ![A stone powerhouse beside the river, the weir behind it](village-power.jpg) |

## What a visitor can do

- **Village** (top of the page) opens the village card: *Today* (weather, news, who needs a hand), *People*, and *Figures* (food, water, power, money and wild lives over the past days).
- **Tap a person** to see what they are doing and why, how they are, whom they are close to and what they did today. *Say hello* gets an answer that depends on all of that; then you can ask what is new, how it is going, what they need, and about the neighbours. They stop on their way or put down their work, turn to you and stay; when you fall silent they say something themselves. *Say goodbye*, closing the card or walking off lets them go on where they left off. Only the fire bell calls them away, and after two minutes without a word from you they excuse themselves. *Walk along* follows them.
- **Listen in.** Stand near two people and read what they say above their heads. *Subtitles for the villagers* under **Tune** turns the words off.
- **Swap things.** There is no money. Catch fish (**Listen**, then **Fish**), walk up to a stall and offer them for vegetables, tea, honey or marigolds. The keeper says what they think of the deal, and is kinder to a familiar face.
- **Visit the temple.** In its court buttons appear: ring the bell, light a lamp, offer flowers, offer jal, pray, and by the river steps float a lamp. The same rules hold as for the villagers: a lamp burns the temple's oil, and marigolds have to come from somebody's garden. To pray or to offer flowers you go up to the door and kneel there; what you bring stays lying on the sill. Jal you pour into the copper pot over the stone, one step inside, and from there it drips onto the stone for the rest of the day.
- **Leave your shoes outside.** Whoever goes up to the god, neighbour or visitor, first puts their shoes on the stand beside the temple, and fetches the same pair on leaving. If you walk towards the door with shoes on, you are led past the stand; the same when you are about to leave without them. Every pair there belongs to somebody who is in there.
- **Bathe in the river** (*dubki*) at the temple steps, next to whoever else is there. The visitor winds a cloth round, slips out of the clothes under it and lays them on the steps; then goes down, joins hands and dips three times, and the camera goes under with them. Afterwards they dry themselves and get dressed. Whoever swims off from there finds their clothes where they left them. The villagers do the same: men in a dhoti, women in a wrapped cloth, children in what they came in.
- **Watch television at home.** The set in the old inn shows the village as it is at that moment. `broadcast.js` scores what is worth seeing: people hard at work before people on their way, the river when it is high, the bell on the hour.
- **Time** runs by itself: a day takes 48 minutes and a year 32 days, eight to a season. Picking an hour runs the village forward to it, chores and all, and holds the light there until you let time go again.
- **The hour bell** (*toki no kane*, 時の鐘) hangs in a tower on the hill beside Fuji and strikes the village hour, one to twelve. The bell at six gets people up, the one at twelve sends them to eat, and the one at six in the evening calls the children home and closes the shop. Those who are outdoors stop and look up; the old ones fold their hands. From nine in the evening until six it keeps still. **Tune** changes all of that, and the village follows: with the first bell at eight, it sleeps until eight.
- **The bell keepers**, Seiji and Nagi Tokita, live in the lodge at the foot of the bell hill. Seiji has the watch until one in the afternoon, Nagi from two until the last bell. Before each hour one of them goes in at the door of the tower, climbs the ladder to the loft and draws the beam back by its rope; between two bells they sweep the terrace, eat a lunch box or look out over the valley. When neither can be there, because of a storm or an illness, the bell strikes all the same.
- **The diyas**: from about an hour before sunset the two go round the tower with a burning taper and light fifty clay lamps, one wick after another. No two are filled alike, so they go out one by one towards midnight. Rain drowns them, and on wet evenings nobody lights any.
- **The way up**: a path leaves the northern edge of the village, passes the lodge and ends in stone stairs. You can walk it, in about a minute and a half. **Visit the bell tower** under **Tune** takes you there at once.
- **Weather** follows the seasons, or can be pinned. Rain sends people indoors, fills the pond and lays the dust; it does not only change the picture.
- **Walking**: walls, furniture, fences, channels and stalls are solid. Shop, clinic, school, hall and workshop can be entered through their doors.
- **Meeting people**: nobody walks through anybody. Villagers look a few seconds ahead, step aside for each other and for visitors, and wait a moment where there is no room; the visitor steps round people too. This lives in `steer.js`.
- **Every visit opens on today's date**, on a clear morning, in the season it really is. The date then counts on faster than outside: a village day covers about a week of spring and two weeks of winter.
- **Small seasons.** The *Today* tab names which of the seventy-two it is, in Japanese and English, and how far the year has come.
- **Season** in the dock moves the valley to 10 April, 20 July, 19 September (the rice harvest), 10 November or 20 January, or back to today. Hour, light, weather and friendships stay as they are. Only that day's file is fetched, and `world.become()` changes the village in place (`src/village/seasons.js`).
- Friendships, what people have learned, and what the visitor carries and owes are remembered in the visitor's own browser. Fields, stores and weather start each visit as they are on that date.

## How it is put together

```
plan.js ──► landscape.js (terraces, paddies, channels) ──► land.js, meadow.js (ground, grass)
   │                    └► navigation.js, paths.js (where one can walk)
   ├──► world.js  ◄── calendar, climate, soil, herd, wild, works, plant, shoals, market, barter,
   │        │         puja, people, minds, jobs, steer, chatter
   │        │              the simulation: plain numbers, no graphics, runs in Node
   │        ▼
   └──► village.js: houses, yard, fields, crowd, beasts, life, feast, storm, sounds, panel
                    mandir, waterworks, bazaar, rites, banter, faces, gestures, subtitles
                    the view: reads the simulation, never writes to it
```

`src/village/plan.js` is the one place that says what stands where. The terrain, the path finder, the simulation and the builders all read it, so moving a building there moves its terrace, its door, its lamps and the people who work in it.

### The simulation

| File | What it decides |
| --- | --- |
| `world.js` | One object with `advance(minutes)`: bodies on every call, needs every minute, water and power every quarter of an hour, fields and wild lives every hour, what goods are worth once a day. `save()` returns it as about 140 KB of JSON |
| `calendar.js`, `climate.js` | Seasons, daylight and feast days; weather fronts, and from them temperature, wind, soil moisture, snow and lightning |
| `people.js`, `minds.js`, `jobs.js` | Who lives here; how they choose (each wish is scored from needs, habits, weather, friends and what the village lacks, and the best one wins); and the work itself. A plan is a chain of steps, each one *walk there → do it → next*. Fire, storms and sickness can break the chain |
| `paths.js`, `navigation.js` | A* over a cost grid. Made paths are cheap, tall grass is dear, and wheelchairs keep to ways they can roll on |
| `steer.js` | Bodies that make room. Everyone is an upright capsule; each walker picks the velocity closest to the one they want that touches nobody and trusts the other to do half the work (optimal reciprocal collision avoidance). People keep left, stand aside, look for another way when held up, and queue |
| `harvest.js` | Who works which lane of a field, and how far each lane has come. The picture lets the rice fall behind that line and the people stand at it, so every stalk goes down in front of a sickle. Then it is bound into stooks, hung on two racks to dry, threshed and carried in |
| `soil.js` | Moisture, nitrogen, weeds and insects for every field; compost and straw go back in |
| `market.js` | Goods by the kilo in stores, pantries, carts and arms. What each good is worth is counted in rice and moves with how much of it there is. Money exists only for the bus trade with the town, in one common purse |
| `barter.js`, `guest.js` | Swapping: what a home can spare against what it lacks, the talk about the price, kinder rates for friends and for the hungry, and favours that are owed and paid back. `guest.js` does the same for the visitor |
| `plant.js` | The hydropower station: flow through gate, racks, basin, canal and penstock; output as 9.81 × flow × head × efficiency; silt, leaves, floods and wear against it |
| `shoals.js` | Six kinds of fish as schools that feed, move and breed by hour, warmth and season. Villagers and the visitor fish from the same numbers |
| `hourbell.js`, `bellcall.js` | The hour bell: its timetable (`world.bell`), the ringer that spreads the strokes over real seconds, and what people do when they hear it. Hours that pass while time is skipped are not made up for |
| `bellkeepers.js` | The two keepers: who has the watch, when to set off so as to be at the rope in time (snow makes the stairs slower), the ladder, and the lamps, with the minute at which each runs out of oil |
| `puja.js`, `bells.js` | The temple's day, the water in the pot over the stone, and the bell as two pendulums on one hook that sounds when they meet |
| `wardrobe.js` | Shoes and clothes: two numbers for each person say which place on the stand has their pair and where on the steps their clothes lie. Whatever somebody sets out to do, the stop at the stand or on the steps is put before it, so nobody forgets their things |
| `rope.js` | The cotton rope below the temple bell: beads on a thread that the wind sways, that whips after a pull and runs through the hands of whoever rings, and the three strands and the tassel drawn round them |
| `chatter.js`, `topics.js`, `threads.js`, `tales.js` | Conversations: who talks with whom, about what, and what comes of it. See below |
| `visit.js` | A conversation with the visitor: who has time for one, what waits while it lasts, and how it ends |
| `works.js` | Spring, sand filter, tank and taps; reed bed; solar panels, battery and who gets power first; bins and recycling |
| `herd.js`, `wild.js` | Livestock; and insects, frogs, swallows, voles, foxes, owls, deer and fish as numbers that lean on each other |
| `life-paths.js`, `talk.js`, `tidings.js` | Friendships and changes over the years; what people answer the visitor |

Some of the loops that come out of this:

- Pond → sluice → channel → paddies → frogs → fewer insects → more rice. Shut the sluice and no rice is planted.
- Paddy → rack → barn → mill (needs power) → shop → pantry → supper → scraps → compost → field.
- Drains → reed bed → river → fish. Neglected reeds cost the river its clarity.
- Rain → every slope sheds it within the half hour → the river rises by up to 36 cm, brown and fast → nobody bathes → it runs off over the rest of the day.
- River → weir → canal → turbine → homes, shops and street lamps. Silt and leaves cut the flow, so on every eighth day each home sends somebody with a spade; a home that never does is asked about it. What nobody uses heats the drying rack for the fish. When the battery runs flat, the least needed lamps go out first, the clinic last.
- River → sweetfish and trout → a rod → supper, the fish stall or the drying rack → swapped for vegetables. No catch, no fish stall that morning.
- Farm → basket → stall → another family's pantry → a favour owed → a friendship.
- Marigolds, oil and river water → the temple → worship → people who meet there and talk. The rice left before the god goes to the poorest house the next day.
- Somebody is ill → a neighbour sees it → tells the next one → after a few days there is soup at the door.
- A lightning strike can start a fire. The bell rings, volunteers run, and the hoses drain the same tank that feeds the taps.

### What people talk about

Nothing is played back at random and no language model is involved. A talk starts because two people meet, queue, sit or work together, and what is said is looked up in the world at that moment.

- **News** belongs to whoever saw it: who is ill, where the fish are biting, whose jar is empty, that the canal is silting up. It travels by word of mouth, and hearing it changes plans: soup is cooked, the spade comes out, the angler goes to another bank.
- **Matters of their own**: everybody has a few running stories, and a friend asks about them again days later.
- **What comes of it**: invitations to tea, supper or fishing that are kept, a price that is agreed, a quarrel with a neighbour that lasts until somebody makes the first step.
- **Stories**: on some evenings one of the old people tells a tale in the hall and the children interrupt. Those who listened can tell it on.
- **Bodies**: the line is read off syllable by syllable. The wordless voice, the lips and the hands follow the same beats; brows and mouth follow what is meant; eyes go to the listener, and away for a moment to think.

In the test, nine days bring about fourteen thousand lines, over two thousand of them different.

![Three people talking in the temple court, one line shown above a boy's head](village-talk.jpg)

### The view

| File | What it draws |
| --- | --- |
| `houses.js`, `build.js`, `yard.js` | Buildings with real rooms, and everything between them. The desk is where the pupil sits; the counter is where the shopkeeper stands |
| `shrine.js`, `mandir.js`, `dhara.js` | The temple as it is built, and what moves in it: bells, flames, incense, garlands, lamps on the river, and the water that drips from the copper pot, which is one mesh |
| `changing.js`, `bathcloth.js` | How shoes and clothes come off and go on again, and where they lie. The bathing cloth is wound round over the clothes before those come off, and unwound after they are back on. It is painted on the body as well as sewn, so no gap can open between folds |
| `nandi.js` | Nandi, the bull who lies facing the door: dark polished stone, a little paler and smoother on muzzle, forehead, hump and back, where people touch him. He is carved by `scripts/realism/build-nandi.py` |
| `linga.js` | The Shivling in the inner room: dark polished stone, wet where the pot drips on it, paler where hands and water have worn it, with ash lines, a brass snake, and the bright door mirrored in its curve. It is carved by `scripts/realism/build-linga.py` |
| `stone.js` | The polished stone and the mesh reader that both carvings use |
| `waterworks.js` | Weir, falls, racks, gate, canal and powerhouse. Spill, needles and shaft speed are read off `plant.js` |
| `bazaar.js` | Heaps on the counters as big as what is left to swap, scales that swing during a deal |
| `banter.js`, `faces.js`, `gestures.js`, `subtitles.js` | Who faces whom in a talk; expressions and lips; twenty-two gestures laid over whatever the body is doing; the words above the heads of the nearest speakers |
| `fields.js` | Rice, vegetables, reeds, orchard, pond and channels at the stage the soil says |
| `objects.js` | 73 photoscanned objects in one atlas and one material, with a lighter copy for the middle distance |
| `troupe.js`, `rig.js`, `crowd.js`, `beasts.js` | People and animals. Each body is a row in a float texture holding its joints, so a crowd costs a few draw calls. How people move has [its own chapter](#how-people-move) |
| `hours.js`, `storm.js`, `life.js`, `feast.js` | The sun on the village clock, lightning, smoke, washing, the bus, market produce, fire and hoses, lanterns |
| `sounds.js`, `bhajan.js` | Placed sounds made from oscillators and noise, among them the voices, the bronze bells and the evening songs. Distance, walls and the valley's echo are applied to each. The school chime and the evening tune wait until the hour bell has finished |
| `devotee.js`, `dubki.js`, `attire.js` | The visitor at the temple, in the river, and at the shoe stand |
| `panel.js` | The village card |

### How people move

The simulation only says where somebody is and what they are doing. The body follows on foot, one step after the other:

| File | What it does |
| --- | --- |
| `motion.js` | 53 takes of real people (motion capture), brought onto the villagers' bones by `scripts/village/build-motion.py`. A walk is a blend of strides captured at different speeds, all in step. A change of movement enters the next take at the moment that lies closest to how the body already is |
| `skeleton.js`, `anatomy.js` | 27 joints; elbows and knees are solved from where hands and feet should be. Close up, hands have fingers that close round a handle, and faces have jaws, lips, lids and brows |
| `actor.js` | The way: a trail behind the simulation, speed that builds up and dies away, turns with inertia. Who makes room for whom has been settled in `steer.js` before. Feet that bear weight stay where they were put, on slopes, steps and kerbs, and the hips stay over them |
| `seats.js` | Where hips rest. A ray finds the real height of the seat and of the ground before it; on the edge of the pier, where there is no ground, the legs hang |
| `poses.js`, `rites.js`, `things.js` | Every activity, at work and at the temple, and what is held while doing it. Things are placed from the solved palms; food gets smaller with each bite, and cups empty |
| `manners.js` | Nods, laughter, and hands that go with the words; where the eyes go, blinking, yawns, scratching, shifting weight. All of it depends on age, mood, tiredness, work and weather |
| `angler.js` | Fishing: cast, wait, bite, strike, the fight, the catch. What bites is what the simulation says was caught, taken out of the shoal it swam in. Rod, line and float are springs that pull on the same hands that hold them |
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
| How people walk, turn, sit down, get up, gesture and work | Motion capture: the [CMU Graphics Lab database](http://mocap.cs.cmu.edu) and the [100STYLE dataset](https://doi.org/10.1145/3522618). Fishing, milking, eating, hoeing and what hands do at the temple are posed by hand and joined to captured movement |
| Side intake with a rack, gravel trap, settling basin, canal, forebay, penstock | [Micro-hydropower design aids manual for Nepal, GIZ 2005](https://energypedia.info/images/archive/7/7b/20120720074027%21En_Micro-Hydropower_Design_Aids_Manual_GIZ_2005.pdf); [AEPC guidelines for micro-hydro studies](https://www.aepc.gov.np/docs/guideline-for-detail-feasibility-studies-of-mhps-2018-1565222117.pdf) |
| Three tiled roofs on slanting struts carved with gods (*tundal*), a stepped plinth (*pethi*), gilt pinnacle (*gajur*), carved panel over the door (*torana*), lattice windows (*tikijhya*), stone lions, a sunken tap (*hiti*) | [Glossary of Nepali temple architecture](https://www.aroundtrail.com/sacred-sites/architecture); [Britannica](https://www.britannica.com/place/What-features-distinguish-traditional-Nepalese-temple-architecture) |
| The god is woken early with water, lamp, flowers and incense; lamps are swung at dusk; one walks round with the god on the right hand | [Daily puja](https://hindutone.com/sanatana-dharma/daily-hindu-puja-at-home-guide/) |
| A big market on a fixed day that is as much for meeting as for trade, with farmers bringing their own goods | [An ode to the haat bazaar](https://farsightnepal.com/news/an-ode-to-the-haat-bazaar/) |
| A wooden bell tower of three storeys that tells a town the time: the one in Kawagoe, about 16 m high, still rings at six, at noon, at three and at six | [Toki no Kane, Saitama tourist office](https://saitama-supportdesk.com/spots/post-21756/) |
| How a temple bell rings: a short stroke, an octave and a tenth that carry for some ten seconds, and a hum that beats and lasts most of a minute | [Okuma, *Sound of Temple Bells*, 2000](https://www.jstage.jst.go.jp/article/souonseigyo1977/24/3/24_3_183/_pdf/-char/ja) (in Japanese) |
| What a hill or a house takes from a sound that bends round it | Maekawa's curve for noise barriers, by Fresnel number |
| The seventy-two small seasons, as Shibukawa Shunkai rewrote them for Japan in 1685 | [Nippon.com](https://www.nippon.com/en/features/h00124/). Their dates move by a day from year to year; here they are fixed |
| Birds within sight and hearing, because they do people good | [Hammoud and others, 2022](https://www.nature.com/articles/s41598-022-20207-6): people felt better when they saw or heard birds, and for hours afterwards, whatever trees or water were near. They chose to take part and were rather young |
| A view that breathes about six times a minute | [Zaccaro and others, 2018](https://pubmed.ncbi.nlm.nih.gov/30245619/), a review of slow breathing. That a picture can pass the pace on is an idea of this project, not a finding |
| People who step aside for each other | van den Berg, Guy, Lin and Manocha, *Reciprocal n-body collision avoidance*, 2011 |
| Older people have things to do and company | [Community participation and *ikigai*](https://www.mdpi.com/2071-1050/17/11/5174) |

Assumptions, made to fit a year into 32 days:

- Crops grow, animals breed and wear builds up on the short calendar. People eat, sleep and walk on the 24-hour one.
- Harvests are scaled so that nine small paddies matter to 45 people. In a test year more than half of the food is grown here; the rest comes by bus and is paid for from the common purse.
- Prices, wages and incidence of illness are plausible, not surveyed. The clinic is a story element, not medical advice.
- The valley is Japanese and stays so. The temple, the haat and Maya's tea stall came with the Adhikari family, who moved here from Nepal and keep the temple: Hari the priest, Maya, Bishal the weaver, Sita and little Asmi.
- The old Japanese hours were counted from nine down to four. The bell here counts as a visitor would, one to twelve, and strikes the full hour only.
- The river rises within minutes and falls within hours, because a day here lasts 48 minutes. The height is chosen so that paths and the hearth by the water stay dry.
- Bathing at the ghat came with the temple. People go in when the river is calm and the air is mild; the devout go in when it is cooler; nobody does in frost, storm or high water.
- Diyas belong to Nepal and India, not to a Japanese bell tower. Here the Tokitas took them over from the Adhikaris' temple.
- Barter is a choice for this valley, not a claim about how Nepal or Japan trades today. Worth is counted in rice, as it once was in both.
- The village is invented. Its architecture borrows from several regions of Japan and from the Kathmandu valley, and its people are nobody in particular.

## Objects: photoscans now, Rodin or others later

The furniture, tools, baskets, barrels, firewood, boulders and so on are CC0 photoscans from [Poly Haven](https://polyhaven.com). They were **not** made with Hyper3D Rodin. The pipeline takes a Rodin export, or any other textured `.glb`, in the same slots:

1. `python scripts/realism/fetch-models.py <empty folder>` downloads the current models.
2. Put your file at `<folder>/<slot>/anything.glb`. The slots are the keys in `scripts/realism/models.json` (`stool`, `basket`, `log-a`, `spade` …). It is used instead of the Poly Haven one.
3. `python -I scripts/realism/build-props.py <folder>` reduces it to two levels of detail, packs colour, normal, roughness, metalness and occlusion into the shared atlas, and works out its collision hull. It needs `numpy`, `pillow`, `scipy` and `bpy`.

A new kind of object needs a line in `models.json` (triangles for near and far, tile size in the atlas) and one `thing(...)` call where it should stand. Buildings are built in code from scanned materials, because their rooms, doors and lamps are tied to the simulation.

## Checks

The village as it stands on each morning of the year is lived through beforehand by `node scripts/village/bake-year.mjs` and kept in `src/assets/real/year/`; a visitor fetches only today's, about 70 KB. Run it again after changing how the village lives.

`npm test` runs the village for a year, a minute at a time, without a browser. It checks that every place can be reached, that nobody walks on the river (bathers at the temple steps stand in it), that no store goes below zero and nothing is made or lost in a swap, that the paddies pass through all their stages, and that drought, rain, dark days and fire have the consequences they should. A market morning is checked moment by moment for people walking through each other; eight evenings at the temple, nine days of talk and the hour bell have tests of their own. Another nine days are spent watching the shoe stand and the river steps: nobody in the temple with shoes on, nobody gone without them, no adult in the river in what they came in, no child in anything else, and no pause in the drip. The sounds are listened to with a stand-in for the browser's audio that refuses whatever the real one would refuse.

It also measures the bodies of whoever is about in the morning, at noon and in the evening. Feet that bear weight must not slide or sink, hips must lie on their seats, nobody may jump, hover, or walk through anybody else or the furniture, and the fisher on the pier must sit on the deck with both hands on the rod.

After moving buildings, bake the sky map again: start `npm run dev`, then `node scripts/realism/bake-open.cjs <port>`.

`?capture=1` stops time and lets a script step the scene; `?quality=eco`, `balanced` or `high` fixes the level.

### Measured

At 1280 × 720 in a headless browser on a market morning, counted on a frame that redraws the sun's shadows (every second one on High).

| View | Eco | Balanced | High |
| --- | --- | --- | --- |
| Opening | 206 draw calls, 1.3 M triangles | 497, 4.8 M | 818, 8.8 M |
| Market square | 250, 1.8 M | 590, 6.5 M | 487, 7.2 M |
| Temple | 183, 1.3 M | 406, 4.8 M | 460, 6.8 M |

On High most of the triangles are grass and blossom. All still walls of a quarter cast their shadows as one bare mesh.

The simulation takes just under 1 ms of processor time a frame, the bodies of all villagers together about 1 ms (up to 6 ms in one frame of a hundred, on a busy machine). Frames per second on a real graphics card were not measured: the machine this was built on has none.

## Known limits

- Distant trees are photographs on cards. From high above they look flat.
- People have two body shapes, child and adult, varied by size, colour and clothes. Lips follow the rhythm and the vowels of a line, not every sound. On phones bodies have fewer corners, and at most two lines are shown at a time.
- The voices are a wordless murmur. The words stand in the subtitles, in English.
- Villagers make room for each other and stand in line at a stall. Inside rooms they go round furniture but not round each other.
- The closed farmhouses are only shells: people go in and out through a door that stays shut.
- Somebody who steps up from the ground to a raised floor can sink into its edge for a moment.
- Cloth is animated, not simulated; only the rope of the temple bell is. The visitor can carry fish and what was swapped for it, but cannot pick up objects.
- Steep thatch does not turn white in snow.
- Sounds were checked by measurement, not by ear.
- Small birds are drawn a third larger than life, or nobody would find them.
- One visitor sees one village: it is not shared between browsers.

## Where to take it next

1. Measure on real phones and laptops, then set the triangle budgets from that.
2. Bring in modelled objects of regional kinds (kamado, tansu, sickle, straw sandals) through the slots above.
3. Let the visitor help: plant a row, carry a basket, rake the canal.
4. Keep the village on a server so that everyone walks through the same one.
5. Let households change over years: births, moves, apprentices.
