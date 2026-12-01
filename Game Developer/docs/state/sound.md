# The sound (`src\audio\sound.js`)

Step 14 of the plan. Made in the browser (Web Audio) as stand-ins until Gordon, SD's files land (the request:
`docs\requests\2026-11-04-car-sounds.md`, the list: `docs\sound-demands.md`); a drop replaces a stand-in one by one.
Nothing plays before the first tap (the browsers' rule) and nothing at all with `?mute=1` (no audio context is made).

## What plays

- **The engine**: a saw and a square an octave down through a low-pass, by the car's class (`CAR_CLASSES[cls].engine`:
  small, sporty, big, electric). The pitch climbs through five gears with the speed and drops at each change; the
  filter opens and the level rises with the pull (the cruise asking for more than the car does). An electric car
  whines instead (a sine and a triangle, no gears). A pause (a menu, a shop, a panel) hushes it. Driven by the keys (2026-12-01, Robin: "Make the car sound
  change when shifting gear"), `drive({ gearTop, gas })` puts the engine in the gear he chose: the revs climb to the
  gear's top and bounce on a limiter there with W held; `shift(up)` plays a gearbox's clunk and, for a few frames,
  dips the engine (up) or blips it (down). `rpm` gives the last revs (the tests).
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

## Added 2026-11-23 (Robin: "Add a grind sound for the rails. Also add other sounds you were planning", "Add
drifting sound", "Add some ambient background music")

Still made in the browser, by Arthur, GD: Gordon, SD's chat was not open. All of it is his to replace.

- **The grind**: a bright band of noise and three square tones (2.1, 3.2, 4.7 kHz) while a board is on a rail,
  louder and brighter with its speed (`drive({ grind })`).
- **The drift**: two saw notes a fifth apart that waver, through a narrow band, over the hiss that was there; from
  a slide of 0.05 above 4 m/s, higher with the speed.
- **Knocks** (`knock(kind)`): a box, a barrel, a sack, a pot (it breaks), a crate, a bin and a cone each have
  their own.
- **Little ones** (`ui`): `coin`, `coinBig`, `bonus` (a job in half its time), `hop`, `trick`.
- **Music while driving** (`src\audio\songs.js`, `song(id)`): three pieces on a 16-step grid (a soft pad, a
  plucked melody with an echo, a bass, a light kick, snare and hat, a hall): **Solsken** (96 a minute; his four
  chords from their bright side: Bbmaj7, F(add9), Gm7, Ebmaj7), **Kvällstur** (82; his chords in his order and his
  melody's notes), **Landsväg** (112; D, G, Bm, A with a rolling bass). Picked in the settings ("Musik när du
  kör", or "Av"); Solsken is the default (mine). The radio, when on, plays instead; the start screen keeps its own
  four chords. The music's volume is the settings' "Musik".

Checked offline (`dev.soundCheck(what, seconds)`, an `OfflineAudioContext`): the songs RMS 0.04 to 0.055, peak
0.26; a drift with the engine RMS 0.10; a grind 0.08. **Nobody has heard any of it.**

## The boats (2026-11-30; Robin: "The airboat and the other boats still sound like cars"; stand-ins of mine)

Four more engine kinds in `sound.js`, each a boat's (`engineOf` gives it from the boat's kind): `outboard` (the
inflatable, the motor boat, the racer, the yacht: a low saw with a deep beat on its loudness, 9 to 26 a second),
`jet` (the jet skis: higher and brighter, its note jumping as it skips), `fan` (the airboat: an aero engine with
the propeller's beat, and a roar of noise through a band that opens with the throttle), `paddle` (the kayak and
the pedal boat: no engine, a soft splash at each stroke, quicker the faster he goes). On the water there are no
gears (the note follows the throttle), no tyres, no rumble off the road and hardly any of the town's hum; the
hull washes through the water, louder with speed. `test\sound.test.js` runs every kind on a made-up sound
device. **Nobody has heard any of it.**

**The place's voices (2026-11-30, mine):** by the sea in a warm town the small birds are gulls (two or three
falling cries); in the marsh frogs croak, by day and louder and oftener by night. Nobody has heard them.

## How it was checked

Offline (an `OfflineAudioContext` in the page, nothing to the speakers): every sound renders, RMS 0.17, peak 0.71
with the engine, a full crash, the horn and three screen sounds at once. Robin hears it on his phone.
