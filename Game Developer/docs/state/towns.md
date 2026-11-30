# The towns (`tools\` and `public\towns\`)

Robin, 2026-11-04: roads and building footprints from OpenStreetMap through the Overpass API, each town processed
into a compact data file bundled with the game; a map select screen with several towns, set up so adding a new town
later is easy; about a town centre, 1 to 2 km², per map; Knivsta first, then Norrköping.

## How a town is made

1. `tools\towns.config.mjs` lists the towns: `{ id, name, country, center: [lat, lon], radius }`. The town is the
   square of 2 × radius round the centre (700 m → 1.4 km square, about 2 km²). The centres are mine (about the
   station or the main street). Norrköping is 1 100 m (a 2.2 km square, about 5 km²: Robin, 2026-11-04, "There needs
   to be more of the Norrköping map", so his brother's part of town, Östra Promenaden and Lindövägen, is in).
2. `npm run town <id>` (`tools\fetch-town.mjs`) sends one Overpass query (`overpassQuery` in `tools\osm.mjs`) for
   the square: every `highway`, every `building` (ways and multipolygon relations), rails and trams, water, parks and
   grass and woods and pitches, parking lots. `out geom` gives the coordinates inline. The raw answer is cached in
   `tools\cache\<id>.osm.json` (not in git); `--fresh` asks again. Overpass is a free shared server: on a 429 or
   502 to 504 the script waits 15 s, 30 s, … up to 8 min and tries again, six times.
3. `processOsm` (pure, `tools\osm.mjs`, tested on a fixture) projects every point to metres round the centre
   (x east, z south: `x = Δlon × 111320 × cos lat`, `z = -Δlat × 110574`), rounded to 0.1 m, and classifies:
   - **Roads** by `highway`: `major` (motorway to secondary, 9 to 12 m), `street` (tertiary, residential,
     unclassified, living street, 5 to 8 m), `service` (4 m), `path` (pedestrian, footway, cycleway, steps, track; 1.8
     to 4 m; drawn but not drivable). Tunnels are dropped. A `highway` with `area=yes` is a `plaza` area.
   - **Buildings**: the height from `height`, else `building:levels × 3.2 + 0.6`, else a usual height for the
     building's kind (a house 5.5, apartments 12, a church 14, …) with ±15% from the id; a plain `building=yes` by
     its footprint's area (under 60 m² a shed). Clamped to 2.5 to 90 m. A colour index 0..7: homes 0..3, shops 4..5,
     work 6, civic 7. Relations are chained into rings (`assembleRings`), inner rings become holes.
   - **Areas**: `park`, `wood`, `water`, `pitch`, `parking` (surface only), `plaza`, `farm`.
   - **Rails**: `rail`, `tram` (Norrköping has trams), `light_rail`.
   - **Landmarks** (Robin, 2026-11-04: "obvious landmarks like trainstation, Ica, Willys etc."): from the tags of
     buildings and of points (`node[shop]`, the amenities, stations, hotels, museums, sports halls) and of station
     and petrol-station areas. `landmarkOf(tags)` gives the kind (`station`, `supermarket`, `shop`, `fuel`,
     `pharmacy`, `hospital`, `church`, `school`, `civic`, `hotel`, `food`, `culture`, `sport`) and the sign's text:
     the brand, else the name, else a Swedish word for the kind (Station, Butik, Bensin, Apotek, Sjukhus, Kyrka,
     Skola, Hotell); a nameless shop of another kind gets no sign. A point inside a building gives that building
     the sign (`n`, `t` on the building) unless it has one; the same name within 60 m is one sign; sorted by kind
     (the station first, then supermarkets, petrol, pharmacies …) and capped at 90 a town.
   - **Barriers**: `barrier=fence|hedge|wall|retaining_wall|city_wall` ways as `{ k: fence|hedge|wall, p }`: drawn
     thin, and walls for the car.
   - **Spots**: the map's points `highway=crossing|traffic_signals|bus_stop` as `{ k: crossing|signal|bus, x, z }`,
     up to 600; the view lays them on the nearest road.
   - **The spawn**: the middle of the drivable street (not a service road) closest to the centre, heading along it.
4. **The heights** (Robin, 2026-11-04: "height difference"): OpenStreetMap has none, so `tools\terrain.mjs` asks the
   Terrain Tiles dataset (AWS Open Data, Mapzen's terrarium PNG tiles at zoom 15, about 2.4 m a pixel from 25 to
   30 m sources over Sweden; free, no key; `pngjs` decodes them) for the tiles under the town's square plus a 240 m
   margin, caches them in `tools\cache\tiles\`, and samples a grid every 10 m (189 by 189 for a 700 m radius) into
   decimetres as little-endian Int16 in base64: about 95 kB in the file. `src\sim\terrain.js` reads between the
   points. The credit line on the map select screen names the source.
5. The file is written to `public\towns\<id>.json` and `public\towns\index.json` is rebuilt from the config (in its
   order) with each town's stats and size. `test\towns.test.js` checks every listed town.

## A town by the sea (Miami, 2026-11-30)

Robin, 2026-11-30: "Lets add Miami to the available towns", "driving on the water around the beach". Miami is the
third town: an 8.4 km square (`radius` 4 200) round 25.779, -80.155, from Downtown and Brickell in the west over
the bay, the port, the causeways and their islands to South Beach and a kilometre and a half of ocean; Fisher
Island in the south, the Julia Tuttle Causeway in the north. Which part is mine. Its line in
`tools\towns.config.mjs` carries what an American town by the sea needs:

- `sea`: the map has no polygon for the sea, only `natural=coastline`, ways with the land on their left. A second
  Overpass query (`coastQuery`, the town's square and 1 800 m more, cached as `<id>.coast.json`) fetches them and
  `tools\sea.mjs` (pure, tested) chains them head to tail, cuts them to the square plus `SEA_MARGIN` (1 500 m),
  and closes each piece along the square's edge, clockwise from where it leaves to where the next comes in: that
  is the sea. Closed chains inside are islands (holes) when they run counter-clockwise. The lines are thinned to
  a metre. Miami: one water area with `sea: 1`, 2 719 points, 39 islands. It is put first among the areas.
- `flat: 0`: level ground (`terrain: { x0, z0, step, cols, rows, flat }`, no heights): the height source reads
  Miami's towers as hills.
- `lang: 'en'`: English words on nameless signs (Gas, Pharmacy, Car wash …), no sign for a nameless station (the
  Metromover's stops), and the number first in an address ("1020 Ocean Drive").
- `lanes`: a street is as wide as its lanes (3.3 m each, 20 m at most) where the map counts them.
- `maxHeight: 260`: its towers stand taller than 90 m (167 buildings over 60 m; the file says `maxHeight`).
- `noSidewalks`: the map has every pavement as its own way; they are left out. `noRails: ['light_rail']`: the
  Metromover runs on a viaduct the game does not build.
- `spawn: [lat, lon]`: the start is the street nearest that point (Ocean Drive at 10th Street).
- `look: 'miami'`: the town's own colours (`src\view\look.js`).

The query also asks for `natural=beach|sand` (the area kind `sand`) and `leisure=marina` (a landmark of kind
`marina`). The file: 8 583 roads (6 797 drivable), 8 044 buildings, 1 428 areas, 3.3 MB.

## Key West, and the roads between towns (2026-11-30)

Robin, 2026-11-30: "Jag vill att man ska kunna åka ner till The keys också". Key West is the fourth town: an 11 km
square (`radius` 5 500) round 24.563, -81.76: the whole island, Stock Island, and the Overseas Highway's bridge
over Boca Chica Channel to the edge of Boca Chica Key. Which part is mine. Its line carries Miami's options
(`sea`, `flat`, `lang: 'en'`, `lanes`, `noSidewalks`, `look: 'miami'`) and two new ones:

- `gates: [{ to, out: [lat, lon], in: [lat, lon] }]`: a road to another town. `out` is where he drives out (a
  ring on the road), `in` where he comes in from that town. The file gets `gates: [{ to, x, z, ix, iz }]` in its
  own metres; the game makes the rings (`src\sim\gates.js`). Miami's: Brickell Avenue at the south-west corner,
  the two carriageways. Key West's: the Overseas Highway on Boca Chica Key, east of the bridge. A point is found
  with `node` and the town's file: the road's own points, 150 m or more inside the map.
- `airport: 'Key West Airport'`: the name for an airport whose terminal the map has with no name.

The query also asks for `aeroway=aerodrome|terminal` (a landmark of kind `airport`, never the navy's). The file:
3 175 roads (2 677 drivable), 12 330 buildings, 1 086 areas, the sea with 66 islands, 2.3 MB.

**A town in the marsh (the Everglades, 2026-11-30).** `swamp: true` in the config: the map draws the Everglades
as a road, a levee and some ponds, not as water, so the marsh is made (`tools\swamp.mjs`). On a grid of
four-metre cells the land is stamped in (a bank of 7 m beside every road and track that is no bridge, a yard of
9 m round every house, the car parks, the woods), the water the open marsh cannot reach is filled, and each
piece of land is walked round its edge and its staircase made straight. It is given out as the sea is: one water
area with `sea: 1` and `swamp: 1`, the land as holes. So the game's sea does the rest. The map's own waters become
areas of kind `pool` (open water in the marsh: no sawgrass there). Seventy tree islands are made up from the
town's id (areas of kind `wood` with `made: 1`): mine, and said so. The file also carries `swamp: { islands,
hammocks }` and `only: 'road'` (no train or flight is sold to it; the index has it too). An attraction with
"airboat" in its name is a landmark of kind `marina`. The Everglades: 61 roads (26 drivable), 50 buildings, 75
pieces of land, 68 kB. Miami has a second gate, to it: out on Southwest 7th Street, in on Southwest 8th.

**The Seven Mile Bridge (2026-11-30)** is the sixth place: a 12.4 km square round 24.694, -81.1775 with the
bridge across it (`sevenmile`, `only: 'road'`, Miami's options). 71 roads (48 drivable), 70 buildings, 49 kB. The
roads now run Miami ↔ Seven Mile Bridge ↔ Key West: Miami's and Key West's gates name `sevenmile`, and it has
two, the east end to Miami and the west end to Key West. He comes in at the gate that names where he came from.

`node tools\dev\weigh.mjs <town> [level] [x z]` prints what a town weighs round a point by kind of thing (roofs,
grass, parked cars, palms …), counted as the budget test counts.

## The file's form (version 1)

```
{ v: 1, id, name, country, center: [lat, lon], radius,
  bounds: { minX, maxX, minZ, maxZ },                      the square, metres
  spawn: { x, z, heading, road },                          heading in radians, road the street's name or null
  roads:     [{ k, w, d, n?, o?, r?, b?, p }],             k major|street|service|path, w metres, d 1 drivable, n name,
                                                           o 1 one-way along p (a street mapped against its traffic is
                                                           turned round), r 1 a roundabout, b 1 a bridge
  rails:     [{ k, p }],                                   k rail|tram
  buildings: [{ h, c, p, i?, n?, t?, a?, o? }],            h metres, c colour 0..7, i holes, n/t a landmark's sign and kind,
                                                           a the address ("Östra Promenaden 9": the building's own, else
                                                           the first address point inside it), o an open roof's underside
                                                           (building=roof|carport: a petrol station's canopy; no wall)
  areas:     [{ k, p, i?, sea? }],                         k park|wood|water|pitch|parking|plaza|farm|sand; sea 1 on the
                                                           one water area that is the sea
  barriers:  [{ k, p }],                                   k fence|hedge|wall, open lines
  spots:     [{ k, x, z }],                                k crossing|signal|bus
  landmarks: [{ n, t, x, z, b }],                          the sign's text, the kind, where, b the building's index or -1
                                                           (the first 110 by priority: these get a sign)
  places:    [{ n, t, x, z }],                             every named place, signed or not, up to 300 (the GPS, the
                                                           map, the jobs); t also dealer|garage|carwash|estate|food
  terrain:   { x0, z0, step, cols, rows, h, min, max, source },   h base64 of Int16 decimetres, row by row from (x0, z0)
  stats: { roads, drivable, oneway, rails, buildings, addresses, areas, barriers, spots, landmarks, places },
  source, attribution, fetched }
```
`p` is a flat list `[x0, z0, x1, z1, …]`; a ring does not repeat its first point. The game reads `v` and refuses any
other version; a change to the form bumps `v` and `tools\osm.mjs` writes the new one (every town is then refetched
from the cache with `npm run towns`).

The car places (step 5 of the plan, mine): `shop=car` is a dealer (Bilhandlare), `shop=car_repair|tyres` a garage
(Bilverkstad), `amenity=car_wash` a car wash (Biltvätt), `office=estate_agent` an estate agent (Mäklare); cafés and
restaurants with a name are food places. A town that lacks one gets a made-up one in the game (step 7), never in
the file. The fields added in step 5 are optional, so the version stays 1.

## Budgets (mine)

A town file under 1.5 MB on disk (the test allows 2.5), about a quarter of that gzipped; a town under 4 000
buildings so it builds in under a second on a phone. A whole city (Norrköping 4.8 MB, Miami 3.3 MB) is read whole
and drawn a 600 m square at a time; its file may be 6 MB.

## The towns now

See `public\towns\index.json`; the test prints each town's numbers. Map data © OpenStreetMap contributors (ODbL):
the credit line is on the map select screen and in every file.
