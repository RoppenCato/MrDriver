// The game's own radio stations (Robin, 2026-12-22: "look for other radio channels that can be used, so we have
// music channels as well... Yeah add the free songs to the station"): free songs, played from the game's own files.
// The songs are listed in tools/dev/music-sources.json (title, artist, where from, licence); the downloads are in
// work/music/raw (not in the repo). This levels each to one loudness, fades it out at three minutes if it is
// longer, and writes:
//   public/audio/music/<song>.mp3 (stereo, 96 kbps)    src/audio/stations.js (the stations, as data)
//   public/audio/MUSIC-CREDITS.md (who made every song, and under which licence)
//   node tools/dev/music-build.mjs
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decode, ffmpeg, RATE, root } from './sound-lib.mjs';

// The stations (the names and the notes are mine: placeholders until Robin names them, docs/names.md).
const STATIONS = [
  { id: 'rock', name: 'Radio Rock', note: 'rock, blues och rock’n’roll' },
  { id: '80', name: 'Radio 80', note: 'synth och disco' },
  { id: 'funk', name: 'Radio Funk', note: 'funk' },
];
const LONGEST = 180;
const songs = JSON.parse(readFileSync(join(root, 'tools/dev/music-sources.json'), 'utf8'));
mkdirSync(join(root, 'public/audio/music'), { recursive: true });
let bytes = 0;
for (const s of songs) {
  const src = join(root, 'work/music/raw', `${s.slug}.mp3`);
  const out = join(root, 'public/audio/music', `${s.slug}.mp3`);
  const whole = decode(src).length / RATE;
  const fade = whole > LONGEST + 2 ? `,afade=t=out:st=${LONGEST - 4}:d=4` : '';
  const r = spawnSync(ffmpeg(), ['-v', 'error', '-y', '-i', src, ...(fade ? ['-t', String(LONGEST)] : []), '-map', '0:a', '-map_metadata', '-1', '-af', `loudnorm=I=-16:TP=-1.5:LRA=11${fade}`, '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '96k', out], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffmpeg: ${s.title}: ${r.stderr}`);
  s.seconds = +(decode(out).length / RATE).toFixed(2);
  s.size = statSync(out).size;
  bytes += s.size;
  console.log(`${s.station.padEnd(5)} ${s.title.padEnd(28)} ${whole.toFixed(0)} s → ${s.seconds} s  ${(s.size / 1048576).toFixed(2)} MB`);
}
const data = STATIONS.map((st) => ({ ...st, tracks: songs.filter((s) => s.station === st.id).map((s) => ({ file: `music/${s.slug}.mp3`, title: s.title, artist: s.artist, seconds: s.seconds })) }));
writeFileSync(join(root, 'src/audio/stations.js'), `// Written by tools/dev/music-build.mjs from tools/dev/music-sources.json: change the list and run it, not this file.
// The game's own radio stations: free songs played from the game's own files (under public/audio/), one after the
// other. Who made every song, and under which licence: public/audio/MUSIC-CREDITS.md.
export const STATIONS = [
${data.map((st) => `  { id: ${JSON.stringify(st.id)}, name: ${JSON.stringify(st.name)}, note: ${JSON.stringify(st.note)}, tracks: [\n${st.tracks.map((t) => `    ${JSON.stringify(t)},`).join('\n')}\n  ] },`).join('\n')}
];
`);
writeFileSync(join(root, 'public/audio/MUSIC-CREDITS.md'), `# The music of MrDriver's own radio stations

Every song is used under its Creative Commons licence, with thanks to the artist. The songs were levelled to one
loudness, and those longer than three minutes fade out at three minutes; nothing else was changed.

${data.map((st) => `## ${st.name}\n\n${songs.filter((s) => s.station === st.id).map((s) => `- "${s.title}" by ${s.artist} (incompetech.com), ${s.page}. Licensed under Creative Commons: By Attribution 4.0 License, https://creativecommons.org/licenses/by/4.0/`).join('\n')}`).join('\n\n')}
`);
console.log(`${songs.length} songs, ${(bytes / 1048576).toFixed(1)} MB`);
