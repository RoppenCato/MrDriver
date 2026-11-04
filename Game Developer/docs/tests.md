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
3. **The bots**: none yet. When chapter 2 gives the car somewhere to go, a bot drives the towns with many seeds and
   prints where it gets stuck.
4. **The pane at the judging size** (412 by 915, upright, `docs\platform.md`), shown, with `?mute=1`: a screenshot,
   the console read for errors, `window.dev.step(n, input)` on a `?drive=1` page for what Node cannot see.
5. **Robin's device**: the link, what to tap, `?fps=1` for the frame log. His numbered playtest notes are the real
   test (`playtests.md`); each goes into a fix, a test, or the idea bank.

## What exists

| Test or check | Command | Covers |
| --- | --- | --- |
| `test\car.test.js` | `npm test` | top speed, 0 to 50 km/h, brake and reverse, coasting to a stop, steering both ways, tighter at low speed, slower off the road, a parking lot counts as road, a wall stops the car, pushed out of a building, the town's edge, no NaN |
| `test\cruise.test.js` | `npm test` | a notch reached and held within a km/h, a notch down eases off (not a stop), the brake held stops and the reverse notch backs up, 90 cannot be held on the grass; heights read between the grid points, a car rolls down a hill and climbs slower than it descends |
| `test\walls.test.js` | `npm test` | the car crosses the rails on the street and is stopped by them off it, a fence stops it, the water keeps it out (and pushes it ashore from the middle), the trees push it out |
| `test\terrain.test.js` | `npm test` | a height block round-trips through base64, reads on the cell triangles, the relief's scale, the edge beyond the grid, flat without a block, refuses a wrong size |
| `test\parked.test.js` | `npm test` | parked cars along residential streets on the right edge and never near the spawn, the same on every device, they stop the car while the lane stays free; street trees off the road |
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

## Before a chapter closes

Every item of the plan Checked by Robin; the frame log on the weakest device; the alpha link opened cold on a device
that never saw the game.
