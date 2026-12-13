# The art in the game (`src\view\`, `public\pwa-*.png`)

Nothing from the Art Director yet; everything here is a stand-in, mine (2026-11-04, a first graphics pass the same
evening at Robin's "can you make some nicer graphics"), until wave 1 lands (`..\art-demands.md`).

## The tiles (step 2 of the plan)

`src\view\town\`: the town is cut into 200 m tiles (`kit.js`, `Tiles`); each tile holds one mesh per kind (ground,
areas, water, pavements, roads, walls, roofs), its instanced props (`props.js`) and its signs (`signs.js`). A piece
goes into the tile of its middle: a road piece by its segment, a building by its centroid, a ground cell by its
centre. Tiles further than the draw distance plus half a tile's diagonal are hidden each frame (`updateTiles`); the
camera's view culls the rest. The palette is data in `src\view\look.js` (`LOOKS.varm`), with the day's light keys for
the time of day. Today: Norrköping 237 tiles, about 200 draw calls and 80k triangles in view at Hög; Knivsta 171
tiles. `test\budget.test.js` builds both towns in Node at each level and fails over the budgets.

## The look of step 3 (Robin, 2026-11-04: "It needs some roundness and ambience")

- **The day** (`src\view\sky.js`, `look.js`): a sky dome (a shader: the horizon to the zenith, the sun's disk and
  glow, stars at night), 26 soft cloud sprites drifting east round the camera, and the time of day: one game hour
  every two real minutes, starting at 15:30 (`?hour=` sets it). The look's `day` keys give the sun's colour and
  strength, the sky light, the horizon and zenith, and how much it is night; hours between are blended. The sun
  moves east to west, 52° high at most; at night a pale blue moon light takes its place. The fog and the background
  are the horizon's colour.
- **Night**: a window here and there lights up warm (the wall shader picks by the building and the window's cell),
  the lamp heads brighten and glow (points with a soft texture, additive), the car's headlights throw a spot light
  ahead, its lamps brighten.
- **Walls** (`materials.js`): a mask texture (frame, glass, a glint) read by the wall shader, which paints white
  frames (`look.trim`) and dark glass over the wall's own colour; the windows run on round the corners; the foot
  (1 m) is plain and darkens toward the ground. **Whole rows only** (Robin, 2026-11-21: "check that windows arent
  clipping in the ground"): the rows fill the wall from a 0.4 m plinth to the eaves (`floorsOf`: a row is as tall as
  it must be, 2.2 to 4.5 m), so no window is cut by the roof; a house stands on its lowest corner, and on each wall
  the rows the ground reaches are left plain (`buriedRows`: a sill is at least 0.3 m over the highest ground along
  that wall). Half of Norrköping's 10 300 houses had a top row cut, a third had ground over a metre up a wall.
- **The ground** (`groundMaterial`, `grassTexture`; Robin, 2026-11-21: "some grass and textures on the grass parts?
  It looks too bland everywhere"): the ground's own colours with a grain over them, from one 256 px canvas read at
  four sizes by where the ground is in the world: blades, clumps of a metre, patches of forty metres with a dry
  spot here and there. Only where the colour is green; a car park or a square gets a faint grain. **Tufts** of
  longer grass (four blades, an instanced mesh a tile) stand in small groups on the plain grass, in parks and
  woods, never on a road, a pavement, a path or in a house (`openGround`); none on the low level. Mine (Arthur,
  GD) until Walter, AD draws a ground.
- **Roofs**: overhang the walls by 0.45 m (gables along their ridge and eaves, hips all round), drawn two-sided;
  chimneys; a light coping on parapets.
- **Swedish character**: white corner boards on the falu red houses and the small cream and yellow ones; a front door
  with a white frame and a step on the wall facing the nearest road; on shops (landmark shops, and pale blue or sand
  buildings near a road) a glass shop front with a frame and a striped awning in one of six colours; balconies with a
  dark railing on the two longest walls of apartment blocks, every 6 m, up to five floors, 30 at most a building.
- **Rounder props**: leafy trees of three soft blobs (smooth shading), birches (white trunk, tall crown), pines
  (three cones); bushes in threes beyond the pavements of residential streets; flower beds of 14 blooms on soil in
  the bigger parks; a light kerb along the roads' edges (not across junctions).
- **Street things**: benches with a bin along park paths and at landmarks, bus shelters (glass, roof, bench, the blue
  sign) at the bus stops, flagpoles with the Swedish flag at the station, civic buildings, hotels, churches, schools.
- **Water** ripples and glints (its shader moves with the clock). **Shade**: a soft dark band on the ground along
  each building's outer walls (1.8 m, 32% at the wall), and on the low level a soft blob under each tree.
- `tools\dev\count-triangles.mjs` counts a town's triangles by kind (Norrköping at Hög: 1.28M in all, about a
  quarter in view).

## How the town is drawn (`src\view\town\`)

Low-poly: every face flat (the geometry is not indexed, so each triangle has its own normal), vertex colours, no
textures, `MeshLambertMaterial`. One mesh per kind, built once when the town loads (Knivsta in about 25 ms):

- **The ground** (Robin, 2026-11-04: "height difference"): the town's height grid (every 10 m, `towns.md`) as a mesh,
  two flat triangles a cell, **painted** at the grid's points with the areas (farms, parks, woods, pitches, lots,
  plazas, water; a point inside an area takes its colour, stair-stepped at 10 m), grass green elsewhere; a wide flat
  plane just under the lowest point for the far distance. A town with no heights gets the flat plane and the areas
  as flat polygons.
- **The water**: a flat polygon (Three's `ShapeUtils.triangulateShape`, with holes) 0.15 m over its lowest shore;
  where the shore rises the paint on the ground carries the colour.
- **The roads** (`addRoadStrips`; Robin, round 4: "Road still isnt cleaned up"): every drivable road is three
  strips side by side, the road between a pavement on each side (1.6 m, light grey, 2 cm lower; none on service
  roads or bridges), cut every 8 m and **draped** on the ground (the heights read on the same triangles the ground
  is drawn with, so the ground never shows through), every drivable road 0.17 m over it (one height for all, so no
  road crosses another at a junction), dark asphalt. Each piece is a plain quad with square ends; at every bend a
  round fan on the outside of the turn fills the gap, for the road and for its pavement, so no corner point ever
  reaches away from the road and no strip lies over another (the mitred ribbon did, and folded over the road on
  slopes). Paths (0.12 m, sand) and rails (1.6 m, 0.1 m) are still mitred ribbons (`geom.ribbon`). **Lane dashes**
  (3 m every 9 m, pale yellow) on streets 6 m or wider, none within 8 m of another road. A **bridge** rides its deck
  from the simulation (flat between its ends, humped for 4.6 m of clearance over a road under it) with concrete
  side walls 1.1 m high and 0.35 m thick, a concrete body 0.9 m deep with its underside, and a pier 1.3 m square
  down to the ground on every other piece where the deck stands more than 2.5 m up (Robin, round 4: "a proper
  bridge with walls on the side"). The relief is drawn 1.5 times its real size (`sim\terrain.js`, Robin: "hills
  feel too mild").
- **The buildings** (the second pass, Robin, 2026-11-04: "very blocky and plain"): a wall per edge of every ring,
  facing out (a hole's walls face in), from 1.5 m under the lowest corner's ground (so nothing floats on a slope) up
  to the building's height over it, in two parts: a 1.2 m foot that darkens to 70% at the ground, then the wall.
  Every wall wears the one **window texture** (a 128 px canvas: a dark window with a frame, a mullion and a glint on
  white, repeated every 3 m along and up from the base, multiplied by the wall's colour), so a 6 m house shows two
  rows of windows and an office block many. The roof by the footprint: a rectangle under 400 m² and 14 m gets a
  **gable** (the ridge along the longer side, 0.35 of the shorter side high, the end walls rising to it, a brick
  **chimney** a third along the ridge; the gable ends plain, without windows); another small convex footprint a
  **hip**; a small house that is not a plain rectangle (an L, a house with a porch; under 400 m² and 14 m, a home
  or a small shed, filling 62% or more of the box round it) a **gable over that box** (`roofBox`; 2026-11-21: 1 970
  houses of Norrköping had a flat lid before); the rest a flat roof, behind a **parapet** 0.3 m high (its inner face drawn too, so the far edge is no
  hole) when the building is 7 m and 150 m² or more, flush with the walls on a shed or a garage (Robin, round 4: a
  sunken roof read as "without roof"). Walls and roofs by the colour
  index: 0..3 homes (cream, pale yellow, falu red, white; red tile roofs, a dark roof on the red house), 4..5 shops
  (pale blue, sand), 6 work (grey), 7 civic (light), each ±7% from its index so a street is not one colour. Walls
  and roofs are two meshes (the walls carry the texture); both cast and receive shadows.
- **The fences, hedges and walls** (the map's barriers): thin boxes along the line (a fence 0.25 m wide and 1.2 m
  high, grey; a hedge 0.8 m and 1.5 m, green; a wall 1.4 m, grey), in the buildings' mesh.
- **The trees**: trunks plus pointed canopies (six-sided cones) in the woods and round ones (icosahedra) in the
  parks and **along the residential streets** (the left side, every 22 m, six times in ten), where `sim\trees.js`
  put them (the same places the car bumps into), up to 4 000 a town, instanced, four greens, random size and turn.
  They cast shadows.
- **The lamp posts**: a 5 m pole and a glowing head every 35 m along streets and main roads, one side, instanced,
  up to 2 500.
- **The parked cars**: one small hatchback shape (a body, a dark cabin, a black sill) instanced in eight colours at
  the right edge of residential streets, every 14 m four times in ten, where `sim\parked.js` put them (the car bumps
  into them), none within 20 m of the spawn or 12 m of a junction, up to 1 500. The street trees keep out of
  junctions the same way.
- **The street's small things** (the map's points): **zebra crossings** (0.44 m stripes a metre apart across the
  road, 2.4 m long, on the nearest road), **traffic lights** (a pole with a dark head and red, amber and green
  lights, on the right side) and **bus stops** (a pole with a blue sign and a yellow band, on the pavement),
  instanced.
- **The ground's patchwork**: every cell of plain grass ±7% from the green, a painted cell ±4%, so the ground is
  not one flat colour.
- **The landmarks' signs** (Robin, 2026-11-04): one sprite per landmark (a canvas of 384 by 120 with the name in bold
  on a rounded board, always facing the camera), 12 by 3.75 m over its building on a short post, or 9 by 2.8 m on a
  4 m post of its own. The colours are the brand's when the name says the brand (ICA, Willys, Coop, Lidl, Hemköp,
  Systembolaget, Pressbyrån, Circle K, OKQ8, Preem, St1, Apotek Hjärtat, Apoteket, McDonald's, Max, Scandic, …:
  `BRANDS` in `townMesh.js`), else the kind's (`SIGN_BY_TYPE`: the station dark blue, supermarkets red, petrol
  orange, pharmacies green, churches violet, schools yellow …). A landmark shop, petrol station or the station also
  wears its sign's colour on the roof.

The palette is `PALETTE` at the top of `townMesh.js`: the Art Director's drop is a set of hex colours for it.

## The cars (step 4 of the plan; Robin, 2026-11-04: "make a massive graphical update to cars so its not just a block")

- **The line-up** (`src\data\cars.js`): fifteen cars, each with its price, level, class, paint, driving stats and shape:
  Volkswagen Passat Kombi 2017 (Robin's white car and the starting car since 2026-12-13, free, never sold; its own
  face in `src\\view\\car\\exotic.js`, drawn against photographs: the four bright grille bars into slim lamps, the
  badge, paint-coloured bumpers, bright roof rails, wide flat tail lamps; pictures `docs\\pictures\\passat-*.jpg`),
  Volkswagen up! 2012 (the first starting car, now 4 800 kr), Volvo 240 GL Kombi, Saab 900 Turbo, Volkswagen Transporter,
  Volkswagen Golf GTI, Volvo V70, Volvo XC90, Polestar 2, Tesla Model 3, Tesla Model Y, Tesla Cybertruck, a
  monster truck (its own class; a shape's `tw` and `out` are its wheels' width and how far they stand out, and
  `build.js` adds its axles, springs and roof lamps), Porsche 911, Lamborghini Huracán, Koenigsegg Jesko. Real makes while the game is
  private (the plan's assumption 4).
- **The builder** (`src\view\car\`): `shape.js` turns a shape's numbers into side lines (the body's top and bottom,
  the glasshouse), a plan taper and the axles; a loft sweeps a superellipse cross-section (rounder or boxier by `p`)
  along the car; the wheel arches are carved into the body's lower edge. `build.js` makes the body (paint, a black
  sill and underside), the glasshouse (glass, with the roof and the A, B and C or D pillars in paint, chosen per quad
  so the edges run straight), bumpers, grille, head and tail lights (vertical on estates, vans and the SUV), a light
  bar on the electric and sports cars, mirrors, door seams, an exhaust, roof rails on estates and the SUV, and number
  plates (`plate.js`: a Swedish plate with the EU band, the text the car's own). `wheels.js`: a lathed tyre with a
  rounded shoulder and six rim designs (steel with hubcap, five spokes, mesh, turbine, split, aero), shared.
- **Paint** reflects a soft room (`scene.envMap`, a PMREM of three's RoomEnvironment): gloss, metallic, matte.
  `setDirt` browns and dulls it, `setCondition` shows up to eight scuffs on the sides, `setNight` brightens the lamps
  and dims the reflections.
- **The parts** (`look`): rims and their colour, a spoiler (lip, wing, GT wing with end plates; on the roof of
  hatches, estates, vans and the SUV, on the boot of the others), lowering (three steps of 3 cm), window tint, two
  stripes (bonnet, roof, boot), a roof box, the plate's text.
- **The second pass** (Robin, 2026-12-13: "go through all the cars and vehicles and see what graphical updates you
  can do"; every choice mine): the paint has a clear lacquer over it (`MeshPhysicalMaterial`, none on matte, less
  with dirt); **the glass is seen through** and inside are a dark floor, two seats with head rests, a bench, the
  wheel and **the driver** (the hero's toy figure, his head and shoulders; smaller under a low roof; `cabinOf`);
  each head lamp sits in a dark housing with an amber blinker, each tail lamp has red, amber and a white backing
  lamp; small round lamps and red reflectors in the bumpers; a badge, a bright frame round an old car's grille;
  door handles, two wipers, an aerial or a fin, a brake strip at the roof's end, a bright brake disc behind the
  spokes; the mirrors stand on a foot (they hung in the air); the door lines stop where the side turns under.
  **The lamps work**: `setBrake(0..1)` lights the red lamps and the strip, `setReverse` the white ones;
  `playerCar.js` reads both off the car's speed, and dips the nose under braking and sits the tail down pulling
  away (at most 1.6 and 1.3 degrees). **The small vehicles** (`ride.js`): a cycle's wheel is a thin tyre on a
  bright rim with a hub and spokes, a fat wheel a round-shouldered tyre on a five-spoke rim (they were drums with
  a cross), and every part thicker than 5 cm has rounded edges (`softBox`). Pictures: `docs\pictures\look1-*.jpg`.
- **The player's car** (`src\view\playerCar.js`): the model of the car being driven, on the ground and tilted with it
  over its wheelbase and track, leaning a little out of corners, its wheels rolling and steering, a spot light ahead
  at night. `window.dev.drive(id, look)` swaps it.
- **The many cars** (`low.js`): the same shapes in about 240 triangles (seven sections, no arches, no underside,
  six-sided wheels, painted lights), with a `paintMask` so an instance's colour paints only the body. The parked cars
  are drawn from eight of the models, the everyday ones most often (`sim\parked.js`).
- **The showroom** (`src\view\showroom.js`): a car on a turntable under studio light in its own scene, turned by a
  finger; the test page `?page=cars` shows every car with buttons for rims, finish, spoiler, stripes, lowering, dirt
  and scuffs. The dealer and the garage use it.

## The light and the sky (`scene.js`)

A sky dome (a sphere round the camera, pale at the horizon and blue overhead, not fogged), fog the horizon's colour
from 200 to 820 m, a hemisphere light (sky blue over grass green) and a warm sun from the north-west, fairly low, with
one 2048 soft shadow map 260 m wide moved with the car. ACES filmic tone mapping at exposure 1.05. `?lite=1` turns
the shadows and antialias off and the pixel ratio to 1.

## Miami (2026-11-30; all mine, stand-ins for Walter, AD)

- **The town's look** (`LOOKS.miami`, used when the town's file says `look: 'miami'`): a turquoise sea, pale
  sand, bright lawns, pastel walls (cream, peach, mint, pale yellow; pink and baby blue shops), pale flat roofs
  with some of red tile, glass for a building over 45 m (`glass`), no chimneys, the American flag at the flag
  poles, and palms (`palms`): most trees are a palm (a leaning trunk in four lengths, nine fronds that arch and
  droop), nearly all along a street. The sea is one flat polygon drawn once; the ground under open sea is not
  drawn.
- **Miami's cars** (`view\car\exotic.js`, a face per car, called from `createCarModel` when the catalog entry has
  `detail`): each car has its real length, width, height and wheelbase and its own side lines and plan
  (`shape.js` takes `top`, `roof`, `plan`, `cabB`, `cabT`, `fo`; `smooth` draws them as curves). The faces were
  drawn against photographs of the real cars (Wikipedia's pages, looked at in the pane on 2026-11-30): the
  Testarossa's strakes, slatted tail and deck; the Countach's wedge, air boxes, duct, flares and V wing; the
  Corvette's corner intakes, side scoop and lamp pairs; the open Mustang's grille, three-bar lamps and its
  driver; the F8's hood duct and round lamps; the 720S's dark eyes and glass roof; the SVJ's Y lamps, high
  pipes, fins and wing; the Chiron's horseshoe, C line and two blues (`two`, `paint2`); the G 63's box, round
  lamps, grille bars and spare wheel. Helpers lay a part on the nose, the tail, the top or the side so it
  follows the body. Pictures: `docs\pictures\miami2-cars-front.jpg`, `miami2-cars-rear.jpg`.
- **The fun ones and the boats** (`view\car\extra.js`, built into the small vehicles' model): a quad, a buggy, a
  Slingshot, a Spyder, a trike, an open jeep; a kayak (he paddles), a flamingo pedal boat (he pedals), an
  inflatable, a jet ski, an airboat (its propeller turns), a motor boat, an offshore racer in teal and pink, a
  yacht (he stands at the wheel on the bridge). `hullGeometry` makes a hull. A boat rocks lying still, lifts its
  bow with speed and banks into a turn.
- **The animals** (`view\animals.js`, 2026-11-30, in place of the first boxes): a flamingo of an oval body with
  folded wings, a neck in an S (a tube along a curve), a bent beak with a black tip, legs of its own that step;
  an alligator lofted from ten rings (a long flat snout with a pale line of teeth, eyes on top, two rows of
  ridges), lighter than the animal is so that it shows on asphalt, with a tail of its own that swings. A
  crocodile is the same, paler. 310 triangles a bird, 580 an alligator.
- **The beach** (`view\town\props.js`, `ground.js`, 2026-11-30, mine): camps of box people on sunbeds and
  towels under striped parasols with a cooler, a beach ball or a sand castle (190 to 320 triangles a camp); a
  lifeguard's tower on stilts in three colour pairs (230 triangles); the surf (wet sand, foam, two waves); ripples
  in the sand. **In the sea** (`view\animals.js`): bathers (72 triangles and two arms), a dolphin lofted from
  nine rings with a fin, flukes and flippers (138), a shark from seven with a tall fin and a standing tail (106).
  All stand-ins until Walter, AD has drawn them.
- **A thicket's mangrove** (`view\town\props.js`, 2026-11-30, mine): a trunk, a low thick skirt of leaves about
  it and a wide crown eight metres up, 50 triangles, by the ten thousand. A stand-in for Walter, AD.
- **A Little Havana walker**: the game's own figure with a straw hat (a low crown, a brim all round) and a cigar
  with a glowing end.
- **A boat station** (`view\marinas.js`): a wooden jetty with a head, an aqua hut with a pink striped roof, a
  rack of kayaks, an orange pennant on a tall pole, two small boats at the jetty.

## The icon

`tools\make-icons.mjs`: a red rounded square on a road-grey square on the page's dark blue, 192 and 512.

## The surfaces (Robin, 2026-12-13: "Add more textures to grass, road, sidewalks, buildings etc so it looks more 'real'")

Mine (Arthur, GD) until Walter, AD draws them. Nothing is a picture file: one small grain picture made at the start
(`grainTexture` in `src\view\town\materials.js`: a speckle, soft blotches, a few cracks) is read at several sizes by
where a thing stands in the world, and multiplies the look's own colours, so every look keeps its palette.

- **Roads**: mainly clean (Robin, 2026-12-13: "The road texture looks weird. Its better if its mainly clean i
  think."): a fine grain seen near and a slow change of tone over tens of metres. No patches, no cracks.
- **Pavements**: concrete slabs 70 cm square with joints, each slab its own tone, stains. The joints fade with distance.
  **Raised on a kerb** (Robin, 2026-12-13: "Maybe the pavement would look better if its raised a little to give
  more depth?"; the 9 cm mine, `KERB` in `src\view\town\roads.js`): a light kerbstone, its face in shade, the outer
  edge down into the ground. Towards a junction the pavement comes down to the road (a dropped kerb), so no pavement
  lies over a crossing road. Walkers stand on it; a car's wheels sink 9 cm into it (open). Picture: `look5-kerb.jpg`.
- **Walls**: a red wall is brick (courses, each brick its own tone, pale mortar, fading to plain far away); any other
  is plaster with a fine grain, wide stains and streaks running down.
- **Roofs**: grain and weathering; a pitched roof has rows of tiles.
- **Grass**: worn patches of bare earth and small white and yellow flowers near the camera, over the blades and
  patches it had.

Off on the low level (`townMaterials(look, detail)`, detail when the density is over 0.5). Measured 2026-12-13,
flying at 120 over Norrköping in hidden browsers: 167 pictures a second at 3440 by 1440 and at 412 by 915, the script
2.2 ms, Hög, no errors (before: the same within the noise of the measure). Not seen on Robin's phone.
Pictures: `docs\pictures\look4-street.jpg`, `look4-brick.jpg`, `look4-house.jpg`.

## The eight looks after the kerb (Robin, 2026-12-13: "work through 1-8 while testing after each step"; the ideas and every measure mine)

1. **Road markings** (`src\view\town\roads.js`, `props.js`): a white line along each edge of a big road (7 m or
   wider), none in a junction; a stop line where a road ends at a road that goes on past it, across the lane that
   drives in, a metre before the other road; a painted bay round every parked car. Picture `look6-markings.jpg`.
2. **Building feet and doors** (`src\view\town\buildings.js`): six in ten houses of three floors or more stand on a
   ground floor of pale stone with a light ledge over it; every front door has a pane and a small roof. (Shop
   fronts with awnings, the plinth and the step were there.) Pictures `look7-stone.jpg`, `look7-door.jpg`.
3. **Softer light** (`src\view\sky.js`, `scene.js`): the sun is up from 5.4 to 20.4, so the warm evening hours have
   a low sun and long shadows (before, the sun set at 18 and the evening was lit from the moon's side). The sun's
   light fades as it goes under and the moon's fades in: no jump of the shadows. The light never comes from lower
   than seventeen degrees. The haze starts nearer (a fifth of the draw distance, was three tenths). Found on the
   way: a lit window at night was speckled (a float ran out of digits in the wall shader); now evenly lit.
   Picture `look8-evening.jpg`.
4. **Rain and wet roads** (`src\sim\weather.js`, `src\view\rain.js`, the road's surface in `materials.js`): a shower
   of an hour and a half on four days in ten (never the first day), seeded by the day; the roads stay wet two and
   a half hours after it. Wet asphalt is darker and mirrors the sky where the eye looks along it, most in puddles;
   pavements and roofs darken. Rain falls as thin streaks round the camera. **Looks only: the grip is the same**
   (a road that slides when wet is a rule, Robin's to decide). To see it: `?rain=1` or `dev.rain(1)`.
   Open: no sound of rain (Gordon, SD's), the sky stays blue in a shower, no wet look on the low level.
   Pictures `look9-rain-day.jpg`, `look9-rain-night.jpg`.
5. **Wind in what grows** (`sway` in `src\view\town\props.js`): tree crowns, palms, bushes, reeds and grass tufts
   lean to and fro, more the higher up, each in its own time, with gusts that come and go. In the vertex shader
   (no cost to the processor); shadows stay still; off on the low level. Not done: more kinds of trees.
6. **Street things** (`addStreetIron` in `roads.js`, the shop front in `buildings.js`): a round manhole cover in a
   lane every fifty metres or so, a drain's grate by the kerb every thirty, none in a junction; beside six shop
   fronts in ten a rack of four hoops for bicycles and a flower box. (Fences and hedges were there, from the map.)
   The racks are only drawn: the car drives through them (open). Picture `look10-iron.jpg`.
7. **The car climbs the kerb** (`kerbLift` in `src\main.js`): the car is drawn on the pavement's own height, a
   wheel at a time, so it rocks up over the kerb and no wheel sinks into the stones. Read from the page: 0 on the
   road, 0.09 on the pavement, a lean of 0.023 with two wheels up. Drawn only: the driving does not feel the kerb
   (a kerb that slows or jolts the car would be a rule, Robin's). Traffic and parked cars stay on the road.
8. **The sky** (`src\view\sky.js`): a low sun spreads its colour along the horizon; many small stars beside the big
   ones, the big ones twinkling; a moon with two grey seas and a small halo, where the night's light comes from; a
   second layer of long thin clouds high up, drifting slower; in a shower the sky goes grey, the clouds darken and
   the sun and stars do not show through. **The moon was not seen by me**: the camera never looked that high.
   Pictures `look11-sunset.jpg`, `look11-night.jpg`, `look11-rain-sky.jpg`.

Measured after all eight, 2026-12-13, flying at 120 over Norrköping in hidden Edge: 167 pictures a second at 3440 by
1440, at 412 by 915 and with rain falling; the script 2.2 ms; Hög; no errors; no hidden browser left. 509 tests.
Not seen on Robin's phone; not published.
