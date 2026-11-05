# The plan for most of the game (approved by Robin, 2026-11-04: "Approved. Go.")

Arthur, GD, 2026-11-04, at Robin's ask: "write me a list of steps of work you're gonna do. It should be many steps
and do most of the game. Break does steps into relevant subtasks also. I will then approve your list or change
something, and you will work without stopping until you are done." His must-haves, word for word:

- "a graphical update so it doesnt look so bland, square and boring. It needs some roundness and ambience."
- "make stores and other places have a purpose. That you can buy stuff etc."
- "make a massive graphical update to cars so its not just a block."
- "create the shop where you can buy cars and customize"
- "create some sort of menu where you can select car etc."
- "Think through a good gameplay loop and add it."
- "test properly"

Nothing here is started before his yes (the skill `chapter-plan`). Then: one step at a time, in order, tests green,
a commit per sub-item group, pictures into the chat at each step's end, `docs\state\` and the playtest book kept
current. What needs Robin is collected and never waited on: a stand-in or a default goes in meanwhile.

## Where it stands (Arthur, GD, 2026-11-05)

Every step is built and committed, one or more commits a step (`git log`), tests green (175), each screen seen in the
pane at 412 by 915. "Checked" waits for Robin's phone. Open, and why:

- the horn as a choice of three (step 9): one horn for now; three come with Gordon, SD's sounds
- music (step 14): four soft chords on the start screen as a stand-in; a menu theme and a driving radio, three
  versions each for Robin to pick, are Gordon, SD's
