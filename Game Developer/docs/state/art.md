# The art in the game (`src\view\townMesh.js`, `src\view\carMesh.js`, `public\pwa-*.png`)

Nothing from the Art Director yet; everything here is a stand-in, mine (2026-11-04), until wave 1 lands
(`..\art-demands.md`).

## How the town is drawn

Low-poly: every face flat (the geometry is not indexed, so each triangle has its own normal), vertex colours, no
textures, `MeshLambertMaterial`. One mesh per kind, built once when the town loads:

- **The ground**: a plane 1.6 km past the town's square, grass green, receives shadows.
- **The areas**: parks, woods, pitches, farms, water, parking lots, plazas as flat polygons (Three's
  `ShapeUtils.triangulateShape`, with holes), each at its own height (water 0.02 m … lots 0.045 m) so none fights.
- **The roads**: ribbons (`geom.ribbon`) of the road's width at 0.06 to 0.09 m by kind (paths lowest, main roads
  highest), roads dark grey-blue, paths sand. Rails as 1.6 m ribbons, brown.
- **The buildings**: a wall quad per edge of every ring, facing out (a hole's walls face in), and the roof as the
  footprint at the height. Walls and roofs by the colour index (0..3 homes: cream, sand, peach, terracotta; 4..5
  shops: pale blue, grey-blue; 6 work: grey-brown; 7 civic: light grey), each ±7% from its index so a street is not
  one colour. The building mesh casts and receives shadows.
- **The trees**: two instanced meshes (a trunk, a six-sided cone) scattered in woods (one per 140 m²) and parks
  (one per 700 m²), up to 400 per area and 3 500 per town, from a seeded stream (`mulberry32(hash(town.id))`), four
  greens, random size and turn. They cast shadows and do not stop the car.

The palette is `PALETTE` at the top of `townMesh.js`: the Art Director's drop is a set of hex colours for it.

## The car

Boxes: a red body, a dark cabin, bumpers, headlights and tail lights that glow, four wheels (ten-sided cylinders)
that roll with the speed and steer at the front. Forward is -Z; `rotation.y = -heading`.

## The light

A hemisphere light (sky blue over grass green) and a warm sun from the north-west, high; one 2048 shadow map, 260 m
wide, moved with the car. Fog the colour of the sky from 220 m. `?lite=1` turns the shadows off.

## The icon

`tools\make-icons.mjs`: a red rounded square on a road-grey square on the page's dark blue, 192 and 512.
