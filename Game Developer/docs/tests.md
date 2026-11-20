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
| `test\gatan.test.js` | `npm test` | "På gatan": the walker (paces, a dead stop, walls, the foot stick), the wanted stars (crimes, no fading before they found him, giving up, an arrest in a car and on foot), the police (sight, coming from a street away, reaching a player who stands, never in a house), cars taken and left (a parked car, a traffic car, the traffic easing past, the standing cars), the rules (the orders, the scrapyard's prices, new plates, the fine, a respray, the car brought round, the save's migration), and whole rounds with no screen on the real Norrköping: in and out of his own car; a parked car taken unseen, driven to the scrapyard by the test driver and sold; an alarm, a star and an arrest; a car taken from the traffic; a respray |
| `test\aliens.test.js` | `npm test` | "På gatan", the aliens: the people's looks; the figure's pose (standing, the stride, a run, a punch, a kick, a wind-up); each of the three looks (Leksak, Serie, Kantig) drawing forty people, the hero and the aliens with a draw a part, the toy small with a big head, a look changed at once, the dark line left out far away and when asked; the hidden aliens (their share, the tell, showing themselves, the wind-up and a step aside, a first hit counting double, a real person only scared, whom he turns to, a car at speed, giving up, a car alarm); scared people, people hopping for a car and not for a runner; the rules (the kinds, the waves, the bounty, the bonus, the sorry money, the ambulance, the save's migration to version 3); and whole rounds with no screen on the real Norrköping: the police off, punch-punch-kick, a hidden one found and beaten, a person hit by mistake, an ambush and the health coming back, fainting, a car running one down, a wave's last one and the calm |
| `test\loop.test.js` | `npm test` | the game loop (Robin: "a good gameloop ... you get money doing things", "a shop you can always access"): the tasks that pay (three of different kinds, the next never a kind already running, the Bjässe and Löpare tasks from the second wave, each thing counting for its own task, a task done paid at once and replaced, the one nearest done for the screen, an older save migrated to version 4); the bull bar (three levels, bought like any part, nothing changed in how the car drives, a Bjässe ended by a hit that only hurts it without); that the loop turns (the first wave with its tasks is over 5 000 kr and level enough for a first part; the first car after three to six waves); on the real Norrköping with no screen: a Smygare caught unawares counting for two tasks, his own car's bar counting and a taken car's not, a bought car brought to a road beside him on foot and in a taken car; hidden cash (its spots, never on a road or in a wall, a map with neither paths nor parks, found on foot and not from a car, another after a while, paid by the rules); telling an alien (stiff arms, no jump at a horn); a taxi fare and a race as tasks |
| `test\happenings.test.js` | `npm test` | what happens in the street (Robin: "Do the first three"): what each pays and that the rules pay no more than its most; an alien that stands its ground (waits until he is near, strikes harder as a wanted one, is woken by a hit, dismissed is a person again); a wanted alien (called out a walk away, a mark until he is near, its bounty when it falls, back at its spot when left); somebody in trouble (the frozen person, saved in time, lost when he does not come in a minute); a parcel on foot (offered to a walker and not in a car, carried, in time and late, ended by a car, one thing at a time); the first one after half a minute |
| `test\camera.test.js` | `npm test` | the camera on foot (Robin: "a bit shaky"): the pose between two steps; an even distance to a runner at 50, 60, 90, 120 and 144 pictures a second (and the jump there was before); beside a house the camera is never in it and never jumps |
| `test\mapfile.test.js` | `npm test` | maps apart from the game: the smallest map (two streets by hand) reads, gets its places made up and is driven and walked; plain words for a broken map; every listed map reads; the made-up town is the same every time and a whole game (places, routes, houses, the train to every other map, no house in a street); and no file of the game holds a listed map's id or name |
| `test\css.test.js` | `npm test` | the page's styles: no selector starts with a class the game puts on `<body>` (stick, pad-left, pad-middle, pad-right), and the shared names "row" and "rows" are always inside an id, the stick's zone or a sheet (the place panel that could not be tapped, 2026-11-10) |
| `test\stick.test.js` | `npm test` | the stick's rows from backing up to 90, the row held through a wobble and changed a third of a row past its edge, the steering straight in the middle, gentle near it, full at the edge, both ways |
| `test\cruise.test.js` | `npm test` | a notch reached and held within a km/h, a notch down eases off (not a stop), the brake held stops and the reverse notch backs up, 90 cannot be held on the grass; heights read between the grid points, a car rolls down a hill and climbs slower than it descends |
| `test\walls.test.js` | `npm test` | the car crosses the rails on the street and is stopped by them off it, a fence stops it, the water keeps it out (and pushes it ashore from the middle), the trees push it out |
| `test\terrain.test.js` | `npm test` | a height block round-trips through base64, reads on the cell triangles, the relief's scale, the edge beyond the grid, flat without a block, refuses a wrong size |
| `test\parked.test.js` | `npm test` | parked cars along residential streets on the right edge and never near the spawn, the same on every device, they stop the car while the lane stays free; street trees off the road |
| `test\audit.test.js` | `npm test` | the town audit in both towns: one main road network (98.5% and 99.2% of the roads), the start on a road with room, every place and house reachable by road from the start and from the station with room for a car at its ring; the bot takes three jobs in each town and is paid |
| `test\roads.test.js`, `test\places.test.js`, `test\jobs.test.js`, `test\houses.test.js`, `test\traffic.test.js`, `test\rules.test.js` | `npm test` | steps 5 to 13: routes and turns, places and their spots, jobs and stars and races, houses for sale, traffic and people, every rule and the save (`docs\state\`) |
| `test\geom.test.js` | `npm test` | distance to a segment, inside a ring, the area's sign, repeated points, a ribbon's width, mitres and hairpins, a line's length |
| `test\osm.test.js` | `npm test` | the projection and the bounding box, roads and buildings and areas classified, rings chained from pieces, a town from a fixture with a relation and a hole, the spawn on its street |
| `test\towns.test.js` | `npm test` | every town in the index: version 1, enough roads and buildings, every number finite, heights and colours in range, the spawn on a road and clear of walls, landmarks present and tied to their buildings, the ground's heights present and sane, the file under 2.5 MB; prints each town's numbers |
| `test\budget.test.js` | `npm test` | both towns built in Node at Hög and Låg: tiles, meshes, triangles, the heaviest tile, the build time and the file size printed; fails over the budgets (a tile's triangles and meshes, a town's triangles, a file's size, the script's size after a build); Låg draws fewer lamps but every tree |
| `test\cars.test.js` | `npm test` | ten cars with their own ids, the Up free; every shape holds together; top speeds printed and in order (van, hot hatch, 911, Jesko); upgrades make a car better; every car builds, whole and finite, standing on its wheels; the light models under 400 triangles; parked cars mostly the everyday ones |
| `test\purity.test.js` | `npm test` | `src\sim` imports only itself and never touches Three.js, the screen, the clock, the network or `Math.random` |
| the build | `npm run build` | everything parsed and bundled; the chunk size |

## Before a commit

Tests green, the build green, the pane looked at when the screen changed, `docs\state\` updated for the system
touched, the commit message says what and why.

**When anything on the screen changed: the overlap check** (Robin, 2026-11-20: "make sure that nothing on the
screen overlaps with others"). In the pane, at 320 by 568, 360 by 640 and 412 by 915, each on a fresh load
(`?mute=1&town=norrkoping&fresh=1&q=high`): `window.dev.audit()`. It plays through on foot and in a car with
everything showing at once (the hint, a message, "+250 kr", the level, the gauges, the turn sign, a job's card, the
rescue button, a countdown; the stick on each side, the pedals) and returns, for each state, the pairs of parts
that share pixels. Every list must be empty. `window.dev.overlaps()` is the same for the screen as it is now; open
a place's panel and the shop's sheet and run it there too. A part added to the screen is added to its list of
names in `main.js`.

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
level when the median frame is over 24 ms.
