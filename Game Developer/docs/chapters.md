# Chapters: the game built one part at a time, each ending in something playable

Robin, 2026-11-04 (the template): chapters from the start, even when there is only one; a chapter is a piece of the
game that matters, not a piece of story; finish one before spreading out. A chapter is done when every line of its
"done when" is true on Robin's device, not before; the next starts when the one before is done, except art and sound,
which may run one chapter ahead. The checklist of the current chapter is `plan-chapter-N.md`; the art per chapter is
`art-demands.md`, the sound `sound-demands.md`; what is open is `idea-bank.md`.

## Chapter 1: Drive around town. _Pick a town, drive its real streets._ **Alpha 1**

(Robin, 2026-11-04, from his first message): "a driving game set in real towns, using OpenStreetMap data ...
playable on phone with easy controls ... Arcade car physics, free driving around town ... A map-select screen with
several towns ... Knivsta to start, then Norrköping."

**Game** (what exists is marked "exists")
- exists: the map select screen with the towns from `public\towns\index.json`
- exists: Knivsta and Norrköping as data files from OpenStreetMap, and the one-command way to add a town
- exists: the town drawn low-poly: roads with pavements and lane dashes, buildings as blocks (small ones with hipped
  roofs), parks, water, trees, rails, lamp posts, a sky
- exists: the landmarks (Robin: "obvious landmarks like trainstation, Ica, Willys etc."): signs in the brand's
  colours over the station, the shops, the church, the school …, and the name under the street as the car passes
- exists: the car with arcade physics, walls that stop it, slower off the road
- exists: the touch controls (left, right, brake, gas) and the keys; the HUD with the speed and the street
- **To build**: the settings (mute, fewer effects) with a version; the frame log on Robin's phone; the install prompt;
  the real car and the look from the Art Director; the engine and the bumps from the Sound Director; the alpha link

**Art** (wave 1): the look (three stills of a Knivsta street at the judging size); the car; the menu's look; the icon

**Sound** (wave 1): the engine that follows the speed, the bump, the tap, three one-minute pieces for the menu

**Done when**: a new player on Robin's phone opens the link, picks Knivsta or Norrköping, drives the streets with the
touch controls at a steady frame rate, with the real look and sound of it and no placeholder in sight; Robin smiles
once.

## Chapter 2: Missions and money

(Robin, 2026-11-04, for his brother in Norrköping, who loves driving and cars): "doing different driving missions,
earning money". Fares and deliveries between the real landmarks with a clock, money earned per mission, a wallet
that is saved (version 1 with a migration ready), a best per town. Planned when chapter 1 closes.

## Chapter 3: Cars

(Robin, 2026-11-04): "buying cars/customizing cars". A garage: more cars to buy with the money, colours and wheels
to choose; each car its own felt numbers.

## Chapter 4: Houses

(Robin, 2026-11-04): "Maybe buy houses at different places so you can start from your houses." Real houses of the
town for sale; a bought house is a spawn to pick on the map select screen.

## Chapter 5 and on: headlines

- More towns, and the bigger ones cut into districts.
- Day and night, weather, seasons.
- Traffic and people on the streets.
- Friends: a shared town, ghosts of the best drives.

## How a chapter runs

1. The chapter's art and sound lists go to the studios at the chapter's start; drops land piece by piece and replace
   the stand-ins.
2. The game's pieces are built one at a time, each with its tests, committed; anything that needs the screen is
   checked in the browser pane at the judging size and on Robin's device.
3. The alpha is a build on the link friends can open; what they say goes into the idea bank and the next chapter's
   list, or into a fix before the chapter closes.
4. A chapter closes with its "done when" true, `docs\state\` current, and a tag on main (`alpha-1`, …). The next
   chapter's plan is written then (the skill `chapter-plan`), not before.
