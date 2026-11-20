# MrDriver: the brief

Robin's decisions on the game, each with his name and the date, in his words. The studios read this first every
session. What is not decided is under "Open questions" or in `Game Developer\docs\idea-bank.md`, never here as if it
were decided. Started 2026-11-04 from the template at `C:\dev\2D game template`.

## In one line

(Robin, 2026-11-04): "a driving game set in real towns, using OpenStreetMap data." Arcade car physics, free driving
around town.

## Where it is played

(Robin, 2026-11-04): "playable on phone with easy controls like turning left, turning right by touching left/right
part of screen, gas/break in bottom." Mine: in the phone's browser, installable, and it also runs on a computer with
the arrow keys. The device he judges on, the weakest device, where it is published: open questions 3 and 4.

## The towns and the data

- (Robin, 2026-11-04): "Fetch roads and building footprints from OpenStreetMap via the Overpass API
  (`overpass-api.de` is allowed in my Settings > Capabilities). Process each town into a compact data file bundled
  with the game."
- (Robin, 2026-11-04): "A map-select screen with several towns, set up so adding a new town later is easy." A town is
  one line in `Game Developer\tools\towns.config.mjs` and one command.
- (Robin, 2026-11-04): "Roughly a town centre (about 1–2 km²) to keep it light." Mine: a square of 1.4 km round the
  centre, about 2 km². Norrköping is the exception (Robin, 2026-11-04: "There needs to be more of the Norrköping map
  btw. He lives between lindövägen and Norrköpings Tidningar kind of", on Östra Promenaden): a 2.2 km square, about
  5 km², from the station to Lindövägen. His brother's street is the first house of chapter 4.
- (Robin, 2026-11-04): "Knivsta to start, then Norrköping."
- (Robin, 2026-11-04): "Also needs some obvious landmarks like trainstation, Ica, Willys etc." Mine: the landmarks
  come from the map data too (the station, supermarkets, petrol stations, pharmacies, churches, schools, hotels,
  the town hall and such, up to 90 a town), each with a sign over its building in the brand's colours, the shop's
  roof in that colour, and its name under the street while the car passes.

## Alone or with friends

Open question 2. Mine, until then: solo; the simulation is a pure step from the start, so a shared town later is an
addition, not a rewrite.

## How it plays

- **The view** (mine, 2026-11-04): a chase camera behind and above the car, a little higher when the phone is upright.
- **The input** (Robin, 2026-11-04): touch the left or right part of the screen to steer, gas and brake at the bottom.
  After his first drive (Robin, 2026-11-04: "You cant gas and steer at the same time. I think maybe you should just
  tap the break or gas a number of times to increase/decrease speed?"): the pedals are tapped. A tap on GAS steps
  the speed up a notch (0, 15, 30, 50, 70, 90 km/h; mine until felt), a tap on BRAKE steps it down, below 0 backs
  up, holding BRAKE stops; the car holds the notch by itself, so both thumbs steer. Arrows or WASD and Space on a
  computer.
- **The ground** (Robin, 2026-11-04: "is it possible to get height difference and some invisble walls at places you
  shouldnt drive? Maybe slow down on grass"): the towns have their real heights (from the Terrain Tiles dataset; mine:
  the source), downhill rolls and uphill holds back; walls along the rails (open at the crossings), the water, the
  fences, hedges and walls of the map, and the trees; on grass the top speed is 35% and the car loses speed fast.
- **The world** (Robin, 2026-11-04): the real street layout; "buildings as extruded blocks from their footprints (if
  that works)". It works: every building is a block pulled up from its footprint, with its height from the map data
  or a usual height for its kind.
- **Getting stronger, and losing** (Robin, 2026-11-04, for his brother in Norrköping who "lovea driving and cars"):
  "doing different driving missions, earning money and buying cars/customizing cars. Maybe buy houses at different
  places so you can start from your houses." Chapter 1 is free driving; the missions and the money are chapter 2,
  the cars chapter 3, the houses chapter 4 (`Game Developer\docs\chapters.md`). No losing: a mission failed is money
  not earned (mine).
- **The save** (mine, 2026-11-04): nothing to save in chapter 1; settings will carry a version from their first day.
- **How the player is guided**: the town's name and the street under the car, nothing more (mine).
- **Day and night, weather**: open (idea bank).

## The look and the sound

- **The look** (Robin, 2026-11-04): "Stylized low-poly 3D in Three.js." Mine until the Art Director's three stills:
  flat faces, no textures, a pastel palette; the Art Director's direction replaces it. His references: open question 5.
- **Drawn or modelled** (mine, 2026-11-04): modelled, low-poly; the town is built from the data in code; the car and
  the props come as small glTF models or as shapes and colours in code, the Art Director's call.
- **The car** (Robin, 2026-11-04): "a white volkswagen up 2012".
- **The music**: open question 6. **The sound effects** (Robin, 2026-11-04): "have the SD find some free car driving
  sounds to use"; mine: an engine that follows the speed, a bump, a tap.

## The work

- **Chapter 1** (mine, from Robin's words, 2026-11-04): drive around Knivsta and Norrköping on the phone with the
  touch controls, with the real look and sound of it; `Game Developer\docs\chapters.md`.
- **What the Game Developer may do alone**: open question 7; until then the default: anything on the chapter's
  checklist that needs no decision of Robin's; `Game Developer\docs\autonomous.md`.
- **The studios**: Arthur, GD; Walter, AD; Gordon, SD (named 2026-11-04).

## Decisions since the start

A line each, newest at the bottom: the date, the decision, Robin's words.

- 2026-11-04: the game set up from the template; the answers above are from Robin's first message.
- 2026-11-04: "Can you make some nicer graphics once you got it working?": a first graphics pass by the Game
  Developer the same evening (mine); the Art Director's three stills decide the look.
- 2026-11-04: "Also needs some obvious landmarks like trainstation, Ica, Willys etc.": landmarks with signs.
- 2026-11-04, the first playtest: the pedals tapped (speed notches), heights, walls where you shouldn't drive, a
  harder slowdown on grass (his words in `Game Developer\docs\playtests.md`, round 1).
- 2026-11-04, round 2: "Hills feel too mild" (the notch now gives way on a climb; the relief drawn and felt 1.5 times,
  mine), "the roads seem to have some wrong color at places" (fixed), and **the car is a white Volkswagen Up 2012**
  (Robin): a stand-in in its shape in code now; Walter, AD's three concepts start from it.
- 2026-11-04: "have the SD find some free car driving sounds to use" (Robin): Gordon, SD's first task; his chat waits
  for a message typed on the PC.
- 2026-11-04, the plan for most of the game (Robin): "a graphical update so it doesnt look so bland, square and boring.
  It needs some roundness and ambience", "make stores and other places have a purpose. That you can buy stuff etc.",
  "make a massive graphical update to cars so its not just a block", "create the shop where you can buy cars and
  customize", "create some sort of menu where you can select car etc.", "Think through a good gameplay loop and add
  it", "test properly". The list is `Game Developer\docs\plan-the-game.md` (Robin, 2026-11-04: "Approved. Go."), with
  its six assumptions accepted as written: Swedish words, kronor, mild fuel and wear, real car makes while private, no
  real person's address marked, Norrköping as the start town. The work runs without stopping.
- 2026-11-04: the game is for Robin's brother in Norrköping, who loves driving and cars: missions, money, cars to buy
  and customize, houses to buy and start from (Robin's words above). "How can you improve the graphics? Right now its
  very blocky and plain": a second graphics pass by the Game Developer (mine): windows, gabled roofs, chimneys,
  parapets, parked cars, street trees, crossings, traffic lights, bus stops, a patchwork ground.

- **A second game on a branch, "På gatan"** (Robin, 2026-11-20): "The branch is a "gta-style" game of the game we
  have. So we use the map etc but the playstyle should be more like gta. Walking around with a character, stealing
  cars etc." "You can probably look at my new Drok game for some handling ideas to control character." It is on the
  branch `gatan` with its own link; the driving game above stays as it is. What Arthur, GD chose where he did not
  say (no weapons, nobody hurt, three stars, the name) is in `Game Developer\docs\plan-gatan.md` and is his to
  change.
- **"På gatan" is about hidden aliens; the police are off for now; any map can be used** (Robin, 2026-11-20, after
  his first try): "there needs to be some sort of fighting. Im thinking skip the police for now and add some sort of
  monsters in the world. Also the system needs to be separated from the maps so that any maps can be used. And make
  a nicer character model and better models for people walking around. Maybe its a secret alien invasion where some
  pedestrians are hidden aliens". What Arthur, GD chose where he did not say (fists and feet only, a real person is
  never hurt, the tell and the finder, three kinds, waves, fainting, the made-up town "Rutstad") is in
  `Game Developer\docs\plan-gatan-2.md` and is his to change. The form of a map: `Game Developer\docs\map-format.md`.
- **A game loop, and a shop that is always there** (Robin, 2026-11-20, after playing "På gatan"): "There needs to
  be a good gameloop. That you get money doing things. Then you have a shop you can always access to buy cars, or
  upgrade parts of the cars you own." What Arthur, GD chose where he did not say (three tasks that pay, the shop
  behind the money, a bought car brought to him, a bull bar as a part against the aliens, the sums) is in
  `Game Developer\docs\state\street.md`, "The loop", and is his to change.
- **What pays, and a clean screen** (Robin, 2026-11-20): "I think money could made from things like: Taking driving
  missions, driving people to places like an uber. Timed races. Finding hidden cash at random areas when walking.
  Finding aliens and beating them (needs to be ways to figure out if someone is an alien). other ways?" and "make
  sure that nothing on the screen overlaps with others". The first two were in the game (the job board) and are
  now in the shop and the tasks; hidden cash and four signs of an alien are new; the screen is laid out in two
  flows and checked by a tool. Which signs, the sums and the list of "other ways" (idea bank 29) are Arthur, GD's.
- **Three more ways to earn** (Robin, 2026-11-20, of Arthur, GD's list of six): "Do the first three": a wanted alien
  with a big bounty marked on the map, people in trouble to save, and parcels to carry on foot. Built; the sums,
  the times and the words are Arthur, GD's.
- **The characters are not to look like old computer graphics** (Robin, 2026-11-20, of the first new figures): "Can
  you choose some more interesting art direction for characters? It looks very old time computer graphics now".
  Arthur, GD chose a toy look ("Leksak": big heads, a dark line, flat steps of light) and showed two more ("Serie",
  "Kantig"). **Robin picked the first** (2026-11-20, of the three stills): "Yeah 1 seems easier to play with also".
  The other two stay as a switch in the settings until he says otherwise.

## Open questions

Numbered, so Robin can answer any of them whenever he likes. Each with who asked and when. Answered ones move up into
their section with the date.

1. The GitHub repo: a link, or no GitHub for this game? (Arthur, GD, 2026-11-04; local git only until then.)
2. Alone, or with friends? Solo for now, solo with co-op in mind, or friends from the start? (Arthur, GD, 2026-11-04)
3. Which phone does Robin judge on, and what is the weakest device it must run on? (Arthur, GD, 2026-11-04)
4. Published on Cloudflare Pages from the first playable build, or the LAN link only until chapter 1 is done?
   (Arthur, GD, 2026-11-04)
5. The look: two or three games or pictures Robin loves the look of, and one he does not. (Arthur, GD, 2026-11-04)
6. The music: a reference track, or three one-minute pieces first; or no music in chapter 1. (Arthur, GD, 2026-11-04)
7. What the Game Developer may do alone in a long session: the default (anything on the checklist that needs no
   decision of his), or only fixes and tests? (Arthur, GD, 2026-11-04)
8. Is "MrDriver" the name, or a working title? (Arthur, GD, 2026-11-04)
