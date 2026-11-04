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

## Round 2, _date_: _…_

_The next round. A round with nothing to fix is still written: "all six work well" is a felt number confirmed._
