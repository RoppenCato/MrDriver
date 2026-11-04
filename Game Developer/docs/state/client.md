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

## The controls (`src\ui\controls.js`)

Robin, 2026-11-04: left and right parts of the screen to steer, gas and brake at the bottom; after his first drive
the same day, the pedals are **tapped** ("You cant gas and steer at the same time ... just tap the break or gas a
number of times"). Mine: the bottom band is 28% of the screen (at least 110 px), BRAKE on the left half and GAS on
the right. A tap on GAS steps the notch up (`NOTCHES` = 0, 15, 30, 50, 70, 90 km/h), a tap on BRAKE steps it down,
one below 0 backs up at 10 km/h; BRAKE held 350 ms stops the car and clears the notch. The rest of the screen is
steer left and steer right by halves: every steering finger counts for the half it is in now (pointer events on
`#game`, tracked on the window), so both thumbs steer while the car holds the notch; **how far from the middle**
the finger is sets how much (a quarter lock near the middle, full lock at 85% of the way to the edge; Robin,
2026-11-04, "make it feel nicer"). Keys: arrows or WASD the same way (a press is a tap; a key is full lock), Space
stops. Anything marked `data-ui` is not a touch zone. `read()` gives `{ steer, cruise (m/s), stop }` once a frame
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
`place(x, z, heading)` (the car put down at rest, for a test or a picture), `flags`, `CAR`.

## Quality, the logs (step 2 of the plan)

`src\view\quality.js`: three levels. **Hög**: shadows 2048, pixel ratio up to 2, antialias, draw distance 760 m, every
prop. **Mellan**: shadows 1024, pixel ratio 1.5, 560 m, 70% of the visual props. **Låg**: no shadows, pixel ratio 1,
no antialias, 400 m, 45%. The props the car collides with (trees, parked cars) are always all drawn. The level: a flag
(`?q=`, `?lite=1`) wins, then the setting, then what auto mode found last time (`settings.detected`), then Hög. Auto
mode (`createAutoQuality`) watches the median of 90 frames after a town loads and steps down one level when it is over
24 ms, rebuilding the town's props at the new density, and remembers the level. `scene.setQuality` applies pixel
ratio, shadows, shadow size, fog (from 30% of the distance to the distance), the camera's far plane and the sky's size
live; antialias only at creation.

The settings (`src\game\settings.js`): `localStorage` key `mrdriver.settings`, version 1 with a migration table;
defaults when missing or broken: quality, detected, volumes, steering, sensitivity, fuel and wear.

**Logg och prestanda** (`src\ui\logPanel.js`), from the start screen: the screen size, the quality and whether it was
chosen or automatic, frames per second (average and worst of 240), what the GPU drew last frame (calls, triangles),
the town's tiles (shown of all), meshes, triangles, build time, and the last 20 errors with their time; "Kopiera"
copies the text.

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
