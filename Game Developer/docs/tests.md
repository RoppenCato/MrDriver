# How a change is checked

Robin, 2026-11-04: automatic tests that catch errors, from the first commit. What exists is listed here; a change that
adds a test adds a line. The tests print numbers a person can read; a green run with a broken game is the mistake both
earlier games made, so the pane and Robin's device are part of the check.

## The levels

1. **The simulation, headless** (`npm test`): the car's speeds, turning, walls, the road; the geometry; the town
   processing on a fixture; every town file. The purity test keeps `src\sim` away from Three.js, the screen, the clock
   and `Math.random`.
2. **The code** (`npm run build`): Vite parses and bundles everything; a duplicate `const` or `let` in a module is a
   syntax error, so the duplicate-name mistake of the earlier games cannot slip in.
3. **The bot** (`node tools/bot.mjs --jobs 12 --seeds 3`, and a short run in `test\audit.test.js`): plays the game
   headless in both towns, taking the board's jobs with the test driver (`src\sim\autopilot.js`), filling up when
   low, paid through the rules. It prints jobs done, stars, hits, km, minutes, the money and the money per hour, the
   stuck moments (no progress for 20 s: lifted back onto the road) and anything it could not reach; the reports go
   to `tools\cache\bot-report.json`. What it found on its first runs (step 16): buildings traced from aerial photos
   reaching into the street (now pushed back to the kerb when a town is processed), a car on the grass unable to back
   up (the grass drag was stronger than the reverse), a lift onto a road piece joined to nothing (routes and rings now
   prefer the main network), and the balance (job pay raised by half). Its stuck moments are mostly its own driving:
   it cuts across grass into fenced yards that a player would drive out of.
   **The stuck check** (`node tools/dev/stuck.mjs norrkoping 300`; Robin, 2026-11-05: "you get stuck very
   easily"): drives into walls, trees, parked cars and traffic in a real town at 30 and 50 km/h, then gets out the
   way a player would with the tap controls (back up at once when stopped dead, else steer away; then go again). It
   prints how often the car is free, within 6 s, the taps it took and the hits counted per bump.
4. **The pane at the judging size** (412 by 915, upright, `docs\platform.md`), shown, with `?mute=1`: a screenshot,
   the console read for errors, `window.dev.step(n, input)` on a `?drive=1` page for what Node cannot see.
5. **Robin's device**: the link, what to tap, `?fps=1` for the frame log. His numbered playtest notes are the real
   test (`playtests.md`); each goes into a fix, a test, or the idea bank.

## What exists

| Test or check | Command | Covers |
| --- | --- | --- |
| `test\car.test.js` | `npm test` | top speed, 0 to 50 km/h, brake and reverse, coasting to a stop, steering both ways, tighter at low speed, slower off the road, a parking lot counts as road, a wall stops the car, pushed out of a building, the town's edge, no NaN |
| `test\hits.test.js` | `npm test` | a glancing hit at 25° and 50 km/h keeps over 30 km/h and slides on along the wall; a square hit stops the car, says so, and it backs off; on a 10% hill the car backs up facing down and drives off facing up; the two-circle body passes a gap 2.2 m wide; a bumped traffic car drives on after two seconds though the player leans on it; a traffic car never pushes the player into a wall; "Till vägen" lifts 60 cars stuck against something in each town onto a clear road spot, facing along the road |
| `test\css.test.js` | `npm test` | the page's styles: no selector starts with a class the game puts on `<body>` (stick, pad-left, pad-middle, pad-right), and the shared names "row" and "rows" are always inside an id, the stick's zone or a sheet (the place panel that could not be tapped, 2026-11-10) |
| `test\stick.test.js` | `npm test` | the stick's rows from backing up to 90, the row held through a wobble and changed a third of a row past its edge, the steering straight in the middle, gentle near it, full at the edge, both ways |
| `test\cruise.test.js` | `npm test` | a notch reached and held within a km/h, a notch down eases off (not a stop), the brake held stops and the reverse notch backs up, 90 cannot be held on the grass; heights read between the grid points, a car rolls down a hill and climbs slower than it descends |
| `test\walls.test.js` | `npm test` | the car crosses the rails on the street and is stopped by them off it, a fence stops it, the water keeps it out (and pushes it ashore from the middle), the trees push it out |
| `test\terrain.test.js` | `npm test` | a height block round-trips through base64, reads on the cell triangles, the relief's scale, the edge beyond the grid, flat without a block, refuses a wrong size |
| `test\parked.test.js` | `npm test` | parked cars along residential streets on the right edge and never near the spawn, the same on every device, they stop the car while the lane stays free; street trees off the road |
| `test\audit.test.js` | `npm test` | the town audit in both towns: one main road network (98.5% and 99.2% of the roads), the start on a road with room, every place and house reachable by road from the start and from the station with room for a car at its ring; the bot takes three jobs in each town and is paid |
| `test\people-react.test.js` | `npm test` | a car at a town pace: one jump aside, a fright, walking on, no jump in his place; fast and dead on: thrown, turning over, down, up, back on his feet; a car three metres beside: nothing; a bicycle throws nobody; seeded |
| `test\roads.test.js`, `test\places.test.js`, `test\jobs.test.js`, `test\houses.test.js`, `test\traffic.test.js`, `test\rules.test.js` | `npm test` | steps 5 to 13: routes and turns, places and their spots, jobs and stars and races, houses for sale, traffic and people, every rule and the save (`docs\state\`) |
| `test\geom.test.js` | `npm test` | distance to a segment, inside a ring, the area's sign, repeated points, a ribbon's width, mitres and hairpins, a line's length |
| `test\osm.test.js` | `npm test` | the projection and the bounding box, roads and buildings and areas classified, rings chained from pieces, a town from a fixture with a relation and a hole, the spawn on its street |
| `test\towns.test.js` | `npm test` | every town in the index: version 1, enough roads and buildings, every number finite, heights and colours in range, the spawn on a road and clear of walls, landmarks present and tied to their buildings, the ground's heights present and sane, the file under 2.5 MB; prints each town's numbers |
| `test\budget.test.js` | `npm test` | both towns built in Node at Hög and Låg: tiles, meshes, triangles, the heaviest tile, the build time and the file size printed; fails over the budgets (a tile's triangles and meshes, a town's triangles, a file's size, the script's size after a build); Låg draws fewer lamps but every tree |
| `test\cars.test.js` | `npm test` | the cars with their own ids, the Passat the only free one; every shape holds together; top speeds printed and in order (van, hot hatch, 911, Jesko); upgrades make a car better; every car builds, whole and finite, standing on its wheels; the light models under 400 triangles; parked cars mostly the everyday ones |
| `test\miami.test.js` | `npm test` | the sea from a coastline (chained, cut to the square, closed along its edge, islands as holes, a loose end dropped); the map tool's American words, addresses, wide streets and towers; Miami has its sea, its sand and level ground, nothing stands in the sea, a car is held ashore and a boat on the water for half a minute of driving at the shore; sixteen boat stations with open water, a street and their spacing; the nine cars build with their lines and faces, the seven fun ones and the nine boats build and move; a boat is rented, bought, never driven on the road |
| `test\bridge.test.js` | `npm test` | the Seven Mile Bridge: one bridge of ten kilometres over the sea, high enough at its middle, a gate at each end, the way between them the bridge; Miami and Key West both lead to it and it to both, free; his fastest kept only when beaten, the achievements, an old save read; a flamingo takes off, rounds its place and lands where it stood, and is not in the way in the air; the horn (flocks up, a crossing alligator in under two thirds of the time, a bank's one slides in); an alligator run into named once; the flying shape and the wing whole; coins and a buoy course off the stations, the race's pay and rows; Miami's and Key West's sights each with a ring by a road; a canal's mouth open to a boat and a shore still a shore |
| `test\keyboard.test.js` | `npm test` | on a computer: W drives up to the gear's speed and rolls when let go, Shift up and Q down through the gears and no further, S brakes and backs, A and D and the arrows steer, Space is the drift and Shift is not, a car driven by the keys is faster in a higher gear, a finger takes over |
| `test\beach.test.js` | `npm test` | sand: the world knows it, a road car wades and a buggy, a quad and a jeep do not; the buggy's hire paid and offered only at a beach's station; Miami's camps on the sand, apart, clear of the lane by the water; towers, beach grass, palms; bathers in the sea; a pod off the beach stations; the surf one mesh facing up with its four bands; by the Seven Mile Bridge the pods within 50 m of the road; a bather dodges a boat and stops it; a pod stays in the open sea, breathes and leaps, runs before a fast boat's bow and not for a car; a shark patrols, dives and circles; the shapes whole and light |
| `test\thicket.test.js` | `npm test` | only a swamp has thickets; thousands of trees a square kilometre, the same every time, nowhere far from one; none in a channel, by a shore or before a boat station; a good share of the water is channel; a boat is stopped by a tree and goes free down a channel; a tree is leaves from the water up and 50 triangles; the alligators 3.5 to 5.3 m; only things with money in them glitter |
| `test\animals.test.js` | `npm test` | the animals' shapes whole, rounded and light, a lofted body facing out; the living animals the same on every phone; a flamingo left alone walks a little and keeps to its water, runs from a moving car and not from a standing one; an alligator slides in, swims and climbs back; one on the verge crosses the road, is told to the traffic, waits for a car on it, and crosses back; an alligator, a flamingo and a table stop a car and a swimming one does not; a warm town's walkers (one in five Little Havana's, the others who they would be anywhere); the Everglades' house numbers, its pump and grill, its homes and cabins; the safari's row and pay; six signs a tile with the driver's kinds first; a tile's parked cars in two shapes |
| `test\sound.test.js` | `npm test` | every boat has a voice of the water and no car has; every engine kind runs on a made-up sound device at rest, flat out and paused with every dial finite; a boat's beat is not a car's |
| `test\engine.test.js` | `npm test` | which loops of a recorded engine are heard at which revs (the two nearest share the sound and it keeps its strength; pulling or coasting by the load), how fast each is played, the revs from the game's 0..1; the voice starts nothing until every loop is here; the bank fetches a file once and plays nothing for a file that cannot be had |
| `test\radio.test.js` | `npm test` | the dial of a town: its own P4 first, then the four music channels, each over a safe fixed address of Sveriges Radio; a town abroad has only the music ones; one channel at a time; nobody is asked for the address; turning it off lets go of the stream; it says so when it cannot play; the game's own stations come first on the dial in every town and every song is a file of the game with a title, an artist and at most three minutes; a station is where the clock says (in the middle of a song, never in its last seconds); each song is fetched whole and played from memory, the next one fetched when twenty seconds are left; it goes on to the next song when one ends and says which, and lets go of every song when turned off; a song that cannot be had says so, and a song that arrives after the radio was turned off never starts |
| `test\recorded.test.js` | `npm test` | every recorded sound the game plays is a file of the game and none is there for nothing; with the files here the six loops of the drive run, a crash is a recorded one by how hard (glass after a wreck), piled bumps are one crash, cars going by are heard one at a time, the horn is the vehicle's own, the gearbox, a landing and the starter are recorded, a race exhaust pops and a family car does not; with no file to be had everything still sounds, made in code; which horn and which turbo |
| `test\everglades.test.js` | `npm test` | a swamp made from a small map (water everywhere but a road's bank, in few points; open under a bridge; a shut-in pond filled; a yard and a car park dry; made-up tree islands the same every time and clear of the road); `mixed` spreads keys that differ in their last character; the Everglades: one swamp area, pools, the start dry and water 60 m off; a car held on the bank, an airboat half a minute on the water and never on land; two to five stations with the map's airboat parks, "Sumpbåt och kajak"; over a hundred alligators (the swimming ones wet, the others dry and off the road, the verge's within reach of the road, the marsh's within reach of open water, a few crocodiles); flamingos and mangroves; the look; the road from Miami and back; an alligator in the rules (once, a crocodile more, all of a town a prize, another town's not counted), the old save read, the achievements |
| `test\florida.test.js` | `npm test` | a town is warm by its look; a domino table has four seats and two cigars; the look has bougainvillea, short lawns (`tufts` a number) and every new shape whole, finite and light; a Swedish town has none of it; Miami's is the same on every phone: flamingos in flocks (in the water or on free ground, no two on one spot), alligators on dry banks off the street with water five metres away, mangroves in the sea and none at a boat station, domino tables on free ground 140 m apart with their cigars; an alligator is found from near by and not twice; palms on both sides of the streets |
| `test\keys.test.js` | `npm test` | the map tool knows an airport (not the navy's); Miami and Key West name each other as the town a road leads to; Key West has its sea, starts on Duval Street, has boat stations and one airport whose rows are the flights (and the bus station none); it sells what Miami sells and has its own cars; each town's gate is a ring on a big named road inside the map, he comes in outside the ring heading into town; the way from there to Duval Street is over the bridge, which stands over the sea; by road is free |
| `test\purity.test.js` | `npm test` | `src\sim` imports only itself and never touches Three.js, the screen, the clock, the network or `Math.random` |
| `test\quality.test.js` | `npm test` | the watch over the picture's speed judges by the clock (two pictures a second is seen in five seconds, not a minute), keeps watching, needs two slow watches later, starts again at a new town; the picture's sizes; a graphics card that is a program is known by its name; a script engine switched off reads slow, a coarse clock says nothing |
| the build | `npm run build` | everything parsed and bundled; the chunk size |

## Before a commit

Tests green, the build green, the pane looked at when the screen changed, `docs\state\` updated for the system
touched, the commit message says what and why.

## Before a chapter closes

Every item of the plan Checked by Robin; the frame log on the weakest device; the alpha link opened cold on a device
that never saw the game.

## Performance (step 16, measured in the pane at 412 by 915, Norrköping's centre, traffic and people on)

| Quality | Draw calls | Triangles drawn | The town's triangles (all tiles) |
| --- | --- | --- | --- |
| High | 366 | 228 000 | 1.43 million |
| Medium | 315 | 189 000 | 1.35 million |
| Low | 158 | 72 000 | 1.11 million |

The pane's frame times say little about a phone; Robin's device with `?fps=1` is the judge. Auto mode steps down a
level when the median frame is over 24 ms (`docs\state\client.md`, "Quality, the logs").

## A sound nobody here can hear

`node tools\dev\sound-demo.mjs passat --tour` renders the game's own sound code to an MP3 in `work\sound-demo\` (send it
to Robin); `--old` renders the game as it was, with no recorded sound, for a before. `node tools\dev\sound-look.mjs
passat-tour` reads a clip back: each second's level and strongest notes, so a silent stretch, a wrong pitch or a
sound three times too loud is seen. `dev.soundCheck('car:passat')` in the pane says whether this browser fetched,
decoded and played the car's recorded sounds. The cutter (`tools\dev\sound-build.mjs`) prints for every loop
whether its pitch and level hold and how well its end meets its start. None of this says whether it sounds good.

## "It is laggy" on a computer: measure before changing anything

`npm run frames` (`tools\dev\frames.mjs`; the game served first) runs the game in a hidden browser on this computer
and prints the pictures a second, the script's part of a picture, the game's own log and what it kept for next time.
`--browser edge`, `--size 3440x1440`, `--town miami`, `--drive fly:250` (through the town at speed, walls off),
`--sound`, `--profile` (where the script's time goes), and the three ways a computer is slow: `--no-card` (the browser
draws without the graphics card), `--no-jit` (its fast script engine off), `--slow 16` (the processor sixteen times
slower from after the start). It ends with "hidden browsers left on this computer: 0". **That line must say 0**: a
hidden Edge left running keeps playing the game and makes every later number wrong (lesson 44). When the game is
fast here and slow for Robin, the answer is in his own log: the lines "Grafik", "Skript", "Kvalitet" and "Bilder/s".
