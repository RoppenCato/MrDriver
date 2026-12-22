# The simulation (`src\sim\`)

Pure: no Three.js, no screen, no clock, no `Math.random` (`test\purity.test.js` refuses them). The view draws the car
it is given. All numbers are mine (2026-11-04) until Robin has felt them; the felt ones are in `..\lessons.md`.

## The car (`car.js`)

`newCar(spawn)` → `{ x, z, heading, speed, steer, onRoad, crash, odometer }`. Metres; heading 0 is north (-z) and grows
clockwise seen from above, like a compass bearing; forward is `(sin heading, -cos heading)`.

`stepCar(car, input, dt, world, P = CAR)` → the next car. The input is `{ steer: -1..1 }` plus either the pedals held
(`gas`, `brake` 0..1) or **a cruise speed** (`cruise` in m/s, negative to back up, `stop` true while the brake is
held; Robin, 2026-11-04: the pedals are tapped so both thumbs can steer). `normalizeInput` clamps it. One step:

1. The wheel moves toward the input at `steerRate` (full lock in 1/6 s), so a tap steers a little.
2. Cruise: the car works its own pedals. Below the target it gives gas; above it brakes gently (at most
   `cruiseBrake`, 45% of the brake, so a notch down eases off); within half a m/s it holds the target exactly (no
   drag then). `stop` is the full brake to a standstill. The target is capped by the road: on grass a notch of 90
   gives 35% of the top speed. **A hill moves the target** (Robin, 2026-11-04: "hills feel too mild"): a climb takes
   `cruiseUphill` (2.5) times the slope off it (10% up: a 50 holds 37), a descent adds `cruiseDownhill` (1.5) times
   the slope (10% down: 57).
3. Gas adds `accel` (8 m/s²); the brake takes `brake` (14 m/s²) while rolling forward, then backs up at
   `reverseAccel` (4) to `maxReverse` (7 m/s). Gas while reversing brakes first. What is left of a step after the
   stop drives the other way within the step (Robin, 2026-11-05: "its hard to move"): stopping at nothing let a
   slope roll the car back a hair every step, so a car facing downhill never backed up and one facing uphill never
   drove off after backing. A notch down, or the brake held to stop, never turns into reversing.
4. Drag takes 18% of the speed a second; coasting takes `rolling` (0.5 m/s²) more; off the road `offRoadDrag` (2)
   more and the top speed is `offRoadFactor` (35%) of `maxSpeed` (27 m/s), eased into over a second or so.
5. A hill: the ground's rise over 8 m round the car (`world.riseAt`: on a bridge the deck's own profile 4 m back
   and forth along it, else the ground 4 m back and forth along the heading, never a deck beside the car) pulls or
   holds back by `slopeGravity` (9.81 m/s² per unit of slope) whenever the pedals or the cruise drive; only the
   exact hold at the target skips it.
6. A bicycle model turns the car: the wheels' angle is `steer × lerp(steerMax 31°, steerMin 9°, speed / maxSpeed)`;
   yaw rate = speed / wheelbase (2.6 m) × tan(angle).
7. **The tail slides** in a fast corner (Robin, 2026-11-04: "make it feel nicer"): `drift` (radians the car points
   past where it travels) grows with the yaw at speed (`driftGain` 0.55 × speed share²) and is pulled back by
   `grip` (4 a second), never past `driftMax` (20°); the car travels along heading − drift. A hit clears it.
8. **What it hits** (Robin, 2026-11-05: "When you hit cars/walls etc you get stuck very easily and its hard to
   move"). The car moves; then its body, two circles of half its width at the nose and the tail (`bodyOf`: 0.82 m,
   0.95 m either side of the middle for the Up), is pushed out of every wall, tree, parked car, traffic car and the
   town's edge by `world.collide`, twice over. A push along the car moves all of it; a push across it turns
   `pivot` (70%) of it about the other end. Then the speed: `crash` from the speed into what was hit (0..1, 12 m/s
   is 1, fading at 2 a second; the view and the sound read it).
   - **Nose or tail first** (the hit within about 37° of square on: `blockAt` 0.8): the car stops, a quarter of the
     speed into it comes back (`bounce`), and `blocked` is 1 (ahead) or -1 (behind) for that step; the game takes
     the notch off then (`client.md`).
   - **Glancing**: the car turns along what it hit, half the angle each step it touches (`glance`), and slides on
     with the speed along it, less `scrape` (30%) of the speed into it. Before, it moved only the way it pointed and
     kept 90% of the speed along the wall *every step*: pointed into the wall, it stopped within half a second.
   One circle of 1.1 m in the middle went before: it stuck out 0.3 m at the sides and let the nose 0.7 m into walls.
9. **Bridges** (Robin, 2026-11-04, round 3: "I cant drive under the bridge"): `deck` is the bridge road the car is
   on, or null. The car gets onto a bridge only when it is inside the bridge's width *and* heading along it (within
   45°), and stays on it until it leaves the width; so crossing under a bridge on the lower road keeps it on the
   ground, and `world.heightAt(x, z, car.deck)` gives the ground there.

## The car being driven

`physicsOf(model, perf, CAR)` (`src\data\cars.js`) gives `stepCar` its numbers for a car of the line-up with its
upgrades: the top speed (the model's km/h), the pull, the brake, the wheelbase, its length and width (the body), the
wheels' angles by its steering, the grip and the slide by its grip. Upgrades (engine, tyres, brakes, weight, levels
0..3) add their steps (`PERF_STEP`). Today the Up tops out at 115 km/h, the van about 125, the Golf 175, the 911 250,
the Jesko 300.

