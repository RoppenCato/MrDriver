# The art in the game (`src\view\`, `public\pwa-*.png`)

Nothing from the Art Director yet; everything here is a stand-in, mine (2026-11-04, a first graphics pass the same
evening at Robin's "can you make some nicer graphics"), until wave 1 lands (`..\art-demands.md`).

## How the town is drawn (`townMesh.js`)

Low-poly: every face flat (the geometry is not indexed, so each triangle has its own normal), vertex colours, no
textures, `MeshLambertMaterial`. One mesh per kind, built once when the town loads (Knivsta in about 25 ms):

- **The ground** (Robin, 2026-11-04: "height difference"): the town's height grid (every 10 m, `towns.md`) as a mesh,
  two flat triangles a cell, **painted** at the grid's points with the areas (farms, parks, woods, pitches, lots,
  plazas, water; a point inside an area takes its colour, stair-stepped at 10 m), grass green elsewhere; a wide flat
  plane just under the lowest point for the far distance. A town with no heights gets the flat plane and the areas
  as flat polygons.
- **The water**: a flat polygon (Three's `ShapeUtils.triangulateShape`, with holes) 0.15 m over its lowest shore;
  where the shore rises the paint on the ground carries the colour.
- **The roads**: ribbons (`geom.ribbon`) of the road's width, cut every 8 m and **draped** on the ground (the
  heights read on the same triangles the ground is drawn with, so the ground never shows through), 0.12 to 0.2 m
  over it by kind (paths lowest, main roads highest), dark asphalt; paths sand. Streets and main roads get a
  **pavement** 1.6 m wider on each side, light grey, 2 cm under the road, and **lane dashes** (3 m every 9 m, pale
  yellow) when 6 m or wider. A bridge is flat from end to end, 0.3 m over the ground at its ends. Rails as 1.6 m
  ribbons. The relief is drawn 1.5 times its real size (`sim\terrain.js`, Robin: "hills feel too mild").
- **The buildings**: a wall quad per edge of every ring, facing out (a hole's walls face in), from 1.5 m under the
  lowest corner's ground (so nothing floats on a slope) up to the building's height over it. A small convex
  building (up to 6 corners, under 260 m², under 14 m, no hole) gets a **hipped roof** (every edge up to a peak 1.8
  to 4 m over the middle); the rest a flat roof. Walls and roofs by the colour index: 0..3 homes (cream, pale
  yellow, falu red, white; red tile roofs, a dark roof on the red house), 4..5 shops (pale blue, sand), 6 work (grey),
  7 civic (light), each ±7% from its index so a street is not one colour. The mesh casts and receives shadows.
- **The fences, hedges and walls** (the map's barriers): thin boxes along the line (a fence 0.25 m wide and 1.2 m
  high, grey; a hedge 0.8 m and 1.5 m, green; a wall 1.4 m, grey), in the buildings' mesh.
- **The trees**: trunks plus pointed canopies (six-sided cones) in the woods and round ones (icosahedra) in the
  parks, where `sim\trees.js` put them (the same places the car bumps into), up to 3 500 a town, instanced, four
  greens, random size and turn. They cast shadows.
- **The lamp posts**: a 5 m pole and a glowing head every 35 m along streets and main roads, one side, instanced,
  up to 2 500.
- **The landmarks' signs** (Robin, 2026-11-04): one sprite per landmark (a canvas of 384 by 120 with the name in bold
  on a rounded board, always facing the camera), 12 by 3.75 m over its building on a short post, or 9 by 2.8 m on a
  4 m post of its own. The colours are the brand's when the name says the brand (ICA, Willys, Coop, Lidl, Hemköp,
  Systembolaget, Pressbyrån, Circle K, OKQ8, Preem, St1, Apotek Hjärtat, Apoteket, McDonald's, Max, Scandic, …:
  `BRANDS` in `townMesh.js`), else the kind's (`SIGN_BY_TYPE`: the station dark blue, supermarkets red, petrol
  orange, pharmacies green, churches violet, schools yellow …). A landmark shop, petrol station or the station also
  wears its sign's colour on the roof.

The palette is `PALETTE` at the top of `townMesh.js`: the Art Director's drop is a set of hex colours for it.

## The car (`carMesh.js`)

Robin, 2026-11-04: "a white volkswagen up 2012". A stand-in in its shape and size (3.54 by 1.64 m, 1.49 high,
wheelbase 2.42): a side profile of the body up to the belt line pulled across the width (`ExtrudeGeometry`), a
second profile for the upright glasshouse in dark glass, a white roof slab, a black sill and grille, headlights and
tail lights that glow, mirrors, four wheels (0.3 m, twelve-sided) with lighter hubcaps that roll with the speed and
steer at the front. Forward is -Z; `rotation.y = -heading`; the body pitches and rolls with the ground. The Art
Director's three concepts for the car start from Robin's reference.

## The light and the sky (`scene.js`)

A sky dome (a sphere round the camera, pale at the horizon and blue overhead, not fogged), fog the horizon's colour
from 200 to 820 m, a hemisphere light (sky blue over grass green) and a warm sun from the north-west, fairly low, with
one 2048 soft shadow map 260 m wide moved with the car. ACES filmic tone mapping at exposure 1.05. `?lite=1` turns
the shadows and antialias off and the pixel ratio to 1.

## The icon

`tools\make-icons.mjs`: a red rounded square on a road-grey square on the page's dark blue, 192 and 512.
