# The playtest book

Robin, 2026-11-04 (FapleGlory): a place where the progress, the mistakes and what went well are kept, so the 2D game
guide learns from every game. Every round of Robin's play goes here: his notes word for word, what was found, what was
done, and the rule each left. Newest at the bottom. The rules that serve any game move into `lessons.md` and, at a
chapter's close, into the template (the skill `harvest`). The skill `playtest-check` writes the round here.

## Round 1, 2026-11-04: the shell with the first graphics pass and the landmarks

**Robin's notes**: "1. Steering doesnt work well with those controls. You cant gas and steer at the same time. I
think maybe you should just tap the break or gas a number of times to increase/decrease speed? Or is there a better
way? 2. Also, is it possible to get height difference and some invisble walls at places you shouldnt drive? Maybe
slow down on grass"

| Note | Found | Done | Rule |
| --- | --- | --- | --- |
| can't gas and steer at once | the right thumb was both "gas" and "steer right"; holding gas left one thumb for two steering zones | cruise notches: a tap on GAS steps the speed up, a tap on BRAKE down, a long press on BRAKE stops; the car holds the notch; both thumbs steer | a held pedal and a held steer never share a thumb; a phone racer sets the speed with taps |
| height difference | the towns were flat: OpenStreetMap has no heights | heights from the Terrain Tiles dataset (AWS Open Data), a grid every 10 m in the town file; the ground, the roads, the buildings and the car follow it; downhill is faster | a town on a map needs a second source for the ground |
| invisible walls where you shouldn't drive | only buildings and the town's edge stopped the car | walls along rails (open at the crossings), water, fences, hedges and walls from the map; trees stop the car | "where you shouldn't drive" is in the map data: barriers, rails, water |
| slow down on grass | the car was slower on grass (45% of the top speed) but it did not show | the slowdown is harder (35%, more drag) and the HUD says "off the road"; with the notches the drop in speed is visible | a felt number that does not show is not felt |

## Round 2, 2026-11-04: the tapped pedals, the heights, the walls

**Robin's notes**: "Hills feel too mild. Also the roads seem to have some wrong color at places. Can you make the car
into a white volkswagen up 2012?"

| Note | Found | Done | Rule |
| --- | --- | --- | --- |
| hills feel too mild | the cruise held the notch exactly, so a slope never changed the speed; and a town centre's real relief is gentle (36 m over 1.4 km) | the notch gives way on a climb and runs on a descent (a 10% slope takes a 50 to 37 or gives 57); gravity in full; the heights drawn and felt 1.5 times their real size | a hill that does not change the speed is not a hill; a felt number may exaggerate the truth |
| wrong road colours in places | the road's height was read between the grid's points, the ground mesh is two flat triangles a cell: on a slope they differ by up to 20 cm and the green ground poked through the road | the heights are read on the same triangles the ground is drawn with; the roads sit 0.12 to 0.2 m up, the pavement 2 cm under the road | a thing laid on a mesh is laid on its triangles, not on the data behind them |
| a white VW Up 2012 | the car was a red box | a small white hatchback in the Up's shape and size (3.54 by 1.64 m, wheelbase 2.42) in code, until the Art Director's model | the hero in Robin's own words beats a stand-in; the real model is still three concepts |

## Round 3, 2026-11-04: the second graphics pass, the bigger Norrköping (two pictures from his phone, Knivsta)

**Robin's notes**: "I cant drive under the bridge. I just drive over it when im supposd to cross under. The roads
still look messy at places."

| Note | Found | Done | Rule |
| --- | --- | --- | --- |
| drives over the bridge instead of under it | the car took the bridge's height whenever it was inside the bridge's footprint, so the lower road lifted it onto the deck (and the first picture shows the car on its nose: the height jumped under it) | the car is on a bridge only when it drives onto it along the bridge's direction, and stays on it until it leaves the footprint; a bridge over a road is raised for 4.6 m of clearance; the deck has sides, an underside and railings, so it is seen from below | a thing with two levels needs a state (which level the car is on), not a lookup by position |
| the roads still look messy | each kind of road sat at its own height and every street's pavement was 1.6 m wider than the street, so at a junction one road's pavement crossed the other road; the lane dashes ran through the junctions; parked cars stood in them | all drivable roads at one height with every pavement under them; no dashes, parked cars or street trees within 12 m of another road | things that meet at one height must share the height; a junction is nobody's road |