## The world (`world.js`)

`buildWorld(town)` → `{ bounds, terrain, trees, roadAt, onRoad, heightAt, collide, landmarkNear, counts }`, from a
town file (`towns.md`). Everything goes into grids of 24 m cells:

- **Roads**: every drivable road's segments with half their width + 0.6 m. `roadAt(x, z)` gives the road under the
  point (the nearest when two overlap), `onRoad` is that or a parking lot or a plaza (`lots`).
- **Walls** (Robin, 2026-11-04: "invisible walls at places you shouldn't drive"): every building ring's edges with
  an outward normal from the ring's turning direction (a hole's walls face into the hole); every water ring's edges
  the same way (the lake is a solid); the rails in 10 m pieces except within 9 m of a drivable road (the crossings);
  the fences, hedges and walls in 8 m pieces except within 4 m of a road (the gates). Rails and barriers are *open*
  walls: they push the car away whichever side it comes from. **Blocks**: every building and lake with its ring, for
  the deep-inside case. **Trees** (`trees.js`, the same seeded scatter the view draws, in the woods, the parks and
  along the residential streets): circles of 0.6 to 0.75 m. **Parked cars** (`parked.js`, the right edge of
  residential streets, none within 20 m of the spawn): two circles of 0.85 m, front and back.
- `collide(x, z, r)`: if the point is inside a block, out through its nearest wall first; then up to three passes
  pushing out of every wall and tree within `r`; then the town's edge (`bounds`, a square of 2 × radius). Returns
  `{ x, z, hit, nx, nz }` with the push's direction as the hit's normal.
