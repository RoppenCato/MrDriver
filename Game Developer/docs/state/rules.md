# The rules (`src\rules\game.js`, `src\data\economy.js`, `src\game\session.js`)

Step 5 of the plan (`docs\plan-the-game.md`). The rules are one pure function: `apply(state, action, ctx)` →
`{ state, events }`. `ctx` carries `now` (ms) and `day` (the local day number); the rules never read the clock, the
screen or the storage. The state is copied (`structuredClone`) and never changed in place; a refused action gives
the same state back with a `refused` event and a reason in Swedish.

## The state (version 1)

`{ v, town, money, xp, level, cars[{ uid, model, look, perf, fuel, dirt, condition, km }], active, nextUid,
houses[{ id, town, name, price, x, z, heading }], home, day, daily[], boostUntil, stats{ km, jobs, hits, races{} },
tutorial }`. A new game: the white Up, 1 500 kr, level 1, Norrköping (Robin, 2026-11-04, assumptions 2 and 6 of the
plan: kronor, the start town).

## The actions

| action | what it does |
|---|---|
| `drove { m, fuelWear }` | fuel (by engine), dirt and km for the active car; `fuelLow` under 15%, `fuelEmpty` at 0 |
| `hit { strength, fuelWear }` | wear 9% × strength, never under 5% |
| `refuel`, `wash`, `snack`, `repair` | the petrol station and the garage; refuel fills what the money buys |
| `buyPart { kind, value }` | rim, spoiler, lower, tint, stripes, roofbox, plate, paint `{ color, finish }`, rimColor |
| `upgrade { part }` | engine, tyres, brakes, weight in levels 0..3, each opened by the driver's level (2, 6, 12) |
| `buyCar`, `tradeIn { model }`, `sellCar { uid }`, `selectCar { uid }` | the dealer and the garage; the garage has 2 places, 2 more a house |
| `jobDone { kind, km, stars, tip, hits, raceId, seconds }` | pay and xp by kind, length, level and stars; a race's best time |
| `buyHouse { house }`, `setHome { id }` | houses; the first bought is home (the start spot) |
| `newDay { day }` | three challenges for the day (the same for every player), the houses' rent for each day missed |
| `travel { town, free }` | the train to the other town, 120 kr; `free` when picked on the start screen |
| `hotel` | a night at the hotel, 450 kr (the screen sets the clock to seven) |

Fuel and wear are mild and can be turned off (`fuelWear: false`, the setting; Robin, 2026-11-04, assumption 3).

For the screens: `priceOf(state, what)` (fuel to full, a wash, a snack, a repair, the hotel, the train),
`partPrice(kind, value)` and `upgradePrice(state, part)`: the same sums the actions charge.

## The numbers (`src\data\economy.js`, mine until Robin has played them)

Start 1 500 kr. The first upgrade in about ten minutes of jobs (assumption 2). A first home (a flat in Norrköping,
a small house in Knivsta) is 60 000 to 170 000 kr: a few hours of jobs; its rent is 0.4% of its price a day. Levels: `400 × (l − 1)^1.6` xp, up to
25. Prices and pay are in the file, one table each; balancing is editing them.

## The save (`src\game\session.js`)

`createSession()` reads `localStorage['mrdriver.save']` (or starts new; `?fresh=1` starts new without touching the
save). Every action goes through `session.act`, which tells every listener (`on`) the events. The save is written
at once after money changes hands, else at most every 4 s, and on leaving the page. `readSave` checks the version and
runs the migrations (none yet); a broken or unknown save gives a new game, never a crash. `exportCode` /
`importCode`: the backup code `MRD1:` + base64, for moving the game to another phone.

## In the loop (`src\main.js`)

The distance driven goes to the rules once a second (`drove`); a jump of the car's crash meter is a `hit`. Once a
second the car's state goes into its physics: under 50% condition the top speed drops (to 60% at nothing), an empty
tank crawls at 20 km/h with 40% pull, a snack gives 20% more pull and 5% more top speed for a minute. The car's dirt
and wear show on its paint. The player starts at home when home is in the town.

## "På gatan" (the branch `gatan`, save version 2)

The save gained `crime` ({ stolen, sold, kept, busted, escaped }), `orders` (the scrapyard's three, { id, model }) and
`orderSeq`; a version 1 save is migrated (it gets the first three orders and empty counts). Actions: `stole`
(counted), `sellStolen` { model, condition } (pays `stolenValue`: 2.5% of the shop price on the list, 0.8% off it, by
condition; a filled order is replaced by the next, never a model already on the list), `keepStolen` { model,
condition, paint } (new plates: `keepPrice`, 30%; needs a place in the garage; the car becomes the active one),
`busted` (the fine: `bustFine`, a tenth, 300 to 5 000 kr, never more than he has), `escaped` { stars } (40 xp a
star), `respray` { own, paint } (800 kr; his own car keeps the colour), `fetchCar` (200 kr). The numbers are in
`src\data\economy.js` (`CRIME`). How the game uses them: `street.md`.

## The aliens (save version 3)

The save gained `fight` ({ down, byCar, waves, sorry, fainted }) and `invasion` (a wave for each map: { [map]:
{ wave, down } }); a version 2 save is migrated (empty counts, every map at wave 1). `invasionOf(state, map)` gives
{ wave, down, size, left }. Actions: `alienDown` { kind, town, byCar } (the kind's bounty and xp; the map's wave one
nearer its end; the last of a wave pays 1 500 kr times the wave and starts the next: events `alienDown`,
`waveCleared`), `sorry` (a real person hit: 100 kr, never more than he has), `fainted` (the ambulance: a tenth, 200
to 3 000 kr, never more than he has). The numbers are in `src\data\aliens.js`. A new game names no map: `town` is
null until the game puts in the map the index marks as the start.

## The tasks that pay and the bull bar (save version 4)

The save gained `goals` (three: { id, kind, n, reward, text, done }) and `goalSeq`; every car's `perf` gained
`bumper` (0 to 3). A version 3 save is migrated. The tasks' kinds are in `src\data\goals.js`; the rules count them
where the thing happens: `alienDown` (any alien; `surprise: true` when he struck it first while it hid; `byCar`;
its kind), `sellStolen` (and a car on the list), `jobDone`. One done pays its reward and 150 experience (events
`earned`, `goalDone` { text, reward }) and the next of the list takes its place, never a kind already running, the
Löpare and Bjässe tasks only from the map's second wave. `upgrade` { part: 'bumper' } is a part like the others
(`PERF_PRICES.bumper`); what it does is `BUMPER` in `src\data\aliens.js`, used by `game\street.js`.