## Round 4, 2026-11-04: round 3's fixes (three pictures from his phone: Gredelbyleden, the roundabout, the bridge)

**Robin's notes**: "Road still isnt cleaned up. And the bridge looks weird. Shouldnt it be a proper bridge with
walls on the side?"

| Note | Found | Done | Rule |
| --- | --- | --- | --- |
| the road still not cleaned up | the pavement was a wider ribbon under the road; at a bend its mitred corner points reached up to 2.5 times the width out, sampled the ground far away, and folded over the road in wedges (the roundabout worst, a ring of tight bends) | the roads are three strips side by side (pavement, road, pavement) that never overlap, each segment a plain quad, the corners filled with round fans; the mitre is gone | a wider ribbon under a narrower one on a slope always shows; strips side by side cannot |
| the bridge looks weird, no walls on the side | thin dark railings and a dark underside | concrete side walls 1.1 m high, a concrete body, piers to the ground every 16 m | a bridge is read by its walls and piers, not by its road |
| some buildings look cut off or without a roof (his second message of the round) | no roof was missing (every footprint triangulates); but every flat roof sat 0.45 m down behind a parapet, so a shed read as an open box, and the gable ends of the houses wore the window texture's dark glass (a wrong uv) and read as cut off | a parapet (0.3 m) only on a building of 7 m and 150 m² or more, a shed's roof flush with its walls; the gable ends plain | a small building's roof is flush; a wall triangle needs a uv like any wall |

## Round 5, 2026-11-04: round 4's fixes

**Robin's notes**: "The car just stopped when trying to cross the bridge"

| Note | Found | Done | Rule |
| --- | --- | --- | --- |
| the car stopped on the bridge | the hill under the car was read 4 m ahead and 4 m behind along its heading; on the curved bridge one point fell just outside the deck's footprint, where the ground is 8 m down, so the car read a cliff behind it: the cruise cut the speed to a third and gravity beat the engine | on a deck the rise follows the deck's own profile along the bridge, and a car that is on a deck reads it 2.5 m past its edge; a test drives a curved bridge and Gredelbyleden's real one both ways | a thing read by sampling round a point must sample on the same surface the thing is on |

## Round 6, 2026-11-05: the whole game (plan-the-game.md, steps 1 to 17)

**Robin's notes**: "When you hit cars/walls etc you get stuck very easily and its hard to move"

| Note | Found | Done | Rule |
| --- | --- | --- | --- |
| stuck on walls and cars, hard to move | measured first (`tools\dev\stuck.mjs`): 29 to 40% of hits free within 6 s, 7 to 9 taps; four causes (`lessons.md` 13): the scrape took 10% a step, a glancing car stayed pointed into the wall, the notch stayed on so it rammed again, and on a slope the car could not turn from forward to back; a bumped traffic car waited for as long as it was touched | the body is two circles; a glancing hit turns the car along the wall and it slides on; a square hit stops it, takes the notch off and flashes BRAKE ("Stopp! Tryck BROMS en gång för att backa."); one tap backs up, one tap on GAS goes again; the pedals carry through zero; a bumped car waits two seconds from the first touch; now 75 to 87% free within 6 s, 1.5 to 1.8 taps | a loss per hit in a step function is per step unless scaled; a touch starts a timer once |
| "Think it would be good to have a button to get your back on the road, if you have hit a wall and feel stuck" | the button was there ("🛟 Till vägen") but showed only when a set speed did not move the car for 2.5 s; after the fix above a hit takes the speed off, so it never showed after a hit; and it lifted the car to the nearest road point even where a parked car stood (17 and 19 of 300 stuck cars) | it shows after a hit while the car stands, it is always in the pause menu, and it lifts the car to a road spot with room (6 and 2 of 300 still touch, on short streets with no room near) | a help that shows on a condition is checked again after a change to the condition |
| "Would control be better if it worked like this instead? gas and steering when touching, bottom fourth screen controls, touching further up in that area increases speed, touchig left and right at the same time with the same finger steers (Kind of like a joystick" | one thumb would do both, no counting taps, and backing out of a wall is a thumb down | the stick ("Spak"), the default; the pedals stay a setting ("Kontroller") | a new control goes in beside the old one as a setting, so both can be felt on the phone |
| "What i can find a bit fiddly with a virtual joystick is you cant actually feel it. So it needs to have some help" | a screen gives no edge to feel | rows of speed that hold the thumb a little past their edge, the lit row and its number, a ring under the thumb, a wide straight-ahead middle, a buzz (Android) and a click at each new row | what a thumb cannot feel it must see and hear, and a small slip must change nothing |
| "I think the stick idea is good but its too big area to steer. It needs to be more practical. Also maybe you should be able to move it to left, middle or right in menu?" | the steering ran across the whole screen: full lock 175 px from the middle on a 412 px phone | a pad half the screen wide, full lock 84 px from its middle; at the right (mine), the middle or the left ("Spakens plats" in Inställningar); a thumb outside it does nothing; the speed beside it | a thumb control is sized to a thumb's reach, not to the screen |