- `heightAt(x, z, onDeck)`: the ground from the town's terrain block (`terrain.js`: a grid every 10 m, decimetres
  as base64 Int16, read on the cell's two triangles as the ground is drawn, the relief stretched `TERRAIN_SCALE` =
  1.5 times from the lowest point), or the deck of the bridge `onDeck` (the car's `deck`) where it crosses; with
  `onDeck` left out, any bridge within its width (for things standing on bridges); `groundAt` is the ground alone;
  0 everywhere when the town has none.
- **Decks**: every road and rail with `b` gets `deck = { h0, h1, L, R }` written on it (the view reads it too):
  flat from 0.3 m over the ground at one end to the other, plus a hump `R × sin(π t)` where a drivable road passes
  under it, sized so that road has 4.6 m of clearance (`deckHeight`). `bridgeAt(x, z, extra)` finds the bridge
  segment under a point with its direction.

## Geometry (`geom.js`), randomness (`rand.js`), trees (`trees.js`)

`distPointSeg`, `pointInRing` (even-odd), `signedArea` (shoelace), `bbox`, `dedupe`, `ribbon(line, width)` (the two
edges of a road with mitres, clamped at a hairpin), `lineLength`. `mulberry32(seed)` for a seeded stream, `hash` and
`unit(key)` for a number that depends only on a key (a building's colour). `scatterTrees(town)`: one tree per 140 m²
of wood and per 600 m² of park, up to 3 500, from the town's id, so the view and the world agree.

## The road network (`roads.js`, step 5 of the plan)

`buildRoadGraph(roads)`: the drivable roads as a graph, a node where roads share a point (the map's ways share their
junction nodes) and at every end, an edge for each stretch between (its points, length, running length, road, and
one-way flag). A bridge and the street under it share no point, so never meet. `snapToRoad(g, x, z, r)`: the nearest
point on a drivable road. `route(g, from, to)`: A* from the snapped start to the snapped target, keeping the one-way
streets; turning round costs 40 m when `from.heading` is given; when only a wrong-way stretch gets there, it takes it
at three times its length and says `wrongWay`. It gives the points, the road under each point, the length, the edges.
`routeProgress(r, x, z, hint)`: how far along, how much is left, how far off. `routeTurns(r)`: every bend over 35°
within 12 m, left or right as the driver sees it, with the street it turns into. Norrköping: about 1 500 junctions,
a route in at most 2 ms; 117 of 118 random trips between buildings find a way. `liftSpot(g, x, z, heading, free)`:
where "🛟 Till vägen" puts a stuck car (Robin, 2026-11-05: "a button to get your back on the road, if you have hit a
wall and feel stuck"): the nearest point of the main network, facing along the road the way the car faced, moved
along it in 4 m steps (nearest first, up to 40 m either way) until `free(x, z, heading)` says the car's body has
room there; of 300 cars stuck against something in each town, the nearest point alone left 17 and 19 touching
something, this 6 and 2.

## The places (`places.js`, step 7 of the plan)

`placesOf(town, graph, free)`: the town's places with a purpose (fuel, car wash, garage, dealer, estate agent,
station, hotel, supermarket, food, pharmacy) from `town.places`, one per kind within 30 m, each with a drive-in spot
on the nearest drivable road toward its side (1.8 m in from the kerb), facing along the road. A spot on another
spot, or where a car does not fit (`free`, the world's walls), moves along its road 9, 16, 24 … m. A town without a
fuel station, a car wash, a garage, a dealer or an estate agent gets one at a fitting real building (250 to 4 000
m², not a church or school or landmark, by a street, 120 m or more from the centre, 70 m from other places), chosen
by the town's id, marked `madeUp` with a made-up name ("Glans Biltvätt", "Bilhallen"): the game adds its sign and
its map entry. Now: Norrköping has a made-up car wash; Knivsta a made-up car wash and dealer. `placeAt(places, x, z,
r, only)`: the place whose spot the car is in (the always-out kinds, or the ids a job wants). `SERVICES` says what
each kind offers; `ALWAYS` which kinds show their ring at all times.

An open roof (`o` on a building) is no wall; `ceilingAt(x, z)` gives its underside and top, so the camera keeps
under a canopy.

## The jobs (`jobs.js`, step 8 of the plan)

`homesOf(town, graph, free)`: the homes with an address (up to 500), each with a drive-in spot on its street: where
passengers live and parcels go. `makeJob(kind, ctx, seed, from)`: a job of a kind (taxi, delivery, food, pharmacy,
cardelivery) from a place near the car (80 to 900 m) or from the given place, to a home (a taxi now and then to a
place) at the kind's distance; its route length, km, time limit (a base plus the route at the kind's speed: food
fastest), the passenger's name for a taxi, a customer's car for a car delivery (from the next levels up).
`makeBoard(ctx, seed, n)`: up to three jobs of different kinds the level opens, from different places. `starsFor`:
three within 80% of the time, two within it, one within 140%; a fragile load (medicine, a customer's car) loses a star
a hit, others one for two hits; a car under half condition earns two at most. `tipFor`: a taxi's tip for three stars
and no hits. `raceCourses(town, graph)`: three loops of five junction checkpoints round a point near the centre, with
the route through them, 1 to 4 km, a par time at 45 km/h; `raceStars`. All seeded, the same on every phone.

The kinds open by level: taxi, groceries and food at 1, medicine and races at 2, car deliveries at 3.

## The houses (`houses.js`, step 11 of the plan)

`housesFor(town, homes)`: up to 14 homes with an address for sale, 140 m apart or more, seeded by the town: first one
on each featured street (`FEATURED_STREETS`: Östra Promenaden in Norrköping, Robin's brother's street, 2026-11-04),
never the family's own number there. A block of flats (three floors or more, or over 400 m²) sells one flat of 70 to
120 m²; a house sells whole. Priced by `housePrice` (size, floors, nearness to the centre): 40 000 to about 170 000 kr
now. `ownedPlace`: a house the player owns as a place (start here, switch cars).

## The street's furniture, the lights, a hit by weight (Robin's second list, 2026-11-20)

- `furniture.js`: `scatterFurniture(town, free)` → the lamp posts, road signs, bins and cones of the whole town, one
  seeded list (`world.props`). `world.free(x, z, margin, onRoad)` says where a thing may stand: not on a road's
  surface, not in or against a wall, not in water. The trees and parked cars are checked with it too. `THINGS` holds
  what each is to a car (radius, weight, the least speed that knocks it over). The view draws the lamp posts from
  this list in the tiles; `geom.roadIndex().covers` is the same check for the view's own bushes and benches.
- `things.js`: `createThings(props)` keeps which are down. `hit(car, P)` after the car's step: fast enough, the
  thing falls (a post where it stands, a cone or bin flying ahead) and the car loses speed by the weights; slower,
  it stands and stops the car. `step(dt, collide)` slides the fallen to rest; the 70 newest lie about.
- `signals.js`: `buildSignals(town, graph, free)`: a junction of three streets or more within 28 m of a map
  signal gets lights (47 in Norrköping); its streets are two groups by direction; `stateOf(node, edge, t)` is a
  pure function of the traffic's clock. A post at each stop line (9 m before the middle), where `free` allows.
- `traffic.js`: a car leaves its lane 6 m before a stretch's end and drives a Hermite curve into the next lane
  (`car.turn`), slower when sharp; right round (a dead end, a hairpin) it turns as it crosses. `smoothOn` reads a
  street's direction over 5 m, so a kink is a bend. On red, and on amber with room to stop, it stops at the line.
  `shove(car, nx, nz, into, mass)`: run into by the player it is sent off and turned, eases back into its lane, and
  returns the player's speed along the hit; `withTraffic` names the car in `collide` and `car.js` asks.
- `people.js`: at a stretch's end a person takes the street furthest round to his own side and stays on that side
  (`round`), cutting the corner where the two pavements meet; a dead end turns him back on the same pavement.
- `car.js`: the handbrake held takes speed gently (1.5 + 0.2 v), for a long drift.

## Sights, the villa, the tram, the small vehicles (2026-11-21)

- `sights.js`: `sightsOf(town, graph, free)` → places of kind 'sight' from the names in `SIGHTS`; `villaOf` → the
  made-up villa (kind 'villa', `madeUp`, `car`, `carAt`) in a nameless house of 220 to 700 m² near a point. The
  rules' `sight { id, total }` pays once a sight and once for all (`SIGHT_REWARD`); the state has `sights[]` (v3).
- `tram.js`: `tramLine(town)` joins the tram rails point by point and walks the straightest unused way both ways
  from the centre; `createTrams(town, { seed, count })` runs trams along it (9.5 m/s, a stop every 420 m, back at
  the ends, a wait for the player ahead); `withTrams(world, trams)` makes them solid.
- The small vehicles are `RIDES` in `data\cars.js` (`ride`: bike, board, kick, moped), in `CAR_BY_ID` with the
  cars. `physicsOf` gives them `light`, a low reverse, their own off-road share; `carCount` leaves them out of the
  garage's places; the state's version 4 gives every player a bicycle. The fall after a hard hit is `main.js`'s
  (`state.fallUntil`), the model's is `view\car\ride.js`.
- Without an engine a small vehicle glides (`rolling` 0.22, `drag` 0.07). A board and a kick-scooter are pushed
  with a foot (`P.push`, 0.85 s a kick): `stepCar` gives all the pull in the first 45% of a kick and none in the
  rest, and the car's `push` says how far through a kick he is (0 not pushing; under 0 while he glides between
  the kicks that hold a set speed). A board has `steerRate` 3.6 (a car 6) and `hops`: the horn's button is
  `carMesh.hop(2.9)` (a jump of the picture only, 0.34 m), and while it is in the air `things.hit` is not asked.
  The three boards have their own `shape` (`extra.shape` in `ride(...)`). 2026-11-21, all mine.

## Ramps and the skatepark (`ramps.js`, 2026-11-21)

`rampsOf(town, clear)` gives `{ park, ramps, rails }`: the town's ramps on its squares and car parks (which the
world counts as road), the nearest big lot to the start as the skatepark. A ramp is `{ x, z, heading, len, w, h,
profile }` ('kicker' straight, 'quarter' curved, 'box' up-across-down); `rampHeight(ramps, x, z)` is what it adds
to the ground. Only the view knows them: `main.js` adds `rampHeight` to its `heightAt`, and the player's model
(`view\playerCar.js`), which already flew when the ground fell away under it, flies off a ramp's end. The climb is
capped (0.75 of the speed plus 1.5 m/s), so a ramp entered from its side is a step, not a launch. The simulation's
world has no ramps: no wall, no slope on the speed, nothing for the traffic. `view\ramps.js` draws them.

**Rails to grind** (Robin, 2026-11-21: "there should be rails to grind on with the skateboard"): a rail is `{ x, z,
heading, len, h }` (its middle, `h` the bar's height, 0.44 m when it says nothing). The skatepark has three (7 m in
the middle, 11 m and low at 0.3 m beside it, 5 m and high at 0.6 m between the two kickers); a 6 m rail stands 4 m
beside a small ramp where the lot has 16 m free (28 rails in Norrköping). `railCatch(rails, x, z, heading)` gives
the rail a board is over (0.6 m to the side at most, within 0.8 rad of its line, either way); `railStep(g, dt)`
slides it along (12 % of the speed lost a second; off at the end, or under 1.2 m/s). `main.js` (`grind()`, after
each step of the car) starts one when a board (`ride === 'board'`) is in the air, coming down, at the bar's height
or over it; while it lasts the car is held on the bar, `heightAt` gives the bar's top there, sparks fly, and a tap
jumps off. At the end "Grind 7 m!" and the rules' `grind` (`stats.grinds`, `stats.bestGrind`, 10 xp; the
achievement "Räckesåkare", 20 rails, 3 000 kr). A rail is no wall: on the ground a board rides through it. Only
boards grind; the numbers and the yellow paint are mine.

