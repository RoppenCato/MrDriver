// Looks at a downloaded recording by its numbers (nobody here hears): its length and level, its strongest notes,
// and along its length how loud it is and how fast it repeats (an engine's firing).
//   node tools/dev/sound-cut.mjs 401552 401556            the whole file's strongest notes under 600 Hz
//   node tools/dev/sound-cut.mjs 425384 --track 0.5       and every half second: level, repeat rate and its strength
//   node tools/dev/sound-cut.mjs 457733 --steady           the stretches where it holds one pitch (an engine at steady revs)
//   --lo 20 --hi 400   the range the repeat rate is looked for in
import { join } from 'node:path';
import { comb, decode, follow, level, peaks, pitchAt, RATE, root, spectrum } from './sound-lib.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(`--${n}`) ? Number(args[args.indexOf(`--${n}`) + 1]) : d);
// (a sound's number on Freesound has five digits or more; shorter numbers are seconds and rates)
const ids = args.filter((a) => /^\d{5,}$/.test(a));
const step = opt('track', 0);
const lo = opt('lo', 20);
const hi = opt('hi', 400);
// (with --comb, --lo and --hi are the range the cycle is looked for in: say them, 8 and 120 fit most engines)
for (const id of ids) {
  const x = decode(join(root, 'work/sounds/raw', `${id}.mp3`));
  const l = level(x);
  const pk = peaks(spectrum(x), 15, opt('top', 600), 7);
  console.log(`${id}: ${(x.length / RATE).toFixed(2)} s  rms ${l.rms.toFixed(3)} peak ${l.peak.toFixed(2)}  notes ${pk.map((p) => `${p.f.toFixed(1)}(${Math.round((p.m / pk[0].m) * 100)})`).join(' ')}`);
  // --comb [from to]: the rate its notes are multiples of (an engine's cycle), the best few, for the whole file or a stretch.
  if (args.includes('--comb')) {
    const i = args.indexOf('--comb');
    const a = Number(args[i + 1]) >= 0 && Number(args[i + 2]) > 0 ? Math.floor(Number(args[i + 1]) * RATE) : 0;
    const b = a || Number(args[i + 1]) === 0 ? Math.floor(Number(args[i + 2]) * RATE) : x.length;
    const cs = comb(spectrum(x, a, Math.min(b, x.length)), opt('lo', 8), opt('hi', 120));
    console.log('  comb: ' + cs.map((q) => `${q.f.toFixed(2)}Hz(${q.score.toFixed(2)})`).join(' '));
  }
  // --follow t0 t1 f0: the rate from t0 to t1 seconds, starting at about f0 Hz.
  if (args.includes('--follow')) {
    const i = args.indexOf('--follow');
    const tr = follow(x, Number(args[i + 1]), Number(args[i + 2]), Number(args[i + 3]), { step: opt('step', 0.25) });
    console.log('  follow: ' + tr.map((q) => `${q.t.toFixed(2)}:${q.f.toFixed(1)}(${q.strength.toFixed(2)})`).join(' '));
  }
  // --at 33.1 39.1: the strongest notes of that stretch only.
  if (args.includes('--at')) {
    const i = args.indexOf('--at');
    const a = Math.floor(Number(args[i + 1]) * RATE);
    const b = Math.floor(Number(args[i + 2]) * RATE);
    const q = peaks(spectrum(x, a, b), 15, opt('top', 600), 10);
    console.log(`  ${args[i + 1]}-${args[i + 2]}s rms ${level(x, a, b).rms.toFixed(3)} peak ${level(x, a, b).peak.toFixed(2)}: ${q.map((p) => `${p.f.toFixed(1)}(${Math.round((p.m / q[0].m) * 100)})`).join(' ')}`);
  }
  if (args.includes('--steady')) {
    // A stretch is steady when five looks across 1.2 seconds agree on the repeat rate within 2.5% and each is sure.
    const found = [];
    let run = null;
    for (let t = 0.1; t + 1.6 < x.length / RATE; t += 0.3) {
      const ps = [0, 0.25, 0.5, 0.75, 1].map((d) => pitchAt(x, (t + d) * RATE, lo, hi, 0.2));
      const fs = ps.map((p) => p.f);
      const mid = [...fs].sort((a, b) => a - b)[2];
      const ok = ps.every((p) => p.strength > 0.5 && Math.abs(p.f - mid) / mid < 0.025);
      if (ok && run && Math.abs(mid - run.f) / run.f < 0.04) {
        run.t1 = t + 1.2;
        run.n++;
        run.s = Math.max(run.s, Math.min(...ps.map((p) => p.strength)));
      } else {
        if (run) found.push(run);
        run = ok ? { t0: t, t1: t + 1.2, f: mid, n: 1, s: Math.min(...ps.map((p) => p.strength)) } : null;
      }
    }
    if (run) found.push(run);
    console.log('  steady: ' + (found.map((r) => `${r.t0.toFixed(1)}-${r.t1.toFixed(1)}s ${r.f.toFixed(1)}Hz(${r.s.toFixed(2)}) rms ${level(x, Math.floor(r.t0 * RATE), Math.floor(r.t1 * RATE)).rms.toFixed(3)}`).join(' | ') || 'none'));
  }
  if (step) {
    const rows = [];
    for (let t = 0; t + 0.6 < x.length / RATE; t += step) {
      const p = pitchAt(x, t * RATE + 0.15 * RATE, lo, hi);
      const r = level(x, Math.floor(t * RATE), Math.floor((t + step) * RATE));
      rows.push(`${t.toFixed(1)}s ${r.rms.toFixed(3)} ${p.f.toFixed(1)}Hz(${p.strength.toFixed(2)})`);
    }
    console.log('  ' + rows.join(' | '));
  }
}

// --shape [step]: the whole file's loudness along its length as one row of digits (0 = silence, 9 = full), a digit
// every `step` seconds (0.05 if not said): where a hit starts and how long it rings, where a horn sounds.
if (args.includes('--shape')) {
  const st = Number(args[args.indexOf('--shape') + 1]) > 0 ? Number(args[args.indexOf('--shape') + 1]) : 0.05;
  for (const id of ids) {
    const x = decode(join(root, 'work/sounds/raw', `${id}.mp3`));
    let row = '';
    for (let a = 0; a < x.length; a += Math.floor(st * RATE)) {
      const r = level(x, a, Math.min(x.length, a + Math.floor(st * RATE))).rms;
      row += String(Math.max(0, Math.min(9, Math.round((20 * Math.log10(Math.max(1e-6, r)) + 54) / 6))));
    }
    console.log(`${id} (${st} s a digit): ${row}`);
  }
}
