// A car's engine as an MP3, for Robin to hear on his phone (Robin, 2026-12-22: "We need to make the game sound
// better"; nobody here hears as he does). The game's own sound code runs on a sound device that renders to a file
// instead of the speakers: the car stands, pulls away through its gears on full gas, lets the gas up, brakes and
// stands again. With --slide the tyres slide in the middle, with --crash it hits something twice, with --horn it
// sounds its horn. With --tour it does all of it in one go (the horn, away through the gears, a slide, a stretch
// of gravel, a small bump, the gas let up, a hard crash, a landing), and with --old no recorded sound is used at
// all: the sounds made in code, as the game was before, for a "before" to compare with.
//
//   node tools/dev/sound-demo.mjs passat                 → work/sound-demo/passat.mp3
//   node tools/dev/sound-demo.mjs mustang --seconds 16 --name mustang-before
//   node tools/dev/sound-demo.mjs up passat v240 golf    several, one file each
//
// It needs two things that are on Robin's PC already and are not part of this game: the package
// node-web-audio-api (found in a Sound Director's node_modules: this game's, then the Survival game's) and ffmpeg
// (the path in the Sound Director's tools/paths.json). It prints the level of what it made (RMS and peak).
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createSound } from '../../src/audio/sound.js';
import { CAR_BY_ID, defaultLook, engineOf, hornOf, soundOf, TURBO } from '../../src/data/cars.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : d;
};
const ids = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && ['--seconds', '--name', '--exhaust'].includes(args[i - 1])));
const seconds = Number(opt('seconds', 14));
const RATE = 48000;

function webAudio() {
  for (const dir of [resolve(root, '../Sound Director'), 'C:/dev/SG/Sound Director', root]) {
    if (!existsSync(join(dir, 'node_modules', 'node-web-audio-api'))) continue;
    return createRequire(join(dir, 'package.json'))('node-web-audio-api');
  }
  throw new Error('node-web-audio-api was not found (looked in the Sound Directors\' node_modules and this game\'s)');
}
function ffmpeg() {
  const p = resolve(root, '../Sound Director/tools/paths.json');
  const ff = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')).ffmpeg : null;
  return ff && existsSync(ff) ? ff : 'ffmpeg';
}

/** The files under public/audio, read from the disk the way the game fetches them. */
const fetcher = async (url) => {
  const file = join(root, 'public', url);
  if (flag('old') || !existsSync(file)) return { ok: false };
  const b = readFileSync(file);
  return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) };
};

function wav(channels) {
  const n = channels[0].length;
  const out = Buffer.alloc(44 + n * 2 * channels.length);
  out.write('RIFF', 0);
  out.writeUInt32LE(36 + n * 2 * channels.length, 4);
  out.write('WAVEfmt ', 8);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(channels.length, 22);
  out.writeUInt32LE(RATE, 24);
  out.writeUInt32LE(RATE * 2 * channels.length, 28);
  out.writeUInt16LE(2 * channels.length, 32);
  out.writeUInt16LE(16, 34);
  out.write('data', 36);
  out.writeUInt32LE(n * 2 * channels.length, 40);
  for (let i = 0; i < n; i++) for (let c = 0; c < channels.length; c++) out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, channels[c][i])) * 32767), 44 + (i * channels.length + c) * 2);
  return out;
}

