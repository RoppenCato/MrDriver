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

## Round 8, 2026-11-20: the street game on his phone, away from home (the branch `gatan`)

Robin, after his first try of "På gatan" at its link: "The walking is a bit shaky with the camera. Not sure why. Also
there needs to be some sort of fighting. Im thinking skip the police for now and add some sort of monsters in the
world. Also the system needs to be separated from the maps so that any maps can be used. And make a nicer character
model and better models for people walking around. Maybe its a secret alien invasion where some pedestrians are
hidden aliens"

| Note | Found | Done | Rule |
| --- | --- | --- | --- |
| shaky camera on foot | the game steps 60 times a second, his phone draws more: the walker stood still one picture and jumped the next; and a house behind him pulled the camera in by steps of 0.9 m | the walker, the car and the camera are drawn between the last two steps; the camera slides in evenly at a wall | what is drawn is blended between steps; a camera's wanted place never changes by a step (lessons 19, 20) |
| fighting, monsters, hidden aliens | nothing to do on foot but take cars | some of the people are aliens; a hit button, health, three kinds, waves | a tell the player can learn (it stops and watches) beats a marker over a head |
| skip the police | the stars and police cars took the whole street game | a switch, off; the code and its tests stay | what is "for now" is switched off, not deleted |
| any map | two towns were named in the code (a street, an address, the start, "the other town") | a map is a file in a written form; a made-up town proves it; a test reads the code for map names | what is special to a map is in the map's file (lesson 21) |
| nicer figures | the hero and the people were boxes | one body with knees and elbows, many looks | one way of drawing for everybody, instanced by part (lesson 22) |

Not yet judged by Robin: all of the above.

## Round 9, 2026-11-20: the pictures of the new figures (before he had played them)

Robin, of the pictures of the first new figures: "Can you choose some more interesting art direction for
characters? It looks very old time computer graphics now"

| Note | Found | Done | Rule |
| --- | --- | --- | --- |
| old-time computer graphics | smooth grey-lit dolls of a man's true measures, balls for joints, no face: the look of 3D from the nineties | three looks in the game's own figure, switched in the settings: Leksak (big head, a dark line, light in flat steps; my pick and the default), Serie, Kantig; three stills on one page | a figure needs a direction before it needs joints: bold measures, a line or flat faces, a face (lesson 24) |

Robin, of the three stills, the same day: "Yeah 1 seems easier to play with also". So "Leksak" it is (his pick;
it was mine too). Not yet judged by him in play: how it looks and runs on his phone.

## Round 10, 2026-11-20: the alien game on his phone, with the toy figures

Robin, after playing the published version: "There needs to be a good gameloop. That you get money doing things.
Then you have a shop you can always access to buy cars, or upgrade parts of the cars you own."

| Note | Found | Done | Rule |
| --- | --- | --- | --- |
| a game loop, money for doing things | aliens paid, but nothing said what to do next, and levels came so slowly that every part was locked for an hour | three tasks always running that pay when done, the nearest one a line on the screen; more experience from aliens, waves and tasks, so the first wave gives level 3 | there is always a next thing that pays, and it is on the screen |
| a shop always at hand | the dealer and the garage were rings to drive his own car into: on foot, or in a taken car, there was no shop | "Butik" behind the money, anywhere; a car bought is brought to him | what the player spends on is one tap from where the money shows |
| parts for the cars he owns | no part mattered to the fight | a bull bar in three levels | every sink feeds the thing that earns |

Not yet judged by Robin: all of it.

## Round 11, 2026-11-20: more of the money, and the screen

Robin: "I think money could made from things like: Taking driving missions, driving people to places like an uber.
Timed races. Finding hidden cash at random areas when walking. Finding aliens and beating them (needs to be ways to
figure out if someone is an alien). other ways? Also make sure that nothing on the screen overlaps with others, ive
seen some of that happening"

| Note | Found | Done | Rule |
| --- | --- | --- | --- |
| things on the screen overlap | on a 360 px phone: the street's name ran into the money, "+250 kr" lay on the money, the level's bar on the health and the finder, a job's card on the finder, a message on the minimap | two flows (a right column, a middle stack) where a part can only lie under the one before; a check that lists every pair that shares pixels, run at four phone sizes | what comes and goes is laid out in a flow, never by its own distance from an edge; the screen is checked at the smallest phone, with everything showing (lesson 25) |
| driving missions like an uber, timed races | both were there (the job board, in a car) and he had not found them | a door "Jobb och lopp" in the shop; a taxi fare and a race are tasks that pay extra; the how-to says it | what pays is listed where the money is spent |
| hidden cash when walking | nothing to find on foot but aliens | bundles of notes on footpaths, in parks and on squares, seen from near | a reason to walk where cars cannot go |
| ways to figure out an alien | one tell (it stops and stares) and the finder, neither told plainly | four signs: stiff arms, the stare, green blinking eyes, no jump at the horn; all in the how-to | a hidden thing has signs the player can learn, and the game names them |

His "other ways?" is answered with a short list for him to pick from (idea bank 29). Not yet judged by Robin: all of it.

## Round 12, 2026-11-20: his pick of the other ways to earn

Robin, of the six ideas: "4. Do the first three" (a wanted alien, people in trouble, parcels on foot).

| Note | Found | Done | Rule |
| --- | --- | --- | --- |
| a wanted alien | the fight had nowhere to go to | one called out a walk away: bigger, purple, 2 000 kr, a line and a dot on the map | a goal with a place |
| people in trouble | nothing asked him to hurry | an alien over a frozen person, a minute to get there | a clock makes the same fight a different one |
| parcels on foot | walking paid only by chance (the cash) | a parcel from a place's panel to a place a walk away, in time or late | work a walker can choose |
| (found on the way) | in a fight beside people, a blow that missed the alien hit a bystander and cost 100 kr | in a fight a blow lands on the alien or on nobody | the player is never fined for the game's aim |

Not yet judged by Robin: all three.

## Round 13, _date_: _…_

_The next round. A round with nothing to fix is still written: "all six work well" is a felt number confirmed._
