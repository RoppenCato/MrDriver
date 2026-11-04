# Chapter 1: the plan

The checklist of chapter 1 (`chapters.md`), in the order it is built. Each item: who does it (GD, AD, SD), what it needs
from the studios, its sub-items, **Built** when it works with its tests, **Checked** when Robin has tried it on his
device and said so (with the date). A change to a checked item re-opens it. "What's next" reads this list top down.

Legend: `[ ]` open, `[x]` done. Who: GD, AD, SD. A stand-in holds a place until a drop lands, so nothing here waits.

## The list

1. `[x] Built` `[ ] Checked` · GD · **The shell runs on Robin's device** (the page, the name, the link)
   - `[x]` Vite, Three.js, the tests and the build green (2026-11-04)
   - `[ ]` the link opened on Robin's phone; the frame log read once (`?fps=1`)
   - needs: nothing

2. `[x] Built` `[ ] Checked` · GD · **The towns as data** (Robin: OpenStreetMap through Overpass, a compact file each)
   - `[x]` `tools\fetch-town.mjs` and `tools\osm.mjs`: roads, rails, buildings with heights, parks and water, the spawn
   - `[x]` Knivsta and Norrköping fetched; the index; a town is one line and one command
   - `[x]` the towns test: whole, playable, under the size
   - needs: nothing

3. `[x] Built` `[ ] Checked` · GD · **The town on the screen** (Robin: low-poly 3D, buildings as blocks from their footprints)
   - `[x]` the ground, the areas, the roads as ribbons, the buildings as blocks, the trees, one mesh per kind
   - `[x]` the sun with a shadow map that follows the car, fog, the sky dome
   - `[x]` a first graphics pass (Robin, 2026-11-04, "nicer graphics"): hipped roofs, pavements, lane dashes, lamps
   - `[x]` the landmarks with signs (Robin, 2026-11-04: the station, ICA, Willys …) and the name in the HUD
   - `[ ]` bridges raised over water and rails (today every road is flat; see the idea bank)
   - needs: AD wave 1 (the look); the palette in code until then

4. `[x] Built` `[ ] Checked` · GD · **The car** (Robin: arcade physics, free driving)
   - `[x]` `src\sim\car.js`: gas, brake, reverse, coasting, steering that tightens at low speed, the top speed
   - `[x]` `src\sim\world.js`: walls that stop the car, slower off the road, the edge of the town
   - `[x]` the car as boxes, wheels that spin and steer; the chase camera
   - `[ ]` the felt numbers judged by Robin (`lessons.md`)
   - needs: AD wave 1 (the car); SD wave 1 (the engine, the bump)

5. `[x] Built` `[ ] Checked` · GD · **The controls and the HUD** (Robin: left/right to steer, gas and brake at the bottom)
   - `[x]` four touch zones, several fingers at once, the keys for a computer
   - `[x]` re-opened after round 1 (Robin: "You cant gas and steer at the same time"): the pedals tapped, speed
     notches the car holds, BRAKE held to stop, both thumbs steer; the pips and the hint in the HUD
   - `[x]` the speed, the town, the street under the car, the menu button
   - needs: AD (the look of the zones and the HUD, in the UI kit)

5b. `[x] Built` `[ ] Checked` · GD · **The ground and the walls** (Robin, round 1: heights, invisible walls, slower on grass)
   - `[x]` the heights from Terrain Tiles in every town file; the ground, the roads, the buildings, the car and the
     camera follow them; downhill rolls
   - `[x]` walls along the rails (open at the crossings), the water, the fences, hedges and walls; the trees stop the car
   - `[x]` on grass 35% of the top speed and a fast loss of speed
   - needs: nothing

6. `[x] Built` `[ ] Checked` · GD · **The map select screen** (Robin: several towns, easy to add one)
   - `[x]` the cards from the index; "Loading …"; the OpenStreetMap credit
   - needs: AD (the menu's look)

7. `[ ] Built` `[ ] Checked` · AD · **Wave 1 art** (`art-demands.md`)
   - `[ ]` three stills of a Knivsta street at the judging size, Robin picks (big work)
   - `[ ]` the car, the palette of the town, the UI kit, the icon, each delivered whole and copied in
   - needs: the budgets confirmed by the GD (done, in `art-demands.md`)

8. `[ ] Built` `[ ] Checked` · SD · **Wave 1 sound** (`sound-demands.md`)
   - `[ ]` the engine loop that follows the speed, the bump, the tap; three one-minute pieces for the menu, Robin picks
   - `[ ]` the audio layer in the game with mute and volumes (`?mute=1` respected)
   - needs: the budgets confirmed by the GD (done, in `sound-demands.md`)

9. `[ ] Built` `[ ] Checked` · GD · **The settings and the frame log** (version 1 with a migration ready: mute, fewer
   effects; the frame log and error log Robin can read on his phone)

10. `[ ] Built` `[ ] Checked` · GD · **Alpha 1 on the link**, installable, friends invited, their notes into the idea bank

## Needs from the studios, in order

1. AD: the look (three stills) → the car → the town's palette → the UI kit and the icon.
2. SD: the budgets agreed → the engine and the bump → the tap → three pieces for the menu → the loop.

## Done when

A new player on Robin's phone opens the link, picks Knivsta or Norrköping, drives the streets with the touch controls
at a steady frame rate, with the real look and sound of it and no placeholder in sight; Robin smiles once.