## Round 7, 2026-11-10: the stick on his phone

**Robin's notes**: "When i stop at a spot, i cant click anything, for example kör vidare"

| Note | Found | Done | Rule |
| --- | --- | --- | --- |
| nothing can be tapped at a place | the stick's styles (`.stick .rows`, `.stick .row`) also matched the place panel's rows once `<body>` carried the class `stick`: the rows lay over "Kör vidare"; the job board's and the log's rows were restyled too | the stick's styles are inside `.zone.stick`; a test reads the page's styles for a body class starting a selector and for "row" outside its own part; found on the way: at St1 the camera looked at the canopy's sign band and hid the car, now it comes down and looks in under the roof | a class on `<body>` never starts a selector; every sheet is opened once in the pane after a change to the controls or the styles |

**Robin's notes, later the same day**: "Its a bit cluttery on the screen with all the stuff. Any improvements we
can do? Also maybe there should be some navigation switch on the screen so that you can turn in off/on/simplify so
you can pick what looks you like. Maybe some only want to know that they need to turn, but not have the full arrow
going on the road all the time."

| Note | Found | Done | Rule |
| --- | --- | --- | --- |
| cluttered | the town's name, the level, two gauges, a hint at every start and two big buttons were always up | each shows only when it says something (the level when it moves, the gauges when low, the hint three times); the rest moved up and shrank | a thing on the driving screen earns its place every second, or it shows only when it changes |
| a navigation switch | one look only: the line on the road and the sign | three looks, Hel, Enkel, Av, on a button at the minimap and in the settings | a help has a dial, not only on and off |

## Round 8, 2026-11-20: his second list for the driving game

Robin came back to the driving game from the street game with some thirty things. Sorted into eleven groups in
`plan-drive-2.md` ("Order is good"; then "do that, then 2-4"). Groups 1 to 4 are built; his words for them:

| Note (his words) | Found | Done | Rule |
| --- | --- | --- | --- |
| "When you start a race, you start in the wrong direction... screen go black for like 0.5 sec, and you teleport" | a race began wherever the car stood | a fade, the car on the first gate facing the course, then the countdown | a start is a place and a way to face, not only a moment |
| "you can have 2 cars, but you cant switch between them" | he had one car; "1 av 2 platser" read as two cars | the title says how many he has; a button a car | a number on screen says what it counts |
| "Tilt steering... account for the way you're holding the phone" | the lean was read for a phone held upright only | read by the screen's turn | |
| "expand the map... Haga, Hageby, Ingelsta, stadiumlagret, eneby" | built whole it took 1.3 GB | a 7.2 km square, its picture built 600 m at a time | a big map is read whole and drawn in pieces |
| "start with a small home (apartment) on lindövägen. Its a rental" | | the lowest-numbered block of flats on Lindövägen, the car on the street | |
| "there are lampposts in the streets" | lamps, trees, bushes and benches were put beside a road without asking what else was there | one list from the game, nothing on a road, in a house or in water | whatever is put beside one road is checked against every other |
| "Pedestrians should mostly only be on sidewalks, and cross on övergångsställen" | at a corner a person picked any street and jumped over the junction to it | he follows his pavement round the corner | |
| "Traffic needs to turn more smoothly in corners" | a car jumped from one street's lane to the next and snapped round | a curve through the junction, slower in a sharp one | |
| "traffic lights" | the posts stood there with all three lamps lit | a clock a junction, obeyed by the traffic | |
| "physics on a hit... depending on what you run into, what vehicle you're using and speed" | every hit was a wall | by weight and speed for the traffic's cars and the street's things | |
| "street details you can knock down" | | cones, bins, signs, lamp posts (fences not yet) | |
| "press a second finger down to drift... more dust" | the handbrake was two quick taps | a second finger held | |
| "honk button... bottom left... shouldn't make the car drift" | | bottom left; buttons are never drift fingers | |
| "Car lights... half and full... Other cars more visible in the night" | the beam grazed the road and lit only walls | two beams from above the roof; lamps on the traffic | a light is judged on the road it is for |

