# What art the game needs, in what order, for Walter, AD

The Game Developer's list of what to make, in waves, each wave tagged with its step of `plan-the-game.md` (approved by
Robin, 2026-11-04); the budgets at the top are the Game Developer's to set and confirm, and the studio delivers inside
them (or asks first). How the game draws things is in `docs\state\art.md`; the studio's direction sheet is
`..\..\Art Director\docs\direction.md`.

This game is 3D and low-poly: no sprite sheets. The town is built from map data in code (`src\view\townMesh.js`), so
the town's look is **data**: a palette and a light set (`src\view\look.js`), which the AD's pick replaces. Cars and
props are **small glTF models** (`.glb`) in the form below, or specs the GD builds in code; the studio's call. The GD
builds stand-ins in code for everything, so nothing waits.

## The budgets (GD, 2026-11-04; mine until felt)

- **The judging size**: 412 by 915 upright on Robin's phone, in the real scene (a Norrköping street, the car, the HUD).
- **Models**: glTF binary, Y up, metres, the car's nose toward -Z, the ground at Y = 0; flat or smooth shading as the
  look wants; vertex colours or one 256 px palette texture; no other textures.
- **A car model's form** (so the game can paint it, steer its wheels and fit its parts): nodes named `body` (its
  painted material named `paint`), `glass`, `lights_front`, `lights_rear`, `wheel_FL`, `wheel_FR`, `wheel_RL`,
  `wheel_RR` (each wheel's origin at its hub), and empties `mount_spoiler`, `mount_roof`, `mount_plate_rear`.
  Under 6 000 triangles and 300 kB a hero car; under 1 500 triangles a traffic or parked car.
- **Props**: under 500 triangles, under 50 kB; instanced by the game.
- **UI**: the menu kit as colours, corner radii and the font's look (the game draws it in HTML and CSS); icons for the
  map as 64 px PNG or SVG, under 10 kB each.
- **The first load**: under 1.5 MB with art; a car loads when it is first shown.

## Wave 1 (steps 3, 4, 9, 10): the look, the cars, the shop and menus

| Piece | What | Big work? |
| --- | --- | --- |
| The look | three stills of a Norrköping street at the judging size, warm afternoon: palette, light, sky, roofs, trees; delivered as `look.json` (the keys of `src\view\look.js`) plus the still | yes: three concepts, Robin picks |
| The white VW Up | Robin's car (Robin, 2026-11-04: "a white volkswagen up 2012"), in the car form above | yes: three concepts of how low-poly an Up can be and still be an Up |
| The line-up | the other nine cars of `src\rules\data\cars.js`, in the car form | no, once the Up is picked |
| Parts | rims (six designs), spoilers (three), a roof box | no |
| The shop and menu kit | colours, panels, buttons, the turntable's floor and light | no |
| Map icons | one per kind of place (fuel, supermarket, food, station, garage, dealer, estate agent, hotel, pharmacy, house, job) | no |
| The icon | the app's icon, 512 and 192 | no |

## Wave 2 (step 13): life in the streets

People walking (a few figures in two or three outfits), a bus, street props (benches, bins, bike stands, a bus
shelter) if the code-built ones are not good enough.

## Wave 3 (groups 22 to 26): Florida. Not yet asked: Walter, AD's chat was not open on 2026-11-30

To send to Walter, AD as they stand, when his chat is open.

```
Request: the Everglades' look  (drive 2, wave 3)
For: the whole picture in the marsh, from an airboat and from the road, at 412 × 915
Exists now: LOOKS.everglades in src\view\look.js (dark water, olive banks), sawgrass and lily pads in
  src\view\town\props.js (reed, lily); pictures docs\pictures\everglades3-airboat.jpg, live5-safari.jpg
Budget: colours and a few instanced shapes; a clump of sawgrass is 7 triangles and stands by the ten thousand
Decided: "Needs to be swampy and gators" (Robin, 2026-11-30)
Yours to choose: every colour, the water, the grass, the sky's light out there, the tree islands
Reference: none from Robin yet
Needed: when you can; the game runs with the stand-in
Big work? yes: three stills first
```

```
Request: Florida's animals and plants  (drive 2, wave 3)
For: the streets and shores of Miami and Key West and the marsh: a flamingo (standing, feeding, legs that step),
  an alligator and a crocodile (a body and a tail that swings), a mangrove, a palmetto, a banana plant, a palm
Exists now: src\view\animals.js and src\view\town\props.js; pictures docs\pictures\live1-flamingos.jpg,
  live2-crossing.jpg, florida2-flamingos.jpg
Budget: a flamingo 310 triangles, an alligator 580, a palm 100, a palmetto 18; no textures
Decided: "flamingos, aligators, lots of plantation" (Robin, 2026-11-30)
Yours to choose: the shapes and colours; how the legs and the tail are cut for moving
Needed: when you can
Big work? no
```

```
Request: Little Havana  (drive 2, wave 3)
For: the domino table on the pavement (four men, two cigars) and the walkers with straw hats
Exists now: the box men in src\view\town\props.js (domino); the figure's straw hat and cigar in
  src\view\figures.js; pictures docs\pictures\florida4-domino.jpg, live3-cuban.jpg
Budget: a table with its four men under 700 triangles; the hat and the cigar are one part each of the figure
Decided: "cubans smoking cigars" (Robin, 2026-11-30)
Yours to choose: everything else; the seated men could be the game's own figures, seated
Needed: when you can
Big work? no
```

```
Request: the beach and the sea's animals  (drive 2, wave 3, group 28)
For: South Beach from a car on the sand and from a boat off it, at 412 × 915
Exists now: four camps and three lifeguard towers in src\view\town\props.js, the surf in
  src\view\town\ground.js, bathers, a dolphin and a shark in src\view\animals.js; pictures
  docs\pictures\beach1-life.jpg, beach3-tower.jpg, beach4-dolphins.jpg, beach5-shark.jpg
Budget: a camp under 330 triangles (there are 760 in Miami), a tower under 260, a bather under 100 with its
  arms as their own shape, a dolphin and a shark under 200 each; the dolphin's middle at the water's level
Decided: "Make the beaches look nice, people tanning, chilling, bathing", "life in the water like dolphins
  and sharks" (Robin, 2026-11-30)
Yours to choose: the people (they are box figures now, as the town's), what a camp holds, the towers' colours,
  the surf and the sand, how a dolphin and a shark look
Reference: none from Robin yet
Needed: when you can; the game runs with the stand-ins
Big work? the people on the beach yes: three stills first; the rest no
```

## Rules for every piece

Judged at the judging size in the real scene (the GD's test page `?page=cars` shows any car on a turntable); whole
folders delivered into `out\<name>\` with a NOTES.md and a picture into the chat; small files; nothing from other
games without its origin written down.
