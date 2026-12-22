# What this game taught

Numbered, one paragraph each, with the why: what worked, what went wrong and the rule it left. Robin's decisions
"(Robin, date)", ours "mine". Anything here that would serve any game goes back into the template
(`C:\dev\2D game template\lessons\common-mistakes.md`) with a line in its `CHANGELOG.md`: at every chapter's close,
the skill `harvest` does it (Robin, 2026-11-04). The rounds of Robin's play are in `playtests.md`.

## The felt numbers (the next game of this kind starts from these)

Units: metres on the ground, seconds, the car 4.2 m long. One row per number; a number Robin has not judged is "pending".

| What | Number | Robin's word | Date |
| --- | --- | --- | --- |
| the top speed | 27 m/s (97 km/h); off the road 45% of it | pending | 2026-11-04 |
| 0 to 50 km/h | about 2.6 s with the gas down | pending | 2026-11-04 |
| the brake | 14 m/s²: 97 km/h to a stop in about 2 s | pending | 2026-11-04 |
| reverse | 7 m/s at most | pending | 2026-11-04 |
| the wheel | full lock in 1/6 s; 31° at a standstill, 9° at top speed | pending | 2026-11-04 |
| the camera | 9 m behind and 4.5 m up sideways, 11 m and 6.5 m upright, 3 m further at top speed; eases at 4.5/s | pending | 2026-11-04 |
| a wall | square on (within about 37°): stopped, a quarter back, the notch off; glancing: turned along it, half the angle a step, the speed along it kept less 30% of the speed into it | "you get stuck very easily" (Robin, 2026-11-05) before; the new numbers pending | 2026-11-05 |
| the touch zones | the bottom 28% (at least 110 px) for the pedals, the rest to steer | pending | 2026-11-04 |
| the notches | 0, 15, 30, 50, 70, 90 km/h; one below backs up at 10; BRAKE held 0.35 s stops; a notch down eases off at up to 45% of the brake | pending | 2026-11-04 |
| the stick | a pad 28% high and 48% wide (170 to 240 px) at the right, the middle or the left; seven rows (back, stop, 15, 30, 50, 70, 90), a third of a row past the edge to change; straight within 12% of the way to the pad's edge, full lock at 85% (84 px on a 412 px phone); a 12 ms buzz and a click a row | Robin's idea, "it needs to have some help", and "too big area to steer" with the whole width (2026-11-05); the pad pending | 2026-11-05 |
| the grass | 35% of the top speed, 2 m/s² lost a second (5 held the reverse: lesson 6) | pending (Robin asked for it to be felt) | 2026-11-05 |
| the handbrake | two taps on BRAKE within 0.3 s; 0.65 s; the turn 1.6 times tighter, the slide up to 50° | pending | 2026-11-05 |
| traffic | 50 km/h on big roads, 40 on streets, 7.5 m apart; 26, 16 and 8 cars by quality | pending | 2026-11-05 |
| the rings | 3.2 m across; stop under 5 km/h for a third of a second | pending | 2026-11-05 |
| the money | start 1 500 kr; a taxi job about 700 to 1 100 kr; a full repair 2 000 kr | pending | 2026-11-05 |
| the hills | the relief 1.5 times real; full gravity; with the notch set a 10% climb takes a quarter off, a 10% descent adds 15% | "too mild" before the change (Robin, 2026-11-04, round 2); the new numbers pending | 2026-11-04 |
| the car | a 2012 VW Up's size: 3.54 by 1.64 m, wheelbase 2.42; its body two circles of 0.82 m, 0.95 m either side of the middle | Robin's choice of car, 2026-11-04 | 2026-11-05 |
| the slide | the tail hangs out up to 20° in a fast corner, pulled back at 4 a second | pending | 2026-11-04 |
| the steering by touch | a quarter lock near the middle, full lock at 85% of the way to the edge | pending | 2026-11-04 |
| the camera with speed | 3.5 m further back, 1.6 m lower, the lens 10° wider, a 3.5° lean in a corner at top speed | pending | 2026-11-04 |
| the bridges | the deck 0.3 m over the ends, 4.6 m of clearance over a road under it, 0.9 m thick, 1 m railings | pending | 2026-11-04 |

## What worked

