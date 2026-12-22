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

## Recorded sounds (2026-12-22; Robin: "search online for good free sounds to use... different car sounds")

The engines and the driving sounds are recordings now, cut from 60 of the 79 free sounds Robin said yes to
downloading (`docs\sound-sources.md`; who made each: `public\audio\CREDITS.md`, linked from the start screen's
credit line). 74 files, 2.0 MB, MP3; none is in the game's first download: a car fetches its own engine when he
gets in, the effects come at the first tap. **Every recorded sound has the old one made in code under it**: until a
file has come, or if it never comes, that one plays, so nothing waits for a file. **Nobody has heard any of it in
the game**: I cannot hear; the clips sent to Robin are the game's own sound code rendered to MP3.

**The engines** (`public\audio\engines`, 20 sets; `src\audio\enginesets.js`). A set is one to six loops of a real
engine, each at steady revs. All play at once, each sped up or slowed to the engine's revs (0.45 to 2.6 times), and
only the two nearest are heard, fading into each other with no dip. The gears, the limiter, the dip and blip of a
shift and the fall back off the gas drive it as they drove the old engine.

| Set | What it is (whose recording) | Loops at (revs) | Who has it |
| --- | --- | --- | --- |
| diesel | a BMW 120d standing (GiocoSound) | 840, 1480, 2010, 2550 | the Passat |
| diesel2 | a small modern diesel (Mihacappy) | 820, 1940, 2410, 2820, 3380 | the V70, the XC90, the police car |
| van | a VW T4 1.9 TD, one loop (grauxonen) | 2000 | the Transporter, the ice cream van, the tractor |
| small | a small car's idle (seth-m), a Hyundai Kona (KVV_Audio) | 880, 2240, 2910 | the Up |
| turbo4 | an Audi 2.0 TFSI run up slowly (Soundholder) | 810, 1030, 3580, 4310, 4930, 5420 | the Golf GTI, the Saab 900 Turbo, the Slingshot |
| oldcarb | a Renault 19 under the bonnet (lovretta) | 770, 2450, 3530 | the Volvo 240, the EPA tractor |
| rally | a rally car (Pól) | 800, 2260 coasting, 2260 pulling, 3310 | the Volvo 240 Rally, the buggy |
| v8 | an old eight's lumpy idle (Lumamorph), a muscle car (FreeCarSoundsGaming), a Corvette LS6 (cr4sht3st) | 550, 1620, 2120, 2870, 5440, 5980 | the Mustang, the Corvette, the raggarbil, the G 63, the monster truck, the limousine, the jeep, the Chiron |
| v10 | an Audi R8 held at four speeds (Jonas_Jocys) | 830, 2770, 3230, 4070 | the Huracán and every other supercar, the 911, the formula car, each tuned a little |
| bike | a Honda CB400 standing (AlexanderChe), a Hornet 600 ridden (martian) | 2390, 7500 | the motorbike, the Spyder |
| harley | a Harley at its slow idle (allencote) | 1030 | the trike |
| scooter | a scooter, one loop (Dmitry_mansurev64) | 3410 | the mopeds, the Vespa, the go-kart, the mower |
| quad | a quad at idle (Alex_hears_things) | 1270 | the quad |
| bus | a bus at idle and at 1900 (Mihacappy) | 600, 1900 | the sightseeing bus |
| outboard, outboard2, speedboat, marine, jetski, airboat | one loop each (nomadas, kyles, morganpurkis, AugustSandberg, wjauch, Watchforsnakes) | | the boats |

Which vehicle has which, tuned how (a little higher or lower, louder or quieter) is the cars' own data
(`SOUND_BY_CLASS`, `SOUND_BY_CAR`, `soundOf` in `src\data\cars.js`); a sport or race exhaust is deeper and louder.
The electric cars, the rocket car, the bicycles and the boards keep the sound made in code. **The weak spot: the
supercars.** No free recording of a V12, a flat-six or a flat-plane V8 at steady revs was found, so they all have
the one V10, tuned apart. The top loop of most sets is recorded far below the redline and is sped up to reach it
(the diesel's by 1.7, the V10's by 2.1): it may sound thin at the top of a gear.

**The driving sounds** (`public\audio\fx`, 25 files; `src\audio\fxfiles.js`):

- **Loops**, each taking over from the one made in code: the wind (it grows with the square of the speed), the road
  under the tyres (new: there was none), gravel off the road, tyres squealing in a slide and howling when the car is
  far round (two loops faded by how far), steel on a rail under a board.
- **Crashes** by how hard: a knock, a hit or a wreck, each one of two or three by chance and a little faster or
  slower each time, a low thump under it, glass after a wreck. Bumps that pile up within an eighth of a second are one.
- **Horns** by the vehicle (`hornOf`): a small car's, a bigger car's, a van's, a toot for the mopeds and their kind.
- **The gearbox** (one of two clunks), **a landing** after a jump, **the starter** when he gets into another
  vehicle, **a car going by** the other way (the traffic, when the two pass at 50 km/h or more between them, at
  most one every two seconds).
- **An exhaust that pops** when the gas is let up at high revs: a sporty engine now and then, a sport exhaust
  mostly, a race exhaust always and sometimes twice. **A turbo** (the Golf, the Saab, the rally Volvo, the G 63, the
  Jesko, the Chiron, the 720S, the F8): a thin whistle that rises on the gas and a hiss when it is let up; both
  made in code.

**The levels are mine and unheard.** Every engine loop is levelled to one strength and the recorded engine set a
little under the old one's level, since a recording carries more of what a phone's speaker plays. If the engine is
too loud or too quiet against the music it is one number (`REC_LEVEL` in `src\audio\sound.js`).

