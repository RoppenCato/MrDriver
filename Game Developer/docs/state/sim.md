# The simulation (`src\sim\`)

Pure: no Three.js, no screen, no clock, no `Math.random` (`test\purity.test.js` refuses them). The view draws the car
it is given. All numbers are mine (2026-11-04) until Robin has felt them; the felt ones are in `..\lessons.md`.

## The car (`car.js`)

`newCar(spawn)` → `{ x, z, heading, speed, steer, onRoad, crash, odometer }`. Metres; heading 0 is north (-z) and grows
clockwise seen from above, like a compass bearing; forward is `(sin heading, -cos heading)`.

`stepCar(car, input, dt, world, P = CAR)` → the next car. The input is `{ steer: -1..1, gas: 0..1, brake: 0..1 }`
(`normalizeInput` clamps it). One step:

1. The wheel moves toward the input at `steerRate` (full lock in 1/6 s), so a tap steers a little.
2. Gas adds `accel` (8 m/s²); the brake takes `brake` (14 m/s²) while rolling forward, then backs up at
   `reverseAccel` (4) to `maxReverse` (7 m/s). Gas while reversing brakes first.
3. Drag takes 18% of the speed a second; coasting takes `rolling` (1.4 m/s²) more; off the road `offRoadDrag` (3.5)
   more and the top speed is `offRoadFactor` (45%) of `maxSpeed` (27 m/s), eased into over a second or so.
4. A bicycle model turns the car: the wheels' angle is `steer × lerp(steerMax 31°, steerMin 9°, speed / maxSpeed)`;
   yaw rate = speed / wheelbase (2.6 m) × tan(angle).
5. The car moves; then `world.collide` pushes it out of any wall or the town's edge. The speed into the wall is
   turned round by `bounce` (25%); the speed along it is kept at `slide` (90%); `crash` is set from the speed into the
   wall (0..1, 12 m/s is 1) and fades at 2 a second (the view and the sound read it).

## The world (`world.js`)

`buildWorld(town)` → `{ bounds, roadAt, onRoad, collide, counts }`, from a town file (`towns.md`). Everything goes
into grids of 24 m cells:

- **Roads**: every drivable road's segments with half their width + 0.6 m. `roadAt(x, z)` gives the road under the
  point (the nearest when two overlap), `onRoad` is that or a parking lot or a plaza (`lots`).
- **Walls**: every building ring's edges with an outward normal, from the ring's turning direction (a hole's walls
  face into the hole). **Blocks**: every building with its ring, for the deep-inside case.
- `collide(x, z, r)`: if the point is inside a building, out through its nearest wall first; then up to three passes
  pushing out of every wall within `r`; then the town's edge (`bounds`, a square of 2 × radius). Returns
  `{ x, z, hit, nx, nz }` with the push's direction as the hit's normal.

## Geometry (`geom.js`) and randomness (`rand.js`)

`distPointSeg`, `pointInRing` (even-odd), `signedArea` (shoelace), `bbox`, `dedupe`, `ribbon(line, width)` (the two
edges of a road with mitres, clamped at a hairpin), `lineLength`. `mulberry32(seed)` for a seeded stream, `hash` and
`unit(key)` for a number that depends only on a key (a building's colour, a tree's place).

## Tests

`test\car.test.js`, `test\geom.test.js`, `test\purity.test.js` (`..\tests.md`).
