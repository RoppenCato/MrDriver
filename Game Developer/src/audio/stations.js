// Written by tools/dev/music-build.mjs from tools/dev/music-sources.json: change the list and run it, not this file.
// The game's own radio stations: free songs played from the game's own files (under public/audio/), one after the
// other. Who made every song, and under which licence: public/audio/MUSIC-CREDITS.md.
export const STATIONS = [
  { id: "rock", name: "Radio Rock", note: "rock, blues och rock’n’roll", tracks: [
    {"file":"music/whiskey-on-the-mississippi.mp3","title":"Whiskey on the Mississippi","artist":"Kevin MacLeod","seconds":180},
    {"file":"music/guts-and-bourbon.mp3","title":"Guts and Bourbon","artist":"Kevin MacLeod","seconds":180},
    {"file":"music/big-rock.mp3","title":"Big Rock","artist":"Kevin MacLeod","seconds":180},
    {"file":"music/malt-shop-bop.mp3","title":"Malt Shop Bop","artist":"Kevin MacLeod","seconds":166.09},
  ] },
  { id: "80", name: "Radio 80", note: "synth och disco", tracks: [
    {"file":"music/eighties-action.mp3","title":"Eighties Action","artist":"Kevin MacLeod","seconds":170.97},
    {"file":"music/neon-laser-horizon.mp3","title":"Neon Laser Horizon","artist":"Kevin MacLeod","seconds":178.57},
    {"file":"music/disco-medusae.mp3","title":"Disco Medusae","artist":"Kevin MacLeod","seconds":180},
    {"file":"music/miami-viceroy.mp3","title":"Miami Viceroy","artist":"Kevin MacLeod","seconds":180},
  ] },
  { id: "funk", name: "Radio Funk", note: "funk", tracks: [
    {"file":"music/funkorama.mp3","title":"Funkorama","artist":"Kevin MacLeod","seconds":180},
    {"file":"music/funky-chunk.mp3","title":"Funky Chunk","artist":"Kevin MacLeod","seconds":180},
    {"file":"music/protofunk.mp3","title":"Protofunk","artist":"Kevin MacLeod","seconds":179.99},
    {"file":"music/enter-the-party.mp3","title":"Enter the Party","artist":"Kevin MacLeod","seconds":180},
  ] },
];
