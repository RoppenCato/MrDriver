# The screen (`index.html`, `src\main.js`, `src\ui\`, `src\view\`)

One page. `index.html` holds the 3D canvas, the four touch zones over it, the HUD and the map select screen, with
their styles. `src\main.js` boots: it loads the index, shows the menu, and on a pick loads the town, builds its world
and its meshes, and runs the loop.

## The screens

- **The map select screen** (`#menu`, `src\ui\menu.js`): the title, one card per town from `public\towns\index.json`
  (the name, the country, the km², the counts), a status line ("Loading Knivsta…", an error), the OpenStreetMap
  credit. A tap on a card starts the town. The menu button in the HUD pauses the game and shows it again.
- **Driving** (`#game`, `#hud`): the canvas, the touch zones (`#touch`, with "tap: faster", "tap: slower · hold:
  stop" under the pedals' names), the menu button, the town's name, the street under the car (or "off the road";
  read every 10 frames), the landmark within 45 m in pale yellow under it (the station, ICA …), the speed in km/h in
  the middle of the pedal band with a pip per notch under it (the first pip red when backing up), a hint that
  fades after 6 s on every town start, the frame log when `?fps=1`.

- **The status** (`#status`, `src\ui\status.js`, step 5): the money top right with the level and its bar under it,
  "+570 kr" rising from the money when paid (red when paying), the fuel and the condition as two small gauges under
  the menu button (red when low), toasts in the top middle for news (a level up, a low tank, a refusal, a challenge
  done). The rules' events drive it (`docs\state\rules.md`).

- **The GPS** (step 5): a soft blue band on the road with white arrows flowing the way (`src\view\gps.js`), cut
  behind the car every 8 m, riding a bridge's deck or the ground under it as the route does; a turning column of
  light and a pulsing ring on the target. Under the street's name a dark pill (`src\ui\nav.js`): the next turn's
  arrow, how far ("150 m", "Nu"), "in på Drottninggatan"; "Vänd, när det går" when the route runs behind the car;
  "Framme" in green on arrival; under it the target and the distance left. Off the route for a second: a new route
  (at most every 2.5 s). On arrival a toast, and the line goes after 2.5 s.
- **The minimap** (`#minimap`, `src\ui\map.js`): a round window 104 px across under the gauges, top left, on the
  town drawn once from above (`bakeTownMap`: the ground, water, parks, buildings, the roads by kind; about 1.7 m a
  pixel in Norrköping), turned so ahead is up, about 260 m across, with the route, the car places as coloured dots
  and the target's pin (on the edge when outside). Drawn every second frame. A tap opens the map.
- **The map screen** (`#mapScreen`): the whole town, dragged with a finger, pinched or + and − to zoom; the car,
  the route, the target; the places as icons (food, shops and hotels only when zoomed in); chips along the top for
  the nearest of each kind ("Närmaste mack", "Bilhandlare" …). A tap on an icon or a street shows its name and
  "Kör dit"; that sets the GPS and goes back to the road. The game waits while the map is open.

