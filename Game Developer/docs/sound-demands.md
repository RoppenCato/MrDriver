# What sound the game needs, in what order, for Gordon, SD

The Game Developer's list of what to make, in waves, each tagged with its step of `plan-the-game.md` (approved by
Robin, 2026-11-04); the budgets at the top are the Game Developer's to set and confirm (Robin, 2026-11-01 in Zite:
"the GD needs to confirm what sizes sounds and music can be"). How the game plays them is in `docs\state\sound.md`.
The GD makes stand-ins in code (Web Audio synthesis) for everything, so nothing waits; a drop replaces a stand-in.

## The budgets (GD, 2026-11-04; mine until felt)

- **Format**: OGG Vorbis 48 kHz, effects mono, music stereo; an MP3 copy for Safari is welcome. The recorded
  engines and effects of 2026-12-22 are **MP3, mono, 96 kbps** (mine): every phone's browser decodes it, an old
  iPhone does not decode OGG. A loop in an MP3 carries a tenth of a second of itself before and after, and its
  loop points are data (`docs\state\sound.md`).
- **The engine**: per car class (small, sporty, big, electric), a seamless loop of 1 to 2 s at one steady rpm that the
  game pitches 0.6 to 2.2 times, an idle loop, and a "load" layer (the same engine pulling) to blend in on the gas;
  each under 150 kB. As built (2026-12-22): one to six loops of 1 to 3.3 s per engine, 12 to 43 kB each, an
  engine 40 to 190 kB, fetched when he gets in; pitched 0.45 to 2.6 times.
- **Effects**: a sound under 80 kB; two to four variations of a hit; peak under -1 dBFS.
- **Music**: a loop of whole bars, seamless; the menu theme under 1.5 MB; a radio piece 60 to 120 s under 2.5 MB.
  The game's own stations (2026-12-22): a song up to three minutes, stereo MP3 at 96 kbps, under 2.1 MB, levelled
  to -16 LUFS, never in the first download. Twelve songs are 24 MB in the repo: no more without Robin's word.
- **Free sounds** (Robin, 2026-11-04: "have the SD find some free car driving sounds to use"): CC0 or public domain
  first, CC-BY with the credit written down; each download only with Robin's OK in the chat (what, where, how big).
  He said yes on 2026-12-22 to the 79 sounds of `docs\sound-sources.md` (34 MB of preview copies from Freesound,
  into `work\sounds\raw`): that yes covers those 79 and no others.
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

## Wave 2 (groups 22 to 26): the water. Not yet asked: Gordon, SD's chat was not open on 2026-11-30

To send to Gordon, SD as it stands, when his chat is open.

```
Request: the boats' own sounds  (drive 2, wave 2)
Plays when: all the time he is in a boat; over the driving music or the radio
Exists now: four engine kinds made in code in src\audio\sound.js (outboard, jet, fan, paddle), the hull's wash
  and a paddle's splash; nobody has heard them
Budget: made in code as the car's engine is, or loops under 100 kB each that take a pitch
Decided: "The airboat and the other boats still sound like cars" (Robin, 2026-11-30): they must not
Yours to choose: how each sounds; whether they stay made in code
Reference: none from Robin yet
Needed: when you can; the game runs with the stand-in
A song? no
```

Also wanted, smaller: a flamingo flock's honk when it runs, an alligator's hiss, the marsh's own air (frogs,
insects) in place of the town's hum.

Also wanted for the keyboard's gears (group 32, 2026-12-01): a gearbox's clunk for a shift up and down, and
the engine's limiter at a gear's top; made in code now (`sound.shift`).

Also wanted for the beaches (group 28, 2026-11-30), smaller: the surf on a beach (a slow wash, louder by the
water), a beach's murmur of voices near the camps, a dolphin's whistle and the splash of its leap, a low note
when a shark circles the boat. None of it sounds today.

## Rules for every piece

Delivered whole into `out\<name>\` with the files, the loop points and gains, a NOTES.md (with every file's origin,
author and licence) and an MP3 into the chat; inside the budgets or asked first; any song as three versions first. The
AI tests the game with `?mute=1`.
