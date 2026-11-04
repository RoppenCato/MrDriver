# The sound (`src\audio\sound.js`)

Step 14 of the plan. Made in the browser (Web Audio) as stand-ins until Gordon, SD's files land (the request:
`docs\requests\2026-11-04-car-sounds.md`, the list: `docs\sound-demands.md`); a drop replaces a stand-in one by one.
Nothing plays before the first tap (the browsers' rule) and nothing at all with `?mute=1` (no audio context is made).

## What plays

- **The engine**: a saw and a square an octave down through a low-pass, by the car's class (`CAR_CLASSES[cls].engine`:
  small, sporty, big, electric). The pitch climbs through five gears with the speed and drops at each change; the
  filter opens and the level rises with the pull (the cruise asking for more than the car does). An electric car
  whines instead (a sine and a triangle, no gears). A pause (a menu, a shop, a panel) hushes it.
- **The tyres**: band-passed noise in a slide (the car's drift over 0.06 above 6 m/s); a low rumble off the road.
- **A bump**: a noise burst and a low thump, by how hard (the crash meter).
- **The horn** (📯, right side under the minimap's row): two square tones; the people within 30 m jump.
- **The screens**: a tap on any button; the till when money comes in; a little run up when paying; a fanfare on a
  level; a jingle when a job is done; a door's ding-dong when a place opens; a low buzz when the rules say no; the
  pickup, the race's countdown, "KÖR!" and each checkpoint.
- **The town**: a low hum while driving; birds now and then by day.
- **The start screen**: four soft chords round and round (the music volume).

The volumes are the settings' (all, music, the car and the town), applied at once. A limiter sits last, so a crash,
the horn and the till at once stay under full scale (peak 0.7 measured offline). The context is suspended when the
page is hidden.

## How it was checked

Offline (an `OfflineAudioContext` in the page, nothing to the speakers): every sound renders, RMS 0.17, peak 0.71
with the engine, a full crash, the horn and three screen sounds at once. Robin hears it on his phone.
