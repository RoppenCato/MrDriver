# The street: on foot, cars taken, the police ("På gatan", the branch `gatan`)

How it stands now (2026-11-20). Robin, 2026-11-20: "the playstyle should be more like gta. Walking around with a
character, stealing cars etc." and "look at my new Drok game for some handling ideas to control character". What is
his is quoted; the rest is mine until he has played it. The plan and what was left out: `..\plan-gatan.md`.

## The pieces

| File | What it is |
| --- | --- |
| `src\sim\walker.js` | the player on foot, a pure step: `stepWalker(w, { mx, mz }, dt, world)` |
| `src\sim\wanted.js` | the stars: `addCrime`, `stepWanted(w, dt, { near, sight, speed, onFoot })` → `escaped`, `busted` |
| `src\sim\police.js` | the police cars on the road graph: `createPolice(graph)`, `step`, `pushOut`, `nearest`, `sees` |
| `src\sim\standing.js` | the cars the player left where he got out |
| `src\game\street.js` | the controller: on foot or in a car, the car within reach, opening a car, the places' rows |
| `src\view\walker.js` | the figure (boxes; a stand-in) |
| `src\rules\game.js` | save version 2: `crime`, `orders`; `stole`, `sellStolen`, `keepStolen`, `busted`, `escaped`, `respray`, `fetchCar` |

## On foot

- **The handling is Drok's**: no run-up and a dead stop when the thumb lifts; the push's size is the pace: nothing
  under 12% of the stick, a walk to 2.3 m/s up to 70%, then a run that is 6.2 m/s just before the edge. He turns to
  face the way he goes (16 rad/s). He bumps with a circle of 0.35 m: walls, trees, parked cars, the traffic, police
  cars, cars left standing and his own car stop him; water does; a bridge carries him when he walks onto it along it.
- **The stick** (`footPush` in `src\ui\controls.js`): it appears where the thumb comes down, anywhere under the top
  120 px; reach 58 px, dead middle 8 px; past the reach it comes along with the thumb. Up on the screen is away from
  the camera. Keys: arrows or WASD; E, F or Enter is the action button.
- **The camera** is 7.2 m behind and 4.3 m up (upright), on its own bearing, which swings round behind him at
  1.1 rad/s as he goes (1.7 spun him on a sideways push); it does not swing when he comes straight at it.
- **The screen on foot**: no speed, no pad, no Jobb, no horn. The action button is big, low on the right.

## Cars

- **He starts on foot beside his own car** (the left door), at his home or the town's start.
- **The action button** acts on the car within 1.5 m of its body: his own or one he left ("Din bil", "Kliv in"), at
  once; a car that is not his ("Ta bilen") takes 1.5 s parked and 0.8 s in traffic, the button's rim filling; he
  must stay by it. In a car it is "Kliv ur", small, under the horn: only under 9 km/h, and not on a test drive, a
  car delivery or a race's countdown.
- **A parked car** leaves the street (its instance is shrunk to nothing, `hideParked`; its circles stop nothing,
  `world.takeParked`) and becomes the car he drives, in its own colour. The alarm goes off 45% of the time: a star.
- **A car in traffic** must be slower than 1.6 m/s: the traffic stops for him in its lane (25 m look). Its driver
  runs off; always a star. The car comes back into the traffic as another one a few streets away.
- **The car he leaves** stands where it is (`standing`, five at most; his own is never dropped). The traffic waits
  behind one in its lane for 4 s, then eases through it for 7 s (it has no way round).
- **What he drives** is `ride`: `{ kind: 'own' }` (the rules' active car: fuel, wear, parts) or `{ kind: 'stolen',
  model, paint, condition }` (no fuel, no wear on his own car; knocks take from `condition`, and so from its price).

## The police

- **Stars** (three at most): an alarm, a car taken with its driver in it, a police car rammed.
- **Cars**: one a star, the white Volvo estate with two blue lamps, from 110 to 180 m away, along the road graph
  with a new route every 0.9 s at 59, 74 and 90 km/h; from 28 m (and in sight) straight at the player, stopping 5.4 m
  off. They are pushed out of houses as the player's car is; a car that gets nowhere for 4 s is replaced.
- **Sight**: a police car sees the player when no house stands between them, or within 20 m whatever stands there.
- **Getting away**: once they have found him (a car in sight within 85 m), 12, 16 or 20 s with none in sight within
  85 m and the stars go (they blink meanwhile; the bar under them fills). If they never find him, they give up after
  50 s. A respray at Verkstan (800 kr) clears them at once, but not with a police car within 40 m.
- **Caught**: a police car within 7 m of a car going under 8 km/h, or within 9 m of him on foot, for 2.4 s (the bar
  turns red). The fine is a tenth of his money, 300 to 5 000 kr; a car that is not his is gone; he is back at his
  start on foot beside his own car.

## The money

- **Skroten** (a made-up place in both towns, kind `scrap`): three orders at a time. A car on the list pays 2.5% of
  its shop price (1 500 kr at least); any other 0.8% (500 kr at least); both by its condition (40% of the price for
  a wreck). A filled order is replaced by the next. A Volvo XC90: 13 000 kr on the list, 4 150 kr off it.
- **New plates** there make the car his own: 30% of its shop price (6 000 kr at least), a place in the garage needed.
- **His own car brought to him**: 200 kr, at Skroten, Verkstan, the station or his house.
- Shops and jobs: on foot a place offers only what a walker can use (a snack, the hotel, the houses, the train); in
  a car that is not his, no fuel, wash, repair, garage or dealer. Jobs are taken in a car, any car.

## Not there yet

See `..\plan-gatan.md`, "Left out". The figure, the police car, the siren and the alarm are stand-ins.
