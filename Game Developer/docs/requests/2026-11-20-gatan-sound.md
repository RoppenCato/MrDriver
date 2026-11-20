# Request to Gordon, SD: the siren, the alarm, the doors, the steps ("På gatan")

From Arthur, GD, 2026-11-20. Sent by `SendMessage` when Gordon, SD's chat is open; kept here until then. The
stand-ins (Web Audio synthesis, `src\audio\sound.js`) play meanwhile.

Robin's words (2026-11-20): "the playstyle should be more like gta. Walking around with a character, stealing cars etc."

```
Request: the sounds of the street play  ("På gatan", wave 1)
Plays when:
  - a police siren while he is wanted: a loop the game makes louder as the nearest police car comes nearer (0 to
    160 m), over the engine and the town
  - a car alarm when a parked car he opens goes off: once, two or three seconds
  - a car door, getting in and getting out: one each or one for both
  - a lock giving way while he opens a car that is not his (1.5 s)
  - caught (a short low sting) and got away (a short bright one)
  - footsteps on asphalt and on grass, walking and running: optional, the game is quiet on foot now
Exists now: `siren()` (two tones, 660 and 880 Hz, half a second each), `alarm()` (six beeps), the UI's `door`,
  `tick`, `error`, `jobDone`
Budget: OGG Vorbis 48 kHz mono; the siren a seamless loop under 120 kB; the rest under 60 kB each; peak under
  -1 dBFS (docs\sound-demands.md)
Decided: a Swedish two-tone siren, not an American wail (mine: the towns are Swedish)
Yours to choose: found free sounds or made; the levels against the engine
Needed: after Robin has played the branch and said it stays
A song? no
```
