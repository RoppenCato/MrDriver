# What sound the game needs, in what order, for Gordon, SD

The Game Developer's list of what to make, in waves, each tagged with its step of `plan-the-game.md` (approved by
Robin, 2026-11-04); the budgets at the top are the Game Developer's to set and confirm (Robin, 2026-11-01 in Zite:
"the GD needs to confirm what sizes sounds and music can be"). How the game plays them is in `docs\state\sound.md`.
The GD makes stand-ins in code (Web Audio synthesis) for everything, so nothing waits; a drop replaces a stand-in.

## The budgets (GD, 2026-11-04; mine until felt)

- **Format**: OGG Vorbis 48 kHz, effects mono, music stereo; an MP3 copy for Safari is welcome.
- **The engine**: per car class (small, sporty, big, electric), a seamless loop of 1 to 2 s at one steady rpm that the
  game pitches 0.6 to 2.2 times, an idle loop, and a "load" layer (the same engine pulling) to blend in on the gas;
  each under 150 kB.
- **Effects**: a sound under 80 kB; two to four variations of a hit; peak under -1 dBFS.
- **Music**: a loop of whole bars, seamless; the menu theme under 1.5 MB; a radio piece 60 to 120 s under 2.5 MB.
- **Free sounds** (Robin, 2026-11-04: "have the SD find some free car driving sounds to use"): CC0 or public domain
  first, CC-BY with the credit written down; each download only with Robin's OK in the chat (what, where, how big).
- **The speaker**: a phone's; the engine must read on it. The mix: the engine under the music, effects over both.

## Wave 1 (steps 14, 9, 7, 8): the car, the money, the jobs

| Sound | Plays when | Kind | Three versions? |
| --- | --- | --- | --- |
| Engine sets | always while driving, pitched with speed and load | loops, four classes | no, two takes to pick from |
| Tyres | skids, gravel, grass | loops | no |
| Hits | a crash, by strength | effects, two to four each | no |
| Horn | a tap on the car (customizable later: three horns) | effect | no |
| UI | taps, back, the cash register, a purchase, job done, level up, the shop door | effects | no |
| Ambience | the town's hum, birds near parks | loops | no |
| Music | the menu theme; the driving radio | music | yes: three one-minute pieces each, Robin picks |

## Rules for every piece

Delivered whole into `out\<name>\` with the files, the loop points and gains, a NOTES.md (with every file's origin,
author and licence) and an MP3 into the chat; inside the budgets or asked first; any song as three versions first. The
AI tests the game with `?mute=1`.
