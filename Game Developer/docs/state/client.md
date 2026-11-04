# The screen (`index.html`, `src\main.js`, `src\ui\`, `src\view\`)

One page. `index.html` holds the 3D canvas, the four touch zones over it, the HUD and the map select screen, with
their styles. `src\main.js` boots: it loads the index, shows the menu, and on a pick loads the town, builds its world
and its meshes, and runs the loop.

## The screens

- **The map select screen** (`#menu`, `src\ui\menu.js`): the title, one card per town from `public\towns\index.json`
  (the name, the country, the km², the counts), a status line ("Loading Knivsta…", an error), the OpenStreetMap
  credit. A tap on a card starts the town. The menu button in the HUD pauses the game and shows it again.
- **Driving** (`#game`, `#hud`): the canvas, the touch zones (`#touch`), the menu button, the town's name, the street
  under the car (or "off the road"; read every 10 frames), the landmark within 45 m in pale yellow under it (the
  station, ICA …), the speed in km/h in the middle of the pedal band, the frame log when `?fps=1`.

## The controls (`src\ui\controls.js`)

Robin, 2026-11-04: left and right parts of the screen to steer, gas and brake at the bottom. Mine: the bottom band is
28% of the screen (at least 110 px), brake on the left half and gas on the right; the rest is steer left and steer
right by halves. Every active pointer counts for the zone it is in now (pointer events on `#game`, tracked on the
window, so several fingers work and a finger that slides changes zone). Keys: arrows or WASD, Space brakes. Anything
marked `data-ui` (the menu button, the cards) is not a touch zone. `read()` gives `{ steer, gas, brake }` once a frame
and lights the pressed zones.

## The loop (`src\main.js`)

`requestAnimationFrame`; the simulation steps at a fixed 1/60 s with at most four steps a frame (a slow frame does
not speed the car up); the view updates once a frame: the car mesh, the chase camera, the sun's position, the HUD. The
frame log keeps the last 240 frames (`frames()` → fps, average ms, worst ms). Errors are kept in `window.dev.errors`.

## Flags (the query string)

`?town=<id>` skips the menu; `?mute=1` (no sound yet; every page the AI opens has it); `?lite=1` (no shadows, no
antialias, pixel ratio 1); `?fps=1` (the frame log in the HUD); `?drive=1` (no clock: `window.dev.step(n, input)`
steps n times and draws once; for the pane, lesson 41).

## `window.dev`

`car()`, `town()`, `stats()` (buildings, roads, areas, trees, lamps, triangles, buildMs, grid cells), `frames()`,
`errors`, `load(id)`, `menu()`, `pressed()`, `step(n, { steer, gas, brake })`, `place(x, z, heading)` (the car put
down at rest, for a test or a picture), `flags`, `CAR`.

## The view (`src\view\`)

- `scene.js`: the renderer (pixel ratio capped at 2), the sky colour and fog from 220 to 760 m, a hemisphere light,
  the sun (a directional light with a 2048 shadow map over 260 m that follows the car), the camera (fov 68 upright,
  58 sideways).
- `townMesh.js`: the town as meshes (`art.md`).
- `carMesh.js`: the stand-in car (boxes), the front wheels steer, all wheels roll, the body shivers on a hit.
- `chase.js`: the camera 9 m behind and 4.5 m up (11 and 6.5 upright), 3 m further at top speed, looking 6 m ahead,
  eased at 4.5 a second (the look point at 7).

## The build

Vite 8; `vite-plugin-pwa` makes the manifest and a service worker that caches the page, the script and the town
files, so an installed game plays with no network. `npm run build` → `dist\`; `npm run preview` serves it.
