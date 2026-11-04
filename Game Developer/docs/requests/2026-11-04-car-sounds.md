# Request to Gordon, SD: the car's sounds, found free (wave 1)

From Arthur, GD, 2026-11-04. Sent by `SendMessage` the moment Gordon, SD's chat is open (the app refused twice over
Remote Control; it waits for one line Robin types on the PC); kept here until then. The rest of wave 1 (UI, ambience,
music) is in `docs\sound-demands.md`. The GD's stand-ins (Web Audio synthesis, `src\audio\`) play meanwhile.
Robin's words (2026-11-04): "Also have the SD find some free car driving sounds to use."

- **What**: the engine (a seamless loop at one steady pitch that the game pitches with the speed, 0.6 to 2.0 times,
  plus an idle loop), the bump against a building (two to four variations, harder hits louder: the game has a 0..1
  "crash" number), a tap for the menu. Found as free sounds, not synthesized (Robin's choice): the common library
  first, then the web, CC0 or public domain first, CC-BY with the credit written down; nothing that forbids games.
- **For where**: while driving, in every town; the tap on the map select screen.
- **Chapter and wave**: chapter 1, wave 1 (`docs\sound-demands.md`).
- **Budget**: OGG Vorbis 48 kHz, effects mono; the engine loops under 150 kB each, a bump under 80 kB; peak under
  -1 dBFS, the mix around -18 to -24 dBFS RMS; the engine must read on a phone's speaker.
- **What exists**: nothing; the game is silent and tested with `?mute=1`.
- **A reference**: a small petrol hatchback (the car is a 2012 VW Up, Robin's choice), not a sports car.
- **Decided / the studio's**: decided: found free sounds, the formats above. The studio's: which sounds, the loop
  points, the levels, two takes of the engine to pick from.
- **When**: before the Art Director's car lands; the engine first.
- **Delivery**: `out\car-sounds\` with the files, the loop points and gains, `NOTES.md` with every file's origin,
  author and licence, an MP3 of each into the chat, and on the sound board page.
