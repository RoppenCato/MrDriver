# What sound the game needs, in what order, for Gordon, SD

The Game Developer's list of what to make, in waves, each wave tagged with its chapter; the budgets at the top are the
Game Developer's to set and confirm (Robin, 2026-11-01 in Zite: "the GD needs to confirm what sizes sounds and music
can be"). How the game plays them is in `docs\state\sound.md` once it exists. The studio looks in the common library
first (`..\..\Sound Director\library\INDEX.md`) and makes new only what it lacks.

## The budgets (GD, 2026-11-04; mine until felt)

- **Format**: OGG Vorbis 48 kHz (effects mono, music stereo); a WebM/Opus copy is welcome but not needed.
- **Effects**: short sounds as one audio sprite per wave with a JSON map; a sound under 80 kB; two to four variations
  of a bump. The engine is special: **a seamless loop of 1 to 2 s at one steady pitch** that the game pitches up and
  down with the speed (0.6 to 2.0 times), plus an idle loop; each under 150 kB.
- **Music**: a loop of whole bars, seamless; the menu loop under 1.5 MB; a driving piece 60 to 120 s and under 2.5 MB.
- **The first load**: under 1 MB with the page; music loads after the menu shows. **Levels**: peak under -1 dBFS, the
  mix around -18 to -24 dBFS RMS; the engine sits under the music.
- **The speaker**: a phone's (the tune in the middle register); the engine must still read on a phone's speaker.

## Wave 1 (chapter 1): the car and the menu

| Sound | Plays when | Kind | Three versions? |
| --- | --- | --- | --- |
| The engine | always while driving, pitched with the speed | loop, special (above) | no, but two takes to pick from |
| The idle | the car at rest | loop | no |
| The bump | the car hits a wall; harder hits louder (the game has a 0..1 "crash" number) | effect, library first | no |
| The tap | a town card, the menu button | UI, from the library | no |
| The menu | on the map select screen, looped | music | yes: three one-minute pieces, Robin picks |
| Driving music | later in the chapter, if Robin wants it while driving | music | yes, when asked |

## Wave 2 (chapter 2): headline

A checkpoint chime, a finish fanfare, the clock's last seconds, tyres on a tight turn.

## Rules for every piece

Delivered whole into `out\<name>\` with the OGG, the gains, the loop points, a NOTES.md and an MP3 into the chat; on
Robin's sound board page; inside the budgets or asked first; any song as three versions first. The AI tests the game
with `?mute=1`.
