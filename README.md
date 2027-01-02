# Safe Place

A real-time cherry blossom valley in the browser, made with Three.js. You can orbit it, walk through it, sit on a bench and listen to music. Behind the river lies a village of forty-five people that lives its own days, seasons and harvests.

Visit: https://anshug710.github.io/cherry-blossom-scene/

![The valley at golden hour](docs/after-valley.jpg)

| Midday | Night | Rain |
| --- | --- | --- |
| ![Midday](docs/noon.jpg) | ![Night](docs/night.jpg) | ![Rain](docs/rain.jpg) |

| The square | Rice in early summer | The summer dance |
| --- | --- | --- |
| ![The village square](docs/village-square.jpg) | ![Rice paddies](docs/village-fields.jpg) | ![The summer dance](docs/village-feast.jpg) |

| Market day | Evening worship | The power station |
| --- | --- | --- |
| ![Stalls on market day](docs/village-market.jpg) | ![The Shiva temple at dusk](docs/village-temple.jpg) | ![The hydropower station and the weir](docs/village-power.jpg) |

| The hour bell, its beam drawn back | Seen from the village |
| --- | --- |
| ![A wooden bell tower of three storeys on a hill among cherries](docs/bell-tower.jpg) | ![The bell tower on its hill beside Fuji, above the village roofs](docs/bell-hill.jpg) |

## Reasons to stay a while

- **Birds with bodies.** Fifteen kinds live here, and every song has a singer you can find: the white-eye in the blossom, the warbler low in the thicket, the kingfisher over the river, crows going home at dusk. They come and go with the year. Swallows arrive in April, geese pass over in autumn, the redstart keeps the winter company, and cranes dance on the fields.
- **They notice you.** Birds keep their distance from whoever walks about. Sit still for a few minutes and they forget you, until a tit sits on the bench beside you.
- **Seventy-two small seasons.** The old Japanese almanac gives every five days a name: *Swallows return*, *Deer shed their antlers*. Today's stands under the title and in the village card, and each new one appears for a moment as the valley enters it.
- **After the rain.** When the sun comes out low behind a shower, a rainbow stands opposite, where it would really be. Mist glows where the sun is behind it.
- **The river answers the rain.** It rises while it rains, runs brown and fast, climbs the temple steps and the legs of the bridge, and takes the rest of the day to fall again. A dark line on the banks shows how high it stood.
- **Under water.** **Dive** and the camera goes in with you: green light that fades with depth, sunbeams that sway with the waves above, pebbles, weed, koi and trout at eye level, and the valley bent into a bright circle overhead.
- **Dubki.** On mild mornings people bathe in the river below the temple, the way it is done on the ghats of Nepal and India: down the steps, hands joined, three times under. Their clothes lie folded on the steps meanwhile, and they bathe in a dhoti or a long wrapped cloth; children go in as they are. Then the towel, and dressed again. You can do it too, the same way.
- **Bare feet in the temple.** Beside it stands a shoe stand with as many pairs on it as there are people inside. Inside, water drips from a copper pot onto the stone, day and night; whoever brings some pours it in.
- **Home, and the village on television.** The visitor has a living room in the old inn. The set shows this same village, live: whoever is hard at work just now, the river, the fields, the temple.
- **Stillness.** Once you have looked around, touch nothing for twenty seconds and the buttons fade away. The view rises and sinks slowly, four seconds up and six down, the pace of a calm breath. Any movement brings the buttons back. Whoever has asked their device for less motion gets a picture that keeps still.

| Sit still, and they come | Cranes in the snow | After the rain |
| --- | --- | --- |
| ![Doves and sparrows at the feet of the visitor on the bench](docs/birds-trust.jpg) | ![Red-crowned cranes dancing on a snowy field](docs/birds-cranes.jpg) | ![A rainbow over the river and the old cherry](docs/rainbow.jpg) |

## The village

Farmers, a doctor, a smith, a bus driver and nine children plan their own days from what they need, what the weather does and what the village is short of. Rice goes from the paddy to the mill to the shop to somebody's supper; water comes down the hill, through the taps and the reed bed, back to the river. Tap a person to meet them, or press **Village** for the news and the figures.

