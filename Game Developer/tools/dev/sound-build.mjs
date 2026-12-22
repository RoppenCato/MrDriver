// Cuts the game's recorded sounds from the downloads (Robin, 2026-12-22: "search online for good free sounds to
// use... some variation and also different car sounds"). The downloads are in work/sounds/raw (not in the repo;
// the list of what they are, their authors and licences: tools/dev/sound-sources.json). What is cut from what is
// tools/dev/sound-recipes.mjs. This writes:
//   public/audio/engines/<set>-<n>.mp3   the engine loops        public/audio/fx/<name>.mp3   the hits and loops
//   src/audio/enginesets.js              the sets, as data       src/audio/fxfiles.js         the effects, as data
//   public/audio/CREDITS.md              who made every sound, and under which licence
// and prints for every loop what nobody here can hear: how well its end meets its start, whether its pitch holds,
// whether its level holds.
//   node tools/dev/sound-build.mjs               everything          node tools/dev/sound-build.mjs diesel v8   some sets
//   --fx        only the effects          --dry     measure, write nothing
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decode, encode, follow, level, levelTo, LOOP_AT, loopOf, padLoop, pitchAt, RATE, root, seam, steady } from './sound-lib.mjs';
import { ENGINES, FX } from './sound-recipes.mjs';

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const only = args.filter((a) => !a.startsWith('--'));
const sources = JSON.parse(readFileSync(join(root, 'tools/dev/sound-sources.json'), 'utf8'));
const srcOf = (id) => sources.find((s) => String(s.id) === String(id)) || (() => { throw new Error(`no source ${id}`); })();
const cache = new Map();
const raw = (id) => {
  if (!cache.has(id)) cache.set(id, decode(join(root, 'work/sounds/raw', `${id}.mp3`)));
  return cache.get(id);
};

/** A high-pass (two poles) at `hz`: the rumble under an engine that no phone plays and that eats the level. */
function highpass(x, hz) {
  const w = (2 * Math.PI * hz) / RATE;
  const a = Math.sin(w) / (2 * Math.SQRT1_2);
  const c = Math.cos(w);
  const b0 = (1 + c) / 2 / (1 + a);
  const b1 = -(1 + c) / (1 + a);
  const a1 = (-2 * c) / (1 + a);
  const a2 = (1 - a) / (1 + a);
  const out = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = y;
    out[i] = y;
  }
  return out;
}

/** The same sound at one even level: each moment divided by how loud the quarter second round it is (a recording that swells and fades, made fit to loop). */
function flatten(x, win = 0.25) {
  const w = Math.floor(win * RATE);
  const sq = new Float64Array(x.length + 1);
  for (let i = 0; i < x.length; i++) sq[i + 1] = sq[i] + x[i] * x[i];
  const all = Math.sqrt(sq[x.length] / x.length);
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const a = Math.max(0, i - (w >> 1));
    const c = Math.min(x.length, i + (w >> 1));
    const env = Math.sqrt((sq[c] - sq[a]) / (c - a));
    out[i] = (x[i] * all) / Math.max(env, all * 0.25);
  }
  return out;
}

/** How unsteady the level is over a stretch: the spread of ten parts' levels against their mean (0 = dead level). */
function wobble(x) {
  const n = 10;
  const part = Math.floor(x.length / n);
  const ls = [];
  for (let i = 0; i < n; i++) ls.push(level(x, i * part, (i + 1) * part).rms);
  const mean = ls.reduce((a, b) => a + b, 0) / n;
  return Math.sqrt(ls.reduce((a, b) => a + (b - mean) ** 2, 0) / n) / Math.max(1e-9, mean);
}

/** The best loop of about `len` seconds between t0 and t1: the start where the level is steadiest and the join best. */
function pickLoop(x, len, t0, t1) {
  let best = null;
  const last = Math.max(t0, Math.min(t1, x.length / RATE - 0.15) - len - 0.15);
  for (let t = t0; t <= last + 1e-6; t += 0.2) {
    const l = loopOf(x, t, len);
    const score = l.match - 1.5 * wobble(l.loop);
    if (!best || score > best.score) best = { ...l, score, from: t };
  }
  if (!best) throw new Error(`no room for a ${len} s loop between ${t0} and ${t1}`);
  return best;
}