- the studios' work (steps 3, 4, 9, 10, 14): the shapes, colours and sounds are the GD's stand-ins; the requests
  wait in `docsequests\` until Walter, AD's and Gordon, SD's chats are open
- a public link (step 17): Robin runs the publish command (his Cloudflare login)
- Robin's rounds on his phone into the playtest book (step 16)

Legend: `[ ]` open, `[x]` done. Who: GD, AD (Walter), SD (Gordon). Chapter: which chapter of `chapters.md` it serves.

## The gameplay loop (mine, for Robin's brother who loves driving and cars)

Start in Norrköping with the white Up and a little money. Jobs appear around town: a taxi fare at the station,
groceries from ICA to a real street address, a hot pizza from a pizzeria, a street race through the centre, a
customer's car to deliver without a scratch. Each pays kronor and experience, more for speed and care. The money
goes to the places that make the car yours: fuel and a wash at the petrol station, paint, rims and engine parts at
the garage, a new car at the dealer. A higher level opens better-paying jobs and better cars. A house gives a start
spot and garage places, and is where you switch cars. Three daily challenges give a reason to come back each day.
No game over: a late or rough job pays less.

## The steps

1. `[x] Built` `[ ] Checked` · GD · **Set up the long run** (ch. 1)
   - `[x]` open Walter, AD's and Gordon, SD's chats (the app refused over Remote Control; on refusal again, Robin
     types one line on the PC, and meanwhile the GD makes the art and sound stand-ins in code)
   - `[x]` their first requests: the look (three stills), the car kit and hero cars, the menu kit and place icons;
     the engine set, the UI sounds, the music (three pieces each)
   - `[x]` this plan into the chapter files with Built and Checked boxes; `autonomous.md` updated

2. `[x] Built` `[ ] Checked` · GD · **Speed and room to grow** (ch. 1), first, because every later step adds detail
   - `[x]` each town cut into 200 m tiles, one mesh per kind per tile, so the phone draws only what is in view
   - `[x]` automatic quality: the first seconds' frame times pick high, medium or low (shadows, pixel ratio, draw
     distance, how dense the props are); a setting overrides it
   - `[x]` the frame log and the error log readable on the phone, from the settings
   - `[x]` budgets in the tests: triangles and draw calls per town and per quality, the first load's size

3. `[x] Built` `[ ] Checked` · GD, AD · **The look: round, warm and alive** (ch. 1)
   - `[x]` light and sky: a time of day (morning, golden afternoon, evening, night) with the sun's colour and angle,
     a sky with a sun disk and soft drifting clouds, fog that matches; a warm afternoon as the default
   - `[x]` night: windows lit here and there, street lamps glowing, headlights lighting the road ahead
   - `[x]` roundness: trees with smooth round crowns in several kinds (birch, pine, maple), bushes and flower beds,
     rounded kerbs, roof overhangs, rounded props
   - `[x]` Swedish character: white corner boards and window frames on red wooden houses, doors on the street side,
     shop fronts with big windows and coloured awnings, balconies on apartment blocks, tile and metal roofs
   - `[x]` street props: benches, bins, bike stands, bus shelters, flags at landmarks, road signs
   - `[x]` water that moves and glints; soft darkening at the foot of buildings and under trees
   - `[x]` the look as data (one palette and light file), so the AD's pick is one file
   - needs: AD three stills of a Norrköping street (big work), Robin picks; mine meanwhile

4. `[x] Built` `[ ] Checked` · GD, AD · **Cars that look like cars** (ch. 3)
   - `[x]` a car builder in code: rounded body shells from side and top profiles, wheel arches, bumpers, glass with
     frames, light clusters, mirrors, door lines, rims with spokes, tyres with sidewalls
   - `[x]` the white VW Up built properly first, then a line-up of eight to ten cars across classes: small, hatch,
     hot hatch, estate, saloon, van or pickup, classic, sports, electric
   - `[x]` each car its own driving numbers (speed, pull, grip, weight, turning), so they drive differently
   - `[x]` paint finishes (gloss, metallic, matte), dirt that builds up, scuffs after hard hits
   - `[x]` parts that show on the car: rims, spoilers, lowering, window tint, stripes, roof box, number plate
   - `[x]` the parked cars drawn from the same line-up, in many colours
   - needs: AD the hero cars as small models to replace the built ones (three concepts for the Up first); the
     builder stays for parked cars, traffic and customizing

5. `[x] Built` `[ ] Checked` · GD · **The rules of the game and the save** (ch. 2)
   - `[x]` a pure rules module: the wallet in kronor, the driver's level and experience, owned cars and parts,
     houses, fuel, condition, stats; every action and its events tested in Node
   - `[x]` the save on the phone with a version and a migration for each change; a broken save gives a fresh
     start, never a crash; a backup code to copy the save to another phone
   - `[x]` the HUD: money, level bar, fuel gauge, condition

6. `[x] Built` `[ ] Checked` · GD · **Finding the way: map and GPS** (ch. 2)
   - `[x]` real addresses: the towns refetched with house numbers and the car places (dealers, garages, car washes,
     estate agents)
   - `[x]` the road network from the data: junctions, one-way streets
   - `[x]` route finding along the roads; a GPS line on the road, an arrow and the distance at the top
   - `[x]` a minimap in the corner; a full map screen with places, jobs and houses; tap a place to route to it

7. `[x] Built` `[ ] Checked` · GD · **Places with a purpose** (ch. 2)
   - `[x]` a drive-in spot at each place's entrance: a glowing ring on the ground; stop in it and the place opens
   - `[x]` petrol stations: fuel, the car wash, a snack that gives a short boost
   - `[x]` supermarkets: grocery deliveries start here; pizzerias and burger places: food deliveries
   - `[x]` the station: taxi passengers wait here, and the train takes you to the other town
   - `[x]` the garage (verkstad): repairs, paint, parts; the car dealer: buy, sell and test drive
   - `[x]` the estate agent: houses; the hotel: sleep to morning; pharmacies: careful deliveries
   - `[x]` a place a town lacks (a dealer in Knivsta) is set at a fitting real building and marked as made up
   - `[x]` fuel and condition, mild: the tank lasts a long drive, an empty tank limps to a station; hard hits wear
     the car, which lowers its top speed and the pay until repaired

8. `[x] Built` `[ ] Checked` · GD · **Jobs: the heart of the loop** (ch. 2)
   - `[x]` taxi: a passenger at a place to another place, a tip for speed and a smooth ride
   - `[x]` deliveries: groceries from a supermarket to an address; fragile ones pay for no crashes
   - `[x]` food: a hot pizza with a clock
   - `[x]` street races: checkpoints through town against the clock, then against your own best as a ghost car
   - `[x]` car deliveries for the dealer: drive a customer's car to them without a scratch, so you get to drive
     cars you do not own yet
   - `[x]` the job board: up to three jobs near you on the map, new ones as you finish; pay by distance, time, care
     and level; one to three stars per job
   - `[x]` three daily challenges with a bonus; a job-done screen with the stars and the money
   - `[x]` a guided first fare for a new player

9. `[x] Built` `[ ] Checked` · GD, AD · **The car dealer and the customizing shop** (ch. 3)
   - `[x]` the dealer: a showroom with the car on a turntable, cars by class and price, stat bars, a test drive
     round the block, buy, and trade in your old car
   - `[x]` customizing at the garage: paint colour and finish, rims, tyres, spoiler, lowering, tint, stripes, the
     number plate's text, the horn
   - `[x]` performance parts in levels: engine, tyres, brakes, weight; each with its price and the stat bars moving
   - `[x]` everything previewed live on the turntable before you pay
   - needs: AD the shop's look and icons; SD the cash register, the door

10. `[x] Built` `[ ] Checked` · GD, AD · **Menus: car select and the rest** (ch. 3)
    - `[x]` the start screen: continue, pick a town, the garage, settings
    - `[x]` the garage: your cars on a turntable, swipe between them, pick the one to drive, its stats, to the shop
    - `[x]` the pause menu: the map, the garage (switch cars at home or at a garage), settings, back to the start
    - `[x]` settings: sound and music volumes, quality, steering sensitivity, touch or tilt steering, reset the save
    - `[x]` all made for a phone: big buttons, a few things per screen
    - needs: AD the menu kit (buttons, panels, the font's look)

11. `[x] Built` `[ ] Checked` · GD · **Houses: start from your own home** (ch. 4)
    - `[x]` houses for sale: real homes with their address, priced by size and part of town, a "till salu" sign
    - `[x]` buy at the estate agent or by stopping at the sign
    - `[x]` a house gives a start spot, garage places for more cars, and a small daily income
    - `[x]` choose where to start when the game opens

12. `[x] Built` `[ ] Checked` · GD · **Two towns, one game** (ch. 2)
    - `[x]` the wallet, the cars and the level shared across Knivsta and Norrköping
    - `[x]` the train between the towns from each station; Norrköping as the start town

13. `[x] Built` `[ ] Checked` · GD · **Life in the streets** (ch. 5)
    - `[x]` traffic: cars driving the real streets, stopping at junctions and behind you, turning; a crash costs
    - `[x]` people walking the pavements and crossing at the zebra crossings
    - `[x]` the amount set by the quality level

14. `[x] Built` `[ ] Checked` · SD, GD · **Sound** (ch. 1 to 3)
    - `[x]` the engine per car class following speed and load, idle, tyres on gravel and grass, skids, crashes by
      strength, the horn
    - `[x]` UI: taps, the cash register, job done, level up, a shop's door
    - `[x]` ambience by place: town hum, birds near parks
    - `[ ]` music: a menu theme and a driving radio, three pieces each, Robin picks
    - `[x]` stand-ins made in code until Gordon, SD's land; free sounds downloaded only with Robin's OK
    - `[x]` mute and volumes in the settings; `?mute=1` respected

15. `[x] Built` `[ ] Checked` · GD · **Feel and juice** (ch. 2)
    - `[x]` a handbrake drift (a double tap on BRAKE), tyre marks and smoke, sparks on hits, a little camera shake
    - `[x]` jumps over crests with a bounce on landing
    - `[x]` money popping up, the level-up moment, a satisfying job-done screen

16. `[x] Built` `[ ] Checked` · GD · **Testing properly** (all the way through, and a full pass at the end)
    - `[x]` every rule tested headless: money, jobs, shops, parts, houses, fuel, the save and its migrations, routes
    - `[x]` a bot driver that takes jobs in both towns over many seeds on the real streets and reports stuck spots,
      unreachable places and the money per hour (the balance)
    - `[x]` a town audit: every place, entrance and house reachable by road from every start; no entrance inside a
      building
    - `[x]` a scripted playthrough in the pane at phone size: start, a fare, paid, a shop, a purchase, the new car
      driven; screenshots of every screen; no console errors
    - `[x]` performance measured in both towns at each quality; budgets enforced
    - `[x]` a test page with every car and part on a turntable for review
    - `[ ]` Robin's rounds on his phone into the playtest book

17. `[x] Built` `[ ] Checked` · GD · **Ready for his brother**
    - `[x]` installable with its icon and name, plays offline
    - `[ ]` a public link (Cloudflare Pages: Robin runs one command, his login)
    - `[x]` a short how-to-play screen; the template harvested

## Assumptions (mine, Robin may change any)

1. The game's words in Swedish, since it is for his brother (today they are English).
2. Money in kronor; a first upgrade within about ten minutes of play.
3. Fuel and wear are on, mild; a setting turns them off.
4. Real car makes and models while the game is private; renamed lightly if it goes public.
5. No real person's address is marked in the game: his brother's home is a house he can buy on his street.
6. The start town is Norrköping; Knivsta from the station or the start screen.

## Waits for Robin, never blocking

- The two studio chats opened (if the app refuses again).
- His pick of the look, of the Up's concept, of the music.
- An OK for each free sound to download.
- The publish command.
