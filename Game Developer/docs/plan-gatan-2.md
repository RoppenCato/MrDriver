# "På gatan", the second round: the aliens (the branch `gatan`)

Robin, 2026-11-20, after his first try of the street game on his phone:

> "The walking is a bit shaky with the camera. Not sure why. Also there needs to be some sort of fighting. Im thinking
> skip the police for now and add some sort of monsters in the world. Also the system needs to be separated from the
> maps so that any maps can be used. And make a nicer character model and better models for people walking around.
> Maybe its a secret alien invasion where some pedestrians are hidden aliens"

What is his is quoted. Everything else below is mine (Arthur, GD) until he has played it, and his to change.

## The list

1. **The shaky camera on foot.** Measure it, find the cause, fix it, and a test that keeps it smooth.
2. **Maps apart from the game.** A map is a file in a written form (`map-format.md`); the game reads any file in
   that form and makes up what a map lacks; no file of the game names a town; a third map that is not from
   OpenStreetMap (a made-up town from a small generator) proves it; a map file from anywhere can be tried by a
   link (`?map=`). Opening a file from the phone itself is left out (the idea bank, 27).
3. **A nicer figure.** A body with knees and elbows, a real walk and run, a punch and a kick; the hero in his own
   clothes. One way of drawing for everybody, cheap enough for forty people on a phone.
4. **Nicer people.** Different heights, builds, skin, hair, clothes; the same walk; they run when scared.
5. **Hidden aliens.** Some of the people are not people. They look the same. The tells: one stops and watches you
   when you come near; "Pejlen" (a finder on the screen) ticks faster the nearer one is. Three kinds once they
   show themselves: Smygare, Löpare (fast), Bjässe (big).
6. **Fighting.** A hit button: punch, punch, kick. He turns to the nearest one by himself. Aliens strike back with a
   wind-up you can step away from. Health, a bar; it comes back when it is calm. A car runs an alien down.
7. **A wrong guess costs.** A hit on a real person: he says sorry and pays 100 kr; nobody is hurt.
8. **Waves.** So many aliens a town; a counter; a bonus when the town is clear; then a harder wave.
9. **The police off for now** (a switch; the code and its tests stay). A car alarm brings the aliens instead.
10. **Texts, the how-to, sounds** (stand-ins of mine until Gordon, SD has made them).
11. **Tests, the pane at phone size, pictures.**
12. **The docs, the requests to Walter, AD and Gordon, SD, the commit.** Publishing waits for Robin's word.

## My choices where Robin did not say

- The aliens are not people and fall apart in green; real people are never hurt (a hit makes them run).
- No weapons yet: fists, feet and cars.
- Out of health he "faints" and wakes at his start; the ambulance costs a tenth of his money (200 to 3 000 kr).
- The hero and the people are my stand-ins, drawn by the game from numbers; the hero is big work (three concepts
  from Walter, AD, Robin picks): the request is in `requests\`.
- The made-up town's name, "Rutstad", and every name in it.

## After the list: the look of the figures

Robin, 2026-11-20, of the pictures: "Can you choose some more interesting art direction for characters? It looks
very old time computer graphics now". Three looks built into the game's figure and switched in the settings:
"Leksak" (my pick, the default), "Serie", "Kantig". How they stand: `state\street.md`.

## Left out (the idea bank, 27)

Weapons and things to pick up; aliens in cars; a mothership or a boss; nests; people who fight beside you; night
making it worse; the horn as a way to find them.