/** One engine layer: the loop cut, held to one pitch if asked, levelled. Returns { loop, seconds, report }. */
function cutLayer(layer, set) {
  let x = raw(layer.src);
  let t0 = layer.from ?? 0.12;
  let t1 = layer.to ?? x.length / RATE;
  let note = '';
  if (layer.hold) {
    // A stretch where the revs move, played back so they stand still at the stretch's middle pitch.
    const tr = follow(x, layer.hold[0], layer.hold[1], layer.hold[2], { step: 0.05 });
    const fs = tr.map((p) => p.f).sort((a, b) => a - b);
    const mid = fs[fs.length >> 1];
    x = steady(x, tr, mid, layer.hold[0], layer.hold[1]);
    t0 = 0.08;
    t1 = x.length / RATE;
    note = ` held ${fs[0].toFixed(1)}..${fs[fs.length - 1].toFixed(1)} at ${mid.toFixed(1)} Hz`;
  }
  x = highpass(x, layer.hp ?? set.hp ?? 28);
  if (layer.flat) x = flatten(x.slice(Math.floor(t0 * RATE), Math.floor(t1 * RATE))), (t1 -= t0), (t0 = 0.05);
  const len = Math.min(layer.len ?? set.len ?? 2.4, t1 - t0 - 0.3);
  const cut = pickLoop(x, len, t0, t1);
  const loop = levelTo(cut.loop, layer.rms ?? 0.14, 0.9);
  // The pitch at a quarter and at three quarters of the loop: the rate nearest the one the recipe says.
  const want = layer.f ?? (layer.rpm * (set.cyl ?? 4)) / 120;
  const twice = new Float32Array(loop.length * 2);
  twice.set(loop);
  twice.set(loop, loop.length);
  const p1 = pitchAt(twice, loop.length * 0.25, want * 0.9, want * 1.1, Math.max(0.2, 4 / want));
  const p2 = pitchAt(twice, loop.length * 0.75, want * 0.9, want * 1.1, Math.max(0.2, 4 / want));
  const l = level(loop);
  const report = `${String(layer.rpm).padStart(5)} rpm  src ${layer.src} from ${cut.from.toFixed(2)} s, ${cut.seconds.toFixed(2)} s  join ${cut.match.toFixed(2)} step ${seam(loop).toFixed(1)}  pitch ${p1.f.toFixed(1)}/${p2.f.toFixed(1)} Hz (want ${want.toFixed(1)}; sure ${p1.strength.toFixed(2)})  wobble ${wobble(loop).toFixed(2)}  rms ${l.rms.toFixed(3)} peak ${l.peak.toFixed(2)}${note}`;
  return { loop, seconds: cut.seconds, report, heard: (p1.f + p2.f) / 2, want };
}

const credits = new Map(); // source id → [what it became]
const credit = (id, what) => credits.set(String(id), [...(credits.get(String(id)) || []), what]);

const sets = {};
let bytes = 0;
if (!args.includes('--fx')) {
  for (const [name, set] of Object.entries(ENGINES)) {
    if (only.length && !only.includes(name)) continue;
    console.log(`\n${name}: ${set.what}`);
    const layers = [];
    set.layers.forEach((layer, i) => {
      const { loop, seconds, report } = cutLayer(layer, set);
      const file = `engines/${name}-${i + 1}.mp3`;
      let size = 0;
      if (!dry) size = encode(join(root, 'public/audio', file), padLoop(loop), layer.kbps ?? 96);
      bytes += size;
      console.log(`  ${report}  ${(size / 1024).toFixed(0)} kB`);
      layers.push({ file, rpm: layer.rpm, ...(layer.load ? { load: layer.load } : {}), ...(layer.gain ? { gain: layer.gain } : {}), loop: [LOOP_AT, +(LOOP_AT + seconds).toFixed(4)] });
      credit(layer.src, `${name} at ${layer.rpm} rpm`);
    });
    sets[name] = { what: set.what, idle: set.idle, redline: set.redline, gain: set.gain ?? 1, layers };
  }
}

/** One effect: a hit (faded in and out) or a loop. */
const fx = {};
for (let [name, f] of Object.entries(FX)) {
  if (only.length && !only.includes(name) && !args.includes('--fx')) continue;
  if (only.length && !only.includes(name) && args.includes('--fx') && only.length) continue;
  let x = raw(f.src);
  if (f.hp) x = highpass(x, f.hp);
  if (f.flat) {
    const a0 = f.from ?? 0.2;
    x = flatten(x.slice(Math.floor(a0 * RATE), Math.floor((f.to ?? x.length / RATE) * RATE)));
    f = { ...f, from: 0.05, to: x.length / RATE };
  }
  let out;
  let loopAt = null;
  let seconds;
  let extra = '';
  if (f.loop) {
    const cut = pickLoop(x, f.len, f.from ?? 0.2, f.to ?? x.length / RATE);
    out = padLoop(levelTo(cut.loop, f.rms ?? 0.12, 0.9));
    seconds = cut.seconds;
    loopAt = [LOOP_AT, +(LOOP_AT + seconds).toFixed(4)];
    extra = ` loop from ${cut.from.toFixed(2)} s join ${cut.match.toFixed(2)} wobble ${wobble(cut.loop).toFixed(2)}`;
  } else {
    const a = Math.floor((f.from ?? 0) * RATE);
    const b = Math.min(x.length, a + Math.floor((f.len ?? x.length / RATE) * RATE));
    out = x.slice(a, b);
    const fi = Math.floor((f.in ?? 0.004) * RATE);
    const fo = Math.floor((f.out ?? 0.06) * RATE);
    for (let i = 0; i < fi && i < out.length; i++) out[i] *= i / fi;
    for (let i = 0; i < fo && i < out.length; i++) out[out.length - 1 - i] *= i / fo;
    // (a hit is levelled by its peak: its loudest moment is what is heard)
    const l = level(out);
    const k = (f.peak ?? 0.8) / Math.max(1e-9, l.peak);
    for (let i = 0; i < out.length; i++) out[i] *= k;
    seconds = out.length / RATE;
  }
  const file = `fx/${name}.mp3`;
  let size = 0;
  if (!dry) size = encode(join(root, 'public/audio', file), out, f.kbps ?? 96);
  bytes += size;
  const l = level(out);
  console.log(`fx ${name.padEnd(14)} src ${f.src} ${seconds.toFixed(2)} s rms ${l.rms.toFixed(3)} peak ${l.peak.toFixed(2)}${extra}  ${(size / 1024).toFixed(0)} kB`);
  fx[name] = { file, ...(loopAt ? { loop: loopAt } : {}), seconds: +seconds.toFixed(3) };
  credit(f.src, name);
}

