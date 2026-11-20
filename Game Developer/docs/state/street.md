# The street: on foot, the hidden aliens, the fight, cars taken ("På gatan", the branch `gatan`)

How it stands now (2026-11-20, after the second round). What is Robin's is quoted; the rest is mine until he has
played it. The plans and what was left out: `..\plan-gatan.md` (the first round) and `..\plan-gatan-2.md` (the aliens).

Robin, 2026-11-20: "the playstyle should be more like gta. Walking around with a character, stealing cars etc." and
"look at my new Drok game for some handling ideas to control character". After his first try the same day: "The
walking is a bit shaky with the camera ... there needs to be some sort of fighting. Im thinking skip the police for
now and add some sort of monsters in the world ... make a nicer character model and better models for people walking
around. Maybe its a secret alien invasion where some pedestrians are hidden aliens".

## The pieces

| File | What it is |
| --- | --- |
| `src\sim\walker.js` | the player on foot, a pure step: `stepWalker(w, { mx, mz }, dt, world)` |
| `src\sim\people.js` | the people of the town: looks, walking, `scare`, `stand`, `free`, `rejoin`, `respawn` |
| `src\sim\invasion.js` | the aliens among the people: `step`, `hit`, `aim`, `car`, `noise`, `scan`, `up`, `calm`, `plant` |
| `src\data\aliens.js` | the kinds, the waves, the fight's numbers, what it costs and pays |
| `src\data\looks.js` | a person's look from a number; the hero's own |
| `src\view\figures.js` | everybody on foot drawn: one body, instanced parts, `poseOf` |
| `src\sim\blend.js` | what is drawn between two steps of the game |
| `src\game\street.js` | the controller: on foot or in a car, cars, the fight, health, the places' rows |
| `src\sim\wanted.js`, `police.js` | the stars and the police cars: **switched off** (`STREET.police = false`), kept and tested |
| `src\sim\standing.js` | the cars the player left where he got out |
| `src\rules\game.js` | save version 4: `fight`, `invasion`, `goals`; `alienDown`, `sorry`, `fainted` (and the scrapyard's of version 2) |
| `src\data\goals.js`, `src\ui\store.js` | the tasks that pay; "Butik", the shop that is always there |

## On foot

- **The handling is Drok's**: no run-up and a dead stop when the thumb lifts; a walk to 2.3 m/s, then a run to
  6.2 m/s. He bumps with a circle of 0.35 m (walls, trees, cars, water).
- **The stick** appears where the thumb comes down, anywhere under the top 120 px; reach 58 px. Keys: arrows or
  WASD; E, F or Enter the car button; Space or J hits.
- **The camera** is 7.2 m behind and 4.3 m up, on its own bearing, swinging round behind him at 1.1 rad/s. It is
  drawn between the game's steps (`blend.js`), so it is steady at 60, 90 and 120 pictures a second. A house in the
  way pulls it in evenly, never by steps; pulled in close it goes higher and looks at him.
- **The screen on foot**: the red hit button low on the right, the blue car button above it (when a car is in
  reach), his health and the finder under the money. No speed, no pad, no Jobb, no horn.

## The people and the figure

- Up to 40 people (by the quality) walk the pavements near the player, cross at zebra crossings, hop aside for a
  car. Each has a look from a number: six skins, eight hair colours, short or long hair, a cap, a knitted hat or
  bald, long or short sleeves, trousers, shorts or a skirt, a bag, a height and a build.
- **One figure for everybody** (`figures.js`): hips, chest, head, upper and lower arms and legs, hands, feet. A
  stride with knees that bend on the swing and arms against the legs; a run is longer, leaning, arms bent. On top:
  a punch (either arm), a kick, fists up, a blow taken, hands in the air, a fall, an alien's wind-up and blow.
  Sixteen instanced meshes draw everybody (a draw each), a blob of shadow under each.
- **Three looks** (Robin, 2026-11-20, of the first figures: "Can you choose some more interesting art direction for
  characters? It looks very old time computer graphics now"). A look is its own measures, shapes and shading
  (`MEASURES`, `partGeometries`), changed at once in the settings ("Figurer") or with `?fig=`:
  - **Leksak** (`toy`, the one the game starts with; my pick, and Robin's on seeing the three, 2026-11-20: "Yeah 1
    seems easier to play with also"): 1.5 m tall with a head a third of it, a pear of a
    body, sausage limbs, mitten hands, big shoes, two tall dark eyes with a glint; light in three flat steps and a
    dark line round every part. It reads at 30 px and has a face.
  - **Serie** (`comic`): a man's height, a wide chest, big fists and shoes, brows; the same steps and an ink line.
  - **Kantig** (`facet`): long and angular, every face flat, no line.
  The line is each part drawn once more, a little bigger, dark, inside out; only for figures within 46 m of the
  camera, and not at all at the lowest quality. Picture: `..\pictures\gatan2-three-looks.jpg`.
- **The hero**: a yellow jacket, jeans, a red cap, white shoes, a dark bag. A stand-in of mine; the hero and the
  look are big work for Walter, AD (three concepts, Robin picks).

## The aliens

- **About a quarter of the people** (24%) are aliens while the wave has them left; a new one only among people more
  than 38 m from the player, one a second.
- **Hidden**, one walks like anybody and hops aside for cars. **The finder** ("Pejlen") shows one to four bars for
  a hidden one within 45, 30, 18 and 9 m, ticks faster from two bars, and goes red while one is watching.
- **Four signs of who it is** (Robin, 2026-11-20: "needs to be ways to figure out if someone is an alien"; which
  signs is mine): (1) its arms hang still as it walks (a person's swing), seen from across a street; (2) within 7 m
  of a player on foot, in sight, it stops and turns its head to him; (3) while it watches, its eyes blink green;
  (4) at a car's horn people jump, and it only stands and looks.
- **It shows itself** when he stays within 3.4 m of a watching one for 2.4 s, when it is hit, or when a car alarm
  goes off within 28 m. The disguise takes 0.7 s to fall: green skin, a big head with lit eyes, long arms, claws.
- **Shown**, it comes straight at him (walls turn it aside), winds up (arms high: 0.5 s for a Smygare) and strikes.
  It follows him for the first 60% of the wind-up, then the blow is set: a step aside saves him.
- **Three kinds**: Smygare (60 health, 4.9 m/s, 12 a blow), Löpare (34, 7.1 m/s: faster than he runs, 8 a blow),
  Bjässe (170, 3.5 m/s, 28 a blow, a blow does not stop its wind-up). Wave 1 is nearly all Smygare; Bjässe from wave 2.
- **It gives up** 75 m behind, or after 6 s of getting no nearer out of sight: it is somebody on the nearest
  pavement again, with at least half its health.
- **In a car** he is safe; a shown alien strikes a slow or standing car (the car takes it). A car over 11 km/h that
  runs into one throws it and takes 9 health a m/s over 2: 32 km/h ends a Smygare, 75 km/h a Bjässe.

## The fight

- **The hit button**: punch (14), punch (14), kick (26, knocks back 2.6 m), each within half a second of the last.
  He turns to an alien within 3.6 m by himself and steps in up to 0.7 m; to anybody beside him within 2.2 m too.
  A tap during a blow is kept: the next blow follows.
- **A first hit on a hidden one** counts double and brings it out. **A hit on a real person**: they run, he says
  sorry and pays 100 kr. Nobody but an alien is hurt.
- **Health** 100, a bar; it comes back at 7 a second after 6 calm seconds; a snack gives 50. A blow knocks him back
  a step, the screen's edge goes red, the phone buzzes.
- **Out of health he faints**: the ambulance costs a tenth of his money (200 to 3 000 kr), he wakes at his start
  on foot beside his own car, whole, and the aliens that had shown themselves hide again.
- **The waves**: each map has its own. Wave 1 is 10 aliens, then 14, 18 … up to 42. An alien pays its bounty (200,
  250, 800 kr). The last of a wave pays 1 500 kr times the wave, then 18 s of calm, then "Våg 2: fler är på väg".

## The loop: tasks that pay, and the shop that is always there

Robin, 2026-11-20: "There needs to be a good gameloop. That you get money doing things. Then you have a shop you
can always access to buy cars, or upgrade parts of the cars you own."

- **What pays** (Robin, 2026-11-20: "money could made from things like: taking driving missions, driving people to
  places like an uber; timed races; finding hidden cash at random areas when walking; finding aliens and beating
  them"): an alien (200, 250, 800 kr) and a wave beaten (1 500 kr times the wave); taxi fares and deliveries (the
  job board, in any car: the driving game's own jobs) and street races against the clock; **hidden cash**; a car at
  Skroten; and **the tasks** ("Uppdrag", `src\data\goals.js`): three run at a time ("Slå 3 utomjordingar",
  "Överraska 2 gömda: slå först", "Kör ner 2 utomjordingar med bil", "Sälj en bil på Skroten", "Gör ett jobb med
  bil", "Hitta 2 gömda sedelbuntar", "Kör en taxiresa", "Kör ett gatulopp på tid", "Lämna en efterlyst bil på
  Skroten"; "Fäll 2 Löpare" and "Fäll en Bjässe" from the second wave).
- **Hidden cash** (`src\sim\cash.js`, `src\view\cash.js`): bundles of notes where a walker goes and a car does not
  (along footpaths, in parks, on squares and pitches: 1 785 spots in Norrköping). Eight lie within 260 m of him,
  45 m apart or more; one shows only from 30 m (a green bundle under a column of light) and is his when he walks
  onto it: 100 to 1 000 kr, mostly small. 25 s after one is taken another turns up, never nearer than 35 m.
- **The jobs' door**: "Butik" has a fourth door, "Jobb och lopp", which opens the job board (in a car; on foot it
  says to get into one). One done pays 600 to
  1 300 kr at once and the next of the list takes its place, never a kind already running. The one nearest done is
  a line under the finder: "🎯 Slå 3 utomjordingar 2/3 · 700 kr".
- **Butik** (`src\ui\store.js`): a tap on the money top right (it has a cart), ☰ "Butik och uppdrag", or B; on foot
  or in any car. Its three doors are the showrooms the places open too: Bilhallen (buy a car), Verkstan (parts and
  looks for his own car), Dina bilar (change or sell). Under them the three tasks with their bars.
- **A car bought or changed to** while he is on foot, or in a car that is not his, is brought to a road beside him
  ("Din Volvo 240 GL Kombi står här bredvid."). A test drive needs his own car's seat.
- **The bull bar** ("Kofångare", mine): a part of his own car in three levels (3 000, 8 000, 16 000 kr for a small
  car; the driver's level 2, 6, 12 as every part): the car hits an alien 1.3, 1.65, 2.1 times harder and keeps 88,
  93, 97% of its speed through the bump (82% without). It changes nothing in how the car drives.
- **How fast it turns** (mine): the first wave with its tasks is about 5 350 kr and level 3: a first part. The first
  car (38 000 kr) is about four waves of fists alone, sooner with Skroten and jobs. Parts and cars need levels;
  an alien gives 70 to 220 experience, a wave 300 times its number, a task 150.

## Things that happen in the street

Robin, 2026-11-20, of a list of six other ways to earn: "Do the first three". One is on at a time
(`src\sim\happenings.js`); what is on is a line in its own colour under the task's ("👽 Efterlyst · 2 000 kr ·
240 m") and a blinking dot on the minimap, at its edge when it is far off. The first comes 35 s after a start; after
one ends there are 50 to 85 quiet seconds; the first two come by themselves, in turn.

- **A wanted alien** ("Efterlyst"): called out 140 to 380 m away, at a spot a walker can reach (a park, a
  footpath). Far off it is only the mark; within 80 m it is there: bigger (1.2 times), purple, with 2.2 times its
  kind's health and blows 1.3 times as hard, standing its ground until he is within 16 m. It pays its kind's bounty
  and 2 000 kr on top (500 more a wave, 5 000 at most). Left in mid-fight it is back at its spot, whole.
- **Somebody in trouble** ("Rädda en människa"): 60 to 180 m away an alien stands over a person, who freezes with
  their hands up. He has 60 s. The alien turns on him from 9 m. Beaten in time: 800 kr on top of its bounty (100
  more a wave). Too late: the person runs, the alien is somebody in the crowd again, nothing is paid.
- **A parcel on foot** ("Bär ett paket"): a row in a place's panel when he stands in its ring on foot, to one of
  the three nearest places 140 to 480 m away, in turn. It pays 250 kr and 0.8 kr a metre in time (a brisk walk and
  25 s of grace), 60% late. He carries it in both arms. Getting into a car hands it back.
- **In a fight** (an alien that has shown itself within 4.5 m) a blow never lands on a bystander, nor ever on the
  one it has cornered: only a miss.
- An alien that stands its ground is `invasion.menace(p, kind, { victim, wake, hp, power, wanted })`; `dismiss(p)`
  makes it a person again. The rules pay `bountyDone`, `rescued`, `parcelDone` (each with its most), and each is a
  task of its own ("Fäll en efterlyst utomjording", "Rädda en människa i knipa", "Bär ett paket till fots").

## Cars

- **He starts on foot beside his own car.** The car button acts on the car within 1.5 m: his own at once; a parked
  one takes 1.5 s (the alarm goes off 45% of the time and brings the hidden aliens near), one in traffic 0.8 s (it
  must have stopped: stand in its way). In a car it is "Kliv ur", under 9 km/h.
- A parked car taken leaves the street; a car he leaves stands where it is (five at most, his own never dropped).
- What he drives is `ride`: his own (fuel, wear) or a taken one (its `condition` is its worth).

## The money

- **Skroten** (a made-up place in every map): three orders at a time; a car on the list pays 2.5% of its shop price
  (1 500 kr at least), another 0.8% (500 kr at least). New plates make it his: 30% (6 000 kr at least).
- His own car brought to him: 200 kr. A respray at Verkstan: 800 kr.

## The police (off)

Robin, 2026-11-20: "skip the police for now". `STREET.police` is false: no stars, no police cars, crimes are not
counted. With it true everything of the first round is back (three stars, cars on the road graph, hiding, an
arrest, the fine); `test\gatan.test.js` plays those rounds with it on.

## Not there yet

See `..\plan-gatan-2.md`, "Left out". The figures and every sound of the fight are stand-ins.
