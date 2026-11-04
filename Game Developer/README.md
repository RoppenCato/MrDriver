# MrDriver, the game folder

Free driving around real towns: the streets, the buildings, the parks of a town from OpenStreetMap, drawn low-poly
in 3D with Three.js, for a phone's browser. Arthur, GD keeps this folder; the platform is `docs\platform.md`.

## Commands (run here, in `Game Developer\`)

| Command | What |
| --- | --- |
| `npm install` | once |
| `npm run dev` | the dev server: `http://localhost:5174/` and the LAN address it prints, for a phone |
| `npm test` | the tests (the car, the geometry, the town processing, every town file, purity); they print numbers |
| `npm run build` | the installable build into `dist\` |
| `npm run preview` | serves `dist\` at `http://localhost:4174/` |
| `npm run town knivsta` | fetches one town from OpenStreetMap into `public\towns\knivsta.json` and updates the index |
| `npm run towns` | every town in `tools\towns.config.mjs` |
| `npm run icons` | the stand-in PWA icons |

## Links and flags

`http://localhost:5174/?mute=1` is the map select screen. `?town=knivsta` goes straight to a town. `?lite=1` turns the
shadows off, `?fps=1` shows the frame log, `?drive=1` stops the clock for a scripted test (`window.dev.step`).

## Adding a town

1. Add a line to `tools\towns.config.mjs`: an id (letters, digits, dashes), the name shown, the country, the centre
   (latitude, longitude) and the radius in metres (700 gives 1.4 km by 1.4 km, about 2 km²).
2. `npm run town <id>`. It asks the Overpass API, keeps the raw answer in `tools\cache\` (not in git), writes
   `public\towns\<id>.json` and rewrites `public\towns\index.json`. Overpass is a shared free server and is sometimes
   busy; the script waits and tries again, up to about a quarter of an hour.
3. `npm test` checks the new town is whole and playable; the map select screen lists it on the next load.

## Where things live

```
index.html            the page: the 3D view, the four touch zones, the HUD, the map select screen
src\main.js           the boot: the menu, loading a town, the 60 Hz loop, window.dev
src\towns.js          loads the index and a town file
src\sim\              pure: car.js (the arcade physics, the cruise notches), world.js (roads, walls, trees, heights as grids), terrain.js, trees.js, geom.js, rand.js
src\view\             Three.js: scene.js (lights, fog, shadows), townMesh.js (the town as meshes), carMesh.js, chase.js
src\ui\               controls.js (touch zones and keys), hud.js, menu.js
tools\towns.config.mjs  the towns; tools\fetch-town.mjs the fetch; tools\osm.mjs the processing (pure, tested); tools\terrain.mjs the heights
public\towns\         the town files and the index; public\pwa-*.png the icons
test\                 Vitest: car, geom, osm, towns, purity
docs\                 the plan, the state of each system, the demands, the lessons, the playtest book
```

Map data © OpenStreetMap contributors, ODbL. The ground's heights come from the Terrain Tiles dataset on AWS Open Data
(Mapzen's terrarium tiles; `tools\terrain.mjs`), fetched with the town and cached in `tools\cache\tiles\`. The game
shows both credits on the map select screen.