1. **The town from the data in code, one mesh per kind.** A town of a thousand buildings is five draw calls, and
   adding a town is one line and one command. The Overpass answer is cached beside the script, so the processing can
   change without the network (mine, 2026-11-04).
2. **The simulation pure and the view separate** from the first hour: the car's physics and the walls are tested in
   Node in milliseconds, and the view only draws what it is given.

## What went wrong, and the rule each left

1. **Overpass was at capacity on the first try** (a 502 with "all query workers are busy"). Rule: the fetch waits and
   tries again with growing waits (15 s to 8 min), and the raw answer is cached so it is asked once per town.
2. **A test's road was shorter than the drive**: the car ran off the end of a 300 m test road and the "on the road"
   test failed for the wrong reason. Rule: a test world is bigger than anything the test drives.
3. **The first wall test found nothing**: a car deeper inside a building than its own radius was never pushed out,
   because only the band within the radius of a wall was checked. Rule: a collision test includes the deep-inside case,
   and the world checks inside-the-polygon before the walls.

4. **A docs script with Windows paths inside a JavaScript template string broke** (`\v`, `\c` and a backslash before
   a backtick), and the commit after it went through without the docs (2026-11-04, step 4). Rule (the template's
   lesson 44 again): docs are edited with the Edit tool; a script only for code, and never one that holds Windows
   paths in a template string; check the script's exit before committing.

5. **Aerial-traced buildings reach into the street** (step 16, the bot): OpenStreetMap outlines drawn from photos sat
   a metre or two inside the road, an invisible wall in the lane. Rule: when a town is processed, every building
   corner inside a drivable road is pushed back to the kerb (`clearStreets` in `tools\osm.mjs`), and a bot drives
   the real streets before anyone says the town is done.
6. **A car on the grass could not back up** (step 16): the grass's drag (5 m/s²) was stronger than the reverse's
   pull (4 m/s²), so a car facing a fence on a lawn was stuck for good. Rule: every "extra drag" stays under the
   weakest pull that must beat it, and a test drives off the grass both ways.
7. **A "back to the road" lift landed on a road joined to nothing** (step 16): the nearest road was a stub behind a
   car park, with no way out. Rule: a graph of a town's roads keeps its main network, and lifts, routes and drive-in
   spots prefer it.
8. **The test driver orbited its aim point** (step 16): a point closer than the car's turning circle can never be
   reached; the bot went round and round. Rule: a pure pursuit sets its speed from the curve to the aim point and
   backs up after a few seconds without progress.
