# The driving game, the second list (the branch `main`)

Robin, 2026-11-20: "Lets leave the branch and go back to the MrDriver game. There are things we can improve." He
sent some thirty things; Arthur, GD sorted them into eleven groups in the order to build them, and he said: "Order
is good", then "do that, then 2-4". His own words for each thing are in `playtests.md`, round 8 of the driving
game. Three answers of his: the celebrity's villa in Lindö is a made-up one with no name ("Yeah that makes sense");
the starting car stays the Up ("Up"); the order below.

Marks: [x] built, [ ] not yet. "Checked by Robin" is his to say.

## 1. Bugs first [x] (commit bd6681e)
- [x] a. A race starts facing along its course, after a fade to black.
- [x] b. "Dina bilar" says plainly how many cars he has; a button a car.
- [x] c. Tilt steering reads the lean for the way the phone is held.

## 2. A bigger Norrköping
- [x] a. The whole town: a 7.2 km square (Eneby and Haga in the west, Ingelsta and Stadium's warehouse in the
  north, Hageby in the south). Its picture is built a 600 m square at a time (`src\view\town\chunks.js`).
  **Lindö is not in yet** (it lies east of the square; it comes with 9c).
- [x] b. He starts in a rented flat on Lindövägen (the lowest-numbered block of flats there), the car on the
  street beside it. The rent is 5c.

## 3. Clean the map [x]
- [x] a. Nothing stands in a street: the lamp posts, signs, bins and trees are one list the game makes
  (`src\sim\furniture.js`, the world's `free`), never on a road's surface, in a house or in the water. Bushes,
  benches and flagpoles are checked the same way.
- [x] b. Pedestrians keep to the pavement they are on, follow it round the corner, and cross only at zebra
  crossings. At a dead end they turn back. (They do not wait for a green light; mine, not asked.)
- [x] c. Other cars drive a curve through a junction and slow for a sharp one; a kink in a street is a bend, not a
  snap. A turn right round is done slowly across the street.
- [x] d. Traffic lights at the 47 junctions where the map has them: a post at each stop line, the lamps lit by a
  clock (10 s green, 2 s amber, mine), obeyed by the traffic. The player may run a red; nothing happens yet.

## 4. How driving feels [x]
- [x] a. A hit goes by what is hit and how fast: a wall and a tree stop the car as before; a car of the traffic is
  sent off by the blow and turned by it, and the player keeps the share of speed his car's weight earns (a small
  car nearly stops against a van, a heavy one goes through a small one). A parked car still stands like a wall.
- [x] b. Things to knock over: cones (a few small roadworks), bins, road signs and lamp posts. A cone costs
  nothing, a lamp post a quarter of the speed and a dent; slowly, a post stands and stops the car. **Fences are
  not in**: they are still walls.
- [x] c. Drift with a second finger: the first finger steers, a second one held (0.15 s) is the handbrake for as
  long as it is down; with the stick, a finger on the picture. More and thicker dust the longer and faster.
- [x] d. The horn is bottom left, over the pedals; a button never counts as a drift finger.
- [x] e. Half and full beam on a button beside the horn; the road itself is lit now. Other cars have headlights
  and tail lights at night.

All the numbers in 3 and 4 are mine until Robin has felt them: the lights' clock, the drift's 0.15 s, what each
thing costs in speed, how far a hit car is sent, the two beams.

## 5. Time and home [x]
- [x] a. A small clock under the money ("Dag 3 · 14:30"). The game has its own clock in the save; the sky follows it.
- [x] b. "Sov" at home: wake at 06, 12, 18 or 24. Free at home.
- [x] c. Rent of 1 500 kr every seventh game day (a week is about five and a half hours of play). Without the
  money it is owed, comes off the next pay, and the flat will not let him sleep until then. A home of his own lets
  him give the flat up ("Säg upp hyreslägenheten").
- [x] d. "Garaget" at home: the parts he owns go on and off for nothing.

## 6. Money that adds up [x]
- [x] a. Prices and pay set together. A job of two kilometres pays about 1 800 kr at level 1 and 13.5% more a
  level. The Volvo 240 new is 5 000 (three jobs), the Koenigsegg 280 000 (fourteen jobs at level 20). The levels come
  three times as fast (level 20 after about seventy-five jobs). `test\life.test.js` holds every car between two
  and fifteen jobs.
- [x] b. Blocket, at home: four used cars a day at about half price. Buy, or bid 10, 20 or 30% under: the seller
  takes it, says his last word, or hangs up on a second low bid. His own cars sell there for more than the dealer
  gives, by asking one of three prices.
- [x] c. Four meals at the restaurants, each a buff for ten minutes: more pay, more experience, a quicker car, a
  tank that lasts.

## 7. Cars and parts [x]
- [x] a. Ten cars (they were there), re-priced together.
- [x] b. Rims, a spoiler and a roof box are his: taken off, they wait in a store and go onto another car for
  nothing. A car sold leaves them with him. Asked whether the engine tab's parts should move too, Robin said
  "That which makes sense i guess" (2026-11-21): so a set of tyres and a set of brakes move, by their level
  (mine); the engine's tune and the weight taken out are work on one car and stay, as do paint, tint and lowering.
- [x] c. Any colour of paint from the phone's colour picker; five ready-made decals for the roof (flames, a star,
  a number 7, checks, a bolt). The rims' colour was there. A spoiler cannot be painted by itself yet.
- [x] d. His own plate (it was there: "Skylt" in the workshop).
- [x] e. Shops: the dealer and the workshop were there; home is a third place for cars now.

## 8. Races [x]
- [x] a. Each course in three kinds on the job board: against the clock (with his ghost), a duel with one car
  (pay +30%), five cars (pay +60%). For the last two the traffic and the people are taken off the streets from the
  line-up to the finish. The others start on a grid ahead of him; his place shows on the card.
- [x] b. How it drives: the other cars follow the course's line at a set pace (the duel's car in about the par
  time, the five from 12% slower to 10% faster), move over for him, wait behind him in a narrow street, and are
  shoved when hit. They do not bump into walls, parked cars or each other by mistake, and they never crash: they
  are tidy rather than wild. **Arthur, GD cannot feel whether that is fun**; the bot beat the duel's car at 70
  km/h. The clock race is kept as it was.

All the numbers in 5 to 8 are mine: the rent, the meals, the prices, the pay, Blocket's shares, the rivals' pace.

## 9. A town worth looking at [x]
- [x] a. Bushes in groups in every park, twice the flower beds.
- [x] b. Boats moored along the quays of the river and the inner harbour, within 1.2 km of the centre. The water
  itself was there. (If he meant something else by "the harbour by Rådhuset", it is his to say.)