- **The places** (step 7): a ring at each place's entrance on the road (`src\view\rings.js`): the place's colour,
  a soft glow inside, a low wall of light, its icon floating over it; the twelve nearest within 170 m are drawn.
  The car stopped (under 5 km/h) in a ring for a third of a second opens the place's panel (`#placePanel`,
  `src\ui\placePanel.js`): the icon, the name, the kind ("påhittad plats" for a made-up one), a big row per thing
  it offers with the rules' price (`src\game\services.js`): fuel to full (or for what the money buys), a wash, a
  snack (a minute's boost), a repair, a night at the hotel (the clock to seven), the train to the other town (the car
  comes along and starts at that town's station); the doors to the shop, the dealer, the houses and the jobs as
  their steps land. "Kör vidare" closes it; the ring opens again only after the car has left it. The game waits
  while it is open. Open roofs are a slab on posts; the camera keeps 1.6 m under them, and when an open roof is
  between the camera and the car (the car at the pumps, the camera outside the canopy) it comes down until it looks
  in under the roof's edge (2026-11-10, mine: at St1 the sign band filled the screen and hid the car).

- **The jobs** (step 8; `src\game\jobs.js` runs them, `src\ui\jobs.js` shows them): the round "Jobb" button under
  the minimap opens the job board (a sheet: three jobs near the car with kind, where to, from where, km, time and
  about what they pay; the kinds still locked; the three street races with the best time and the goal; the day's
  challenges with their bars). A job: the GPS to the pickup (its ring; a home's ring is purple), stop in it, the load
  gets in ("Lina kliver in"), the clock starts, the GPS to the drop-off, stop in its ring. The job card under the
  turn arrow says what to do, the time left (red when late) and the hits; ✕ twice cancels. The job-done sheet: the
  stars popping in, the pay, the tip, the time against the limit, the hits, the XP; "Fler jobb" or "Kör vidare". A
  place's panel starts its own jobs (taxi at the station, groceries at a shop, medicine at a pharmacy, a customer's car
  at the dealer), picked up at once. A car delivery swaps in the customer's car (its own physics, no wear or fuel on
  the player's car) and gives the player's back at the end. A race: the GPS to the start, stop in the big white ring,
  3-2-1-KÖR! with the car held, the whole loop on the GPS, the checkpoints in order (drive through, 12 m), the clock
  counting up; the best run is kept as a ghost (`localStorage['mrdriver.ghosts']`, ten points a second) that drives
  beside the next try as a pale blue car. A new game starts with a guided first fare.
- **The shops** (steps 9 and 10, `src\ui\shop.js`): one screen over the showroom's turntable (`src\view\showroom.js`,
  the car framed in the upper part, a finger turns it, a swipe changes it), the HUD and the touch zones hidden. The
  dealer (the "Bilhallen" door at a dealer place): shelves in a row of chips over the price (Robin, 2026-11-21:
  "vehicle cathegories in the stores": Alla, Bilar, Sportbilar, Stora & roliga, Cyklar, Brädor, Sparkcyklar, Moped &
  MC, each with how many he owns of how many; it opens on the shelf of what he drives, then where he left it; which
  vehicle is on which shelf is mine, `catOf` in `data\cars.js`); a vehicle he owns says "✓ Du äger den" in green
  with its value, and its one button is "✓ Din · Kör den här", which drives it (Robin, 2026-11-21: "see if you
  already own the vehicle in the shop so you dont buy it twice"; that a second one cannot be bought there is mine);
  "Kör den här", there and in "Ditt garage", closes the screen and goes straight to the road, also from the start
  screen (Robin, 2026-11-21: "you should go to driving that immideitly instead of staying in the menu");
  the line-up by price, ‹ › or a swipe; each car's name, year, class,
  price, stat bars (top speed, acceleration, grip, brakes, against the best a fully upgraded car reaches); "Provkör"
  (a minute in it on the road, a card counting down, then back at the dealer with it on the turntable; ✕ ends it
  early), "Köp", "Byt in din bil" (the car you drive counts at its value), "Sälj en av dina bilar" (a list with each
  car's value). The garage ("Verkstan" at a garage place): tabs Lack (16 colours, gloss, metallic, matte), Fälgar
  (six designs, six colours), Kaross (spoiler, lowering, tinted glass, stripes, a roof box), Skylt (the plate's text)
  and Motor (engine, tyres, brakes, weight in three levels, each opened by the driver's level; the stat bars show
  what the next levels add in pale green). Every choice shows on the turntable at once; a bar at the bottom says what
  it is and its price, "Ångra" or "Köp"; taking a part off is free. Your cars (the start screen, the pause menu):
  swipe between them, fuel, condition, dirt, value, stat bars, "Kör den här". Switching cars works anywhere (mine:
  simpler for a young player than only at home or a garage). Prices come from the rules (`partPrice`,
  `upgradePrice`), so the screen and the rules never disagree.
- **The houses** (step 11): each house for sale has a ring with a "TILL SALU" board floating over it; stop in it:
  "Köp huset" (or "Köp lägenheten") with its size, the two garage places it gives, the rent a day and the price. A
  bought one gets a green ring: "Gör till ditt hem" (the start spot) and "Byt bil" (your cars). The first house
  bought is home. The estate agent's door ("Hus till salu") lists them all, nearest first, with "Visa vägen" (the GPS)
  and "Köp". Houses show on the minimap and the map ("Hus till salu" chip). The train (the station's panel) takes
  the car to the other town's station for 120 kr; the save follows the town.
- **Life in the streets** (step 13, `src\view\traffic.js`): the traffic as instanced low-poly cars (a draw a model,
  painted by the instance), the people as the toy figures of `src\view\figures.js` (Robin's pick of 2026-11-20 in
  the street game, here since 2026-11-21: a part a draw for the whole crowd, a dark line round the ones within
  46 m, each person's look from `data\looks.js` by their number; startled, hands up and the other face), moved
  every frame in steps of at most 1/30 s. The rider of a small vehicle is the same figure as a tree of joints
  (`createDoll`) inside the model of `view\car\ride.js`, posed there every frame from the speed, the steering,
  the kick and the jump. The view from inside (`chase.setInside({ fwd, up })`, the setting `view`: 'chase' or
  'inside', the button `#camBtn`; 2026-11-21) fixes the camera to the car at the driver's place. By the left thumb
  there is only the horn, and the lights' button from dusk to dawn (`body.dark`); the radio and the view are small,
  under the jobs' button (Robin, 2026-11-21: "place buttons only where neccesary"; the places are mine). **The top
  is one stack** (`#topStack`, beside the minimap; Robin, 2026-11-21: "gps messages etc overlaps/clips with each
  other and the minimap"): the GPS card and the gauges in a row (`#topRow`), then the metres left, the job's card,
  the news (`.toasts`) and the hint, each pushing the next down; `main.js` moves them in once. **A tap puts a thing away**
  (Robin, 2026-11-21: "tap the notifications to minimize them"): news and the hint go; the GPS card shrinks to its
  arrow and metres, the job's card to its sign, and opens again on a tap (`.mini`, remembered in
  `localStorage['mrdriver.small']`). On its side the
  jobs', radio's and view's buttons stand in a column beside the minimap and the stack starts further right. The camera follows a small vehicle from nearer (`chase.setNear`: 0.6 a board and a
  kick-scooter, 0.72 a bicycle and a moped); the showroom too. Traffic lights and bus stops now stand where no road is (a pole stood in
  the street at some junctions).
- **Alive at speed** (Robin, 2026-12-13: "lines after the car, wind, things that makes driving feel more alive";
  which and how much are mine; `fx.drive` in `src\view\fx.js`, fed from `updateFx`): **wind streaks** from 70 km/h
  (forty thin strips lying along the way the car goes, standing in the air while it passes, each turned to the
  camera, alive until behind it); **a trail off each rear corner** from 60 km/h (a ribbon of twenty points, white
  by day, the tail lamps' red by night, none in the air or backing); **leaves and grit** whirled up behind the
  car from 30 km/h (ninety round points; most off the road); **dust** rolling off the rear wheels on grass; **a
  grey puff from the pipe** pulling away (none on an electric car or a small vehicle); **a hard stop from over 43
  km/h** lays tyre marks and a little smoke; above 120 km/h the picture trembles a little (`chase.js`). The brake
  lamps and the nose's dip are in `art.md`. Pictures: `docs\pictures\look2-*.jpg`.
- **The feel** (step 15): two quick taps on BRAKE pull the handbrake for 0.65 s and keep the speed notch (X or Space
  on a keyboard): the tail swings out, the turn tightens, the car slides and slows (`sim\car.js`). A slide
  lays black tyre marks from the rear wheels (a ring of 700 pieces) and puffs smoke (`src\view\fx.js`); a bump
  throws sparks off the front and shakes the camera; over a crest at speed the car leaves the ground and lands with
  a little bounce, a squash, a thump and a shake (`src\view\playerCar.js`). A level up: a big banner grows in the
  middle with confetti and a fanfare. The camera never stays inside a building: a house between the car and the
  camera brings it in closer and a little higher (`world.solidAt`).
- **"Så spelar du"** (step 17, `src\ui\howto.js`): ten short points with an icon each (driving, steering, the
  handbrake, jobs, the rings, stars and money, houses, the train, the map, "Till vägen"); shown once at the first
  start before anything else (`settings.howtoSeen`), and from the start screen's button.
- **The start screen** (step 10, `#menu`): the title, a big green "Kör i Norrköping" (the save's town; "Fortsätt
  köra" once a town is loaded), "Dina bilar", "Inställningar", the towns to pick from (free to change here; the train
  costs a ticket on the road), the log button, the map credit.
- **The pause menu** (☰ while driving, `src\ui\menus.js`): Fortsätt köra, Karta, Jobb och gatulopp, Dina bilar,
  Inställningar, Till startskärmen; the game waits.
- **The settings**: three volumes (all, music, the car and the town: for step 14), the quality (Auto, Hög, Mellan,
  Låg; applied at once), steering by touch or by tilting the phone (25° of lean is full lock; an iPhone asks first),
  the steering's sensitivity (0.5 to 1.5), fuel and wear on or off, the backup code out (copied) and in, start over
  (two taps), the log.
- **A tidy screen and the navigation switch** (Robin, 2026-11-10: "Its a bit cluttery on the screen with all the
  stuff", and "some navigation switch on the screen so that you can turn in off/on/simplify ... Maybe some only
  want to know that they need to turn, but not have the full arrow going on the road all the time"). All mine: the
  town's name is off the driving screen (the street and the place stay, higher up); the level shows for 5 s when
  the experience moves; the fuel and the wear show only under 30% and 60% (top right); the minimap, "Jobb" and the
  horn sit higher and the two buttons are smaller; the stick's pad is faint until a thumb is on it; the driving hint
  shows at the first three starts only. **The navigation** has three looks (`navMode`): "Hel" the blue line on the
  road and the turn sign with the distance left; "Enkel" no line, the sign only within 250 m of a turn, at the end
  or to turn round; "Av" neither. The target's light and the minimap's line stay in all three. A small round button
  at the minimap's corner (🧭, ↱, ✕) steps through them while a route is on, with a line saying which; the same
  choice is in Inställningar, "Navigering".
- **Stuck** (step 8; Robin, 2026-11-05: "a button to get your back on the road, if you have hit a wall and feel
  stuck"): "🛟 Till vägen" shows over the pedals after a hit while the car stands or crawls (under 7 km/h for half a
  second, within 8 s of the hit), when the pedals ask for speed and the car does not move for 2.5 s, or after 10 s
  slowly off the roads; and it is always in the pause menu (the orange tile). The car is lifted onto the nearest road
  where its body has room and no car passes (`liftSpot`, `sim.md`), facing along it, at rest. Hidden during a race's
  countdown.

**Miami and the water (2026-11-30).** The town's card on the start screen like the others. A dealer shows the
vehicles of its town (`town` in the catalog) beside everybody's, and his own wherever he is. A **boat station**'s
ring opens its panel ("Båtar och vattenskotrar"), and that the hall with the boats' shelves ("Paddla & trampa",
"Vattenskotrar", "Motorbåtar"): "Hyr en tur" with the price, "Köp", or "⛵ Sjösätt din båt" for his own. Out on the
water (`launchBoat`): the boat lies off the jetty, the controls are the same, no place opens, the job board says
the jobs are on land, white water follows the stern. Near any jetty "⚓ Gå iland" shows (`#ashore`, a quarter
down the screen); a tap and he is in his car at that station's ring. "🛟 Till vägen" reads "🛟 Ut på vattnet" and
sets the boat off the nearest jetty. At a station the train's rows are one per other town: "Tåget till Knivsta",
"Flyget till Miami" (five tickets; by air he comes out at the town's start).

**Florida's own life (2026-11-30).** The props of a tile (`view\town\props.js`) know nine more shapes:
`flamingo`, `flamingoFeed`, `gator`, `mangrove` with `mangroveRoots`, `palmetto`, `banana`, `domino`, and `reed`
and `lily` for a swamp. The animals, mangroves and tables come from the simulation (`wild`, given to the chunks
as the trees are); the garden plants are the view's own, in place of some of a street's bushes when the look has
`palms`. The look also carries `bush` (with bougainvillea), `flowers` and `tufts` (how much long grass: 0.55).
The cigars smoke: a wisp from each table within 55 m, three a second (`fx.smoke`). `dev.wild()` lists them.

**The Everglades (2026-11-30).** A fifth card on the start screen. In Miami a second green ring, on Southwest 7th
Street at the west edge: "Kör ut till Everglades". There a hint says what to do. The look `everglades`: dark
water, olive banks, leafy trees with a palm among them (`palms` may be a share). The sawgrass and the lily pads
are laid by the view on a grid of the whole town's (`reed`, `lily`; a clump every 6.5 m at Hög, none in a
`pool`), given the world's `inSea`. A swamp's station shows "Sumpbåt och kajak" and its shelf has those two.
The alligators are looked for three times a second (`updateGators`): one within 16 m that is not yet found gives
"🐊 En alligator! 3 av 143 i Everglades", a crocodile "🐊 En krokodil! De är sällsynta." Six people walk the
road at most. No train or flight is offered to a town with `only: 'road'`.

**The living animals, the walkers, the safari, a lighter town (2026-11-30).** `view\animals.js` draws the
flamingos and alligators within 300 m of the camera each frame from the simulation's own: five instanced meshes
for the whole town (a body standing, a body feeding, a leg, an alligator, its tail), up to 110 birds and 44
alligators. A walking bird's legs step and it bobs; a standing one tucks a leg; an alligator walking lifts its
body on its legs and sways, its tail swings, and it sinks as it swims. They are no longer in the tiles' props.
`worldT` has `withAnimals` round it. In a warm town `streetLife.setWarm(true)` gives some walkers
`lookOf(seed, { warm })`'s Little Havana look: the figure has two new parts, `straw` and `cigar`. A swamp's
station has a second row, "Kör en alligatorsafari" (`startSafari`): the airboat, a card with the count and the
clock, green rings (`gatorSpot`) on the alligators to show, paid at the end or when he goes ashore. Lighter: a
tile shows `6 × density` signs at most, at least three, the kinds a driver looks for first; a tile's parked cars
are two shapes; `dev.drawn()` and `dev.drawnBy()` say what a picture cost, by name.

**The beaches and the sea (2026-11-30, group 28).** `view\town\props.js` has four camps and three towers as
instanced shapes (`camp0..3`, `tower0..2`) and beach grass (`dune`, the reed's blades); a beach palm is a `palm`.
`view\town\ground.js surfMesh` makes the surf, one mesh a town, built once with the water: strips along the
water's edge with an alpha a vertex and `aSlide` (the way up the beach, and the band: 0 the wet sand, 1 the foam
that runs up and back, 2 and 2.5 two waves coming in); `materials.js surfMaterial` moves them by the clock and is
lit as the sand is. The ground's material gives light warm sand ripples and patches. `view\animals.js` draws the
bathers (three bodies, arms of their own, six skins by tint), the dolphins and the sharks, and calls `splash`
where a leaping dolphin breaks the water (`fx.spray`). `main.js`: the hire is `doorHandlers.buggy` (the rule,
then `testDrive('buggy', { from: 'beach', place })`; `endTestDrive` sets him back at the station); the camps,
towers and beach palms are solids; `state.worldB` stops a boat at a bather; the animals are stepped with
`afloat`; `updateSeaLife` says a word at the first dolphins and the first shark; `state.sandTold` at the first
sand under a road car. The street label reads "på stranden".

**Thickets and glitter (2026-11-30, group 29).** `state.thicket` goes to `createTownChunks` (`thicket`):
`addPropSpots` puts each square's tree into the tiles (`thicket`: two blunt shapes of leaves, 40 triangles;
`thicketRoots`: a trunk) and thins the sawgrass (a step of 8 m, a quarter of it under the trees);
`state.worldB` stops a boat at a tree. `view\things.js` keeps the standing things with money in them
(`moneyIn`) within 110 m and draws three stars each as one set of points (`glitter`), on for six tenths of a
turn and somewhere new each turn; `update` takes the game's time.

**Ten improvements (2026-11-30).** On the Seven Mile Bridge a hint says what it is and his record;
`updateBridgeRecord` keeps a run's best once he has slowed 9 km/h from it. A boat station by the sea has a
second row, "Kör ett bojlopp" (the safari's code with buoys: `startSafari(station, 'buoys')`, rings of kind
`buoy`). A boat takes coins as a car does. In a boat in the marsh a card counts the alligators found. The horn
reaches the animals; an alligator run into gives a word of advice. `view\animals.js` has a flying body and two
wings a bird. The walkers' cigars smoke (`streetLife.look(id)`). `sound.setPlace('sea' | 'marsh' | null)` picks
gulls or frogs for birds. `settings.afloatAt` remembers the station he set out from: a town loaded anew starts
him there once.

**The Keys (2026-11-30).** A fourth card on the start screen, "Key West". In Miami a green ring on Brickell
Avenue (the map's south-west corner; 🛣️ on the map, a green sign at the roadside) opens "Vägen till The Keys" with
one row, "Kör ner till The Keys": free, and he is on the Overseas Highway east of Key West, the bridge in front
of him (`startTown(id, { at: 'road:<from>' })` puts the car at the gate's `arrive`). The ring there reads "Kör upp
till Miami". By air (`far`): to another country, and to or from a town with no railway (Key West); he comes out
at the town's airport if it has one. In a town with an airport the flights are at the airport and the stations
keep the trains; elsewhere a station has them all, as before.

## The controls (`src\ui\controls.js`)

Robin, 2026-11-04: left and right parts of the screen to steer, gas and brake at the bottom; after his first drive
the same day, the pedals are **tapped** ("You cant gas and steer at the same time ... just tap the break or gas a
number of times"). Mine: the bottom band is 28% of the screen (at least 110 px), BRAKE on the left half and GAS on
the right. A tap on GAS steps the notch up (`NOTCHES` = 0, 15, 30, 50, 70, 90 km/h), a tap on BRAKE steps it down,
one below 0 backs up at 10 km/h, and a tap on GAS while backing up goes straight to 15 (mine, 2026-11-05: two taps
through the stop were slow out of a wall); BRAKE held 350 ms stops the car and clears the notch. **A hit nose first**
(the car's `blocked`, `sim.md`) takes the notch to 0, so the car does not ram on (each ram counted as a new hit),
and the pedal that gets it out flashes three times (BRAKE ahead, GAS behind); the first two times a line says so
("Stopp! Tryck BROMS en gång för att backa."). The rest of the screen is
steer left and steer right by halves: every steering finger counts for the half it is in now (pointer events on
`#game`, tracked on the window), so both thumbs steer while the car holds the notch; **how far from the middle**
the finger is sets how much (a quarter lock near the middle, full lock at 85% of the way to the edge; Robin,
2026-11-04, "make it feel nicer"). Keys (2026-11-30, Robin: "aswd ... shift gear with shift ... drifting with
spacebar"): W held is the gas up to the gear's speed (`KEY_GEARS`, Shift up, Q down, shown as `#gear`), S held
the brake and back, A and D steer, Space the drift; the arrows as WASD; a finger takes over (`keyDriving`). **The stick** ("Spak", the default since 2026-11-05; the pedals are a setting, "Kontroller"). Robin,
2026-11-05: "gas and steering when touching, bottom fourth screen controls, touching further up in that area
increases speed, touching left and right at the same time with the same finger steers (Kind of like a joystick)",
and "you cant actually feel it. So it needs to have some help", and "its too big area to steer. It needs to be
more practical. Also maybe you should be able to move it to left, middle or right in menu". One thumb on a pad in
the bottom band (28% high, as the pedals; 48% of the width, 170 to 240 px, mine), at the right (mine), the middle or
the left (the setting "Spakens plats"); a thumb starting outside the pad does nothing, one starting on it may slide
off and keeps steering; the speed is shown in the free side of the band. Its height picks a row, BACKA (-10), STOPP, 15, 30, 50, 70, 90 km/h from the bottom (`STICK_ROWS`), and the thumb
must go a third of a row past an edge to change row (`stickRow`), so a wobble keeps the speed; how far from the
middle of the pad it is steers (`stickSteer`: straight within 12% of the way to the pad's edge, gently at first,
full lock at 85%: about 84 px either way on a phone 412 px wide, where the whole screen took 175). The help, all
mine: the rows drawn with their numbers and the thumb's row lit, a ring under the thumb, dashed lines round the
straight-ahead middle, a 12 ms buzz (`navigator.vibrate`: Android; iPhones give none from a web page) and a soft
click (`tick`) at every new row. Let go and the car slows to a stop; two quick taps pull the handbrake. A hit nose
first latches the forward rows to STOPP until the thumb asks for STOPP or BACKA, and BACKA flashes ("Stopp! Dra
ner tummen till BACKA."); `controls.blocked(dir)` does this for both controls. The keys still drive by notches.
Anything marked `data-ui` is not a touch zone. `read()` gives `{ steer, cruise (m/s), stop }` once a frame
and lights the pressed zones; `onNotch` tells the HUD.

## The loop (`src\main.js`)

`requestAnimationFrame`; the simulation steps at a fixed 1/60 s with at most four steps a frame (a slow frame does
not speed the car up); the view updates once a frame: the car mesh, the chase camera, the sun's position, the HUD. The
frame log keeps the last 240 frames (`frames()` → fps, average ms, worst ms). Errors are kept in `window.dev.errors`.

## Flags (the query string)

`?town=<id>` skips the menu; `?mute=1` (no sound yet; every page the AI opens has it); `?lite=1` (no shadows, no
antialias, pixel ratio 1); `?fps=1` (the frame log in the HUD); `?drive=1` (no clock: `window.dev.step(n, input)`
steps n times and draws once; for the pane, lesson 41).

## `window.dev`

`car()`, `town()`, `world()`, `stats()` (buildings, roads, areas, barriers, trees, lamps, landmarks, triangles,
buildMs, grid cells), `frames()`, `errors`, `load(id)`, `menu()`, `pressed()` (the zones, the notch), `notch(n)`
(read or set the notch), `step(n, input)` (with no input the controls' own: the notch and the steering fingers),
`place(x, z, heading)` (the car put down at rest, for a test or a picture), `flags`, `CAR`. Step 5: `session`
(the rules' state), `act(action)`, `navigate(x, z, name)`, `navigateKind(kind)` (the nearest dealer, fuel …),
`nav()` (the target, the length, how far along, the turns), `map()` (opens the map), `autopilot(seconds, kmh)` (a
test driver that follows the GPS route and says where it got: arrived, metres left, hits, new routes).

Since 2026-11-30: `marinas()`, `afloat()`, `boats()` (the nearest station's shelf), `launch(model, i)` (a boat in
the water at the nearest or the i-th station), `ashore()`, and `shot(x, y, z, tx, ty, tz, reach)` (a picture from
anywhere: the camera there, looking there, the game standing still). On `?page=cars`: `carsPage.sheet(id)` (one
vehicle from six sides in one picture) and `carsPage.grid([[id, angle, near, up], …], cols)`.

## Quality, the logs (step 2 of the plan)

`src\view\quality.js`: three levels. **Hög**: shadows 2048, pixel ratio up to 2, antialias, draw distance 760 m, every
prop. **Mellan**: shadows 1024, pixel ratio 1.5, 560 m, 70% of the visual props. **Låg**: no shadows, pixel ratio 1,
no antialias, 400 m, 45%. The props the car collides with (trees, parked cars) are always all drawn. The level: a flag
(`?q=`, `?lite=1`) wins, then the setting, then what auto mode found last time (`settings.detected`), then Hög.
`scene.setQuality` applies pixel ratio, shadows, shadow size, fog (from 30% of the distance to the distance), the
camera's far plane and the sky's size live; antialias only at creation.

**Auto mode** (`createAutoQuality`; Robin, 2026-12-11: "Its laggy like crazy on pc") watches each picture's real time
for the whole drive. A watch is 90 pictures, or sooner by the clock: 2.5 seconds of at least eight. A median over
24 ms steps down one level, rebuilding the town's props at the new density; over 80 ms (about twelve pictures a
second and worse) it goes to Låg at once. From a town's load until the picture has once been fast enough, one slow
watch is enough and what is found is kept for next time: it is about the device. Later it takes two slow watches in a
row and the step is for this drive only: it is about the moment (a heavy part of the town, another program taking the
computer). The first picture after the page was away is not counted.

**Under Låg the picture itself is made smaller** (`SCALES`: 75, 55 and 40% of the screen's pixels a side;
`scene.setScale`; kept in `settings.detectedScale`), a step a watch, or straight to 40% for a very slow picture. The
first watch after a shrink judges it: one that made the picture no faster by 15% is taken back and there is no more
shrinking, because then the script is what is slow, not the drawing. Choosing "Auto" in the settings measures afresh
from Hög at full size (the way back up); a level chosen by hand is drawn at full size.

**What a browser can do to make any game slow** (`quality.js`; `slowReason` in `main.js`): draw without the graphics
card (`softwareGraphics`: the card's name says SwiftShader, Basic Render Driver or llvmpipe), or run the script with
its fast engine off, as Edge's "enhanced security" does for a site (`scriptSpeed`: a small loop against the same work
done by the browser itself, asked again twice when it reads slow, since a busy start can read slow once). Either puts
a yellow note on the start screen (`#slowNote`) that says what to switch on, and a line in the log.

Measured on Robin's computer, 2026-12-11 (`npm run frames`; a hidden Edge at 3440 by 1440, Norrköping):

| The browser | Before | Now |
| --- | --- | --- |
| as it should be | 4 ms of script a picture, sixty and more a second | the same |
| no graphics card (SwiftShader) | 1.4 pictures a second, at Hög for over a minute | 12 a second (Låg, 40%), in ten seconds, and the note |
| no graphics card (Windows' stand-in) | 6 a second | 41 a second (Låg, 40%), and the note |
| the fast script engine off | 43 a second, half-second stops at speed | the same, and the note |
| the processor 16 times slower, from after the start | 8 a second, never noticed | 16 a second (Låg; the shrink tried and taken back) |

The settings (`src\game\settings.js`): `localStorage` key `mrdriver.settings`, version 1 with a migration table;
defaults when missing or broken: quality, detected, detectedScale, volumes, steering, sensitivity, fuel and wear.

**Logg och prestanda** (`src\ui\logPanel.js`), from the start screen: the screen size, the quality, whether it was
chosen or automatic and the picture's size when under 100%, frames per second (average and worst of 240, the
pictures' real times), what the GPU drew last frame (calls, triangles), the graphics card by name ("UTAN GRAFIKKORT"
when it is a program standing in for one), the script's speed (the loop's ms against the browser's own, "snabbt" or
"LÅNGSAMT"), the town's tiles (shown of all), meshes, triangles, build time, and the last 20 errors and notes (a level
stepped down, the picture made smaller) with their time; "Kopiera" copies the text.

## The view (`src\view\`)

- `scene.js`: the renderer (pixel ratio capped at 2), the sky colour and fog from 220 to 760 m, a hemisphere light,
  the sun (a directional light with a 2048 shadow map over 260 m that follows the car), the camera (fov 68 upright,
  58 sideways).
- `townMesh.js`: the town as meshes (`art.md`).
- `carMesh.js`: the stand-in car (boxes), the front wheels steer, all wheels roll, the body shivers on a hit; it
  sits on the ground (`world.heightAt`) and tilts with it (the pitch from 1.6 m ahead and behind, the roll from
  0.9 m to each side).
- `chase.js`: the camera 9 m behind and 4.5 m up (11 and 6.5 upright), with speed 3.5 m further back and 1.6 m
  lower, looking 6 to 12 m ahead, eased at 4.5 a second (the look point at 7); the lens widens 10° at top speed and
  the camera leans up to 3.5° into a corner; never under the ground (at least 2.2 m over it). It takes the car's
  height from `world.heightAt(x, z, car.deck)`, so it follows the car under a bridge, not onto it.

## The build

Vite 8; `vite-plugin-pwa` makes the manifest and a service worker that caches the page, the script and the town
files, so an installed game plays with no network. `npm run build` → `dist\`; `npm run preview` serves it.

## The sky held at an hour

In the settings, "Tid på dygnet": Klockan, Dag (13:00), Kväll (20:30), Natt (23:30) (Robin, 2026-12-23: "I wanna show
what it looks like in the night. Can you add to the settings so i can jump to day/night?"). It holds what is seen
(the sky, the lamps, the windows, the headlights, the small clock's hour) until "Klockan" is chosen again; the
rules' clock (the days, the rent) runs on, and the hold is not saved: a fresh start follows the clock. The hours and
that it is not saved are mine. `SKY_HOURS` in `src/ui/menus.js`, `state.skyHold` in `main.js`.
