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
| a wall | a quarter of the speed into it bounces back; 90% of the speed along it is kept | pending | 2026-11-04 |
| the touch zones | the bottom 28% (at least 110 px) for the pedals, the rest to steer | pending | 2026-11-04 |
| the notches | 0, 15, 30, 50, 70, 90 km/h; one below backs up at 10; BRAKE held 0.35 s stops; a notch down eases off at up to 45% of the brake | pending | 2026-11-04 |
| the grass | 35% of the top speed, 5 m/s² lost a second | pending (Robin asked for it to be felt) | 2026-11-04 |
| the hills | the relief 1.5 times real; full gravity; with the notch set a 10% climb takes a quarter off, a 10% descent adds 15% | "too mild" before the change (Robin, 2026-11-04, round 2); the new numbers pending | 2026-11-04 |
| the car | a 2012 VW Up's size: 3.54 by 1.64 m, wheelbase 2.42, a collision circle of 1.1 m | Robin's choice of car, 2026-11-04 | 2026-11-04 |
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

## Harvested

- _(nothing yet; at the close of chapter 1)_