Published to mrdriver.pages.dev on his word ("Publish, then do your 5-8"). Then groups 5 to 8:

| Note (his words) | Found | Done | Rule |
| --- | --- | --- | --- |
| "a small clock" | the hour lived on the screen only and began again at every start | the game's own clock in the save, shown under the money | what the rules need to count on is in the rules |
| "go to bed and choose between waking up at 06:00, 12:00, 18:00 or 24:00" | | "Sov" at home, four hours | |
| "Its a rental, so you need to pay rent every week" | | 1 500 kr every seventh game day; owed when short, off the next pay | |
| "It should be possible to modify vehicles in your home" | | "Garaget" at home fits what he owns | |
| "2-3 missions to buy a simple vehicle... 10-15 missions to buy a supercar" | the Koenigsegg was 3 000 000 kr and two hundred jobs of levels away | pay, prices and levels set together; a test holds every car between two and fifteen jobs | a balance asked for as a ratio is kept by a test of that ratio |
| (the same) | set from a job of 1.5 km, the first board in the pane offered 2 to 3 km and a race paid a car at once | the pay taken down to the board's real jobs; a race pays as a fare | a number is set from what the game offers, looked at, not from the formula |
| "blocket, where you can buy vehicles second hand... and also haggle... also sell your vehicles" | | four ads a day, three bids, a last word, a hang-up; selling the same way round | |
| "different meals that give you different buffs for like 10 min" | | four dishes at the restaurants | |
| "parts should be things you own, so they are swappable" | a part bought was lost when another took its place | rims, spoiler and roof box are kept and moved | |
| "paint parts, by choosing a color, or adding pre-made decals" | | any colour; five decals for the roof | |
| "Three race types: against the clock, against one car, against five... clear the streets" | | all three on the board; the streets cleared | |

Groups 5 to 8 went to mrdriver.pages.dev on his word ("Publish and then do 9-11"), then groups 9 to 11:

| Note (his words) | Found | Done | Rule |
| --- | --- | --- | --- |
| "trees, bushes, flowers in green areas" | parks had trees and a few beds | bushes in groups, twice the beds, a statue in the big parks | |
| the harbour by Rådhuset | the water was there, with nothing on it | boats along the quays | |
| "more Norrköping places of interest", "local missions" | | thirteen sights to find, a reward each and for all | |
| "Joakim Lundell's house in Lindö with a green lambo" | a real person's home is never marked (decided 2026-11-20: made up, no name) | "Villan i Lindö", made up, with a green Huracán to try | a wish about a real person becomes a made-up place |
| "the tram... traditional colours" | the rails join in the middle of each other, not at their ends | the rails joined point by point; three yellow trams | map data that looks like pieces is joined at every point |
| "Pedestrians with expressions" | | a smile; a startled face | |
| "bikes, skateboards, scooters, electric kickbikes... 3 different models of each... start with a car and a simple bike" | | twelve small vehicles; a bicycle from the start | |
| "less monotonous driving sound... sounds per vehicle" | one steady note a gear | a wavering engine that falls back off the gas, wind, a voice a car | |
| a city radio through an API | Sveriges Radio's open API answers any page; its full terms could not be read | a radio button, off until tapped | what could not be read is said, and the choice left to him |

Not tried on his phone; nothing of the sound has been heard by anyone; every number and look is mine.

## Round 9, 2026-11-21: the board and the people (the driving game, live build of groups 1 to 11)

Robin, in his chat: "Skateboard looks and feels bad. Have a look at the graphics and feeling of it. Also update the
human models".