**How they are made** (nobody here hears, so every step is by numbers):

- `node tools\dev\sound-cut.mjs <id> [--track 1] [--steady] [--at 33 39] [--comb] [--shape]` reads a download: its
  level, its strongest notes, where it holds one pitch, how loud it is along its length. An engine's revs are read
  from its notes: they are all multiples of its cycle (two turns), so revs = 120 times the cycle.
- `tools\dev\sound-recipes.mjs` says what is cut from what. `node tools\dev\sound-build.mjs` cuts it: finds the
  steadiest stretch, blends the loop's end into its start, holds a moving stretch to one pitch, levels it, and
  prints for each loop whether the pitch and the level hold. It writes the files, the two data files and the
  credits. It needs the downloads in `work\sounds\raw` (not in the repo: `tools\dev\sound-sources.json` lists
  them) and ffmpeg.
- A loop is kept in its file with a tenth of a second of itself before and after, and the game loops a stretch
  inside: an MP3 decoder may add a little silence at the start, and this way it cannot land in the loop.
- `node tools\dev\sound-demo.mjs passat [--tour] [--old]` renders the game's own sound code to an MP3 for Robin's
  phone (`--tour`: every driving sound in 22 seconds; `--old`: as the game was, for a before).
  `node tools\dev\sound-look.mjs <clip>` reads such a clip back as levels and notes.
- In the browser, unheard: `dev.soundCheck('car:passat')` fetches and plays the car's recorded sounds on a device
  that renders to nothing, and says whether the recorded engine played.

## The radio (`src\audio\radio.js`; Robin, 2026-11-20 and 2026-12-22: "so we have music channels as well")

The 📻 button steps on with each tap: the three songs made in code, then **the game's own stations** (below), then
Sveriges Radio, live, played straight from its servers by the phone: the town's own P4 (Östergötland, Uppland, Västernorrland; a town abroad has none), then **P3**
(new pop and hip hop), **P4 Plus** (older hits), **P3 Din gata** (hip hop and r&b), **P2** (classical and jazz),
then silence. The order is mine. A toast names the channel and says it comes from Sveriges Radio. Turning it off
lets go of the stream (a paused stream keeps using the phone's data).

- The addresses are the fixed ones Sveriges Radio publishes itself for internet radios
  (`https://live1.sr.se/<channel>-mp3-96`; about 43 MB an hour). The game no longer asks api.sr.se: Sveriges Radio
  said on 2026-12-21 that its open API is being closed. The same notice says they point listeners first to their
  own platforms. Whether the radio stays is Robin's to say.
- **Other stations, looked at 2026-12-22, not in the game.** The station from the crime game Robin named: its
  songs are the record companies' and its talk the game maker's; not used. SomaFM (it has a 70s rock channel):
  its terms now say no to every outside app and game, also free ones. NRK: its streams are for private use only.
  Radio Paradise (a rock mix, a country mix, a soul mix), KEXP and NTS publish stream addresses but say nothing
  either way about another app playing them: a mail from Robin and a yes would be needed first.
- **The game's own stations** (Robin, 2026-12-22: "Yeah add the free songs to the station"): **Radio Rock**
  (Whiskey on the Mississippi, Guts and Bourbon, Big Rock, Malt Shop Bop), **Radio 80** (Eighties Action, Neon
  Laser Horizon, Disco Medusae, Miami Viceroy) and **Radio Funk** (Funkorama, Funky Chunk, Protofunk, Enter the
  Party). Twelve songs by Kevin MacLeod from his own site (incompetech.com), free to use with his name shown
  (CC BY 4.0), all without singing. Which songs, the stations' names and their order are mine; **I picked them
  by their descriptions, unheard**. They play from the game's own files (`public\audio\music`, 24 MB, stereo
  96 kbps, each levelled to one loudness and faded out at three minutes; fetched only when tuned in, a song about
  2 MB). A station goes round and round on the clock, so tuning in lands in the middle of a song, as on a real
  radio; the next song follows by itself and a toast says its name and artist (the licence asks for the name).
  **Each song is fetched whole, then played from the phone's memory** (the next one when twenty seconds are left):
  the game's host sends a whole file whatever part of it is asked for, so a song played straight off the host
  cannot start in its middle (lesson 51). A tenth of a second of silence is started in the tap itself, so a phone
  that only lets sound start in a tap lets the song follow. No network: "Stationen gick inte att spela just nu."
  **What is live (the eighth publish) is the first way**: it plays the songs straight off the host, so there a
  song starts at its beginning. The whole-song way is in the repo, not published.
  The data: `src\audio\stations.js`, written by `node tools\dev\music-build.mjs` from
  `tools\dev\music-sources.json` (the downloads: `work\music\raw`, not in the repo). The credits:
  `public\audio\MUSIC-CREDITS.md`, linked from the start screen. To add or drop a song: change the list, run the tool.
  Not there: songs with singing (the free ones found need a login to download, or a name shown in a way not yet
  looked at), the station from the crime game (not free).

Checked: the tests (`test\radio.test.js`); in the pane (muted) Radio Funk came on 84 seconds into the song the
clock said, went on to the next song by itself at the end and said its name, and let go when turned off; on the
live site the songs answer and play, from their beginning; all five of Norrköping's channels of Sveriges Radio played for 2.5 seconds each with
the sound muted; with `?mute=1` the button steps songs, radio ("Ljudet är avstängt."), silence.
**Nobody has heard it through the game's own button.**

## How it was checked

Offline (an `OfflineAudioContext` in the page, nothing to the speakers): every sound renders, RMS 0.17, peak 0.71
with the engine, a full crash, the horn and three screen sounds at once. Robin hears it on his phone.
