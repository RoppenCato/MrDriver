// The towns of MrDriver. One line per town: its id (the file's name), the name shown, the country, the centre
// (latitude, longitude) and the radius in metres: the town is the square of 2 × radius round the centre
// (700 m gives 1.4 km by 1.4 km, about 2 km²). Then `npm run town <id>` fetches it from OpenStreetMap into
// public/towns/<id>.json and lists it in public/towns/index.json; the map select screen reads that index.
// Robin, 2026-11-04: Knivsta to start, then Norrköping. The centres are mine (the town centre, about a station).

export const TOWNS = [
  { id: 'knivsta', name: 'Knivsta', country: 'Sweden', center: [59.7256, 17.7876], radius: 700 },
  // Norrköping, the whole town (Robin, 2026-11-20: "we need to expand the map. You should be able to drive all the
  // way to Haga, Hageby, Ingelsta, stadiumlagret, eneby"): a 7.2 km square round the same centre as before (so
  // every place keeps its coordinates), from Eneby and Haga in the west to Ingelsta in the north and Hageby in the
  // south. The game builds its picture a 600 m square at a time (src/view/town/chunks.js). Lindö, further east,
  // is not in yet. Before: 1 100 m (2026-11-04, "There needs to be more of the Norrköping map").
  { id: 'norrkoping', name: 'Norrköping', country: 'Sweden', center: [58.5912, 16.192], radius: 3600 },
  // Miami (Robin, 2026-11-30: "Lets add Miami to the available towns ... driving on the water around the beach").
  // Which part is mine: an 8.4 km square from Downtown and Brickell in the west over the bay, the port, the
  // causeways and their islands to South Beach and a kilometre and a half of ocean in the east; Fisher Island in
  // the south, the Julia Tuttle Causeway in the north. `sea`: the sea is made from the coastline (tools/sea.mjs).
  // `flat`: level ground (the height source reads the towers as hills). `lang`: English words on the nameless
  // signs and the number first in an address. `lanes`: streets as wide as their lanes. `maxHeight`: its towers
  // stand taller than a Swedish town's 90 m. `noSidewalks`: the map has every pavement as its own way; the game
  // lays its own. `noRails`: the Metromover runs on a viaduct the game does not build. `spawn`: Ocean Drive at
  // 10th Street. `look`: its own colours (src/view/look.js).
  { id: 'miami', name: 'Miami', country: 'USA', center: [25.779, -80.155], radius: 4200, sea: true, flat: 0, lang: 'en', lanes: true, maxHeight: 260, noSidewalks: true, noRails: ['light_rail'], spawn: [25.7803, -80.1303], look: 'miami' },
];