| Note (his words) | Found | Done | Rule |
| --- | --- | --- | --- |
| "Skateboard looks ... bad" | a flat plank with a box man standing stiff on it, the camera as far off as for a car: a dot | a real deck, trucks and wheels; a rider with knees who stands across it, leans, kicks and jumps; the camera nearer | a small thing is judged at the size it is on the phone, with the camera it will have |
| "... and feels bad" | it drove as a slow car: an even pull, 19 km/h, a stop soon after the gas | kicks and glides, a slower lean into the turn, more speed, a jump on the horn's button | a vehicle's feel is its own rhythm, not a car's numbers made small |
| "update the human models" | box figures in the driving game, though he had picked a look for people in the street game the day before | his pick (the toy look) for the people and for every rider | a look he picked in one game is the look in the other until he says otherwise |

Not tried on his phone; the numbers are mine.

## Round 10, 2026-11-21: the rider on his phone (the driving game, live build of groups 12 and 13)

Robin, with a picture of the rider on a board beside a car: "Characters need to be a little slimmer and smaller
heads. You should also be able to jump when tapping with left thumb on screen when riding skateboard/bike/etc that
makes sense, and do a trick if tapping again while in air."

| Note (his words) | Found | Done | Rule |
| --- | --- | --- | --- |
| "a little slimmer and smaller heads" | the street game's toy look, picked at walking distance, is too round seen from a car's camera | the head a quarter smaller, the body a sixth thinner, the legs longer | a look picked in one camera is looked at again in the other |
| "jump when tapping with left thumb" | the jump was a button beside the lights | a short tap anywhere off the stick jumps; the button stays | what is done often is a tap on the picture, not a button to find |
| "a trick if tapping again while in air" | a stutter of the frame ended a jump at once (found in the pane), which would have made every trick a fall | three tricks on a board, one on a bicycle; a long frame in the air counts as a short one | a rule that punishes (a fall) is tested against a slow frame |

Not tried on his phone; the numbers are mine.

## Round 11, 2026-12-11: on his computer (the driving game, the live build)

Robin, 2026-12-01: "Its also very laggy on pc for some reason, very low fps". Robin, 2026-12-11, after W, A, S, D and
the smooth car were live: "Its laggy like crazy on pc".

| Note (his words) | Found | Done | Rule |
| --- | --- | --- | --- |
| "very low fps" (12-01) | not measured on his computer; a fast screen's judder was guessed and mended. His screen shows sixty pictures a second, so nothing changed for him | the car drawn between its steps (kept: right for a fast screen) | slow is measured on the device before anything is changed |
| "laggy like crazy on pc" (12-11) | on his computer the game is smooth in every test with the graphics card: 4 ms of work a picture in Edge and Chrome, at his screen's size, in every town, at 250 km/h, for five minutes, sound on or off. Laggy like that only when the browser draws without the graphics card (1 to 6 pictures a second), with its fast script engine off (stops of half a second), or with the computer busy with something else | the game sees a slow picture in seconds instead of a minute, goes to the lowest level at once and then makes the picture smaller; it keeps watching for the whole drive; the start screen says in a yellow note when the browser is the cause, and what to switch on; the log shows the real pictures a second and two new lines | when the game is fast on the device, the browser and the computer are next; the game says what it is drawn with |
| (found on the way) | the start screen's title was cut on a phone with four towns | the list starts at the top | lesson 46 |
| (my own doing) | twelve hidden test browsers of mine were left running on his computer for half an hour and slowed it; I blamed the sound on their numbers | stopped, the numbers taken again, the measuring tool stops its browser for certain (`npm run frames`) | lesson 44 |
| "Also link doesnt work" (12-13) | the link to try the new build was `http://localhost:5174`, my own server on his computer. The app had stopped that server a day and a half before I gave the link, and I gave it without asking it again | the server started again; the build published on his word the same morning, so the live link is the one to use | lesson 47 |