## Money in the street and more to knock down (2026-11-23)

Robin: "Add more things you can knock down or trash with your vehicles. Make them occasionally drop money", "Add
some money along the roads so theres something happening and it makes you want to drive around."

- `furniture.js`: seven more kinds after the old ones (whose numbers the tiles' lamp posts go by): `box`, `sack`
  and `pot` on the left of a street, `meter` and `mailbox` on the right, `barrel` in threes on a big road's edge,
  `crate` in groups on the squares. Norrköping: 2 114 boxes, 1 344 sacks, 1 342 meters, 768 letter boxes, 743
  pots, 466 crates, 93 barrels. `THINGS[k].money` is how often a kind drops money; `moneyIn(p)` the kronor a thing
  holds (0 for five in six; else 20 to 150, a parking meter up to 250; the same thing always the same). A hit
  that knocks it down carries `money`; `main.js` pays it through the rules' `loot`.
- `coins.js`: `coinsOf(town, free)` rows of five coins 5 m apart over the right-hand lane of streets and big roads
  (not on bridges), about three in ten of the places 220 m apart: 3 010 in Norrköping, 76 of them big (the last
  of a row). `createCoins(list)`: `collect(x, z, reach, time)` takes those within 2.3 m; a coin comes back after
  240 s. 20 kr a coin, 100 a big one; paid a row at a time (`loot` with `coins`, counted in `stats.coins`; the
  achievement "Myntsamlare", 300 coins, 5 000 kr). `view\coins.js` draws the near ones turning.

## Jobs since 2026-11-23

Robin: "Remove the reward cost for hitting your car into things during missions. Its not fun. Instead give bonus
if you do it in half the time limit (and make it reasonably easy)", "Double the reward money", "Some drives are
too long". `starsFor` goes by the time alone; `fastFor(job, seconds)` is true within half the limit and the rules'
`jobDone` with `fast` pays half again more (`FAST_BONUS`, mine). The limit is a base of 25 to 35 s plus the way at
5 m/s (18 km/h), stretched on anything slower than 60 km/h; so the bonus asks 37 km/h at most. A job is 300 to
1 100 m as the crow flies and at most `MAX_ROUTE` (1 700 m) by the streets, on average 1 100 m; its start within
650 m. `JOB_PAY` is doubled.

## Bridges since 2026-11-23

Robin: "Look especially at bridges for graphical errors. I saw a lot of them looking weird." Found and mended:
the ground stood over the deck on 22 of Norrköping's 159 bridges (one by five metres): `makeDeck` now humps the
deck over any ground between its ends (read every 3 m at the middle and both edges; nine metres at most). A
bridge's wall stood across a road that met it, the other carriageway or the next piece of the bridge: the view
(`roads.js`) leaves a length of wall out where another road is driven within 1.6 m of the deck's height there
(`roadIndex.otherCovering`). Under each end of a deck there is now an end wall into the ground. **Not mended**: a
bridge over another road still climbs all its height by itself (the roads to it are not raised), so a short one
is a steep hump; two carriageways each have their own hump.

## The sea, the boats and the boat stations (2026-11-30)

Robin: "Add different types of boats and other water vehicles for driving on the water around the beach. There
will need to be stations around the beaches where you can rent (or buy permanent vehicle) those to go in the
water."

- **The sea in the world** (`world.js`): a water area with `sea` is too big to ask ring by ring (3 000 corners,
  39 islands), so it is kept in cells of 5 m, a bit each (`fillSea`: a row at a time from where the rings cross
  it). `inSea(x, z)`: within 7 m of the shore the side of the nearest edge decides, else the cell. `openSea(x, z,
  r)`: sea with no shore within r (nothing of the land to draw there). `waterAt(x, z)`: the water's surface there
  (the sea's, or a lake's at its lowest shore), or null on land. A car is held ashore by the shore's walls (none
  across a street the hand-drawn coast runs into), and put ashore if it is out at sea. `seaLevel`, `hasSea`.