Everything hangs together. The river turns the turbine that lights the houses, and feeds the fish that end up on the market. There is no money on the square: people swap what they have for what they need, and friends get a kinder deal. A Shiva temple, kept by a family from Nepal, wakes before sunrise and sings at dusk. People greet, gossip, tell stories, fall out and make up, and what one hears from another changes what they do next.

[How the village works](docs/VILLAGE.md): the systems, the research, the assumptions, the measurements and the limits.

## Run

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Only this computer can open it; to try the page on a phone, build it and use `npm run preview`, which the local network can reach. `npm run build` creates the production bundle in `dist`, and `npm run preview` serves it. `npm test` runs the checks. WebGL2 and hardware acceleration are required.

## Controls

| What | How |
| --- | --- |
| Look around | Drag, with a mouse, a touchpad or a finger. `Q` `E` (or `J` `L`) turn the view and `I` `K` tilt it, `+` and `-` zoom. More under [Moving and looking](#moving-and-looking) |
| Look closely | Scroll or pinch on anything: the camera travels there, close enough to count the stamens of a single blossom. Zoom out to return |
| Time of day | The five hour buttons in the dock: golden hour, midday, sunset, blue hour, night. The sun travels to the new hour |
| Weather | Clear, mist, petal storm or rain. In the rain the river rises |
| Village | **Village** in the dock opens the village card. Tap a person to see what they are doing, say hello or walk along with them |
| Talk | Stand near two people to read what they say. Tap a person and say hello, then ask what is new, how it is going or what they need. They stop, turn to you and stay until you say goodbye, close the card or walk off. **Tune** has a switch for the subtitles |
| Swap | On the square, every fourth day from the morning on, and at the tea stall, shop and stalls that are open: walk up and offer fish from your tub for food, tea or flowers |
| Temple | Walk into the court of the Shiva temple. Buttons appear to ring the bell, light a lamp, offer flowers, offer jal, pray and, by the river, float a lamp or bathe (**Dubki**). Before you go in you leave your shoes on the stand, and you fetch them again on the way out; before you bathe you change on the steps. Under water the camera goes with you. When the river is high or a storm is on, the steps are closed to bathers. Friends who are online see it, and hear the bell |
| Hour bell | The tower on the hill beside Fuji strikes every full hour from six in the morning to eight in the evening: one stroke at one o'clock, twelve at noon. **Tune** chooses between every hour, only morning, noon and evening, or off, sets the first and the last bell, the pause between strokes and the volume, and can let the bell ring at night too. **Hear the hour** strikes it at once, **Visit the bell tower** flies there and, if you are out walking, brings you along. You can also go on foot: the path leaves the village at its northern edge, and nearly two hundred stone steps climb to the terrace |
| Bell keepers and diyas | Seiji and Nagi Tokita live at the foot of the hill and share the watch: one of them climbs to the loft before every hour and draws the beam. At dusk they light fifty clay lamps round the tower; the oil lasts until about midnight, and in the rain they stay dark |
| Seasons | Every visit opens on today's date and in today's season: blossom in April, red leaves in November, bare trees in winter. The Season button takes the valley to spring, summer, the rice harvest, autumn or winter at the hour it has, and back to today. Rice is cut by day, so **Harvest** in the dark brings the next morning. Time passes by itself: a day in 48 minutes, a year in 32 days. An hour button holds the light at that hour until you let time go again |
| Photo mode | The camera button or `P`; `Esc` leaves |
| Fine tuning | **Tune** opens wind, petals, river speed, time, fog, bloom, nature sounds, the hour bell, the slow cinematic camera (it drifts from side to side across the river) and Reset camera |
| Listen | Plays the songs while the visitor sits on the bench with headphones. Closing the player returns to the valley view |
| Walk | Press **Walk** in the dock, at any time; **Walk around** at the top does the same once the visitor is in the valley. Use WASD or arrow keys, tap the ground, use the on-screen joystick, or a gamepad. `Shift` runs, `Space` jumps, and `F` does what is close by: talk to a neighbour, trade at a stall, pray at the temple, sit down, light the fire, fish |
| Fish | Appears at the top once you walk or listen. The visitor walks to the water by themselves and casts. When the float goes under, press **Strike**; then hold the round button (or Space) to reel, and let go when the fish runs. On a laptop one click starts reeling and another stops it. **Keep it** puts the catch into the tub, which is wide enough for the biggest fish in the river, koi too; **Let it go** sets it free |
| Two rods | Tap **Rod 2** (or press `2`) while the first line is out: both rods then stand in their rests with a bell at the tip. A sign over each float, and the two small buttons, say what goes on: *Nibbling…*, **Strike!**, **Reel!**, **Let go!**, *Bait gone*. The round button or Space takes up the rod that is most urgent; **Rod 1** and **Rod 2** (or `1` and `2`) choose one |
| Boat | Optional, and beside fishing from the bank. Press **Boat**, or walk onto the pier with a fish in the tub: the boatman takes you round the river for one fish, the smallest you have. Sit back, steer with the joystick or WASD, or tap the water where you want to go. **Fish here** lets the boat lie still, and you fish over the side with one rod or both; **Row on** goes farther; **Back to the pier** brings you ashore. In a storm, in snow or when the river is high he stays at the pier |
| Fire | The visitor carries the tub to the fire ring by the gate and lights it. Choose with **−** and **+** (or `F`) how many fish to grill at a time (koi are never grilled, but a stall in the village takes them); **Keep to trade** grills none. Then choose what goes on them: salt, chilli, black pepper, turmeric, garlic and lemon, as many as you like, or **Plain**. Tap or click them, press `1` to `7`, or go along them with the arrow keys and take one with `F`; **Skip** grills this round plain. The visitor sprinkles or rubs it on by hand, and it browns with the fish. The fish you chose go on skewers, the rest stay in the tub to swap in the village, and after the meal you are asked again. **Turn** the fish when one side is golden, **Eat** when both are, **Add wood** when the fire burns low. The visitor eats bite by bite down to the bones; **Next bite** is for the impatient. How fast a fish browns depends on the fire, the wind and the rain |
| Sit | Sits down where the visitor stands: in the grass, on a bench or on a log at the fire if one is close, or on the edge of the pier with the feet over the water. **Stand up** or any walking key gets up again |
| Dive | **Dive** at the top, `F` at the water's edge, or **Tune › Look under the river**. The walking keys swim, the view turns as always, `Space` or the round button comes up for air and goes under again, and `Esc` gets out |
| Go home, watch TV | **Go home** walks to the old inn; a second press is there at once. **Tune › Watch the village on TV at home** goes straight in. `Space`, `A` `D` or a tap on the set turn to one of five channels, scrolling or pinching comes closer until the picture fills the screen, a tap on the lamp switches it, and `Esc` or **Go out** leaves by the front door |
| Benches | Choose a bench and listen with someone else |
| Talk (button at the top) | Opens a line to write in, also with `T`. The words appear over the visitor's head |
| Review, Chat | The buttons at the top of the page |

### Moving and looking

Walking and looking around never wait for each other. Every device can be used at the same time as any other.

| | Walk | Run | Look around | Jump | What is close by | Zoom |
| --- | --- | --- | --- | --- | --- | --- |
| Keyboard | WASD, arrows. Two quick taps on `W` walk on without a key held; `W` or `S` once more stops | `Shift` | `Q` `E` `I` `K`, `J` `L` | `Space` | `F` | `+` `-` |
| Mouse, touchpad | Click the ground | | Drag. While you walk, moving the pointer is enough, wherever it is on the page, or two fingers sideways on a touchpad. **Free look** (`C`) needs no button at all; `Esc` gives the pointer back | | Click it | Scroll |
| Touch | Joystick, or tap the ground | Push the joystick past its edge | Drag with another finger | **Jump** | The button that appears | Pinch |
| Gamepad | Left stick, d-pad | LB, RB or L3 | Right stick | A | X | LT, RT |

On a gamepad A also casts, strikes and reels, Y does the second thing by the river and the fire, the d-pad goes along the seasonings and X takes one, B goes back, Start begins or ends the walk and Back opens photo mode.

**Controls** at the top of the page, or in **Tune**, changes the sensitivity of each device, the camera smoothing, the dead zone of the sticks, up and down the other way round, how the pointer turns the view, and every key. The choices are kept in the visitor's browser.

**Does the view stop while you hold a key?** Many laptops switch the touchpad off while a key is down, so that a palm does not move the pointer. The system does this before the browser hears of it, and no website can undo it. So nobody has to hold one: **tap `W` twice and let go**, and you walk on while the touchpad turns the view. The page says so when it notices, and **Controls › The view stops while I hold a key** tests it.

- **Windows:** Settings › Bluetooth & devices › Touchpad › Taps, set *Touchpad sensitivity* to *Most sensitive* ([Microsoft](https://learn.microsoft.com/en-us/windows-hardware/design/component-guidelines/touchpad-tuning-guidelines)).
- **Linux:** turn off *Disable while typing* ([libinput](https://wayland.freedesktop.org/libinput/doc/latest/palm-detection.html)). On GNOME: `gsettings set org.gnome.desktop.peripherals.touchpad disable-while-typing false`
- **Or** turn the view with `Q` and `E`, or use a mouse.

**Photo mode** hides the page, and adds zoom, soft focus (tap what should be sharp) and a thirds grid. It saves a PNG up to 3200 pixels wide, or opens the share sheet on a phone.

### Together

Everybody who opens **Chat** and gives a name is in the same valley. Each sees the others' characters do what they really do: walk, sit, cast, set out two rods, fight a fish, hold it up, ride in the boat, tend the fire, grill and eat.

- **Join.** The list at the top of the chat shows who is there and what they are doing. **Join**, or a tap on the name over somebody's head, brings the visitor to them: beside them in the grass or on the bench, to the next free place along the bank, or to their fire.
- **Fish side by side.** Each has their own rods, floats and tub. The view opens far enough to show both.
- **Out on the river.** Everybody who pays a fish gets a boat; they keep out of each other's way, and there is room for one at a time at the pier.
- **One fire.** Three can cook round it, others sit on the logs. **Share** hands a grilled fish to a friend who has none, and they eat it.
- **Talk.** What one writes, in the chat or with **Talk**, floats over their head for everybody. The character plays it too: a wave for hello, joined hands for namaste, a laugh, a cheer, a bow for thanks, a nod, a shake of the head, or talking hands. Those near turn to whoever speaks.

**Nature sounds** start with the first click or tap: river, wind, leaves, rain, insects, and birds and frogs that change with the hour. They are made in code with Web Audio, become quieter under music, and can be turned off with the leaf button. The choice is remembered.

**Reviews** are saved only in the visitor's own browser. **Chat** and shared listening use Supabase, set up in `src/chat.js`. Visitors meet in private live rooms (`src/company/rooms.js`): each visitor can speak only in their own, and two on a shared bench have one to themselves. The database keeps these rules, so run `supabase/live-room.sql` in the SQL Editor before the site goes online with them, and turn off **Realtime → Settings → Allow public access** afterwards. To ask newcomers for a CAPTCHA, set the repository variable `VITE_TURNSTILE_SITE_KEY`, deploy, and only then switch it on in Supabase.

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
| `src/input/` | Everything a visitor does with their hands. `keyboard.js`, `pointers.js`, `stick.js` and `gamepad.js` each keep the state of one kind of device, `lock.js` captures the pointer, `input.js` adds them all up once per frame, `settings.js` and `bindings.js` hold what can be changed, `card.js` is the Controls card and `touchpad.js` notices a touchpad that falls silent |
| `src/orbit.js` | The camera's turning, tilting and gliding, the same at any frame rate |
| `src/zoom.js`, `src/solids.js` | Zoom toward whatever is under the pointer or the fingers |
| `src/closeup.js` | Blossom within arm's reach: modelled petals, stamens, stalks and twigs |
| `src/river.js` | Water that mirrors the valley, a visible bed, ripples and rain rings |
| `src/spate.js` | How high the river stands, how brown it runs and how far up the banks are wet |
| `src/riverbed.js`, `src/under.js`, `src/dive.js`, `src/spray.js` | Under water: the bed with its stones and weed, what water does to light and to the picture, the visitor's dive, and drops that fly |
| `src/home.js`, `src/living-room.js`, `src/television.js`, `src/broadcast.js` | Home: the way there and back, the room with its light worked out once for every corner, the set that films the valley a second time, and the rules by which its station chooses what to show |
| `src/weather.js` | Rain, mist, petal storm and wet surfaces |
| `src/rainbow.js` | The bow after the rain, 42° around the point opposite the sun, and its fainter second |
| `src/creatures.js`, `src/ecosystem.js` | Deer and koi, and the visitor's skin, hair and hand-knitted sweater |
| `src/birds/` | The birds. `kinds.js` has their measures and postures, `shape.js` and `feathers.js` build and draw them, `perches.js` knows where one can sit, `life.js` decides what each does, and tells `ambience.js` who is singing |
| `src/almanac.js`, `src/village/smallseasons.js` | The seventy-two small seasons, under the title and for a moment on the picture |
| `src/stillness.js` | What happens when nobody touches anything |
| `src/herd.js`, `src/shelter.js` | Where the deer go: they graze by day, and at night and in the rain they walk to a thatched shelter on their bank and stay until it is over |
| `src/listener.js` | The visitor who walks, sits and listens |
| `src/house.js`, `src/farmhouse.js`, `src/japan.js`, `src/bridge.js`, `src/bench.js`, `src/joinery.js` | Buildings, gate, pagoda, bridge and benches, built from jointed timber |
| `src/lanterns.js`, `src/haloes.js`, `src/night.js` | Lantern light, painted into one map so it costs almost nothing, the soft glow around each lantern, moon and stars, and fireflies along the river |
| `src/fire.js` | The two burning torches beside the gate: lit after dark only, flames that lean with the wind, sparks and their glow |
| `src/combustion.js`, `src/gas.js` | The campfire in numbers: logs that dry, char, glow and fall to ash, and the hot gas they give off, simulated thirty times a second on a small grid. It rises, swirls, splits, leans with the wind and shrinks in the rain |
| `src/flames.js`, `src/plume.js`, `src/hearth.js` | The campfire to look at: the gas drawn as thin layers in the colours of glowing soot, smoke, steam, sparks and ash, burning wood and embers, and the light all of this sheds |
| `src/cookout.js`, `src/roast.js` | Supper by the fire: the visitor's movements, and how the heat that reaches each side of a fish dries, browns or burns it |
| `src/bellhill.js`, `src/belltower.js` | The hill of the hour bell, the path and its stone stairs; the tower, the bronze bell and the beam that strikes it |
| `src/diyas.js` | The fifty clay lamps round the tower: bowls, flames and the light they leave on the stones |
| `src/bellsound.js`, `src/bellpanel.js` | One stroke of the bell computed from its partials, and its way to the ear: distance, air, hills, roofs, walls and the valley's echo; its settings under **Tune** |
| `src/ambience.js` | Nature sounds, made in code. The campfire is heard from where it stands, and each crack belongs to a log that bursts |
| `src/fishing.js`, `src/angling.js`, `src/tackle.js`, `src/koi.js`, `src/trout.js`, `src/pail.js`, `src/pad.js`, `src/signs.js` | Fishing: the visitor's movements and the camera, the rules of a catch and of two rods, rod, reel, line, float and bell, the koi and the river fish seen up close, the tub, the round button, and the signs over the floats |
| `src/ferry.js`, `src/boat.js`, `src/course.js` | The boat: asking, paying, stepping aboard and riding; the boat and its boatman; and how she is steered between the banks, round the stones and under the bridge |
| `src/company/` | Visitors together: `wire.js` says what travels between them and how little of it is believed, `friend.js` moves a friend's character, `resting.js` sits down, `bubbles.js` shows words and names, `company.js` joins it all |
| `src/skewers.js` | Fish by the fire, for the visitor and for friends: how the hands season one, put it on its stick, turn it and bring it to the lips |
| `src/seasoning.js`, `src/mouthfuls.js` | What can go on a fish, with the little boards by the fire; and a meal from the first breath over it to the last bone, bite by bite: the same for everybody who watches |
| `src/face.js` | The face that villagers and visitors share: jaw, lips, cheeks, brows, eyes, and how they chew |
| `src/village/` | The village: its plan, its simulation, its buildings, people, animals and sounds. See [docs/VILLAGE.md](docs/VILLAGE.md) |
| `src/controls.js` | Dock, weather and hour buttons, photo mode |
| `src/walking.js`, `src/navigation.js`, `src/nearby.js` | Walking, running, jumping, collisions and routes; what is close enough to do something with |

**Adding something that listens to keys, clicks or sticks?** Do not add event listeners for it. Ask `input` instead: `input.move`, `input.look` and `input.run` say what is held right now, and `input.when('tap', fn, rank)` or `input.when('jump', fn, rank)` calls back. The highest rank is asked first, and returning `true` keeps the event from the others.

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
| `build-lite.py`, `leaf_sprays.py` | The smaller set for the light build; its cherry leaves, drawn in grey so that each season can colour them |
| `bake-open.cjs` | A plan of how much sky each spot in the valley can see (`open.png`), measured in the running site |
| `render-impostors.py`, `pack-impostors.py` | Distant trees, photographed from eight sides |
| `render-blossoms.py` | Cherry flowers, petals and leaves (modelled, no photographs) |
| `build-cherry.py` | The two old trees, grown branch by branch |
| `build-mountains.py`, `erode.c` | Mountains and Mount Fuji, shaped by simulated rivers |
| `build-creatures.py`, `build-village.py`, `sculpt.py` | The deer, the visitor, the villagers and the farm animals, sculpted in code; no real person or animal was scanned |
| `build-walls.py`, `build-fabrics.py` | Old plaster with its height for the village walls, and three weaves for what people wear |
| `build-heads.py` | Seven photographed heads with eyes, brows and lashes, five movements of the face, and eight heads of hair, fitted to the villagers (no Blender needed) |
| `build-nandi.py` | Nandi, the stone bull before the temple: carved in code as one block, then reduced to a mesh and a relief map for either build |
| `build-linga.py` | The Shivling in the temple's inner room, made the same way: the lingam from two exact formulas, its lotus base with the water channel, and the brass snake round it |
| `stonework.py` | What the two share: carving in code, reducing to a mesh, unwrapping, and baking the relief map |
| `paint-birds.py` | The plumage of the fifteen birds, painted in code. `scripts/birds/studio.html` shows them one by one (`npm run dev`, then open it) |
| `../village/build-motion.py` | The villagers' movements, taken from motion capture and fitted to their bones |
| `fetch-models.py`, `build-props.py`, `models.json` | Furniture, tools, baskets, firewood and boulders: photoscans packed into one atlas at two levels of detail. Other models, such as Rodin exports, can take their place |

The older `scripts/build-blender-assets.py`, `scripts/bake-surfaces.py` and `scripts/build-web-assets.mjs` still make the files in `src/assets/blender`. The site now takes only the garden lantern from there (`lantern.json`, a part of `geometry.json`).

## Share a single HTML file

`npm run export:html` creates `share/Safe Place.html` with everything inside, songs included (about 85 MB). Open it in a WebGL2-capable browser. Phone document previews may not run it, so the website link is better for phones.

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
| Old plaster | [Concrete Wall 003](https://polyhaven.com/a/concrete_wall_003) | Dimitrios Savva, Rico Cilliers |
| Plaster that has come away | [Cracked Concrete Wall](https://polyhaven.com/a/cracked_concrete_wall) | Dimitrios Savva, Rico Cilliers |
| Knitwear | [Knitted Fleece](https://polyhaven.com/a/knitted_fleece) | colormass, Rico Cilliers |
| Aprons, coats and skirts | [Rough Linen](https://polyhaven.com/a/rough_linen) | colormass, Rico Cilliers |
| Trousers | [Denim Fabric 02](https://polyhaven.com/a/denmin_fabric_02) | Rob Tuytel |

**Trees and rocks**

| Used for | Source | By |
| --- | --- | --- |
| Conifers | [Fir Tree 01](https://polyhaven.com/a/fir_tree_01), [Pine Tree 01](https://polyhaven.com/a/pine_tree_01), [Fir Sapling Medium](https://polyhaven.com/a/fir_sapling_medium) | Rob Tuytel, Rico Cilliers |
| Broadleaf trees and distant cherries | [Island Tree 01](https://polyhaven.com/a/island_tree_01), [Jacaranda Tree](https://polyhaven.com/a/jacaranda_tree) | Rob Tuytel, Rico Cilliers |
| | [Tree Small 02](https://polyhaven.com/a/tree_small_02) | Rico Cilliers |
| | [Searsia Lucida](https://polyhaven.com/a/searsia_lucida) | James Ray Cock, Jenelle van Heerden |
| Mossy rocks | [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01), [Rock Moss Set 02](https://polyhaven.com/a/rock_moss_set_02) | Kless Gyzen |

**Furniture, tools and other objects in the village**

| Source | By |
| --- | --- |
| [School Chair 01](https://polyhaven.com/a/SchoolChair_01) | Ethan Place |
| [Barrel Stove](https://polyhaven.com/a/barrel_stove) | MP |
| [Bench Vice 01](https://polyhaven.com/a/bench_vice_01) | Yann Kervran, Antanas Kep |
| [Book Encyclopedia Set 01](https://polyhaven.com/a/book_encyclopedia_set_01) | John Malcolm |
| [Brass Pan 01](https://polyhaven.com/a/brass_pan_01), [Brass Pot 01](https://polyhaven.com/a/brass_pot_01), [Dry Branches Medium 01](https://polyhaven.com/a/dry_branches_medium_01) | Rico Cilliers |
| [Cardboard Box 01](https://polyhaven.com/a/cardboard_box_01) | Rahul Chaudhary |
| [Ceramic Vase 01](https://polyhaven.com/a/ceramic_vase_01), [Planter Box 01](https://polyhaven.com/a/planter_box_01), [Wine Barrel 01](https://polyhaven.com/a/wine_barrel_01), [Wooden Bucket 01](https://polyhaven.com/a/wooden_bucket_01), [Wooden Bucket 02](https://polyhaven.com/a/wooden_bucket_02), [Wooden Crate 01](https://polyhaven.com/a/wooden_crate_01), [Wooden Display Shelves 01](https://polyhaven.com/a/wooden_display_shelves_01), [Wooden Lantern 01](https://polyhaven.com/a/wooden_lantern_01) | James Ray Cock |
| [Chinese Cabinet](https://polyhaven.com/a/chinese_cabinet), [Chinese Tea Table](https://polyhaven.com/a/chinese_tea_table), [Painted Wooden Bench](https://polyhaven.com/a/painted_wooden_bench), [Painted Wooden Cabinet](https://polyhaven.com/a/painted_wooden_cabinet) | Kirill Sannikov |
| [Cross Pein Hammer](https://polyhaven.com/a/cross_pein_hammer) | Tics |
| [Dead Tree Trunk](https://polyhaven.com/a/dead_tree_trunk), [Tree Stump 01](https://polyhaven.com/a/tree_stump_01), [Tree Stump 02](https://polyhaven.com/a/tree_stump_02) | Rob Tuytel |
| [Fire Hydrant](https://polyhaven.com/a/fire_hydrant) | Gonçalo Felício |
| [Food Apple 01](https://polyhaven.com/a/food_apple_01), [Wooden Bowl 01](https://polyhaven.com/a/wooden_bowl_01) | Oliver Harries |
| [Garden Hose Wall Mounted 01](https://polyhaven.com/a/garden_hose_wall_mounted_01), [Wicker Basket 01](https://polyhaven.com/a/wicker_basket_01), [Wicker Basket 02](https://polyhaven.com/a/wicker_basket_02), [Wooden Cutting Board](https://polyhaven.com/a/wooden_cutting_board), [Wooden Stool 01](https://polyhaven.com/a/wooden_stool_01), [Yellow Onion](https://polyhaven.com/a/yellow_onion) | Kuutti Siitonen |
| [Hand Plane No4](https://polyhaven.com/a/hand_plane_no4) | Satyaki Mandal |
| [Handsaw Wood](https://polyhaven.com/a/handsaw_wood) | Konrad Szałankiewicz |
| [Medical Box](https://polyhaven.com/a/medical_box), [Wooden Axe 02](https://polyhaven.com/a/wooden_axe_02), [Wooden Bookshelf Worn](https://polyhaven.com/a/wooden_bookshelf_worn) | Ulan Cabanilla |
| [Metal Jug](https://polyhaven.com/a/metal_jug) | Anzor Lezhava |
| [Metal Toolbox](https://polyhaven.com/a/metal_toolbox) | Mateusz Sadek |
| [Metal Trash Can](https://polyhaven.com/a/metal_trash_can) | GurJas Studios |
| [Namaqualand Boulder 02](https://polyhaven.com/a/namaqualand_boulder_02) | Greg Zaal, Rico Cilliers |
| [Namaqualand Boulder 05](https://polyhaven.com/a/namaqualand_boulder_05) | Jenelle van Heerden, Dario Barresi |
| [Old Drill Press](https://polyhaven.com/a/old_drill_press) | Harsh Vardhan Singh |
| [Picke Dirty 01](https://polyhaven.com/a/picke_dirty_01) | Dennis Halbeck |
| [Planter Pot Clay](https://polyhaven.com/a/planter_pot_clay) | Amal Kumar |
| [Propane Tank](https://polyhaven.com/a/propane_tank) | Slinc |
| [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01) | Kless Gyzen |
| [Rusted Spade 01](https://polyhaven.com/a/rusted_spade_01) | Blemonade |
| [Sledgehammer 01](https://polyhaven.com/a/sledgehammer_01) | Dylan Guzman |
| [Stone Fire Pit](https://polyhaven.com/a/stone_fire_pit) | Sebastian Platen |
| [Sweet Potato](https://polyhaven.com/a/sweet_potato) | Jan Martens |
| [Tea Set 01](https://polyhaven.com/a/tea_set_01) | James Ray Cock, Rico Cilliers, Jurita Burger |
| [Watering Can Metal 01](https://polyhaven.com/a/watering_can_metal_01) | Charles Nderitu |
| [Wheelchair 01](https://polyhaven.com/a/wheelchair_01) | Garreth Dean |
| [Wooden Broom](https://polyhaven.com/a/wooden_broom) | Balen |
| [Wooden Ladder 02](https://polyhaven.com/a/wooden_ladder_02) | JN_3DPRINTINGNERD |
| [Wooden Table 02](https://polyhaven.com/a/wooden_table_02) | Serhii Khromov |

**Faces and hair of the villagers, close up**

- Head and neck, skin, eyes, eyebrows, eyelashes and hair are from [MakeHuman](http://www.makehumancommunity.org), whose base mesh, targets and system assets the MakeHuman team (Data Collection AB, Joel Palmius, Jonas Hauquier) released as [CC0](https://creativecommons.org/publicdomain/zero/1.0/) in September 2020. `scripts/realism/build-heads.py` fits them to the villagers' own head joint. Only the head and the neck are used; everybody stays dressed.

**Movement of the villagers**

- [The 100STYLE Dataset](https://doi.org/10.1145/3522618) by Ian Mason (Mason, Starke and Komura, 2022), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Takes were cut, blended and fitted to other bodies.
- The data used in this project was obtained from [mocap.cs.cmu.edu](http://mocap.cs.cmu.edu). The database was created with funding from NSF EIA-0196217. It may be used freely, also in products, but the movement data itself may not be sold on, not even converted.

The songs in `src/assets` belong to their own artists and labels; they are not covered by CC0.