**Published** 2026-12-13 (Robin, to "Want me to publish this build to the live game at mrdriver.pages.dev?": "Yes
publish it"): build `index-BtH1buLd.js` is live. 498 tests passed before it went. Run on the live site in a hidden
Edge at his screen's size, 120 km/h through Norrköping for 15 seconds: 239 pictures a second, 1.8 ms of script a
picture, "Kvalitet: Hög (automatisk)", "Skript: 0.4 ms mot 0.7 (snabbt)", no warning, no error.

**Not known yet: which of the three it is on his computer.** His own log answers (the live game's start screen,
"Logg och prestanda", after a minute's drive): the lines "Grafik", "Skript", "Kvalitet" and "Bilder/s". World of
Warcraft was running on the computer during the measuring; whether it runs while he plays is his to say. Not tried
by him; the numbers of the watch (24 and 80 ms, the sizes 75, 55, 40%) are mine.

## Round 12, _date_: _…_

_The next round. A round with nothing to fix is still written: "all six work well" is a felt number confirmed._

**Published again** 2026-12-13 (Robin, to "Do you want me to publish these four parts to mrdriver.pages.dev?":
"Yes"): the vehicles' second pass, the driving effects, people who jump aside or are thrown, the town's surfaces.
Build `index-B29AFGin.js`; the live name matched; the live game in hidden Edge at 3440 by 1440, flying at 120 for
12 s: 167 pictures a second, the script 2.1 ms, Hög, no errors, no hidden browser left. Not seen on his phone; the
flowers in the grass not seen by me; the effects' cost while driving not measured.

**Published a third time** 2026-12-13 (Robin: "Publish, then work through 1-8 while testing after each step."): the
clean road and the kerb. Build `index-BvvH4LUZ.js`, the live name matched, 167 pictures a second in hidden Edge, no
errors. The eight steps after it (markings, building feet, light, wet roads, moving trees, street things, the car on
the kerb, the sky) are not published: one ask, one publish.

**Published a fourth time** 2026-12-13 (Robin: "Yea publish. Then add a Volkswagen passat (white) to the game."):
the eight steps. Build `index-DGA5bFfe.js`, the live name matched, 167 pictures a second in hidden Edge, no errors.
**Published a fifth time** 2026-12-14 (Robin: "Yeah publish"): the white Passat, the starting car, and one for
every earlier game. Build `index-D7W8FRkK.js`, the live name matched, 171 pictures a second in hidden Edge, no errors.
Not seen on a phone, and Robin's own save not seen getting its Passat.

**Published a sixth time** 2026-12-22 (Robin: "Yes", to "publish the radio fix with the music channels"): the radio
on Sveriges Radio's fixed addresses with P3, P4 Plus, P3 Din gata and P2. Build `index-BUHmI43v.js`, the live name
matched, 239 pictures a second in hidden Edge, no errors. The radio not heard through the game's own button.

**Published a seventh time** 2026-12-22 (Robin: "push it to git and publish the new version to pages so i can play
it when im away from home"): every car's recorded engine and the recorded driving sounds. Build
`index-DM_FoicO.js`, the live name matched after half a minute, the sound files answer on the live site (audio/mpeg),
239 pictures a second in hidden Edge, no errors. Nobody has heard it in the game yet: Robin's ears are the test.

**Published an eighth time** 2026-12-22 (Robin: "Yeah add the free songs to the station and push/publish"): the
game's own stations, Radio Rock, Radio 80 and Radio Funk, twelve free songs by Kevin MacLeod. Build
`index-C2DhQy-d.js`, the live name matched within ten seconds, a song and the music credits answer on the live
site, no errors. 168 pictures a second in hidden Edge, against 239 that morning: the local copy gave the same 168
with and without the change, so it is the computer's pace that hour, not the game's. Found right after: on the live site a song starts at its
beginning, not in its middle (the host sends whole files only, lesson 51). The mend (each song fetched whole) went
into the repo and waited for Robin's word. Nobody has heard a station; the songs were picked unheard.

**Published a ninth time** 2026-12-22 (Robin, to "Want me to publish the fix to mrdriver.pages.dev?": "Yeah"): each
song of a station is fetched whole, so it can start in its middle. Build `index-iiDllell.js`; the live page named
it at once but the file itself answered as a web page for about ten seconds, then matched the build byte for
byte. On the live site, muted and by hand, a song fetched whole started 150 seconds in. 172 pictures a second in
hidden Edge, no errors. In the app's own browser pane the offline helper does not install (the eighth publish
gives the same message there, Edge gives none): the pane's, not the game's. Nobody has heard a station.

**Robin on the test ground, 2026-12-22**: "you start offroad. You should start on the road"; "its better if the map
is one of those classic racing maps where you go in a big arena with some longer paths, some turns, some ramps";
"the button to change cars doesnt work. Also it needs to be cathegoriesed and easy to browse through the available
cars." Found: the purple button was drawn but let every tap through (lesson 52); the start stood across a narrow
road on a paved square where no road shows. Done: a racing circuit in a walled arena with jumps on it, a start on
the start line (or on the yard's road in the ramp and skate layouts), the button takes taps, the vehicles in eight
groups. Rule: lesson 52.

**Published a tenth time** 2026-12-22 (Robin, to "Want me to publish the new Testbanan to mrdriver.pages.dev?": "Yes"): the
test ground as a racing circuit, the start on the road, the purple button that takes taps, the vehicles in groups.
Build `index-4EN7Hpin.js`, the live file matches the build, 169 pictures a second in hidden Edge, no errors. Nobody
has driven a lap by hand or tried it on a phone.

**Robin, 2026-12-22, after the tenth publish**: "When you jump, the car kinda tilts down quickly. I think it should
tilt up in the direction its driving up the ramp and then slowly tilt forward to go down with a natural jump";
"add a skating park on the main menu too. There you should only be able to drive what makes sense, like skate,
bike etc"; and of the start screen's credits: "This text jumps up and down when you scroll so it overlaps". Found:
the nose's angle was read from the ground under the wheels, so it dropped the moment the front wheels passed the
lip; the credits were pinned to the screen's bottom, on top of the list. Done: the nose follows the flight
(measured in the pane off the big ramp: 0.26 up the ramp, 0.27 at the lip, level at the top, -0.10 coming down);
the skate park, with boards, bicycles and kick-scooters only; the credits after the list. Not published.

The same day: "that button to change vehicle is too big. It should be a round icon on the side like the others."
Done: a round purple icon the others' size, under the radio and the view (a car on the test ground, a board in
the skate park). Not published.

**Published an eleventh time** 2026-12-22 (Robin, to "Want me to publish all four to mrdriver.pages.dev?": "Yeah"):
the jump's tilt, the skate park, the credits after the town list, the round vehicle button. Build
`index-B45xtukv.js`, the live file matches the build, 168 pictures a second in hidden Edge, no errors. Not tried on
a phone.

**Robin in the skate park, 2026-12-22**: "you need to test jumping and going around. Now the character behaves
weird when jumping on a ramp. Its like the character just jumps automatically when touching a ramp. It should be
from the velocity, angles etc"; "when going up those halfpipes on the sides the char shouldnt jump over them like
normal ramps, it should be more like in a skategame where you swing up in the air and can do a trick, then land
back down in the ramp"; "there was a tree in the middle of a ramp"; "there should be some more details around. It
looks empty and weird"; "when falling, the char started outside facing away from the park. He should face the
park." Found: a step up (the pyramid's joint, a ramp's side) threw the body up at its own speed; nothing slowed a
rider on a slope; a quarter pipe was a ramp like any other; the grass lay under the whole yard, so trees and a
statue were planted in it; "Till vägen" put him on the path outside, facing as he faced. Done: the rules of
docs/state/sim.md ("How a ramp is ridden"), the surroundings, the holes, the start that faces the park.
Rule: lesson 53. Not published.

**Published a twelfth time** 2026-12-22 (Robin: "Yeah publish"): the skate park ridden like a skate park (jumps from
speed and slope, quarter pipes up and back down), its surroundings, no trees on the ramps, the start that faces
the park. Build `index-DfubpPNP.js`, the live file matches the build, 170 pictures a second in hidden Edge, no
errors. Not ridden by hand with tricks; not tried on a phone.

**Robin, 2026-12-22, after the twelfth publish**: "The quarter pipes throw you too high". Done: 0.62 of the speed
goes up, was 0.95, and never more than 5.5 m/s. Measured on a bicycle at 27 km/h: 0.3 m over the lip and 0.6 s in
the air, was 1.3 m and a second. Not published.

**Published a thirteenth time** 2026-12-23 (Robin: "And then publish"): the settings jump to day, evening or night;
the quarter pipes throw a rider lower. Build `index-DEhDOCs-.js`, the live file matches the build, 173 pictures a
second in hidden Edge, no errors. Not tried on a phone.
