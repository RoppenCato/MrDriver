// Looks at a rendered clip (work/sound-demo/<name>.mp3) by its numbers: each second's level and strongest notes.
//   node tools/dev/sound-look.mjs passat mustang          --step 1   seconds a row      --top 900   notes up to (Hz)
import { join } from 'node:path';
import { decode, level, peaks, RATE, root, spectrum } from './sound-lib.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? Number(args[args.indexOf(`--${n}`) + 1]) : d);
const step = opt('step', 1);
for (const name of args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--'))) {
  const x = decode(name.includes('/') || name.includes('\\') ? name : join(root, 'work/sound-demo', `${name}.mp3`));
  const all = level(x);
  console.log(`${name}: ${(x.length / RATE).toFixed(1)} s  rms ${all.rms.toFixed(3)} peak ${all.peak.toFixed(2)}`);
  for (let t = 0; t + step <= x.length / RATE + 1e-6; t += step) {
    const a = Math.floor(t * RATE);
    const b = Math.floor((t + step) * RATE);
    const pk = peaks(spectrum(x, a, b, 16384), 20, opt('top', 900), 5);
    console.log(`  ${t.toFixed(1).padStart(5)} s  rms ${level(x, a, b).rms.toFixed(3)}  ${pk.map((p) => `${p.f.toFixed(0)}(${Math.round((p.m / pk[0].m) * 100)})`).join(' ')}`);
  }
}