- **A boat** keeps to the water: `collideBoat(x, z, r)` pushes it off every water's edge (kept whole in the grid
  `shores`, no gap under a bridge) and sets it back on the water if it is on land; it passes under the bridges.
  It is stepped by the car's own `stepCar` in a world where the water is the road (`onRoad` true, no hill).
  `physicsOf` gives a boat (`water` in the catalog) its own numbers: it slides (the drift's limit 0.6 rad), its
  helm answers slowly, it turns at speed, it loses way when the throttle is off, it barely backs.
- **Bridges over the sea** stand high enough for a boat: a bridge the map draws in several pieces is lifted at
  the joints between them, 6.5 cm for each metre from the land along it, to 4.4 m at most (a joint where an
  ordinary road comes in is the land); a bridge of one piece of 45 m or more over the sea arches (a twentieth of
  its length, 4.4 m at most). Only in a town with a sea: Norrköping's bridges are as they were.
- **The boat stations** (`marinas.js`, `marinasOf(town, world, graph)`): walked along the sea's shore every 40 m,
  a place is good where the land behind is dry and free, the water in front open for 70 m (and 14 m to each
  side of where a boat sets out) and a street within 330 m for the ring. A beach and one of the map's own
  marinas count for more; then the best, 650 m apart, sixteen at most. Miami: sixteen ("Strandbåtar Ocean
  Drive" 190 m from the start, "Miami Beach Marina", "Miamarina" …). Each is a place of kind `boats` with its
  `shore`, its `jetty` and its `launch` (out past the jetty's end). `marinaNear(marinas, x, z)`: the station a
  boat is near enough (34 m) to come ashore at. Only in a town by the sea: a river town's water lies under steep
  banks at several heights (tried in Norrköping, where the hut stood seven metres over its jetty).
- **The catalog** (`data\cars.js`): nine cars with `town: 'miami'` and `detail` (their own lines `top`, `roof`,
  `plan` and their own face), `MIAMI_RIDES` (seven) and `BOATS` (nine, each with `rent`). `TOWN_MODELS.miami`
  (`parked.js`): what stands at Miami's kerbs and drives in its traffic.
- **The places**: a town with more than 180 restaurants, 60 hotels, 70 shops or 8 stations keeps them 150 to
  500 m apart (Miami has 430 restaurants); Norrköping keeps every one.
- **The roads between towns** (`gates.js`, 2026-11-30): `gatesOf(town, graph, names)` turns the file's `gates`
  into places of kind `road` (`id: 'road:<town>:<to>'`, `to`, `name`, `label`, `note`, the ring `sx, sz, heading`
  on the way out, `arrive: { x, z, heading }` on the way in). On a one-way carriageway he faces along it; on
  another road, out of town at the ring and into town where he comes in. The words per road are `ROAD_WORDS`
  ("Vägen till The Keys", "Kör ner till The Keys"); a road with none is "Vägen till <town>".
- **A warm town's own life** (`florida.js`, 2026-11-30): a town is warm by its look (`isWarm`: `miami`,
  `everglades`). `wildOf(town, world, graph, marinas)` gives `[{ k, x, z, rot, s }]`: `flamingo` (`pose` 0 on one
  leg, 1 feeding; `inWater`), `gator` (`id`, its number in the town), `mangrove`, `domino` (a table; `cigars`, where
  its smoke rises). It walks every water's edge eight metres at a time: mangroves stand in the sea where the land
  behind is open and is no beach, flocks of flamingos where the water is shallow and nobody is near (210 m
  apart, 46 flocks at most), alligators on the banks of waters under 80 000 m² (one to four each). Domino tables:
  a third of the cafés and restaurants, on the pavement on the place's side, 140 m apart, not at a chain.
  `gatorNear(wild, x, z, seen)`: the nearest alligator not yet found. The keys of its random numbers end in a
  fixed tail (lesson 33). `scatterTrees` lines a warm town's streets on both sides.
- **In a swamp** (`town.swamp`) `wildOf` also puts alligators along every bank (one candidate in eight, every
  56 m; three in ten of them swim, `low`; 110 at most) and on the verge of the big road (`verge`, every 110 m or
  so, found from the car); one in twelve is a crocodile (`croc`). `marinasOf` gives a swamp five stations at
  most, 1 400 m apart, the map's airboat parks first, the others called "Sumpbåtar"; each has `swamp: true`.
  A swamp makes up a pump and a grill (`SWAMP_MADE_UP` in `places.js`) in houses from 45 m².
  `SWAMP_BOATS` (`data\cars.js`): what they have. `mixed(key)` (`rand.js`): a well mixed number for a key; the
  new placements use it (lesson 33).
- **The animals that live** (`animals.js`, 2026-11-30): `createAnimals(wild, world, { seed, solids })` takes the
  flamingos and alligators of `wildOf` and gives `{ list, step(dt, player), near, onRoad(), pushOut }`. Those within
  340 m of the player are awake. A flamingo: `stand`, `feed`, `walk` (0.55 m/s to a point within 3.5 m of its home,
  in its own element), `flee` (3.6 m/s from a moving car or boat within 11 m). An alligator: `bask`; with a water to
  go to (`to`, from `wildOf`) it will `slide` in when he is within 10 m and moving, `swim`, and `climb` back when he
  is 28 m off; with another verge to go to (`cross`) it crosses the road at 0.85 m/s every half minute or so when
  he is 24 to 170 m away, and waits for a car within 7 m. `sunk` 0..1 says how far it is in the water. `onRoad()`
  is given to the traffic with the people. `pushOut(x, z, r)`: three rounds along an alligator that is not
  swimming, one for a flamingo (it then runs), one for each of `solids` (the domino tables); `withAnimals(world,
  animals)` puts that into `collide`. Each animal has its own stream of numbers from the seed.
- **The beach and the sea (2026-11-30, group 28)**: `world.sandAt(x, z)` is true on a `sand` area;
  `stepCar` caps a car off the road on sand at `P.sandFactor` of its top speed and takes `P.sandDrag` from it
  (`data\cars.js physicsOf`: from the model's `offRoad`, or its `sand`; a road car at most 8.5 m/s), and gives
  `sand` in the car's state. `wildOf` also gives `camp` (`v` 0..3, `rot` its +z to the sea; rows at 11, 20, 30,
  43 and 58 m from the water, never within the 8 m lane), `tower` (`c` 0..2, every 232 m of beach), `dune`,
  `bpalm`, `bather` (`deep` 0.15..1, `look`), `surf` (`p`: the water's edge along a beach as x, z, nx, nz with n
  toward the land), `dolphin` (`pod`, `ox`, `oz`, `roam`) and `shark` (`round`). `BEACH` and `WILD` hold the
  numbers. `createAnimals` runs the bathers (`bob`, `swim`, `dodge`), the pods (a pod has the way and the pace;
  each dolphin its place in it and its breath: `alt`, `pitch`, `leap`, `arc`) and the sharks (`patrol`, `circle`,
  `dive`; `depth`). The player it is given says `afloat` in a boat: only a boat draws a pod or a shark. A
  dolphin and a shark are kept in the cell they are in (`moved`), not their home's. `pushOut` stops a boat at a
  bather; the solids (tables, camps, towers, beach palms) are in the same cells.
- **The mangrove thickets (2026-11-30, group 29)**: `thicket.js thicketOf(town, world, marinas)` (null unless
  the town is a swamp) gives `{ cell, at(i, j), around(x, z, r), channel(x, z), wall(x, z), pushOut(x, z, r) }`.
  Two smooth fields of numbers (knots 60 and 82 m apart); a channel is where either is within 0.058 of nothing,
  a tree stands in a square of 8 m where the nearer is between 0.0725 and 0.165, in open water 12 m from any
  shore, out of the pools and 48 m from a boat station. A tree is solid to a boat for 1.5 m times its size.
  `THICKET` holds the numbers. An alligator's size is `GATOR_SIZE` (0.95) and up to 0.45 more.
- **More of the animals (2026-11-30)**: a flamingo `fly`s from what comes at over 5 m/s within 16 m: out,
  round its place (`alt` its height, 7 to 12 m), home and down. `honk(x, z)`: flamingos within 70 m take off, a
  crossing alligator hurries (2.6 times as fast), a basking one by the water within 25 m slides in.
  `takeHit()`: the alligator a car last ran into, once. A flying bird is not in the way.
- **On the water** (`coins.js`): `seaCoinsOf(marinas, world, from)` lays three rows and a big coin straight out
  from every jetty, in open water; `buoyCourse(station, world)` gives up to six buoys round a place 200 m out, or
  none where the water is too narrow. `collideBoat` lets a boat through a water's edge that has water on both
  sides (a canal's mouth). A bridge of one piece arches over the sea by what its lifted ends leave to 4.4 m.
- **An airport** is a place of kind `airport` (services as a station: the travel rows and a taxi fare). Its ring
  is on the nearest street within 900 m (its middle is a runway). `TOWN_MODELS.keywest`: Key West's own mix of
  cars. `marketOf(town)` (`data\cars.js`): whose vehicles a town's dealers sell; the Keys sell Miami's.

## The test ground (`range.js`, 2026-11-21; a racing circuit since 2026-12-22)

Robin, 2026-12-22: "its better if the map is one of those classic racing maps where you go in a big arena with some
longer paths, some turns, some ramps", "you start offroad. You should start on the road". `rangeTown(layout)` is a
town's data made in code (id 'range', `range: true`): a walled arena 840 m across, grass, and a circuit 3.4 km
round and 16 m wide ("Startrakan": a start straight of 490 m with stands beside it, a fast first bend, a chicane, a
long right-hander, a back stretch, two hairpins, esses, a wide last bend), drawn as a smooth closed line through
`CORNERS` (`rangeCircuit()`; `onCircuit(metres)` and `circuitAt(x, z)` place things on it). Inside the circuit by
the start is a paved yard with its own road ("Depån", "Rampgatan"). The shape and the sizes are mine.
`rangeRamps(layout)` gives the layout's ramps in the form `rampsOf` gives a town's: 'race' (a kicker on half the
start straight, a big jump with a landing on the back stretch, three bumps in the infield), 'ramps' and 'skate' (in
the yard, as before). `rangeSpawn(layout)` is the start, on a road and along it: the circuit's start line, or
the yard's road in front of the ramps; `main.js` sets `town.spawn` from it when the layout changes.
`rangeLayout(saved)` turns an older save's 'open' into 'race'. `main.js` loads the ground like a town
(`startTown('range')`) but skips what a town has; the vehicle is a test drive that does not end
(`driving.test.from === 'range'`), so nothing reaches the rules. The layout is a setting (`rangeLayout`).
The panel is `ui\range.js`: the layout, then the vehicles in groups (`RANGE_GROUPS`: Mina, Vardag, Klassiker,
Sport, Superbilar, Stora, Två hjul, Skoj; mine), one group on screen at a time from a row of tabs, opening on the
group of the vehicle he is in. Boats are not offered (no water).

**The skate park** (Robin, 2026-12-22: "add a skating park on the main menu too. There you should only be able to
drive what makes sense, like skate, bike etc"): `skateTown()` and `skateRamps()` in the same file, id
'skatepark', `range: true` and `skate: true`, so it runs as the test ground does. A fenced paved yard 68 by 52 m
on grass with a path in through the gate: quarter pipes along all four sides, a pyramid, a mini ramp, three
kickers, a low box, three rails. Only the classes of `SKATE_CLASSES` (board, bike, kick) are offered, in the
panel's `SKATE_GROUPS`; he arrives on one of his own that fits, else the first there is. Entered from the start
screen's button beside the test ground's. What stands where is mine.

**How a ramp is ridden** (Robin, 2026-12-22: "the character just jumps automatically when touching a ramp. It
should be from the velocity, angles etc"; the quarter pipes "more like in a skategame where you swing up in the
air and can do a trick, then land back down in the ramp"). The rules are pure, in `ramps.js`; `rampRules` in
`main.js` applies them each step, in every town:
- `rampLedge`: a ramp's back and sides (a rise over 0.3 m steeper than 3 in 1) stop what rolls into them, by its
  middle or its nose; in the air and high enough it comes down on top. For every vehicle.
- `rampSlope` and `slopePull`: a slope takes a rider's speed going up and gives it back going down (boards,
  bicycles, kick-scooters only: a car has an engine).
- `lipOf` and `lipFlight`: a rider going up a quarter pipe who reaches its lip goes straight up with the speed he
  came with (0.62 of it, between 1.6 and 5.5 m/s: Robin, 2026-12-22, "The quarter pipes throw you too high", it
  was 0.95 with no top), drifts along the lip, turns in the air and lands in the same ramp,
  rolling out as a ball comes off a wall (`state.vert`); the view keeps him on the curve on the way down.
- In the view a step up gives no speed upward (it gave up to the vehicle's own speed, which threw a rider off the
  pyramid's joint), and a slope gives at most 1.1 times the speed.
The numbers are mine. Measured in the pane on a bicycle: up the north quarter pipe at 27 km/h, 0.3 m over the lip
(it was 1.3), 0.6 s in the air, down into it and out again at the speed he came with; three kickers jumped, each by
its own slope; the pyramid crossed with no hop; a ramp's back and a low box's side stop him.

The skate park's surroundings (Robin: "there should be some more details around. It looks empty and weird"): a
clubhouse, a kiosk, a stand, a row of houses, a car park, a football pitch, woods in the corners, hedges,
footpaths with benches; in the yard also a spine, a second low box and a fourth rail. A park area's holes (`i`)
are honoured by the trees and now by the bushes, flower beds and the statue too (a statue stood on the pyramid
and a tree on a ramp: the grass lay under the whole yard). "Till vägen" on the test ground and in the skate park
goes to the start, which faces the place (Robin: "He should face the park").

**The jump's tilt** (Robin, 2026-12-22: "it should tilt up in the direction its driving up the ramp and then slowly
tilt forward to go down with a natural jump") is the view's (`view\playerCar.js`): in the air the nose points
the way the body moves (up at the lip, level at the top, forward on the way down, eased), and at the lip it does
not drop with the ground ahead while the car still rises. `dev.body()` gives the angle. How fast it eases is mine.

Known and left: the game puts a petrol station's
and a car wash's sign on two of the stands, as it does on a town's buildings.

## A vehicle's own jobs (`jobs.js`, 2026-11-21)

`TOUR_KINDS` (bus, ice, mow), `tourOf(modelId)`, `parksOf(town, graph, free)` and `makeTour(kind, ctx, seed)`: a
round of stops (the bus: sights; the ice-cream van: parks) or a lawn to mow (metres driven off the road within
160 m of a park's middle). `game\jobs.js` runs it (`active.type === 'tour'`) and pays it as a `jobDone` of its
kind with three stars; the rules count it in `stats.tours` and pay a taxi fare double in a limousine.

## A race's other cars (`rivals.js`, 2026-11-20)

`courseLine(race)`: the course's route as a line with a speed for every 4 m (by how much it turns, the brakes, the
engine) and the time that takes. `createRivals(race, { mode: 'duel' | 'pack', seed, level })`: one car or five,
each with a pace so that it drives the course in a share of the par (`PACE`), a little gentler under level 6. They
start on a grid 6 m and on ahead of the player, in two lanes that close up in a narrow street; a rival moves over
for the player or another rival ahead and brakes in time when it cannot pass; far ahead of the player the pack
gives 10%, far behind it takes 8%. `withRivals(world, rivals)` puts them in the player's world like the traffic
(`pushOut`, `shove`). `place()` and `finish()` give his place. `game\jobs.js` runs them in a race of kind 'duel' or
'pack' and clears the streets (`traffic.setCount(0)`, `people.setCount(0)`) until it ends.

## Life in the streets (`traffic.js`, `people.js`, step 13 of the plan)

`createTraffic(graph, { seed, count })`: cars of the parked line-up's models and colours on the streets and big roads
within 380 m of the player (one beyond 480 m comes back 160 to 380 m away), on the right-hand lane (a quarter of
the road's width from the middle; one-way streets in the middle), at 50 km/h on big roads, 40 on streets. Each keeps
7.5 m to the car ahead, stops for the player in its lane (30 m look) and for people crossing, gives way at a
junction to a car already nearer it, turns at random where the node allows (never against a one-way street, never
back but at a dead end). `pushOut(x, z, r)`: the player's car out of a car (rounded: a line 2.4 m long with 0.9 m
all round, 4.2 by 1.8 m; a box's square corners caught the player), which stops for two seconds from the *first*
touch (before, every step of a touch started the two seconds again, so a car the player leant on never moved), and
afterwards holds still only while the player touches its front. `withTraffic(world, traffic)` folds it into the
world's `collide`, so a bump wears the car like a wall; the walls have the last word, so a car never shoves the
player into a building. `createPeople(graph,
spots, { seed, count })`: people walking the pavements of streets within 220 m (1.5 m outside the kerb), turning
at the corners, crossing at a zebra crossing about half the time they pass one. **What the player's car does to
them** (`react`; Robin, 2026-12-13: "They should jump to the side or be flown away if hit"; the measures mine): a
car coming at somebody within 6 m (less when slow) and within 0.9 m of its own width makes him **jump aside**
once, across the car's way, 3.6 m/s for 0.42 s and half a metre up, then stand frightened for 0.8 s and walk on;
a car that reaches him all the same over 9 km/h (dead on, that is from about 60 km/h) **throws him**: ahead at
0.8 of the car's speed and a little aside, up at 3 to 9 m/s, head over heels, one bounce, 1.3 s on his back, half a
second getting up, then he runs back to his pavement (3.4 m/s at most). Toy figures: nobody is hurt, nothing is
counted. A car passing within 3.2 m over 20 km/h makes him start on the spot. A bicycle, a board or another
small vehicle throws nobody (`setVehicle(W, L, soft)`). `takeHits()` gives the throws to the screen (a thump, a
small shake, a few sparks). Before, a person within 5 m of a fast car was pushed 1.6 m further at every step,
which showed as shaking. For the view: `mode`, `hop`, `tumble`, `lie`, `panic`, `back`. The counts are the quality's: 26 cars and 40 people at high, 16 and 24 at medium, 8 and 12 at low.

## Tests

`test\traffic.test.js` (the traffic on the road and moving, the same from a seed, stopping for the player, a bump;
people on the pavements, crossing, hopping aside), `test\houses.test.js` (houses for sale in both towns, spread, priced, Östra Promenaden first and never its number
37), `test\jobs.test.js` (every kind of job in both towns, the board, the stars, the races), `test\places.test.js`
(every needed kind in both towns, each spot on a road with room for a car, never two on one
spot, the same every time), `test\roads.test.js` (a made-up grid: the short way, one-way streets, the turns; the real towns: nearly every trip
found, fast), `test\car.test.js`, `test\hits.test.js` (a glancing hit slides on, a square one stops and backs off, a slope
never holds the car, the body fits a gap, a bumped traffic car drives on, the walls have the last word, a stuck
car lifted onto a clear road spot in both towns),
`test\cruise.test.js` (the notches, the stop, the hill), `test\walls.test.js` (the rails and the
crossing, a fence, the water, the trees), `test\terrain.test.js`, `test\geom.test.js`, `test\purity.test.js`
(`..\tests.md`).
