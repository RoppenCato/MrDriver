# How each system stands

`CLAUDE.md` keeps the direction, Robin's decisions and the rules of working. How each system is built now lives here,
one file per system, so no session has to read everything to change one thing. A file is created the day its system
first exists.

| File | What it covers |
| --- | --- |
| `sim.md` | the simulation: the car's physics and its numbers, the world the car feels (roads, walls, lots, the edge), the input; its tests |
| `towns.md` | the town files: their form, how they are made from OpenStreetMap, the config, the index, the budgets |
| `client.md` | the screen: the page, the map select screen, the controls, the HUD, the loop, the flags, `window.dev`, the frame log, the build |
| `art.md` | what art is in the game, where it lives, how it is drawn (the palette, the meshes, the car), the budgets |
| `sound.md` | (when there is sound) what music and sounds are in the game, where they live, when they play, the budgets |
| `pages.md` | every page and flag the browser pane can open, with its URL and what it is for |

The rules (the skill `system-state`):

1. Read the file for the system before changing it (search it for the function or name first), and `CLAUDE.md` for
   what else the change touches.
2. After the change, write what is now true there, in the same voice: what it does, its numbers, whose decision
   (Robin's with the date, or "mine"). Remove what describes something gone; no dated paragraphs appended.
3. A change to how systems connect goes in the map in `CLAUDE.md`. A change to the direction, Robin's decisions or the
   rules of working goes in `CLAUDE.md` or the brief.

## What touches what

```
tools\towns.config.mjs ─► tools\fetch-town.mjs ─► tools\osm.mjs ─► public\towns\<id>.json + index.json
                                                                          │
src\main.js ◄── src\towns.js (loads them) ◄──────────────────────────────┘
   ├── src\sim\world.js (grids: roads, walls, lots)  ◄── src\sim\car.js (stepCar reads onRoad, collide)
   ├── src\view\townMesh.js (meshes) · carMesh.js · chase.js · scene.js
   └── src\ui\controls.js (input) · hud.js · menu.js
```