- [x] c. Thirteen sights (real, public places: Rådhuset, the museums, the theatres, churches, the stadium) each
  with a ring: the first stop finds it (600 kr), all thirteen pay 8 000 kr more: the town's own mission. A bronze
  statue stands in the middle of the big parks. **The villa**: "Villan i Lindö", a made-up place with no person's
  name, a green Lamborghini Huracán on its drive to try for a minute and a half. Lindö's edge is inside the map
  after all. The Huracán is the eleventh car at the dealer.
- [x] d. Three yellow trams with a cream band on 3.6 km of the map's rails; they stop, turn back at the ends, wait
  for a car on the rails, and are solid. The map has more rails than the trams use (the way is the longest that
  joins up from the centre).
- [x] e. Everybody has eyes and a smile; wide eyes and an open mouth when startled.

## 10. Other vehicles [x]
- [x] a. Twelve: three bicycles, three boards, three kick-scooters, three mopeds (`RIDES` in `src\data\cars.js`),
  500 to 18 000 kr, first in the dealer's hall.
- [x] b. A new player has the Up and the standard bicycle; an older save gets the bicycle. No garage place needed.
- [x] c. Each has its own speed, pull, brakes, grip and steering; the mountain bike is at home off the road.
  A hard hit and the rider is off for a second and a half. Against a car the rider bounces off.

## 11. Sound [x]
- [x] a. The engine wavers, falls back when the gas is let up and surges when pressed; wind and road noise grow
  with the speed; each car has its own pitch and brightness within its kind; the moped buzzes, the electric ones
  hum, a bicycle is only wind. All made in the browser by Arthur, GD as a stand-in: **nobody has heard it**
  (the pane runs with the sound off). Gordon, SD's real sounds replace it when asked for.
- [x] b. The radio: a button over the horn plays the town's local channel live from Sveriges Radio (P4
  Östergötland in Norrköping, P4 Uppland in Knivsta), found through their open API. What their page says: the
  API "underhålls inte längre men går att använda tillsvidare", and the material may not be used to harm their
  independence or credibility. **The full terms' page gave an error and was not read.** The stream is played
  straight from their servers, nothing is copied. Robin, 2026-11-21, told the terms were not read in full and
  asked whether it stays: "Yeah". Not heard.

## 12. The board and the people (Robin, 2026-11-21) [x]

"Skateboard looks and feels bad. Have a look at the graphics and feeling of it. Also update the human models."

- [x] a. The people are the toy figures he picked for the street game (2026-11-20: "Yeah 1 seems easier to play
  with also"): a big head, a face, a dark line, legs and arms that walk; every one with their own skin, hair,
  clothes and build. Startled, the hands go up and the face is the frightened one. (`src\view\figures.js`,
  `src\data\looks.js`, brought from the branch `gatan`.)
- [x] b. The rider of every small vehicle is the same figure: a yellow jacket, a red cap on a board, a white
  helmet on a bicycle, a kick-scooter and a moped. He pedals, holds the bars, kicks.
- [x] c. The board's look: a deck with a nose and a tail that turn up, grip tape, two trucks, four cream wheels.
  Three boards of three sizes: the street board, a long wooden pintail, a black electric one with a battery and
  fat wheels. He stands across it, knees bent, arms out; lower with the speed; leans into the turn.
- [x] d. The board's feel: the speed comes in kicks and glides between them (a kick every 0.85 s; the electric
  one pulls evenly); it rolls on for a long way when left alone; it comes into a turn more slowly, as a lean; the
  street board does 24 km/h and the long one 32 (they did 19 and 26). The horn's button is a jump on a board, and
  in the air he clears cones, bins and posts. The camera follows every small vehicle from nearer. The
  kick-scooter is kicked the same way; a bicycle rolls on too.

All of it is mine and not felt by anybody: the kick's beat, how far it glides, the lean, the jump's height
(0.34 m), the camera's distance. **Not done**: no sound for the kick, the wheels or the landing; the jump does not
clear a kerb or a parked car (they stop him as before); no tricks; the people do not ride boards or bicycles.

## 13. Three Teslas and a monster truck (Robin, 2026-11-21) [x]

"Add three teslas, a monstertruck and then publish."

- [x] a. Tesla Model 3 (white, 52 000 kr, level 8), Tesla Model Y (blue, 62 000 kr, level 9) and Tesla
  Cybertruck (steel, 150 000 kr, level 15; heavy, and keeps three quarters of its speed off the road). Electric:
  they hum and are cheap to run. The Model 3 and the Model Y also stand parked and drive in the traffic.
- [x] b. A monster truck (orange, 100 000 kr, level 12): a pickup's body 1.25 m over the ground on wheels 1.6 m
  high, lamps on the roof. 130 km/h, slow to turn, thirsty; it keeps nearly all its speed on the grass, and with
  its weight it sends the traffic's cars flying. The camera follows it from further off.

Which three Teslas, and every price, level and number, are mine. **Not done**: the monster truck does not drive
over cars or flatten them (it shoves them); it has no sound of its own; its body is as wide as before for walls
(2.4 m), though its wheels stand out to 2.9 m.

## 14. Fun vehicles, achievements, the map's tips, slimmer people, the jump (Robin, 2026-11-21) [x]

"Add some fun ones that you drive on road. I also think we should have an achievements window with different
goals and challenges. Some of the vehicles can come from there, like some fancy cars but also fun stupid ones. They
should fit their respective achievement theme, like winning 10, 25, 50 races gets you race cars. Finding certain
fun vehicles on the map (that are a bit hidden and out of the way) could make them unlock. When unlocked you
should be able to buy them after that. Also, stores on the map should give you a basic tooltip of what type of
stuff you could buy (type of cars, bikes, etc)". And while it was built: "Characters need to be a little slimmer
and smaller heads. You should also be able to jump when tapping with left thumb on screen when riding
skateboard/bike/etc that makes sense, and do a trick if tapping again while in air."

- [x] a. At the dealer like any vehicle: an EPA-traktor (30 km/h, a triangle on its tail; 6 000 kr), a raggarbil
  (42 000 kr, level 7), a go-kart (9 000 kr, level 2) and a motorcycle (28 000 kr, level 5).
