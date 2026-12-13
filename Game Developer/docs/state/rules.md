# The rules (`src\rules\game.js`, `src\data\economy.js`, `src\game\session.js`)

Step 5 of the plan (`docs\plan-the-game.md`). The rules are one pure function: `apply(state, action, ctx)` →
`{ state, events }`. `ctx` carries `now` (ms) and `day` (the local day number); the rules never read the clock, the
screen or the storage. The state is copied (`structuredClone`) and never changed in place; a refused action gives
the same state back with a `refused` event and a reason in Swedish.

## Version 2 (2026-11-20, Robin's second list)

The state gained `clock { hours }` (game hours since the start; `gameDay`, `gameHour`), `rental { on, paidTo, debt }`,
`parts [{ k, v }]` (rims, spoilers, roof boxes on no car), `buff { kind, by, meal, until }` and `blocket { day, gone,
counter, sellGone, sellCounter }`; a look gained `decal`. A save of version 1 is migrated. New actions: `tick`
(hours driven), `sleep { until: 6 | 12 | 18 | 24, rented }`, `payRent`, `endRental`, `meal { id }`, `blocketBuy
{ id, bid }`, `blocketSell { uid, ask | accept }`, `fitPart { kind, value }`; `jobDone` takes `mode` for a race
('clock', 'duel', 'pack') and pays a debt of rent first. The day's ads and a buyer's most are pure functions of the
game day (`src\data\blocket.js`). The numbers now: a job of 2 km pays about 1 800 kr at level 1 and 13.5% more a
level; levels `300 × (l − 1)^1.4`; the cars 5 000 to 280 000 kr; the rent 1 500 kr a week; a meal 90 to 140 kr for
ten minutes. `test\life.test.js` holds them to Robin's "2-3 missions ... 10-15 missions".

## Version 5 (2026-11-21, the achievements)

The state gained `ach []` (the achievements done), `unlocked []` (the vehicles they opened at the dealer) and
`found []` (the hidden vehicles found); the stats `raceWins` and `knocked`. The goals are data
(`src\data\achievements.js`: `ACHIEVEMENTS`, each `{ id, group, goal, of(state), money | unlock }`; `HIDDEN`, the
three vehicles to find). `apply` runs the action (`applyAction`) and then hands out every achievement that is due:
money at once, or the vehicle's id into `unlocked`, with an event `achievement { id, unlock, money }`. A refused
action hands nothing out. A vehicle with `unlock: true` in the catalog is refused by `buyCar` until its id is in
`unlocked`, and Blocket never offers it. New actions: `found { id }` (a hidden vehicle, once), `knocked { n }`
(things of the street knocked over). A race won is a `jobDone` of kind 'race' with three stars. A save of version
4 is migrated; what the player had done before is handed out at his first action. Where the hidden vehicles stand
is `hiddenOf` in `src\sim\sights.js` (pure, the same for every player). `test\achievements.test.js`.

## Version 6 (2026-11-21, the car meets and deeper tuning)

The state gained `meet { day }` (the last evening he showed a car) and the stats `meets`, `meetWins`. A look
gained `exhaust` ('stock' | 'sport' | 'race'), `kit` ('none' | 'street' | 'wide') and `neon` (null or a colour of
`NEONS`), bought with `buyPart` like any part (`PART_PRICES`). New action `meet { town }`: between 18 and 24 by the
game's clock, a car only, once a game day; `showScore(car)` against `meetRivals(town, day)` gives the place and the
prize (`data\meets.js`, pure). `physicsOf(model, perf, base, look)` takes the look: `lookHandling(look)`.

## The state (version 1)

`{ v, town, money, xp, level, cars[{ uid, model, look, perf, fuel, dirt, condition, km }], active, nextUid,
houses[{ id, town, name, price, x, z, heading }], home, day, daily[], boostUntil, stats{ km, jobs, hits, races{} },
tutorial }`. A new game: the white Passat (Robin, 2026-12-13; the Up before it; a game saved before version 8 gets a Passat
beside its cars and sits in it), 1 500 kr, level 1, Norrköping (Robin, 2026-11-04, assumptions 2 and 6 of the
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

## Boats and far towns (2026-11-30)

`rentBoat { model }`: a boat's hire for one trip is paid (`rented`); nothing else changes. `buyCar` with a boat
makes it his (no garage place needed) but never the vehicle on the road; `selectCar` refuses a boat ("En båt
sjösätter du vid en båtstation"); his last car for the road cannot be sold, though boats are left (`landCars`).
`gator { id, croc, total }` (2026-11-30): an alligator found, `id` "<town>:<its number>", each once: 150 kr and
40 xp, a crocodile 600 kr, all of a town (`total`) 6 000 kr more (`GATOR_REWARD`); events `gatorFound { found,
total, croc }`, `gatorsAll`. The save is version 7: `gators: []`, with its migration. Two achievements count
them (`gators10`, `gators40`).
`rentRide { model }` (2026-11-30): a vehicle hired on land for a while, today a beach buggy: 150 kr
(`RIDE_RENT`), five minutes (`RIDE_RENT_SECONDS`), event `rented`; refused for what is not in the list or for
too little money. Nothing else changes: the client lends the vehicle as a test drive.
`bridgeTop { kmh }` (2026-11-30): his fastest over the Seven Mile Bridge, kept in `stats.bridgeTop` when it beats
the last (event `bridgeRecord { kmh, before }`); two achievements read it. `safari` with `buoys: true` is a buoy
race: 100 kr and 25 xp a buoy, 350 kr more for all (`BUOY_PAY`).
`safari { seen, total }` (2026-11-30): an alligator safari done: 120 kr and 30 xp for each alligator shown, 400 kr
more for all of them, and one more job in the count (`SAFARI_PAY`); event `safariPaid`. None shown pays nothing.
`travel { town, far }`: `far` (another country, by air) costs five times the train's ticket;
`travel { town, road: true }` (he drives there himself, Miami to the Keys) costs nothing. The game itself
keeps what is out on the water (`state.afloat` in `main.js`): a boat is not saved; a reload puts him back on
land in his car.
