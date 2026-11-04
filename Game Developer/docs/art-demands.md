# What art the game needs, in what order, for Walter, AD

The Game Developer's list of what to make, in waves, each wave tagged with its chapter; the budgets at the top are the
Game Developer's to set and confirm, and the studio delivers inside them (or asks first). How the game draws things is
in `docs\state\client.md` and `docs\state\art.md`; the studio's own direction sheet is `..\..\Art Director\docs\direction.md`.

This game is 3D and low-poly: there are no sprite sheets. The town is built from the map data in code
(`src\view\townMesh.js`), so the town's look is a **palette and a set of shapes** (the colours of walls, roofs, roads,
grass, water, trees; the shape of a tree; how a roof is cut), not a drawing. The car and any prop are **small glTF
models** (`.glb`), or shapes and colours written as a spec the GD builds in code, the studio's call.

## The budgets (GD, 2026-11-04; mine until felt)

- **The judging size**: 412 by 915 upright on Robin's phone, and 915 by 412 sideways; judged in the real scene (a
  Knivsta street, the car in the middle, the HUD on).
- **File form**: glTF binary (`.glb`), no textures or one small palette texture (256 by 256 PNG); vertex colours
  preferred; flat shading; Y up, metres, the car's nose toward -Z, the ground at Y = 0.
- **Sizes**: the car under 3 000 triangles and under 200 kB; a prop under 500 triangles and 50 kB; the icon 512 by 512
  PNG under 60 kB; the first load under 1 MB in all.
- **Memory**: no texture bigger than 512 by 512; a town is already about 400 000 triangles, so props are instanced
  (one geometry, many copies) and kept small.
- **Motion**: none needed in wave 1; the wheels turn in code.

## Wave 1 (chapter 1): the look, the car, the menu

| Piece | What | Size on screen | Big work? |
| --- | --- | --- | --- |
| The look | three stills of a Knivsta street with the car and the HUD, at the judging size: the palette, the light, the sky, the roof shapes, the trees | full screen | yes: three concepts |
| The car | the player's car: **a white 2012 Volkswagen Up** (Robin, 2026-11-04), low-poly; the stand-in in `src\view\carMesh.js` has its size and silhouette | about 120 px long on screen | yes: it is the hero; three concepts of how low-poly an Up can be and still be an Up |
| The town's palette | the colours and heights of the eight building kinds, roads, paths, grass, parks, woods, water, lots; delivered as a JSON of hex colours the GD drops into `townMesh.js` | the whole town | no (it follows the look) |
| The UI kit | the touch zones, the speed, the town's name, the menu button, the town cards, the loading line | the HUD and the menu | no |
| The icon | the app's icon, 512 and 192 | the home screen | no |

## Wave 2 (chapter 2): headline

Checkpoints and markers on the streets, a finish, a clock; a second car.

## Rules for every piece

Judged at the judging size in the real scene (the GD can load a `.glb` into a test page on request); whole folders
delivered into `out\<name>\` with a NOTES.md and a picture into the chat; small files; nothing from other games
without its origin written down.