- [x] b. "Utmaningar", fifteen goals, in the pause menu and on the start screen. Each shows how far he is and
  what it gives. What gives a vehicle only unlocks it: it is then bought at the dealer.
  - Races won 10, 25, 50: Volvo 240 Rally, Formelbil, Raketbil. (A win is first place against cars, or three
    stars against the clock.)
  - Jobs 10, 50, 100: 3 000 kr, 10 000 kr, a Limousin.
  - Hidden vehicles, each found: an åkgräsklippare, a golfbil, a glassbil. All three: 10 000 kr.
  - 13 sights: a Sightseeingbuss. 100 km: 5 000 kr. 100 things knocked over: 3 000 kr.
  - 5 vehicles owned: 5 000 kr. 500 000 kr earned in all: a Lamborghini in gold.
  What he had already done counts from his first action after the update.
- [x] c. The three hidden vehicles stand far out in the town (in Norrköping some 4.5 km from the centre: by a park
  in the south-west, by a sports ground in the north-west, at the end of a dead-end street in the south-east),
  each beside a pink ring. They are not on the map. Stopping in the ring finds it; it can be tried for a minute
  and a half there. The list gives a hint for each. Knivsta has its own three.
- [x] d. In the hall a locked vehicle is shown with what unlocks it; it cannot be tried there before.
- [x] e. The map: a tap on a place shows a line on what is done or bought there (the dealer: "bilar, cyklar,
  skateboards, sparkcyklar, mopeder, motorcyklar och gokart").
- [x] f. The people and the rider are slimmer with a smaller head (0.46 m where it was 0.6; body and limbs a
  sixth thinner; legs a little longer).
- [x] g. A short tap of the left thumb on the picture jumps a board, a bicycle or a kick-scooter (0.7 m up, 0.7 s
  in the air). A second tap in the air is a trick: a kickflip, a shove-it or a heelflip in turn on a board, once
  round on a bicycle or a kick-scooter. Its name shows when it is done; landing before it is three fifths done is
  a fall. The board's own jump button does the same.

All the goals, rewards, prices and numbers are mine. **Not done or not seen**: the hidden vehicles were not
looked at where they stand (the find itself was tried: the ring, the toast, the unlock, the panel); the bus is
10.5 m long and only its ends meet a wall; nothing has a sound of its own; a trick gives no money or experience;
with the pedals (not the stick) a jump tap also steers for a moment; the map's line was not looked at on screen.

## 15. A skatepark and ramps, jobs for the new vehicles, more to find (Robin, 2026-11-21) [x]

Asked what to do next, Arthur, GD listed nine things; Robin: "Do 4,5 and 8". 4 was "A skatepark and ramps.
Somewhere to use the jump"; 5 "Jobs for the new vehicles. Bus routes with passengers ..., ice-cream selling in the
parks with the ice-cream van, mowing a park with the mower, limousine fares that pay more"; 8 "More hidden
vehicles and more goals".

- [x] a. **Ramps.** A ramp is a wedge on the ground; what drives up it and off its end is in the air, a board or
  a car alike. Norrköping has 36 on its squares and car parks, a quarter of a kilometre apart at least; every
  third is a big one (1.5 m high, 6 m long) for cars. Nothing about a ramp is a wall.
- [x] b. **The skatepark**, 160 m from his flat, on a square: two quarter pipes, a box to ride over, two kickers
  and a rail, in plywood, with a sign and its own mark on the map ("Skateparken"). Knivsta has one too.
- [x] c. **Jobs of a vehicle's own**, on the job board when he drives it: the sightseeing bus goes round four of
  the town's sights and stops at each; the ice-cream van goes round four parks; the mower mows 220 m of grass in
  a park near him. A fare in the limousine pays double.
- [x] d. **Three more hidden vehicles**: a shopping trolley (pushed with a foot) by a food shop far out, a tractor
  by a field, a police car at the end of a dead-end street. Six in all now; finding all pays 20 000 kr.
- [x] e. **Four more goals**: 25 tricks give a BMX, 100 a pro board (both jump higher); a second and a half in
  the air in one jump gives 4 000 kr; twenty rounds with the bus, the van or the mower give 8 000 kr.
  Twenty-two goals in all.

All the numbers are mine. **Not done or not seen**: the rail is to look at, nothing grinds on it; no bowl; a kerb
or a parked car is not jumped; the traffic and the people do not know the ramps are there (a car of the traffic
drives through one on a car park's lane); a ramp driven onto from its side is a step up; the ice-cream round and
the mowing were tested by their rules, not driven in the pane (the bus's round was driven: four stops, paid);
nothing has a sound; the police car has no siren.

## 16. The test ground (Robin, 2026-11-21) [x]

"I want you to make a driving range you can go to through the menu, to test your vehicles. Also make options with
some ramps and stuff to jump or skate."

- [x] a. "Testbanan": a place of its own, from the start screen and the pause menu. A paved square 840 m across
  with a round track and a straight of 800 m; no houses, no traffic, nobody about.
- [x] b. Nothing costs there: no petrol, no wear, the game's clock stands still, and nothing done there counts
  for the save (no tricks, no knocks, no achievements). The save stays in his town.
- [x] c. A purple button opens its panel: the layout, the vehicle, back to the start line, and the way out.
  Any vehicle he owns or could buy may be driven there; what an achievement still locks may not.
- [x] d. Three layouts: "Öppen yta" (nothing on it); "Ramper" (a small, a big and a huge ramp in a row with a
  landing after the huge one, a row of six bumps, a long box, two ramps facing each other to jump across, and one
  3.2 m ramp on the straight for the fastest cars); "Skate" (three kickers in a row, a mini ramp of two quarter
  pipes, a pyramid, boxes, quarter pipes round it, three rails).

What stands where and every size are mine. **Not done or not seen**: the huge ramp and its landing were not
jumped in the pane (the layouts were looked at from the start line, and switching layout and vehicle was tried);
the rails are to look at; the minimap shows only the track and the straight, not the ramps.

## 17. A garage, car meets, deeper tuning, more of Norrköping (Robin, 2026-11-21) [x]

Of twenty-one ideas for his brother ("He loves cars, vehicles in general, norrköping") Robin said: "Do 1,3,4 and
13. I think car meetings are usually at big parkings like ica maxi etc. For 13 i want you to look up intersting
things in norrköping."

- [x] 1. **The garage.** "Dina bilar" is a hall now: every vehicle in its own bay under a lamp. A finger dragged
  along the row walks to the next one; the arrows and the names under it do the same.
- [x] 3. **Car meets.** Every evening from 18 to midnight (the game's clock) a car park by a big shop fills with
  nine to twelve cars, a new place each evening in turn: ICA Maxi, City Gross, Willys, ICA Kvantum, IKEA, Ingelsta
  Shopping. It is on the map and a note says so at six. In the orange ring he shows his car, once an evening:
  judges place it among the others by the car itself, what he has done to it, and how clean and whole it is.
  First 3 000 kr, second 1 500, third 800, else 200 for coming. Three wins is a goal (6 000 kr).
- [x] 4. **Deeper tuning**, in the workshop's "Kaross": an exhaust (sport, race: bigger pipes, a deeper and
  brighter engine, 2% and 4% more pull), a body kit (street: splitter and skirts; wide: flared arches and a
  diffuser too, 3% more grip), a light under the car in six colours. Lowering now changes the driving: 2.5% more
  grip and a 2% quicker wheel a step, 12% worse off the road. (His own plate text was there already.)
- [x] 13. **More of Norrköping.** Looked up 2026-11-21 and matched to what the map has: sixteen more places to
  find (29 in all), among them the rock carvings' museum at Himmelstalund, Färgargården, Campus Norrköping,
  Himmelstalundshallen, Centralbadet, Raceland Gokart, the skate hall, Mässhallen, Vrinnevisjukhuset, IKEA and
  Ingelsta Shopping. Seventeen places have a line of fact ("Visste du?") shown when he stops there. Twenty-eight
  found is a goal (15 000 kr).

All prices, points and percentages are mine. **Not done or not seen**: showing a car at a meet was not clicked
through in the pane (its rules are tested; the cars and the ring at ICA Maxi were seen at sunset); the garage's
framing on an upright phone was changed last and seen only once; the exhaust's sound is unheard; the facts are
only those the sources agreed on, and places where they did not have none; the station, ICA Maxi and Knäppingsborg
are not sights because they already have a ring of their own; Carl Johans park and its cactus bed are not in the
map's names.

## 18. The view from inside (Robin, 2026-11-21) [x]

"Try a first person driving also, from inside the car."

- [x] A button with a film camera, over the lights' button, changes between the view from behind and the view
  from inside; it is blue when inside, and the choice is remembered.
- [x] In a car the eye is at the foot of the windscreen, looking out over the bonnet. The car has no inside to
  draw (no dashboard, no wheel, no pillars): this is the honest half of "from inside". On a bicycle, a board or
  any small vehicle the eye is at the rider's head and the rider is not drawn.
- [x] The view is fixed to the car: it turns at once with the wheel, tips with the hill, leans a little in a turn
  and a slide, goes up in a jump, and widens with the speed.

Where the eye sits and how wide the lens is are mine. **Not done or not seen**: no dashboard or steering wheel;
only the Up and the bicycle were looked at from inside (36 km/h on a street); not tried in a race, at night, on a
ramp or in the tall vehicles; the script's size budget went from 900 to 1 000 kB the same day (it was 907).

## 19. Fewer buttons, grass, and houses that stand right (Robin, 2026-11-21) [x]

"The buttons on the left side are a bit in the way now"; "Can we also have some grass and textures on the grass
parts? It looks too bland everywhere. Also check that houses look correct with heights, roofs etc. Check that
windows arent clipping in the ground (ive seen that)."

- [x] By the left thumb only the horn, and the lights' button when it is dark; the radio and the view small, beside
  the jobs' button.
- [x] The grass has a grain (blades, clumps, patches, dry spots) and tufts of longer grass.
- [x] Windows in whole rows: none cut by the roof, none cut by the ground on a slope.
- [x] A gable roof on the small houses that are not plain rectangles.

**Not done or not seen**: the heights themselves are the map's (a guess by the kind of house where the map says
nothing: 5.5 m for a villa, 12 m for flats), not checked against the real houses; the ground still climbs a wall on
a slope (the house is not dug in, only its windows moved); a big house on a slope has a tall plain foot on its high
side; no tufts at the low level; nothing tried on a phone.

## 20. Pick and drive, shelves in the hall, rails to grind (Robin, 2026-11-21) [x]

"I think when you choose vehicle in your garage, you should go to driving that immideitly instead of staying in the
menu. You should see if you already own the vehicle in the shop so you dont buy it twice. There needs to be vehicle
cathegories in the stores so you dont have to flip through everything like cars, bikes etc. there should be rails
to grind on with the skateboard."

- [x] "Kör den här" goes straight to the road, from the garage on the road and from the start screen.
- [x] The hall marks what he owns, and its button drives it instead of selling a second.
- [x] Seven shelves and "Alla" in the hall.
- [x] Rails to grind: three in the skatepark, one beside a small ramp on many squares; sparks, the metres told, an
  achievement.

**Not done or not seen**: no sound of its own for the grind (to ask of Gordon, SD: his session was not open; a short scrape of steel, looping while the board is on the bar); the board only slides straight
along the bar (no slide across it, no trick on it); only boards grind, not the BMX; a rail is no wall on the
ground; Blocket has no shelves (it is a short list); nothing tried on a phone, the grind only by script.

## 21. Sounds, music, money in the street, kinder jobs, bridges (Robin, 2026-11-23) [x]

"Add a grind sound for the rails. Also add other sounds you were planning." "Remove the reward cost for hitting
your car into things during missions. Its not fun. Instead give bonus if you do it in half the time limit (and
make it reasonably easy)." "Double the reward money. Its too little now." "Look especially at bridges for graphical
errors. I saw a lot of them looking weird." "Add more things you can knock down or trash with your vehicles. Make
them occasionally drop money." "Add some money along the roads so theres something happening and it makes you want
to drive around." "Some drives are too long it feels like." "Add drifting sound." "Add some ambient background
music", from a piece of his own, "more happy, casual and more fitting of a car game".

- [x] A hit costs nothing in a job; half the time pays half again more; the pay doubled; no job over 1.7 km.
- [x] Seven new things to knock down; about one in six drops money.
- [x] Rows of coins along the streets, coming back after four minutes.
- [x] The grind's sound, the drift's, a knock for each thing, a coin, the bonus, a jump, a trick.
- [x] Three pieces of music while driving, picked in the settings.
- [x] Bridges: no deck under the ground, no wall across a joining road, an end wall under each end.

**Not done or not seen**: nobody has heard a sound or a song (the pane is muted; the levels were measured);
Gordon, SD has made none of it; which of the three songs stays is Robin's pick; a bridge over a road is still a
steep hump; the new things and the coins have my stand-in look (Walter, AD may redraw); nothing tried on a phone.

## 22. Miami: sports cars, fun vehicles, boats and boat stations (Robin, 2026-11-30) [x]

"Lets add Miami to the available towns. With new fancy sports cars. Work extra hard on making the sports cars look
like they do in real life (look up reference pictures). Also add other typical fun vehicles that would be in
Miami, like buggys, tricycles, spyder etc. Add different types of boats and other water vehicles for driving on
the water around the beach. There will need to be stations around the beaches where you can rent (or buy
permanent vehicle) those to go in the water."

- [x] Miami, an 8.4 km square from Downtown to South Beach and the ocean; the sea made from the coastline.
- [x] Its own look: turquoise sea, sand, palms, pastel walls, glass towers.
- [x] Nine cars with their real sizes, their own lines and their own faces, drawn against photographs.
- [x] Seven fun vehicles: a quad, a buggy, a Slingshot, a Spyder, a trike, an open jeep, a beach bicycle.
- [x] Nine boats, from a kayak to a yacht; a boat keeps to the water, a car to the land.
- [x] Sixteen boat stations on Miami's shores: hire for a trip or buy; "⚓ Gå iland" at any jetty.
- [x] The bay's bridges high enough for a boat to pass under.
- [x] Miami's own cars at the kerbs and in the traffic; a flight to Miami from any station.

**Mine**: which part of Miami; which cars, fun vehicles and boats; every price, level, hire and driving number;
that Miami's vehicles are sold in Miami (his own he drives anywhere); that a hire lasts until he comes ashore;
where the stations stand; how a boat goes; the look of all of it.

**Not done or not seen**: nothing tried on a phone, and nobody has heard a boat (they sound as cars do); a boat
is not saved (a reload puts him on land); there is nothing to do on the water but drive (no jobs, no coins);
boats only in Miami (Norrköping's stream was tried and left out); a yacht is taller than the bridges; the
script is 1 013 kB (the budget went from 1 000 to 1 100); the canals of the map are shut off from the sea by a
wall where they meet; Walter, AD has drawn none of it and Gordon, SD has made no sound for it.

## 23. The Keys: Key West, and the road down from Miami (Robin, 2026-11-30) [x]

"Jag vill att man ska kunna åka ner till The keys också" (I want one to be able to go down to the Keys too).

- [x] Key West as the fourth town: the whole island with Stock Island, an 11 km square, most of it sea; the start
  on Duval Street. 2 677 streets to drive, 12 330 houses, 66 small islands.
- [x] A road between the two towns that he drives himself: a green ring on Brickell Avenue at Miami's south-west
  corner ("Kör ner till The Keys"), free. He comes in on the Overseas Highway on Boca Chica Key and drives the
  800 m bridge over the sea into town. The same ring the other way: "Kör upp till Miami".
- [x] Key West's airport, with the flights (and a taxi fare): the way home to Sweden, 600 kr.
- [x] Boat stations there too (sixteen, as any town by the sea gets them), Miami's vehicles at its dealers, its
  own mix of cars in the streets.

**Mine**: that "the Keys" is Key West (the end of the road), and how much of it; that the road is free and takes
no time and no fuel; where the two rings are; that the Keys sell what Miami sells; the airport's name on its sign
("Key West Airport": the map has the terminal with no name).

**Not done or not seen**: nothing tried on a phone; the long drive itself is not in the game (the Seven Mile
Bridge and the other keys: idea 30); Key West has no sights list, no car meet spot checked, and no flamingo yet;
round Duval Street it is the heaviest place in the game at Hög (1 592k triangles of the 1 700k budget: the roofs
of its many small houses); the fresh fetch for the airport's own name failed (the map server was busy), so the
name comes from the config.

## 24. Florida's own life (Robin, 2026-11-30) [x]

"After you are done with those points, i want you to add lots of Miami/Florida vibes to the nature around and the
cities. Like cubans smoking cigars, flamingos, aligators, lots of plantation etc."

- [x] Flamingos in flocks of four to nine in the shallows off the beaches and the wild shores, and in the ponds
  (about 300 in Miami, 290 in Key West). Standing on one leg, or feeding with the head down.
- [x] Alligators on the banks of the ponds and canals (59 in Miami, 70 in Key West).
- [x] Domino tables on the pavement outside cafés and restaurants (36 in Miami, 13 in Key West, never at a
  chain's counter): four old men in straw hats and light shirts, two with a cigar that glows and smokes.
- [x] Much more green: palms on both sides of every street, palmettos and banana plants in the gardens,
  bougainvillea in bloom among the bushes (magenta, orange, pink, white), mangroves on stilt roots along the
  shores nobody has built on.
- [x] A water's bank is drawn where it is (the ground was painted blue up to ten metres past it).

**Mine**: every shape and colour (stand-ins until Walter, AD draws them), how many of each and where, that the
lawns have fewer tufts of long grass (which paid for the plants: Key West is 1 627k triangles at Hög, Miami
1 189k, of 1 700k).

**Not done or not seen**: nothing moves (a flamingo does not walk, an alligator does not slide into the water);
the animals are not in the way (a car drives through them); no Cubans among the people who walk; no pelicans,
no iguanas, no parrots; nothing tried on a phone.

## 25. The Everglades: the swamp, an airboat, alligators to find (Robin, 2026-11-30) [x]

"Oh an then you should also add Everglades to the west of Miami, and that you can drive one of those hover-thingies
(whatever they are called) in the swamps and scout for crocodiles. Needs to be swampy and gators. Also gators
around the roads outside the city"

- [x] The Everglades as the fifth place: eight kilometres of the Tamiami Trail forty kilometres west of Miami,
  where the airboat parks are, with the marsh north and south of it. The road runs on a bank; everything else is
  shallow dark water with sawgrass standing in it, lily pads in the open pools, seventy tree islands.
- [x] A road there from Miami that he drives himself: a second green ring, on Southwest 7th Street at the map's
  west edge ("Kör ut till Everglades"), free. He comes in on the Trail. Back: "Kör in till Miami".
- [x] The airboat (the "sumpbåt", already among the boats): hired at five boat stations along the Trail, two of
  them the map's own (Coopertown Airboat, Everglades Airboat Tours). They have the airboat and the kayak only.
- [x] 143 alligators: on the banks, swimming with only the back and the eyes over the water, and 33 on the verge
  of the road. Eleven are crocodiles, paler. Coming within 16 m of one for the first time finds it: 150 kr, a
  crocodile 600 kr, all of a place 6 000 kr. Those on the verge are found from the car. The alligators of Miami
  and Key West count too.
- [x] Two achievements: ten alligators (3 000 kr), forty (12 000 kr).
- [x] Flamingos and mangroves there as in Miami; few people on the road; big cars and vans in the traffic.

**Mine**: which stretch of the Everglades; that the swamp is everything that is not a bank, a yard or a wood; the
seventy tree islands, which are made up (the map has none of them one by one); every number of the finds; that
only the airboat and the kayak are hired there; that no train or flight goes there; the swamp's colours.

**Not done or not seen**: nothing tried on a phone; the airboat sounds as a car does; nothing moves (an
alligator does not slide into the water or cross the road); the sawgrass does not bend or slow a boat; the
western of the two bridges lies flat on the water where it leaves the map; no jobs, houses or shops out there
(the map has none); the find's words can lie over the level's bar for a moment; Walter, AD has drawn none of it.

## 26. Seven things put right in Florida (Robin, 2026-11-30) [x]

"Fix these things": the seven lines of what was not done after groups 23 to 25, his list.

- [x] **The animals move.** A flamingo stands on one leg, feeds, takes slow steps about its place, and runs from
  a car or a boat. An alligator on a bank slides into the water when he comes close, swims, and climbs back. One
  on the verge of the Everglades' road crosses it now and then, slowly; the traffic waits for it, and it stops for
  a car that is nearly on it.
- [x] **They are in the way.** A car is stopped by an alligator, a flamingo (which runs) and a domino table.
- [x] **The boats sound like boats** (my stand-ins): an outboard that burbles, a jet ski that whines and skips, the
  airboat's propeller roar, a paddle's splash for the kayak and the pedal boat, the hull through the water. No
  gears, no tyres, no town's hum on the water.
- [x] **Cubans among the people who walk**: in a warm town one walker in five has a straw hat, a light short
  shirt and light trousers or a skirt; four in ten of the men a cigar.
- [x] **The Everglades has shops, houses and jobs**: its houses have numbers along the Trail (made up, close to
  the real ones), so there are ten homes to drive to and four cabins for sale; a pump ("Tanka & Fika") and a grill
  ("Gator Grill", meals and food to deliver); and the alligator safari at the airboat parks: the airboat for
  nothing, five alligators at green rings, four minutes, 120 kr each and 400 kr more for all five.
- [x] **Key West is lighter**: round Duval Street the phone drew 543 batches and 493 000 triangles a picture, now
  475 and 446 000 (Hög), 396 and 348 000 (Mellan); built, 1 327k triangles where it was 1 623k. Six signs a tile
  at most (it held 319 sign pictures), a palm of a hundred triangles, a tile's parked cars in two shapes, corner
  boards and doors as flat faces. Miami and Norrköping are lighter by the same.
- [x] **The shapes**: the animals are rounded now (a flamingo's neck in an S, an alligator lofted from rings,
  with a tail that swings). Walter, AD's and Gordon, SD's chats were not open, so nothing could be asked of them:
  the two requests are written out in `docs\art-demands.md` (wave 3) and `docs\sound-demands.md` (wave 2).

**Mine**: how each animal behaves and every speed and distance of it; that a flamingo is solid; the walkers'
share and clothes; the houses' numbers; which places the marsh makes up; the safari's count, time and pay; what
was cut to make Key West lighter (the look is the same); the sounds; the shapes.

**Not done or not seen**: nothing tried on a phone, and nobody has heard a boat; Key West still draws more than
Norrköping (475 batches against 364 at their starts); an alligator hit by a car only stops it (no bite, no
damage); a flamingo does not fly; the walkers' cigars do not smoke; no estate agent's office in the marsh (the
cabins are bought at their own doors); the script is 1 063 kB of the 1 100 allowed; Walter, AD and Gordon, SD
have made none of it.

**Published** 2026-11-30 (Robin: "Yeah push it and oublish"): groups 22 to 26 are live at mrdriver.pages.dev,
build `index-DkMfCW7h.js`, the five places in its index; the live site was opened in the pane and the Everglades
ran with no fault. Nothing was pushed: the repo has no remote to push to (one on his account is his to make).

## 27. Ten improvements to the new maps and what is done in them (Robin, 2026-11-30) [x]

"Make a list of improvements that can be made for the new map and gameplay. Then execute that list." The list is
mine; he saw it as the work began.

- [x] **The drive down the Keys.** The Seven Mile Bridge is a place of its own between Miami and Key West: one
  bridge of 10.5 km over open sea, from Knights Key to Little Duck Key. Miami's ring leads to its east end, a ring
  at its west end leads on to Key West, and back the same way. Two rings a trip, free.
- [x] **A record on the bridge.** His fastest over it is kept and told when beaten; two achievements, at 200 and
  300 km/h (4 000 and 15 000 kr).
- [x] **Flamingos fly.** From a car or a boat that comes fast (over 18 km/h, within 16 m) a flamingo takes off,
  rounds its place seven to twelve metres up with its black wing tips showing, and lands where it stood.
- [x] **The horn**: flocks within 70 m take off, an alligator crossing the road hurries over, one on a bank by
  the water slides in. An alligator run into turns its jaws to the car and he is told to honk.
- [x] **Boats go into the canals**: where a water of the map meets the sea there is no wall for a boat.
- [x] **On the water in Miami and Key West**: rows of coins off every boat station, and a buoy race there
  ("Kör ett bojlopp"): the station's jet ski, six orange rings, two and a half minutes, 100 kr a buoy and 350 kr
  more for all six.
- [x] **Sights to find**: fourteen in Miami, twelve in Key West, most with a line about them.
- [x] **The sound of the place**: gulls for birds by the sea, frogs in the marsh (louder at night).
- [x] **Small things**: a count of the alligators found while he boats in the marsh; the walkers' cigars smoke;
  a long bridge arches over the sea also when one of its ends is lifted.
- [x] **After a reload** he starts at the boat station he set out from, not across town.

**Mine**: the whole list and every number in it; that the old direct ring to Key West is gone (the start screen
still takes him anywhere); which sights and what is said of them.

**Not done or not seen**: nothing tried on a phone, and nobody has heard the gulls or the frogs; the bridge is
flat where the real one has a high hump; the bridge's west end is low for a boat; a few canal mouths stay shut
where the map leaves a sliver of land; a flying flamingo's wings are flat and thin from the side; the find's
words can still lie over the level's bar; the script is 1 074 kB of the 1 100 allowed.

**Published** 2026-11-30 (Robin, to "Shall I publish it?": "Yeah"): group 27 is live at mrdriver.pages.dev,
build `index-BaFHzpDC.js`, six places in its index. Opened in the pane: the first load still ran the build before
it (the page's saved copy), which with the new town files shows the roads' plain words ("Kör till Miami"); the
second load ran the new build with everything right. A phone does the same: close the game and open it twice.

## 28. The beaches, a buggy on the sand, dolphins and sharks (Robin, 2026-11-30) [x]

"Make the beaches look nice, people tanning, chilling, bathing. Buggys etc should probably be moer convinent and
easy on beaches than cars. Add some life in the water like dolphins and sharks."

- [x] **Sand is heavy for a road car.** On a beach a road car wades: an Up 22 km/h, a Golf or a Corvette 31
  (on grass 61 and 95), and the sand pulls it down hard when he lifts. What is built for it loses nothing: a
  buggy 115, a quad 95, the open jeep 152, the mountain bike and the beach bicycle as on grass. A G 63 does
  150, a Cybertruck 108. `node tools\dev\sand.mjs` lists them. The street's name reads "på stranden" there,
  and the first time in a town a road car is on the sand he is told what goes well on it.
- [x] **A beach buggy for hire.** A boat station on a beach has a row "Hyr en strandbuggy": 150 kr, five
  minutes, a card counts them down, and he is back at the station in his own car when they are out.
- [x] **The beach lives.** Up the sand from the water stand camps in five rows: four kinds (two sunbeds under a
  red parasol; a turquoise one with a cooler; two towels in the sun with a beach ball; a yellow one with two
  sitting and a sand castle), box people as the town's are, lying or sitting, in six skins. A lifeguard's tower
  every 230 m in three colour pairs (pink and turquoise, turquoise and yellow, yellow and lilac). Beach grass and
  palms where the sand ends. The eight metres by the water are left free to drive along. Miami has 760 camps and
  27 towers, Key West 208 and 8. They are in a car's way.
- [x] **Bathers.** In the sea off every beach, from the ankles to the shoulders: they bob, wade or swim a few
  metres now and then, paddle with their arms, wave now and then (and when he honks), swim out of a fast boat's
  way, and are in a boat's way. Miami 243, Key West 258.
- [x] **The surf.** Along every beach the sand is dark and wet by the water, white foam runs up it and back, and
  two waves come in behind each other. The sand itself has the wind's ripples and lighter and darker patches.
- [x] **Dolphins.** Eighteen pods of three to five in the open sea of Miami, Key West and by the Seven Mile
  Bridge (there within 40 m of the road). A pod swims about its place, each comes up to breathe in a roll, and
  leaps now and then with white water. A boat going over 18 km/h within 80 m draws them: they run before its bow
  at up to 86 km/h and leap more than half the times they come up. There is a pod straight out from every
  beach's boat station.
- [x] **Sharks.** Eight in each of the three: a fin and the tip of a tail going round a place. It dives from a
  boat that comes at it fast, and comes to circle a boat that lies still, nine metres off. A word the first time
  he is near the dolphins and near a shark in a town.

**Mine**: every number above; that sand is a third of grass for a road car; the hire's price and time; what the
camps hold and their colours; that the bathers and the camps are solid and the dolphins and sharks are not; that
a shark never comes within 40 m of a shore (none by the bathers); that nothing is paid for seeing a dolphin.

**Not done or not seen**: nothing tried on a phone; no sound of any of it (no surf, no voices, no dolphin);
the people are box figures of mine and none of it is Walter, AD's; nobody walks on a beach, plays or builds;
the foam at the water's edge reads a little like a pale kerb from far off; with a job running its card hides
the hire's clock; a dolphin by the bridge is small from a car; the script is 1 097 kB of the 1 100 allowed, so
the next thing needs the script split or the budget raised. Pictures: `docs\pictures\beach0-before.jpg`,
`beach1-life.jpg`, `beach2-buggy.jpg`, `beach3-tower.jpg`, `beach4-dolphins.jpg`, `beach5-shark.jpg`,
`beach6-hire.jpg`.

**Published** 2026-11-30 (Robin, to "Shall I publish it?": "Yes"): group 28 is live at mrdriver.pages.dev,
build `index-CznhlVp2.js`. Opened in the pane on its second load: Miami has its 760 camps, 243 bathers, 68
dolphins and 8 sharks, ten boat stations on a beach, an Up at 17 km/h on the sand with the word about buggies, and
no error. A phone runs the build before it on its first load: close the game and open it twice.

## 29. Mangrove tunnels, bigger alligators, glitter on what pays (Robin, 2026-11-30) [x]

"Everglades borde ha mangroves som man åker emellan, alltså som tunnlar osv överallt. Nu är det bara ett öppet
träsk. Alligatorer borde också vara större. De är ju generellt sätt större än människor. Saker i världen som man
kan köra på för att få pengar borde glittra lite."

- [x] **Mangrove tunnels all over the marsh.** Winding channels run through the whole of the Everglades' water
  between walls of mangroves: leaves from the water up, and crowns eight metres up that lean in over the channel.
  About 3 800 trees a square kilometre, 245 000 in all, none kept: each is found from its square's number
  (`sim\thicket.js`). The channels join into one web. The water by every bank, the map's own pools and the
  water before a boat station stay open. A boat does not go through a tree. The sawgrass is thinner now.
- [x] **Bigger alligators.** 3.7 to 5.2 m long (they were 2.2 to 3.9): longer than a car is wide, far longer
  than a man.
- [x] **Glitter.** A bin, a sack, a meter or any other thing with money in it has three small golden stars
  winking about it, within 110 m of the car. Those without money have none.

**Mine**: how wide the channels are and how close together, that the trees are solid, the alligators' new size,
that only what truly holds money glitters, and the script's budget raised from 1 100 to 1 200 kB (it is 1 101).

**Not done or not seen**: nothing tried on a phone, and the Everglades is heavier now (1 118k triangles built
round its start, was 709k); a tree's leaves are two blunt shapes, not Walter, AD's; some channels end at a wall
and he must turn; the safari's alligators may lie behind a wall from the station; the glitter is small in full
sun. Pictures: `docs\pictures\mangrove1-tunnel.jpg`, `mangrove2-gator.jpg`, `mangrove3-glitter.jpg`.

## 30. Örnsköldsvik, and one Miami in the list (Robin, 2026-11-30) [x]

"Borde inte alla de ställena sitta ihop som 'Miami'? Det borde inte vara olika delar. Jag vill också ha
Örnsköldsvik. Inkludera minst allt kring Tranvägen 7, Willys, Mcdonalds, badhuset, Candy World, Nolaskolan."

- [x] **Örnsköldsvik** is a town of the game: an 8.4 km square (2 849 roads, 7 302 houses, hills to 243 m, the
  bay as sea with 16 boat stations), from the harbour and the centre north past Tranvägen, which lies two
  kilometres inside the north edge. He starts in the centre, on Fabriksgatan. Willys and McDonald's are places
  with rings. The bath house's street (Lasarettsgatan) is in the centre of it. No address is marked.
- [x] **One Miami.** The start screen lists Miami once, "Med Key West, Seven Mile Bridge och Everglades: kör
  dit på vägen". The three are parts of it (`of: 'miami'` in the towns' config and index) and are reached by
  its roads, as before.

- [x] **Choose the part in the menu** (Robin, 2026-11-30: "you can do whats practical. Maybe you can choose in
  the menu?"): under Miami's card are four buttons, Miami, Key West, Seven Mile Bridge, Everglades; each starts
  him there.
- [x] **The bath house and Nolaskolan have rings** (Robin: "Google it"): Örnsköldsvik has six places to find (the sports hall's ring fell on another's and is left out).
  Nolaskolan stands at the house the map has as Viktoriaesplanaden 31 (the town's own pages give that address).
  The bath house, Paradiset, is Lasarettsgatan 15: the map has no house of that number, so its ring is at the
  large house on that side of the street by the sports hall, which is my reading. The five others are the map's
  own (the library, a museum, a theatre, the sports hall, Palladium). `PLACED` in `src\sim\sights.js`.
- [ ] **Candy World**: the chain's own list of shops has none in Örnsköldsvik (it has Sundsvall and
  Norrköping's Ingelsta), and no search found one there. Not placed. Robin's to say where it is.

**Mine**: the square, the start, that a part is hidden from the list.

**Not done or not seen**: Miami's four parts are still four maps with a ring between them, not one map driven
through without a stop: that is a big piece of work and Robin's to ask for. The bath house's ring may be at the wrong house (see above).
Car parks on a slope are drawn rough. Nothing tried on a phone. Pictures: `docs\pictures\ovik1-centre.jpg`,
`ovik2-willys.jpg`.

**Published** 2026-11-30 (Robin, to "Shall I publish what is done?": "Yes after the changes"): groups 29 and 30
are live at mrdriver.pages.dev, build `index-4rxg0cVx.js`. Opened in the pane on its second load: Örnsköldsvik
with its six places, one Miami with its four buttons in the list, the Everglades with its trees and its big
alligators, no error.

## 31. Driving on a computer (Robin, 2026-11-30) [x]

"When playing on PC. Driving should be with aswd, and you shift gear with shift, going faster up. drifting with
spacebar."

- [x] **W** is the gas, held: the car goes up to its gear's speed. Let go and it rolls. **S** is the brake, held;
  stopped, it backs. **A** and **D** steer. The arrows do the same.
- [x] **Shift** shifts up a gear: 30, 50, 70, 100, 140, 190 km/h, and the seventh is the car's own top. **Q**
  shifts down. The gear shows under the speed ("Växel 3 · 70").
- [x] **Space** held is the drift. (Before: Space stopped the car and Shift was the handbrake.)
- [x] "Så spelar du" has a line for the computer. A finger on the screen takes the driving back.

**Mine**: the gears' speeds, Q to shift down (Ctrl would close the tab with W), that the gear stays when he lets
go of W.

**Not done or not seen**: tried in the pane with keys sent by the page, not on his own keyboard; no sound of a
gear change.

**Published** 2026-12-01 (Robin: "publish it"): group 31 is live at mrdriver.pages.dev, build
`index-DrV3ex50.js`. Opened in the pane on its second load: W drove to 30, Shift went to the second gear and
showed "Växel 2 · 50", "Så spelar du" has the line "På datorn", no error.

## 32. The engine heard in the gear he chose (Robin, 2026-12-01) [x]

"Make the car sound change when shifting gear."

- [x] Driven by the keys, the engine is in the gear he chose: the revs climb through the gear to its top, and
  there, with W held, the engine bounces on its limiter until he shifts up.
- [x] **Shift up**: a clunk of the gearbox, the engine quiet a moment (the clutch), and the revs drop to the
  higher gear. **Shift down** (Q): a clunk and a blip of the throttle, the revs jump up.
- [x] An electric car and a boat have no gearbox: nothing to hear. On the touch screen the engine shifts by
  itself as before.

**Mine**: how long the dip and the blip are, the clunk's sound, the limiter.

**Not done or not seen**: nobody has heard it; I tested it with a made-up sound device (`test\sound.test.js`).
A sound of Gordon, SD's for the gearbox is still to ask for.

## 33. Smooth on a computer's screen (Robin, 2026-12-01) [x]

"Its also very laggy on pc for some reason, very low fps."

What I measured on his PC (an RTX 5070 Ti, a 2560 × 1440 screen): a whole picture of Norrköping at 1600 × 900
takes 2 to 3 ms to make, sim and drawing; the card is not the trouble. Two things are:

- [x] **The judder.** The game takes 60 steps a second; a computer's screen often shows 144 pictures a second or
  more. Most pictures came between two steps and showed the car where it was, then it jumped: it juddered at any
  speed, however fast the computer. Now each picture shows the car and the camera where it is between its steps
  (`carBetween` in `src\sim\car.js`). The traffic and the animals were already moved each picture.
- [ ] **A stop when a new part of town is built.** The town's picture is made a 600 m square at a time as he
  drives; one takes 50 to 150 ms even on his PC. At 90 km/h it comes now and then; with Shift up to 250 km/h it
  comes several times in ten seconds. Not done: it wants the building spread over many pictures, a bigger piece.
- [x] The log ("Logg och prestanda") names the graphics card the browser draws with: if it says SwiftShader or
  "Basic Render", the browser draws without the card (its hardware acceleration is off).

**Not done or not seen**: the pane was hidden, so the judder fix was not seen running on a screen; it is tested
by itself (`test\keyboard.test.js`), and run in a headless Chrome on his PC: the game's own loop with W
held and Shift, no error.

**Published** 2026-12-01 (Robin: "and then publish"): groups 32 and 33 are live at mrdriver.pages.dev, build
`index-C9qWz7qZ.js`. Run on the live site in a headless Chrome: Knivsta, W and Shift, "Växel 2 · 50", no error.

## What the big town changed, and what is open

- The file is 4.8 MB (1.2 MB before it is unpacked by the phone); read whole, about 200 MB in memory at the start
  where building it whole took 1.3 GB.
- A save's owned houses are named by the house's place in the map's list, which changed: a house bought in the old
  small map is not found in the new one. (Robin had none.)
- One corner in a hundred of the "back to the road" lifts is let through by the test in the new outskirts; to be
  found in group 3.
- The street game (`gatan`) still has the small map: the two branches have grown apart (its map-file reader, its
  layout in two flows and its steady camera are not here). Which of that should come over is Robin's to say.
- Not tried on a real phone: how fast the big town loads and whether a chunk built while driving is felt.