async function render(id) {
  const entry = CAR_BY_ID[id];
  if (!entry) throw new Error(`no vehicle "${id}"`);
  const { OfflineAudioContext } = webAudio();
  const off = new OfflineAudioContext(2, RATE * seconds, RATE);
  const sound = createSound({ volume: { master: 0.8, music: 0, sfx: 0.9 }, context: off, fetcher });
  sound.unlock();
  // The car's own voice, as main.js gives it.
  const st = entry.stats;
  const look = { ...defaultLook(entry), exhaust: opt('exhaust', 'stock') };
  const exh = look.exhaust === 'race' ? { p: 0.86, b: 1.7 } : look.exhaust === 'sport' ? { p: 0.93, b: 1.3 } : { p: 1, b: 1 };
  sound.setEngine(engineOf(entry), { pitch: Math.max(0.6, Math.min(1.45, (1.3 - st.mass * 0.35 + (st.top - 150) / 600) * exh.p)), bright: Math.max(0.7, Math.min(2.2, (0.6 + st.accel / 20) * exh.b)), horn: hornOf(entry), pops: look.exhaust === 'race' ? 1 : look.exhaust === 'sport' ? 0.6 : engineOf(entry) === 'sporty' ? 0.22 : 0, turbo: TURBO.has(entry.id) }, soundOf(entry, look));
  // (The recorded loops, if the car has them, before the drive begins.)
  if (sound.loaded) await sound.loaded();
  const top = st.top / 3.6;
  let speed = 0;
  let fastest = 0;
  // The drive: stand 1.5 s, full gas to 65% of the time, lift for 14%, brake to a stop, stand.
  const tGo = flag('tour') ? 2.2 : 1.5;
  const tLift = seconds * 0.65;
  const tBrake = seconds * 0.79;
  const step = (t) => {
    let pull = 0;
    if (t >= tGo && t < tLift) {
      pull = 1;
      speed += ((top * 0.92 - speed) * (st.accel / 8.5) * 0.22) / 60 + (st.accel * 0.35) / 60;
      speed = Math.min(speed, top * 0.92);
    } else if (t >= tLift && t < tBrake) speed = Math.max(0, speed - 1.2 / 60);
    else if (t >= tBrake) speed = Math.max(0, speed - (st.brake || 12) / 60);
    fastest = Math.max(fastest, speed);
    const tour = flag('tour');
    // (The tour's slide: two seconds, the second one further round; then two seconds of gravel.)
    const u = t / seconds;
    const slide = tour ? (u > 0.36 && u < 0.41 ? 0.2 : u >= 0.41 && u < 0.47 ? 0.6 : 0) : flag('slide') && t > tLift - 3 && t < tLift - 1 ? 0.45 : 0;
    const offRoad = tour && u > 0.5 && u < 0.6;
    sound.drive({ speed, top, pull, drift: slide, offRoad, running: true });
    const frame = Math.round(t * 60);
    const at = (x) => frame === Math.round(x * seconds * 60);
    if (tour) {
      if (frame === 6) sound.ignition();
      if (frame === 60) sound.horn();
      if (at(0.3)) sound.crash(0.2);
      if (at(0.7)) sound.passby(0.6);
      if (at(0.76)) sound.crash(0.5);
      if (at(0.85)) sound.crash(0.95);
      if (at(0.94)) sound.land(0.4);
    }
    if (flag('crash') && (frame === Math.round((tLift + 0.5) * 60) || frame === Math.round((tBrake + 0.4) * 60))) sound.crash(frame < tBrake * 60 ? 0.9 : 0.4);
    if (flag('horn') && frame === Math.round(0.4 * 60)) sound.horn();
  };
  for (let k = 0; k < seconds * 60; k++) {
    const t = k / 60;
    // (A suspend falls on a whole block of 128 samples: near enough to a frame.)
    if (k === 0) step(0);
    else off.suspend(t).then(() => (step(t), off.resume()));
  }
  const buf = await off.startRendering();
  const ch = [buf.getChannelData(0), buf.getChannelData(1)];
  let peak = 0;
  let sum = 0;
  for (let i = 0; i < ch[0].length; i++) {
    peak = Math.max(peak, Math.abs(ch[0][i]));
    sum += ch[0][i] * ch[0][i];
  }
  const dir = join(root, 'work', 'sound-demo');
  mkdirSync(dir, { recursive: true });
  const name = ids.length === 1 ? opt('name', id) : `${id}${opt('name', '') ? '-' + opt('name') : ''}`;
  const wavFile = join(dir, `${name}.wav`);
  const mp3 = join(dir, `${name}.mp3`);
  writeFileSync(wavFile, wav(ch));
  const r = spawnSync(ffmpeg(), ['-y', '-hide_banner', '-loglevel', 'error', '-i', wavFile, '-c:a', 'libmp3lame', '-b:a', '128k', mp3], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`ffmpeg: ${r.stderr || r.error}`);
  console.log(`${entry.name}: ${mp3}  rms ${Math.sqrt(sum / ch[0].length).toFixed(3)} peak ${peak.toFixed(3)}  fastest ${Math.round(fastest * 3.6)} km/h`);
}

for (const id of ids.length ? ids : ['passat']) await render(id);
process.exit(0);
