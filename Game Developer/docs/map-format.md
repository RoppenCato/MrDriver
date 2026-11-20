# A map: the form any map takes

Robin, 2026-11-20: "the system needs to be separated from the maps so that any maps can be used." So a map is one
file, and the game is the game. The game reads every map the same way (`src\sim\mapfile.js`, `readMap`), names no
map anywhere in its code (`test\mapfile.test.js` checks), and makes up whatever a map leaves out.

## Three ways to a map

1. **A real place.** One line in `tools\towns.config.mjs` (the id, the name, the centre as latitude and longitude,
   the radius in metres), then `npm run town <id>`. Roads and houses come from OpenStreetMap, the hills from the
   Terrain Tiles (how: `state\towns.md`). Any place on Earth that is mapped there.
2. **A made-up town.** One line with `make: 'grid'` (a seed, blocks a side, metres from street to street), then the
   same command. `tools\gridtown.mjs` draws streets in a grid, blocks of houses, a park, a square, a station and
   gentle hills. "Rutstad" is made this way.
3. **A file from anywhere** (drawn by hand, or written by another program): put `<id>.json` in `public\towns\`, add
   a line with `given: true`, run the command. It checks the file and lists it. To only try a file without adding
   it, open the game with `?map=<link to the file>`.

The command says in plain words what is wrong with a map that cannot be played ("Road 3 has the kind …").

## What a map must have

```
{ "v": 1, "name": "Korsningen",
  "roads": [ { "k": "street", "n": "Långgatan", "p": [-200, 0, 0, 0, 200, 0] },
             { "k": "street", "n": "Tvärgatan", "p": [0, -200, 0, 0, 0, 200] } ] }
```

That is a whole map: two streets that cross. Metres; x grows east, z grows south. `p` is a flat list of points.
Streets join where they share a point. A road's kind `k` is `major`, `street`, `service` or `path` (a path is
walked, not driven).

## What a map may have (all of it can be left out)

| Part | What it is | When it is left out |
| --- | --- | --- |
| `roads[].w`, `.d`, `.n`, `.o`, `.b` | width, 1 when a car may drive it, the name, 1 for one-way, 1 for a bridge | the usual width for the kind; drivable unless a path |
| `buildings` | `{ p, h, c, a, n, t, i, o }`: the ring, the height, a colour 0 to 7, the address, a sign and its kind, holes, an open roof | no houses; 6 m and a colour when only the ring is given |
| `areas` | `{ k, p }`: park, wood, water, pitch, parking, plaza, farm | plain ground |
| `rails`, `barriers` | lines: rail or tram; fence, hedge or wall | none |
| `spots` | `{ k, x, z }`: crossing, signal, bus | none (people then never cross) |
| `landmarks`, `places` | `{ n, t, x, z, b }`: the name, the kind (station, supermarket, fuel, hotel, food …), where | the game makes up the places it always needs: petrol, car wash, garage, dealer, estate agent, scrapyard, at a fitting house or by a street |
| `terrain` | a grid of heights (the form: `state\towns.md`) | flat ground |
| `bounds`, `spawn` | the map's square; where a new game starts | a square round everything; the street nearest the middle |
| `rules` | what is special to this map: `featuredStreets` (a house there is always for sale), `neverForSale` (addresses never sold and never marked) | nothing special |
| `kind`, `attribution` | `real` or `made-up`; the credit line | `real` |

The whole form with every field is in `state\towns.md`. The version `v` is 1; a change to the form that an old file
cannot follow bumps it, and the game then says so.

## What the game does with any map

It builds the walls, the road network, the places (rings), the houses for sale, the jobs, the parked cars, the
traffic and the people from the file alone. The train at a station goes to every other map in the list. A new game
starts in the map marked `start: true` in the config (now Norrköping), else the first.
