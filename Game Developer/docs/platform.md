# A low-poly 3D game on a phone, in the browser, installable (Arthur, GD, 2026-11-04)

MrDriver's platform: Chrome on Android first, a Progressive Web App built with Vite, Three.js for the drawing, the
simulation (the car, the town as the car feels it) in plain JavaScript tested in Node. No starter in the template fitted
(both are 2D), so this is written from the phone PWA platform doc with the drawing swapped; it goes back into the
template as `platforms\phone-3d.md` for the next 3D game.

## When this platform fits

A game seen from a camera in a 3D world, on a phone: driving, flying, exploring. Short sessions, two thumbs, play
anywhere, friends by a link. Not for a game that needs a keyboard or a mouse to aim.

## The stack

| Piece | Choice | Why |
| --- | --- | --- |
| Drawing | Three.js 0.187: WebGL, flat-shaded meshes with vertex colours, instanced trees, one shadow map | Low-poly means few materials and no textures: a town is five draw calls |
| Language | Plain JavaScript modules (ES2022), JSDoc where it helps | Fast to write; Vite's build parses everything; Vitest tests the simulation |
| Build | Vite with `vite-plugin-pwa` | A dev server a phone on the LAN can open; an installable build with a manifest and a service worker that caches the towns too |
| Simulation | `src\sim\`: `stepCar(car, input, dt, world) → car` | Pure; tested headless; the screen draws the car it is given |
| Town data | `public\towns\<id>.json` made by `npm run town <id>` from OpenStreetMap (Overpass) | One compact file per town, bundled with the game; the form in `docs\state\towns.md` |
| Save | None yet; settings will be `localStorage` under one key with a version | Free driving has nothing to save in chapter 1 |
| Hosting | Cloudflare Pages, free, static (Robin's login on the PC; the Game Developer runs the deploy since 2026-11-10) | `npm run build && npx wrangler@4 pages deploy dist --project-name mrdriver --branch main --commit-dirty=true` |

## How it is run

- `npm run dev` in `Game Developer\`: Vite at `http://localhost:5174/`, and on the LAN for a phone (find the address
  with `ipconfig`; Vite prints it too). In the browser pane through the root `.claude\launch.json` (entry `game`).
  The app stops that server when the chat rests: ask the link again before giving it to Robin (lesson 47).
- Query flags: `?town=knivsta` skips the menu; `?mute=1` keeps the sound off (every page the AI opens); `?lite=1`
  turns the shadows and antialias off; `?fps=1` shows the frame log; `?drive=1` stops the clock so a test steps the
  game with `window.dev.step(n, { steer, gas, brake })` (lesson 41: never held keys over real time).
- `npm run build` into `dist\`; `npm run preview` serves the built app at `http://localhost:4174/`, the one that installs.
- `window.dev` gives the pane the car, the town, the stats (buildings, triangles, build time), the frame log, the
  errors, and `load(id)`.

## How it is tested

1. `npm test`: Vitest over `test\`: the car (speeds, turning, walls, off the road, no NaN), the geometry, the
   OpenStreetMap processing on a fixture, every town file (whole, playable, under its size), and the purity test that
   keeps `src\sim` away from Three.js, the screen, the clock and `Math.random`. The tests print the numbers.
2. The build: `npm run build` parses everything and warns on a chunk over 900 kB.
3. The browser pane at 412 by 915 (the mobile preset, then the custom size): shown, a screenshot, the console read,
   `window.dev.step` to drive. A tool call into the page stays under about 45 seconds.
4. Robin's phone: the LAN link while he is home, the public site otherwise; `?fps=1` shows the frame log on his screen.

## How Robin plays, and his size

A phone held upright or sideways; both work. 412 by 915 design pixels upright (his phone's CSS size). Touch the left
or right part of the screen to steer, the bottom band (28% of the screen, at least 110 px) for brake (left) and gas
(right); several fingers at once. On a computer: arrows or WASD. Nothing smaller than a thumb. He installs from
Chrome's prompt; after a deploy the service worker can serve the old build for a load or two: close and reopen.

## How it is published

Cloudflare Pages: `https://mrdriver.pages.dev`, live since 2026-11-10 (Robin made the project `mrdriver` that day).
The Game Developer runs the deploy (Robin, 2026-11-10: "Can you these types of commands moving forward?"): the tests,
`npm run build`, then the command above with the full path to `dist` (it then runs from any folder and any Windows
shell: `npx wrangler@4 pages deploy "C:/dev/MrDriver/Game Developer/dist" --project-name mrdriver --branch main
--commit-dirty=true`). The PC is logged in to Cloudflare; nobody types a login. Then the live `index-*.js` name is
checked against `dist\index.html` and the live site is tried in the pane (a sheet's slide-in does not run in a hidden
pane: finish the animations before judging a layout there). If the app's safety check blocks the command, Robin gets
the one line to run. A new site, or anything else on his accounts, is still his to make. A phone keeps the old build
for a load or two after a deploy: close the game and open it again.

## What it costs on a phone

Three.js is about 650 kB of script (170 kB gzipped). A town file is 300 kB to 1.5 MB of JSON (60 to 250 kB gzipped),
loaded when picked. The first load (the page, the script, the index) should stay under 1 MB; a town under 1.5 MB on
disk. 60 fps on Robin's phone and 30 on a weak one: everything of a kind in one mesh, no textures, one 2048 shadow map
that follows the car (`?lite=1` turns it off), fog from 220 m, the pixel ratio capped at 2 (1 in lite). Memory: a town
of 3000 buildings is about 400 000 triangles; well under what a phone holds.

## Questions this platform adds to the questionnaire

Upright, sideways or both; which phone is the weakest it must run on (decides the shadow map and the pixel ratio);
whether the game should install from the first build; whether a town may be fetched live on the phone later (no:
Robin, 2026-11-04, the data file is bundled).
