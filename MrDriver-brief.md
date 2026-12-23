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
- 2026-11-20: back to the driving game with a second list of some thirty things (Robin: "Lets leave the branch and
  go back to the MrDriver game"). The list and its order are `Game Developer\docs\plan-drive-2.md` (Robin: "Order
  is good"). The starting car stays the Up (Robin: "Up"). The celebrity's villa in Lindö is a made-up one with no
  name on it (Robin: "Yeah that makes sense"). He starts in a rented flat on Lindövägen. The street game stays on
  its own branch and link.
- 2026-11-21: "Skateboard looks and feels bad. Have a look at the graphics and feeling of it. Also update the
  human models" (Robin). The people and every rider in the driving game are the toy figures he picked for the
  street game the day before; the board was rebuilt, its look and how it rides (mine; group 12 of
  `Game Developer\docs\plan-drive-2.md`).
- 2026-11-21: "Add three teslas, a monstertruck and then publish" (Robin). The Model 3, the Model Y and the
  Cybertruck, and a monster truck (which three and all the numbers are mine; group 13).
- 2026-11-21: fun vehicles for the road; achievements, some of which unlock vehicles that are then bought ("winning
  10, 25, 50 races gets you race cars"; "Finding certain fun vehicles on the map ... could make them unlock"); a
  line on the map on what a store sells; the people "a little slimmer and smaller heads"; a jump on a tap of the
  left thumb on a board or a bicycle, and a trick on a second tap in the air (all Robin; which vehicles, goals
  and numbers are mine; group 14).
- 2026-11-21: of nine things offered to do next, "Do 4,5 and 8" (Robin): a skatepark and ramps, jobs for the new
  vehicles, more hidden vehicles and more goals (group 15; what and how many are mine).
- 2026-11-21: "a driving range you can go to through the menu, to test your vehicles. Also make options with some
  ramps and stuff to jump or skate" (Robin): the test ground, with three layouts (group 16; mine).
- 2026-11-21: the game is "mainly for my brother. He loves cars, vehicles in general, norrköping" (Robin). Of the
  ideas offered: "Do 1,3,4 and 13. I think car meetings are usually at big parkings like ica maxi etc. For 13 i
  want you to look up intersting things in norrköping": a garage to walk through, car meets, deeper tuning, more
  real places with a fact each (group 17; the numbers and which places are mine).
- 2026-11-21: "Try a first person driving also, from inside the car" (Robin): a second view, changed with a
  button (group 18; where the eye sits is mine).
- 2026-11-21: "The buttons on the left side are a bit in the way now", "some grass and textures on the grass
  parts", "check that houses look correct with heights, roofs etc. Check that windows arent clipping in the
  ground" (Robin): group 19 (where the buttons went, the grass's look and the roofs' rule are mine).
- 2026-11-21: "when you choose vehicle in your garage, you should go to driving that immideitly", "see if you
  already own the vehicle in the shop so you dont buy it twice", "vehicle cathegories in the stores", "rails to
  grind on with the skateboard" (Robin): group 20 (the shelves, that an owned vehicle is not sold twice in the hall,
  and how a grind feels are mine).
- 2026-11-23: "Remove the reward cost for hitting your car into things during missions. Its not fun. Instead give
  bonus if you do it in half the time limit (and make it reasonably easy)", "Double the reward money", "Some drives
  are too long", "Add more things you can knock down... Make them occasionally drop money", "Add some money along
  the roads", "Add a grind sound", "Add drifting sound", "Add some ambient background music... more happy, casual
  and more fitting of a car game", "Look especially at bridges" (Robin): group 21. The bonus is half again more,
  the time is reckoned at 18 km/h, a job is 1.7 km at most, and every note and number of the rest: mine. Open for
  him: which of the three songs stays.
- 2026-11-30: "Lets add Miami to the available towns. With new fancy sports cars. Work extra hard on making the
  sports cars look like they do in real life (look up reference pictures)", "other typical fun vehicles that would
  be in Miami, like buggys, tricycles, spyder etc", "different types of boats and other water vehicles for driving
  on the water around the beach", "stations around the beaches where you can rent (or buy permanent vehicle) those
  to go in the water" (Robin): group 22. Which part of Miami, which vehicles, every price and number, that
  Miami's vehicles are sold in Miami, and where the stations stand: mine.
- 2026-12-01: "Make the car sound change when shifting gear" (Robin): group 32. How it sounds: mine.
- 2026-12-01: "Its also very laggy on pc for some reason, very low fps" (Robin): group 33.
- 2026-11-30: "When playing on PC. Driving should be with aswd, and you shift gear with shift, going faster up.
  drifting with spacebar" (Robin): group 31. The gears' speeds and Q to shift down: mine.
- 2026-11-30: "Borde inte alla de ställena sitta ihop som 'Miami'? Det borde inte vara olika delar", "Jag
  vill också ha Örnsköldsvik. Inkludera minst allt kring Tranvägen 7, Willys, Mcdonalds, badhuset, Candy World,
  Nolaskolan" (Robin): group 30. Örnsköldsvik's square and start are mine; Miami is one name in the list, its
  parts still maps of their own until he says how joined he wants them.
- 2026-11-30: "Everglades borde ha mangroves som man åker emellan, alltså som tunnlar osv överallt. Nu är det
  bara ett öppet träsk", "Alligatorer borde också vara större. De är ju generellt sätt större än människor",
  "Saker i världen som man kan köra på för att få pengar borde glittra lite" (Robin): group 29. How the
  channels run, how big an alligator is, and that only what holds money glitters: mine.
- 2026-11-30: "Make the beaches look nice, people tanning, chilling, bathing", "Buggys etc should probably be
  moer convinent and easy on beaches than cars", "Add some life in the water like dolphins and sharks" (Robin):
  group 28. How slow a road car is on sand, the buggy's hire and its price, what stands on a beach, and how the
  dolphins and the sharks behave: mine.
- 2026-11-30: "Make a list of improvements that can be made for the new map and gameplay. Then execute that
  list." (Robin): group 27. The ten things on it and every number in them are mine.
- 2026-11-30: "Fix these things": nothing moves, the animals are not in the way, the boats sound like cars, no
  Cubans among the walkers, no jobs, shops or houses in the Everglades, Key West is the heaviest place, the
  shapes are simple (Robin): group 26. How each was put right is mine. Walter, AD and Gordon, SD could not be
  asked (their chats were not open): the requests wait in `docs\art-demands.md` and `docs\sound-demands.md`.
- 2026-11-30: "add Everglades to the west of Miami, and that you can drive one of those hover-thingies (whatever
  they are called) in the swamps and scout for crocodiles. Needs to be swampy and gators. Also gators around the
  roads outside the city" (Robin): group 25. Which stretch, how the swamp is made, the made-up tree islands,
  every number of the finds, the colours: mine.
