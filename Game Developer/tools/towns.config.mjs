// The towns of MrDriver. One line per town: its id (the file's name), the name shown, the country, the centre
// (latitude, longitude) and the radius in metres: the town is the square of 2 × radius round the centre
// (700 m gives 1.4 km by 1.4 km, about 2 km²). Then `npm run town <id>` fetches it from OpenStreetMap into
// public/towns/<id>.json and lists it in public/towns/index.json; the map select screen reads that index.
// Robin, 2026-11-04: Knivsta to start, then Norrköping. The centres are mine (the town centre, about a station).

// `of`: a place that is a part of another town (Robin, 2026-11-30: "Borde inte alla de ställena sitta ihop som
// 'Miami'? Det borde inte vara olika delar"): the start screen lists the town only, and its parts are driven to.
export const TOWNS = [
  { id: 'knivsta', name: 'Knivsta', country: 'Sweden', center: [59.7256, 17.7876], radius: 700 },
  // Norrköping, the whole town (Robin, 2026-11-20: "we need to expand the map. You should be able to drive all the
  // way to Haga, Hageby, Ingelsta, stadiumlagret, eneby"): a 7.2 km square round the same centre as before (so
  // every place keeps its coordinates), from Eneby and Haga in the west to Ingelsta in the north and Hageby in the
  // south. The game builds its picture a 600 m square at a time (src/view/town/chunks.js). Lindö, further east,
  // is not in yet. Before: 1 100 m (2026-11-04, "There needs to be more of the Norrköping map").
  { id: 'norrkoping', name: 'Norrköping', country: 'Sweden', center: [58.5912, 16.192], radius: 3600 },
  // Örnsköldsvik (Robin, 2026-11-30: "Jag vill också ha Örnsköldsvik. Inkludera minst allt kring Tranvägen 7,
  // Willys, Mcdonalds, badhuset, Candy World, Nolaskolan"). `sea`: its bay is the sea's own coast on the map.
  // The square is mine: 8.4 km, from the harbour and the centre north past Tranvägen, which is two kilometres
  // inside its north edge. `spawn`: the town centre.
  { id: 'ornskoldsvik', name: 'Örnsköldsvik', country: 'Sweden', center: [63.2985, 18.716], radius: 4200, sea: true, spawn: [63.2905, 18.716] },
  // Miami (Robin, 2026-11-30: "Lets add Miami to the available towns ... driving on the water around the beach").
  // Which part is mine: an 8.4 km square from Downtown and Brickell in the west over the bay, the port, the
  // causeways and their islands to South Beach and a kilometre and a half of ocean in the east; Fisher Island in
  // the south, the Julia Tuttle Causeway in the north. `sea`: the sea is made from the coastline (tools/sea.mjs).
  // `flat`: level ground (the height source reads the towers as hills). `lang`: English words on the nameless
  // signs and the number first in an address. `lanes`: streets as wide as their lanes. `maxHeight`: its towers
  // stand taller than a Swedish town's 90 m. `noSidewalks`: the map has every pavement as its own way; the game
  // lays its own. `noRails`: the Metromover runs on a viaduct the game does not build. `spawn`: Ocean Drive at
  // 10th Street. `look`: its own colours (src/view/look.js). `gates`: the roads to other towns: `out` is where he
  // drives out (a ring on the road), `in` where he comes in from there. Miami's is Brickell Avenue at the map's
  // south-west corner, the road that becomes US 1 to the Keys.
  { id: 'miami', name: 'Miami', country: 'USA', center: [25.779, -80.155], radius: 4200, sea: true, flat: 0, lang: 'en', lanes: true, maxHeight: 260, noSidewalks: true, noRails: ['light_rail'], spawn: [25.7803, -80.1303], look: 'miami', gates: [{ to: 'sevenmile', out: [25.7564, -80.19523], in: [25.75648, -80.19486] }, { to: 'everglades', out: [25.76731, -80.1955], in: [25.76637, -80.19493] }] },
  // The Keys (Robin, 2026-11-30: "Jag vill att man ska kunna åka ner till The keys också"). Which part is mine: the
  // end of the road, Key West, whole, with Stock Island and the bridge over Boca Chica Channel that the road from
  // Miami comes in on: an 11 km square, most of it sea. `spawn`: Duval Street in the old town. Its gate is the
  // Overseas Highway on Boca Chica Key, east of the bridge: he comes in there and drives the bridge into town.
  // `airport`: the name of its airport (the map has the terminal as a building with no name).
  { id: 'keywest', of: 'miami', name: 'Key West', country: 'USA', center: [24.563, -81.76], radius: 5500, sea: true, flat: 0, lang: 'en', lanes: true, noSidewalks: true, spawn: [24.5545, -81.8018], look: 'miami', airport: 'Key West Airport', gates: [{ to: 'sevenmile', out: [24.57888, -81.70912], in: [24.57928, -81.70846] }] },
  // The Seven Mile Bridge (2026-11-30, mine: the drive down the Keys itself, which Robin's "åka ner till The keys"
  // asks for and the first cut left out): the Overseas Highway from Knights Key at Marathon over eleven kilometres
  // of open sea to Little Duck Key, a twelve-kilometre square with the bridge across it. He drives it on the way
  // from Miami to Key West and back. `only: 'road'`: no train or flight goes to a bridge. Its two gates: the east
  // end on Knights Key (to and from Miami), the west end on Little Duck Key (to and from Key West). `spawn`: the
  // east end, the bridge ahead.
  { id: 'sevenmile', of: 'miami', name: 'Seven Mile Bridge', country: 'USA', center: [24.694, -81.1775], radius: 6200, sea: true, flat: 0, lang: 'en', lanes: true, noSidewalks: true, look: 'miami', only: 'road', spawn: [24.707276, -81.121736], gates: [{ to: 'miami', out: [24.707362, -81.120945], in: [24.707276, -81.121736] }, { to: 'keywest', out: [24.680103, -81.233067], in: [24.680471, -81.232473] }] },
  // The Everglades (Robin, 2026-11-30: "add Everglades to the west of Miami, and that you can drive one of those
  // hover-thingies ... in the swamps and scout for crocodiles. Needs to be swampy and gators. Also gators around
  // the roads outside the city"). Which part is mine: eight kilometres of the Tamiami Trail forty kilometres west
  // of Miami, where the airboat parks are (Coopertown, Gator Park, Everglades Safari Park), with the marsh north
  // and south of it. `swamp`: everything that is not a road, a levee, a house or a wood is shallow water with
  // sawgrass (tools/swamp.mjs): the sea's own machinery, so a boat runs on it and a car is held on the land.
  // `only: 'road'`: no train or flight goes there. Its road is the Tamiami Trail: out of Miami on Southwest 7th
  // Street (one way west) and back in on Southwest 8th (one way east); in the marsh, the Trail's east end.
  // `spawn`: on the Trail by Gator Park. `houseNumbers`: the map has no address out there, so the houses get
  // numbers along the Trail (22000 at the map's east edge and one more every 1.609 m west: Coopertown comes out
  // at 22695, where the real one is 22700).
  { id: 'everglades', of: 'miami', name: 'Everglades', country: 'USA', center: [25.7615, -80.59], radius: 4000, swamp: true, houseNumbers: { from: 22000, per: 1.609 }, flat: 0, lang: 'en', lanes: true, noSidewalks: true, look: 'everglades', only: 'road', spawn: [25.76097, -80.58202], gates: [{ to: 'miami', out: [25.76097, -80.5511], in: [25.76097, -80.5518] }] },
];