9. **Oncoming traffic stopped for the player in the middle of the street** (step 17's playthrough): "in my lane" was
   3 m either side of the car, wider than a lane. Rule: a lane is a car's width either side; a player passing the other
   way is not in it.
10. **A slide-in sheet stayed invisible in the pane**: an opacity animation does not run in a hidden pane, so the
    panel sat at its first frame (transparent). Rule: an entrance animation moves, it never starts from opacity 0.
11. **Two elements shared the id `status`** (the menu's message line and the money display); the menu's styles
    applied to both. Rule: a new element's id is searched for before it is used.
12. **A long CSS block in a bash heredoc failed to parse**; the Write tool into a scratch file and a short insert
    script did it. Rule: big text goes through a file, not the shell (an apostrophe in a heredoc breaks it too).
13. **"You get stuck very easily and its hard to move"** (Robin, 2026-11-05). Four causes, all found by a check
    that drives into things in the real towns and gets out the way a player would (`tools\dev\stuck.mjs`): only 29
    to 40% of hits were free within 6 s, after 7 to 9 taps. (a) A wall kept "90% of the speed along it" every
    step, not once: a car scraping a wall stopped in half a second. (b) The car moves only the way it points, so
    pointed into a wall at an angle it lost most of its speed each step: a glancing hit now turns it along the
    wall. (c) The notch stayed on after a square hit, so the car rammed again and again (a new hit each time) and
    took four taps to back up: the notch now comes off and BRAKE flashes. (d) On a slope a car facing downhill
    never backed up: the pedal stopped it at nothing each step and the slope rolled it back a hair. Now 75 to 87%
    are free within 6 s, after 1.5 to 1.8 taps. Rules: a loss "per hit" in a step function is a loss per step
    unless it is scaled by the step or by the push; a speed that turns from one way to the other carries the rest
    of the step through zero; a car that moves only along its heading must be turned by what it scrapes.
14. **A bumped traffic car never drove off** while the player touched it: every step of the touch started its two
    seconds' wait again. Rule: a touch starts a timer once, when it begins.
15. **The place panel could not be tapped** (Robin, 2026-11-10: "When i stop at a spot, i cant click anything, for
    example kör vidare"). The stick's styles were written `.stick .rows` and `.stick .row`, and the game puts the
    class `stick` on `<body>` while the stick is the control: the rules caught the place panel's rows (laid over
    its "Kör vidare" button), the job board's and the log's. It went out in two commits because the stick was tried
    in the pane by driving and hitting a wall, never by stopping at a place. Rules: a class put on `<body>` never
    starts a selector by itself, and a shared name ("row", "rows") is always inside its own part of the screen
    (`test\css.test.js` reads the page's styles for both); after a change to the controls or the page's styles, every
    sheet is opened once in the pane (a place, the jobs, the menu, the settings, the map) before the commit.

16. **A town ten times the size cannot be built at once** (2026-11-20: 6.2 million triangles, 1.3 GB). The file is
    read whole; the picture is made 600 m at a time near the camera and freed behind. Everything that picked
    "a random street" (traffic, people) must pick a near one, and every cap set for the small town grows with the
    area.
17. **"There are lampposts in the streets"** (Robin, 2026-11-20). Each thing was put beside its own road and never
    asked about the next road, a house or a bend. Rule: one function says where a thing may stand (`world.free`),
    every scatter asks it, and a test walks the whole town's list.
18. **A test of smoothness finds what the eye forgives.** "No car moves more than a step, none turns more than a
    little" found kinks inside streets, hairpins, and U-turns that spun on the spot, none of which were in the
    request. Rule: when a thing must be smooth, measure every step of a long run, not the case in mind.
19. **A light at bumper height does not light the road**: it grazes it. The beam hangs above the roof.

20. **A balance set from the formula was wrong on the first look at the board** (2026-11-20). "Two or three jobs
    for a simple car" was tuned on a job of 1.5 km; the board offered 2 to 3 km, and a race paid a whole car. Rule:
    after setting money, open the job board in the game and read three real offers against three real prices.
21. **Other racers are easiest to trust when their time is set, not their skill**: each rival's speed is scaled so
    it drives the course in a share of the par, so "the fastest is 10% under par" is a line of data and a test.

22. **A new thing in a list other code indexes breaks that code's tests, not the game** (2026-11-21: the starting
    bicycle as a second "car"). The tests of the car rules start a game without it; the bicycle has its own tests.
    Rule: a test names what it needs from a new game, it does not count on the list's order.
23. **Sound written with the sound off is a guess.** Everything of group 11 is unheard. Rule: say so in the plan
    and to Robin, and ask Gordon, SD before calling any sound done.
24. **A small vehicle built as a small car looks and feels bad** (Robin, 2026-11-21: "Skateboard looks and feels
    bad"). The board was a plank with a stiff box man, driven by a car's even pull and seen by a car's camera.
    What it needed was its own: a rider who moves (stance, lean, kick, jump), a rhythm (kick and glide), and a
    camera at its size. Rule: every kind of vehicle gets its own rider's pose, its own beat and its own camera
    before it is called built.
25. **A look Robin picked in one game is the look everywhere** (2026-11-21: "update the human models", a day
    after he picked the toy figures on the other branch). The driving game still had box people. Rule: when he
    picks a look, bring it to every place that draws the same thing, or tell him where it is not yet.

26. **The sea is not on the map as water** (Miami, 2026-11-30). OpenStreetMap draws lakes and rivers as areas but
    the sea only as its coastline, ways with the land on their left. A town by the sea came out as an island of
    streets on grass. Rule: for a town on a coast, fetch the coastline wider than the town, chain it, cut it to
    the square and close it along the square's edge (`tools\sea.mjs`); look at the map's picture before
    anything else.
27. **One huge area must not be asked point by point.** The sea was one polygon of 3 000 corners with 39 holes,
    over every cell of the world's grid: every tree, lamp and car asked it, a point in a ring each time. Rule: a
    feature that covers the town gets its own grid of cells (a bit a cell, filled a row at a time), with the
    exact edge asked only near the shore.
28. **Handing the whole 3D library to a function brings the whole library** (2026-11-30). `build({ THREE, … })`
    passed Three.js's namespace as a value; the bundler could no longer tell what was used and the script grew
    by 230 kB. Rule: every file imports what it uses by name or by `THREE.Thing`; a library is never passed
    about as a value. The build's size is read after every new file.
29. **A river town is not a sea town.** The boat stations found four good shores in Norrköping by the same rule,
    and the first one's hut stood seven metres over its own jetty: the stream lies under steep banks, at several
    heights, under low bridges. Rule: a feature built on level ground is tried in the hilly town before it is
    switched on there.
30. **A number that should be exactly 1 is sometimes a hair over.** A hull's last section was `cos(k π / 2)`
    with k = 1.0000000000000002, a negative number, raised to 0.8: not a number, and a boat with holes. Rule:
    clamp what is fed to a root or a power.
31. **The budget must count a town as the game builds it** (Key West, 2026-11-30). The budget test built the
    ground under the open sea and Swedish trees where the game draws none and palms: Key West looked 150 000
    triangles too heavy and Miami 70 000 too light. Rule: the test passes the same options the game does (the
    town's look, `openSea`), and `tools\dev\weigh.mjs` shows where the weight is before anything is thinned.
33. **The hash's last characters hardly move its number** (2026-11-30). `unit('fa2704,-170,0')` and
    `unit('fa2704,-170,1')` differ by 0.004: nine flamingos stood on one spot. The hash multiplies once per
    character, so the last one only stirs the low bits. Rule: a key that differs in its last character gets a
    fixed tail (`#fl`), or the changing part goes first. The older keys are left as they are (a town's trees
    and bushes must not move).
37. **Count what a picture costs by name before cutting anything** (Key West, 2026-11-30). The guess was palms
    and roofs. `dev.drawnBy()` said: 300 sign sprites, each a batch of its own and a picture of 184 kB (sixty
    megabytes in the old town), and four batches of parked cars a tile for eleven models. The roofs' weight was
    not roofs but a white post at every corner of every wooden house, and each door two boxes. Rule: one batch
    per thing is the cost on a phone, not its triangles; and a "roofs" mesh holds whatever was put in it.
53. **A new place is ridden before it is shown.** The skate park went out after I had looked at it from its gate
    and opened its panel. Robin rode it and found five faults in a minute: a statue on the pyramid, a tree on a
    ramp, a hop at every step, quarter pipes that threw him over the fence. Rule: before a place is shown, ride
    every kind of thing in it in the pane (hold a speed with `dev.notch`, read `dev.body()`), from the front,
    the side and the back, and look at it from inside.
52. **A button tested with a script's click is not tested.** The test ground's purple button never took a tap: the
    HUD lets taps through to the road and the button did not ask for its own, but `button.click()` in my checks
    worked every time, for a month. Robin found it. Rule: a new button on the HUD is pressed in the pane with a
    real click at its place on the screen, and `elementFromPoint` there must be the button.
51. **Where the game is hosted decides how a long sound can be played.** The radio's songs started in their middle
    on my own PC and from their beginning on the live site: Cloudflare Pages sends the whole file whatever part
    is asked for, and my PC's server sends the part. I found it after publishing. Rule: before building on a
    thing the host must do (send a part of a file, a header, a cache), ask the live host for it once; and a long
    sound that must start anywhere is fetched whole and played from memory.
50. **A recording's revs are in its notes.** Nobody here hears, so an engine loop is known by its spectrum: every
    note of a four-stroke engine is a multiple of its cycle (two turns), so revs = 120 times the lowest common
    step; a four's strongest note is 4 times the cycle, a V8's 8 or 4, a V10's 10 and 5. Three sounds named
    "idle" were at 2 100 revs. Rule: measure each loop (`tools\dev\sound-cut.mjs`) and write the note that proves
    its revs into the recipe; the cutter checks it is still there after cutting.
49. **The free sounds decide the design, not the other way.** I built a player for engines recorded both pulling
    and coasting; no free set has both (one of twenty has it at one speed). And no free supercar is held at steady
    revs: one V10 serves them all. Rule: find and measure the sounds first, then build what they can feed.
48. **An MP3 is not a loop.** Its decoder may put a little silence at the start, so a file that loops end to
    start clicks or stutters in some browsers. Rule: keep a tenth of a second of the loop before and after it in
    the file and loop a stretch inside, by loop points kept as data.
47. **A link to my own server was given a day and a half after it was last asked.** Robin, 2026-12-13: "Also link
    doesnt work". `http://localhost:5174` answered on the evening of the 11th; the app stopped the server soon
    after, and the message with the link went out on the 13th with nothing asked again. Rule: a link to a server
    on his computer is asked in the same turn it is given, and the message says it only lives while this chat
    runs; a build he is to try for more than a moment goes live on his word, and the live link is the one given.
46. **A list centred in its box loses its top when it is taller than the screen.** The start screen was a column
    centred up and down: with four towns the title was cut on a phone, and nothing could scroll to it. Seen only
    when a warning was put at the top and its first lines were gone. Rule: a scrolling list starts at the top;
    it is centred by the first and the last thing's own margins ("auto"), which give way when there is no room.
45. **The watch over the picture's speed counted pictures, so the slower the game, the longer it waited.** 120
    pictures before the first step down is two seconds at sixty a second and over a minute at two. It then
    stopped watching for good, so a game that turned slow after the start stayed slow. And the log cut each
    picture's time at a tenth of a second: two pictures a second read as "10". Rule: a watch over time is
    counted by the clock and never stops; what it finds at the start is about the device and is kept, what it
    finds later is about the moment and is for this drive; a log shows what was measured, not what the game's
    clock was cut to. A smaller picture helps only when the drawing is what is slow: try it, measure, take it
    back when it gave nothing.
44. **Twelve test browsers were left running on his computer, and their numbers sent me after the sound.** A
    hidden Edge started by a script starts itself again under another process id; killing the one the script
    started leaves the browser, with the game running in it. After half an hour twelve were running (one
    drawing without the graphics card, on every core). My next measurements were three to twenty times slower,
    and I told Robin the sound made the game slow, and wrote down numbers for a slowed browser that were twice
    the truth. Rule: a script that starts a browser stops everything that holds its profile when it ends,
    however it ends, and the run closes with a count of hidden browsers left: 0 (`npm run frames` does both).
    A number that is suddenly several times worse is first a question about the computer (what else is
    running), then about the game.
43. **"Laggy on a computer" was looked for in the game twice before it was measured on the computer.** Robin,
    2026-12-01: "very laggy on pc... very low fps". I mended the judder of a fast screen (lesson 42) without
    asking what his screen shows: sixty pictures a second, so it changed nothing for him, and on 2026-12-11 he
    wrote "Its laggy like crazy on pc". Measured then on his own computer (a hidden Edge and Chrome at his
    screen's size, every town, 120 and 250 km/h, five minutes, sound on and off): 4 ms of work a picture, sixty
    and more a second. It was laggy like that only when the browser drew without the graphics card (one to six
    pictures a second), when its fast script engine was off (half-second stops), or when something else had
    the computer. Rule: "slow" is measured on the device before anything is changed; when the game is fast
    there, the browser and the computer are measured next; and the game says what it is drawn with (the start
    screen's note, the log's "Grafik" and "Skript"), so the player's own screen can answer.
42. **A fixed step judders on a fast screen.** The game steps 60 times a second; on a computer's 144 Hz screen
    most pictures fell between two steps and the car stood still in them, then jumped: "very laggy", on a
    graphics card that makes a picture in 3 ms. Rule: draw what the player watches (his car, the camera) between
    its last two steps by the time left over; measure a frame's cost before blaming the card.
41. **What is to be seen from the driver's seat must be ahead of it.** The first dolphins ran beside the boat
    and a little behind, as they do: the camera behind a boat on an upright phone sees fifteen degrees to each
    side, and saw none of them. Before the bow they are the whole picture. The pods by the Seven Mile Bridge were
    a hundred metres to the side and not seen from the car for the same reason. Rule: place what he should see
    inside the camera's own cone, and look from the game's camera, not from a free one.
40. **A thing painted over lit ground must take the light too.** The wet sand by the water was an unlit dark
    brown laid over the sand: beside sand in full sun it showed exactly as bright as the sand, and nothing was
    seen of it though it was drawn (painting it red found it). Lit as the ground is, it is darker than the dry
    sand at every hour. Rule: an overlay on the ground uses the ground's kind of material.
39. **A cap that is eased into is only a cap for the speed strip.** A car's speed off the road is brought down
    to its cap over a second, so a test that held the pedal to the floor saw a Corvette at 42 on sand where the
    game, driven by the speed strip, holds it at 31. Rule: test a speed the way the game asks for it.
38. **A thing that is to move cannot live in a tile's baked props.** The first flamingos and alligators were
    instances in the tiles; to move they came out, into five meshes for the whole town that hold only the
    animals near the camera. Rule: what will ever move or be hit starts in the simulation, with the picture
    drawn from it.
35. **A marsh is a sea with a great many islands** (the Everglades, 2026-11-30). The swamp needed water a boat
    runs on, land a car stays on, banks to moor at, bridges to pass under: all of which the sea already had. So
    the tool makes the marsh as a sea (one area, the land as holes) and the game needed nothing new for it. The
    land comes off a grid (stamp, fill, walk the edges), which never fails where joining shapes can. Rule: before
    a new kind of ground, ask which old one it is.
36. **Two draws from keys with the same tail lean the same way.** Of 110 alligators none was a crocodile: the
    draw for "is it one" and the draw for "is there one here" came from the same hash with two letters changed,
    and went low together. Rule: `mixed(key)` for anything new; `unit(key)` only where an old town's things
    must stay put.
34. **Paint under a shape that is drawn exactly only smears it.** On level ground the ponds were painted into
    the ground's ten-metre cells and also drawn as their own shape: the paint reached up to ten metres past the
    bank, and an alligator on the bank lay in "water". Rule: one of the two.
32. **The free map server is sometimes too busy for half an hour.** The second fetch of Key West (for the
    airport's name) gave up after six tries. Rule: fetch once and keep the cached answer; what a town still
    lacks goes in its config line (`airport`), not in a second fetch.

## The balance after the bot (step 16, mine until Robin plays it)

The bot earns 4 300 to 7 000 kr an hour of play (a player perhaps twice that): a first upgrade in about ten minutes,
the Volvo 240 (38 000 kr) in about two hours, a first home (60 000 to 170 000 kr) in a few. Job pay was raised by half
after the bot's first runs; a full repair costs 2 000 kr. The pane at Norrköping's centre: 366, 315 and 158 draw
calls at high, medium and low.

## Harvested

- Harvested: 2026-11-04, lessons 45 to 48 into `common-mistakes.md` and `platforms\phone-3d.md` (the setup).
- Harvested: 2026-11-05, the long run (steps 5 to 17): `lessons\mrdriver-3d-real-towns.md` in the template (the map's
  cleaning, driving on a phone, real places, jobs and houses, traffic, the bot and the audit, the felt numbers);
  lessons 9 to 12 here as the template's 49 to 53; two startup questions (real people in a real place, who plays it);
  the GUIDE points a 3D or map-data game at the new file.
- Harvested: 2026-11-05, the hits (lessons 13 and 14 here): the template's MrDriver lesson 11, its felt number, and
  `common-mistakes.md` 54 to 57.
- Harvested: 2026-12-06, on Robin's ask ("See if you think you could add 'driving game' as a template. With code,
  graphics, sounds, instructions etc."; then "Yes but also with ideas on how to expand easily if user requests
  it"): lessons 15 to 42 here into the template's `lessons/mrdriver-3d-real-towns.md` (its 18 to 37 and the felt
  numbers) and `common-mistakes.md` 87 to 101; three startup questions; `platforms/phone-3d.md` brought up to date;
  and **the driving starter**, `starters/driving-3d` in the template: this game's driving, town tool, chunked
  picture, controls and sound, cut down to one made-up town and one job, with three stand-in cars and no song
  of ours; its `MAPS.md` (how to get a town) and `EXPAND.md` (how each next thing is added, and where it is here);
  `tools/new-game.mjs --platform driving-3d`. The template is committed there, not pushed.
- Harvested: 2026-12-11, lessons 43 to 46 (laggy on his computer): the template's MrDriver lessons 34 (corrected)
  and 38 to 40 with the watch's felt numbers, `common-mistakes.md` 102 to 105, `platforms/phone-3d.md`; and the
  mend itself carried into the driving starter (the watch by the clock, the smaller picture, the start screen's
  note, the log's lines, the start screen's top, its test) with `tools/dev/headless.mjs` made to stop its browser
  for certain. The template is committed there, not pushed.