- 2026-11-30: "add lots of Miami/Florida vibes to the nature around and the cities. Like cubans smoking cigars,
  flamingos, aligators, lots of plantation etc." (Robin): group 24. Which animals and plants, how many, where,
  and how each looks: mine.
- 2026-11-30: "Jag vill att man ska kunna åka ner till The keys också" (Robin): group 23. That the Keys are Key
  West, that he drives there himself from a ring on Brickell Avenue for nothing, the airport there: mine.
- 2026-12-13: "add a Volkswagen passat (white) to the game. Look up reference pictures and try to make it look as
  similar as possible. Then give my character that car, and also make it the starting car for new players" (Robin).
  This replaces "The starting car stays the Up" of 2026-11-20. Which Passat (the estate of 2015 to 2019), its
  driving numbers, that it costs as little to keep as the Up did, that every earlier game gets one beside its
  cars, and that the Up is now sold for 4 800 kr: mine.
- 2026-12-22: "make massive improvements to the engine sounds and driving sounds. I want you to search online for
  good free sounds to use. Would be even better if there is some variation and also different car sounds... Also,
  look for other radio channels that can be used, so we have music channels as well" (Robin). Which sounds, which
  licences are taken (CC0 and CC BY only), which channels and their order: mine. Every download waits for his OK
  (Robin, 2026-11-04). The station he named from another game is not used: its music and talk are not free.
- 2026-12-22: "Yes" (Robin), to downloading the 79 free sounds of `Game Developer\docs\sound-sources.md` from
  Freesound and to publishing the radio's music channels. Then: "Once you are done i want you to push it to git and
  publish the new version to pages so i can play it when im away from home" (Robin). Which engine each car got, that
  the supercars share one V10, the turbo's whistle, the exhaust's pops, a horn by the kind of vehicle, the car going
  by, every level: mine, and unheard.
- 2026-12-22: "Yeah add the free songs to the station and push/publish" (Robin): the game's own radio stations.
  Which songs (twelve by Kevin MacLeod, free with his name shown), three stations and their names, that a station
  is in the middle of a song when tuned in: mine; the songs were picked unheard.
- 2026-12-22: the test ground is a racing circuit (Robin: "one of those classic racing maps where you go in a big
  arena with some longer paths, some turns, some ramps"), he starts on the road there, and its vehicles are in
  groups ("cathegoriesed and easy to browse"). The circuit's shape, the jumps and the groups: mine.
- 2026-12-22: a skate park on the start screen, where only boards, bicycles and kick-scooters go (Robin: "only
  what makes sense, like skate, bike etc"); in a jump the nose stays up off the ramp and tips forward slowly
  (Robin). The park's things and how fast the nose eases: mine.
- 2026-12-23: the settings can jump to day, evening or night, to show how the town looks (Robin). Only what is
  seen is held, the game's days run on, and it is not saved: mine.
- 2026-12-22: a jump comes from the speed and the slope, never from touching a ramp; a quarter pipe sends a rider
  straight up to do a trick and land back in it, "like in a skategame"; the skate park stands among houses, a
  pitch and woods; after a fall he faces the park (Robin). The numbers and what stands round it: mine.
- 2026-12-22: the repo is https://github.com/RoppenCato/MrDriver (Robin gave the link: "You need to push all your
  changes etc to git"). Open question 1 is answered.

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