if (!dry && !only.length) {
  // The sets and the effects as data for the game.
  const head = (what) => `// Written by tools/dev/sound-build.mjs from tools/dev/sound-recipes.mjs: change the recipe and run it, not this file.\n// ${what}\n// Where every file comes from, its author and its licence: public/audio/CREDITS.md.\n`;
  if (!args.includes('--fx')) {
    const body = Object.entries(sets).map(([k, s]) => `  // ${s.what}\n  ${JSON.stringify(k)}: { idle: ${s.idle}, redline: ${s.redline}, gain: ${s.gain}, layers: [\n${s.layers.map((l) => `    ${JSON.stringify(l)},`).join('\n')}\n  ] },`).join('\n');
    writeFileSync(join(root, 'src/audio/enginesets.js'), `${head("The recorded engines: which loops make up each one (audio/engine.js plays them). A set: idle and redline (the\n// engine's own revs standing still and at the top of a gear), gain (how loud against the others), and the loops:\n// { file (under public/audio/), rpm (the revs it was recorded at), load ('on' pulling, 'off' coasting, or left out),\n// gain, loop: [start, end] in seconds }. Which car has which set is the cars' own data (`sound` in data/cars.js).")}export const ENGINE_SETS = {\n${body}\n};\n`);
  }
  writeFileSync(join(root, 'src/audio/fxfiles.js'), `${head('The recorded effects: each a file under public/audio/, a loop with where it comes round, or a hit.')}export const FX_FILES = {\n${Object.entries(fx).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n')}\n};\n`);
  // The credits: every source that was used, by author.
  const lic = (s) => ((s.licences[0] || '').includes('zero') ? 'CC0 1.0' : (s.licences[0] || '').replace(/^.*licenses\/by\/([\d.]+).*$/, 'CC BY $1'));
  const dec = (t) => (t || '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&');
  const rows = [...credits.entries()].map(([id, what]) => ({ s: srcOf(id), what })).sort((a, b) => a.s.author.localeCompare(b.s.author) || a.s.id - b.s.id);
  const by = rows.filter((r) => !lic(r.s).startsWith('CC0'));
  const md = `# Where the game's recorded sounds come from\n\nEvery recorded sound in MrDriver was cut, levelled and looped from a sound its author shared on Freesound\n(freesound.org). Thank you. Changes were made to all of them: cut shorter, made to loop, levelled, some held to\none pitch.\n\n## Used with the author's name (Creative Commons Attribution)\n\n${by.map((r) => `- "${dec(r.s.title)}" by ${r.s.author}, https://freesound.org/s/${r.s.id}/, ${lic(r.s)} (https://creativecommons.org/licenses/by/${lic(r.s).slice(6)}/). Here: ${r.what.join(', ')}.`).join('\n')}\n\n## Given to everyone by their authors (CC0)\n\n${rows.filter((r) => lic(r.s).startsWith('CC0')).map((r) => `- "${dec(r.s.title)}" by ${r.s.author}, https://freesound.org/s/${r.s.id}/. Here: ${r.what.join(', ')}.`).join('\n')}\n`;
  mkdirSync(join(root, 'public/audio'), { recursive: true });
  writeFileSync(join(root, 'public/audio/CREDITS.md'), md);
  console.log(`\n${Object.keys(sets).length} engines, ${Object.keys(fx).length} effects, ${(bytes / 1048576).toFixed(2)} MB; ${rows.length} sources credited (${by.length} by name)`);
} else if (!dry) console.log('\n(only some were cut: the data files and the credits were left as they are; run it with no names to write them)');
if (!existsSync(join(root, 'work/sounds/raw'))) console.log('no downloads here: work/sounds/raw is missing');
