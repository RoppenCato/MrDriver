# The plan for "På gatan": the game on foot (Arthur, GD, 2026-11-20)

Robin, 2026-11-20: "The branch is a "gta-style" game of the game we have. So we use the map etc but the playstyle
should be more like gta. Walking around with a character, stealing cars etc. So you'll need to do a lot of rework in
the branch. You can probably look at my new Drok game for some handling ideas to control character. Make a list of
things you need to do. Then go through the list without stopping. Then publish the game and tell me to try. I will
be away from home so it needs to be pushed online."

The branch is `gatan`; the driving game stays on `main` and on its own link. How it stands now is in
`docs\state\street.md`.

## What I chose, since he did not say (all mine until he has played it)

1. **The name on screen is "På gatan"**, a working name. The other company's name is not used on screen or in the
   link.
2. **Nobody is hurt and there are no weapons.** People jump aside as before; a driver thrown out runs off.
3. **Its own link** (`https://gatan.mrdriver.pages.dev`), so the driving game stays as it is on
   `https://mrdriver.pages.dev`. A save belongs to its link: this one starts fresh.
4. **Three wanted stars**, not five; police in cars only, none on foot.
5. **Every number**: the paces, the times, the prices, the fine (`docs\lessons.md`, the felt numbers).

## The list

| # | What | Built | Checked by Robin |
| --- | --- | --- | --- |
| 1 | The branch `gatan`, its own link, the working name | yes | |
| 2 | Walking: a figure seen from behind, walks and runs, stopped by walls, trees, cars and water, over bridges | yes | |
| 3 | The controls on foot: Drok's stick (it appears under the thumb and comes along), a dead stop on the lift | yes | |
| 4 | In and out of cars: he starts on foot beside his own; a car he leaves stays where it is | yes | |
| 5 | Taking a parked car: a moment to open it, the alarm about every other time | yes | |
| 6 | Taking a car in traffic: it stops for him in the road, its driver runs off and calls the police | yes | |
| 7 | The wanted stars: how they come, how they fade (found, then out of sight), on the screen | yes | |
| 8 | The police cars: along the streets to him, blue lights, a siren; caught beside one; the fine | yes | |
| 9 | Getting away: out of their sight for 12 to 20 s, or a respray at Verkstan | yes | |
| 10 | Money: Skroten in both towns, its three orders, scrap price for the rest; new plates to keep a car | yes | |
| 11 | Shops, houses and jobs on foot and in a car that is not his, where each makes sense | yes | |
| 12 | The screen: the action button, the stars, police on the minimap, the how-to; a siren and an alarm | yes | |
| 13 | Tests: every new rule, a whole round with no screen, the game at phone size, every sheet opened | yes | |
| 14 | Docs, commits, published to its link and checked there | yes | |

## Left out on purpose, or for later (`docs\idea-bank.md`)

- Weapons and hurting people: left out (choice 2). Robin's to change.
- Police on foot, roadblocks, a helicopter, four and five stars.
- Missions with a story; the scrapyard's orders are the only "missions" now.
- The player's figure and the police car are stand-ins in the game's own boxes: the requests to Walter, AD and
  Gordon, SD are in `docs\requests\2026-11-20-gatan-art.md` and `-sound.md`, waiting for their chats.
- Jobs taken on foot (a courier on foot, say).
- The traffic does not go round a car left in its lane: it waits four seconds and eases through it.
