// The sound (step 14 of the plan), made in the browser (Web Audio) until Gordon, SD's files land: the engine by the
// car's class (a small petrol, a sporty one, a big one, an electric whine), pitched with the speed through five gears
// and opened up with the pull; the tyres squealing in a slide and rumbling off the road; the bumps by how hard; the
// horn; the shop's and the jobs' little sounds (a tap, the till, a fanfare); the town's hum and birds by day; a quiet
// tune on the start screen. Volumes from the settings: all, music, the car and the town. Nothing plays before the
// first tap (the browsers' rule), and nothing at all with `?mute=1`.

import { createSongs, SONGS } from './songs.js';
import { createBank } from './bank.js';
import { createEngineVoice, revsOf } from './engine.js';
import { ENGINE_SETS } from './enginesets.js';
import { FX_FILES } from './fxfiles.js';

// What a thing of the street sounds like when it is knocked away (Robin, 2026-11-23: more to knock down): the
// noise's filter and its pitch, how loud, how long, and a tone under it (a hollow barrel, a wooden crate).
const KNOCKS = {
  cone: { type: 'bandpass', freq: 900, q: 1.5, gain: 0.16, dur: 0.09, tone: 420 },
  bin: { type: 'bandpass', freq: 600, q: 2, gain: 0.3, dur: 0.2, tone: 300 },
  box: { type: 'lowpass', freq: 800, q: 0.7, gain: 0.34, dur: 0.14, tone: 0 },
  barrel: { type: 'bandpass', freq: 320, q: 3, gain: 0.4, dur: 0.3, tone: 150 },
  sack: { type: 'lowpass', freq: 450, q: 0.6, gain: 0.3, dur: 0.16, tone: 0 },
  pot: { type: 'highpass', freq: 2400, q: 0.8, gain: 0.26, dur: 0.22, tone: 0 },
  crate: { type: 'bandpass', freq: 750, q: 1.6, gain: 0.34, dur: 0.16, tone: 230 },
};

const UI_NOTES = {
  tap: [[880, 0.035, 'sine', 0.18]],
  tick: [[1500, 0.02, 'sine', 0.09]],
  door: [[659, 0.16, 'sine', 0.22], [523, 0.3, 'sine', 0.22, 0.16]],
  cash: [[1318, 0.08, 'triangle', 0.22], [1760, 0.22, 'triangle', 0.22, 0.07]],
  buy: [[523, 0.09, 'triangle', 0.2], [659, 0.09, 'triangle', 0.2, 0.08], [784, 0.2, 'triangle', 0.2, 0.16]],
  level: [[523, 0.12, 'square', 0.12], [659, 0.12, 'square', 0.12, 0.12], [784, 0.12, 'square', 0.12, 0.24], [1046, 0.4, 'square', 0.12, 0.36]],
  jobDone: [[784, 0.1, 'triangle', 0.22], [988, 0.1, 'triangle', 0.22, 0.1], [1175, 0.32, 'triangle', 0.22, 0.2]],
  error: [[196, 0.16, 'square', 0.1], [174, 0.2, 'square', 0.1, 0.12]],
  checkpoint: [[1046, 0.12, 'sine', 0.25], [1318, 0.16, 'sine', 0.22, 0.08]],
  countdown: [[440, 0.18, 'square', 0.12]],
  go: [[880, 0.45, 'square', 0.14]],
  pickup: [[659, 0.08, 'sine', 0.2], [880, 0.14, 'sine', 0.2, 0.08]],
  // A coin of the road, a big one, and the bonus for a job done in half its time (2026-11-23).
  coin: [[1976, 0.05, 'triangle', 0.16], [2637, 0.2, 'triangle', 0.16, 0.05]],
  coinBig: [[1568, 0.07, 'triangle', 0.18], [1976, 0.07, 'triangle', 0.18, 0.07], [2637, 0.07, 'triangle', 0.18, 0.14], [3136, 0.3, 'triangle', 0.18, 0.21]],
  bonus: [[784, 0.09, 'triangle', 0.22], [988, 0.09, 'triangle', 0.22, 0.09], [1175, 0.09, 'triangle', 0.22, 0.18], [1568, 0.14, 'triangle', 0.22, 0.27], [1175, 0.09, 'triangle', 0.2, 0.42], [1568, 0.45, 'triangle', 0.24, 0.51]],
  // A board's or a bicycle's jump: a quick pop upward.
  hop: [[220, 0.05, 'triangle', 0.16], [440, 0.09, 'sine', 0.14, 0.03]],
  trick: [[880, 0.06, 'sine', 0.14], [1318, 0.06, 'sine', 0.14, 0.06], [1760, 0.18, 'sine', 0.14, 0.12]],
};
// The engine by its kind: the lowest and highest pitch of a gear (Hz), how bright, how loud.
const ENGINES = {
  small: { lo: 34, hi: 150, bright: 1.0, gain: 0.16, wave: 'sawtooth' },
  sporty: { lo: 42, hi: 230, bright: 1.6, gain: 0.17, wave: 'sawtooth' },
  big: { lo: 26, hi: 120, bright: 0.8, gain: 0.18, wave: 'sawtooth' },
  electric: { lo: 180, hi: 1100, bright: 0.5, gain: 0.06, wave: 'sine' },
  // A moped's two-stroke: high and buzzy. A bicycle or a board has no engine: only its tyres and the wind.
  moped: { lo: 70, hi: 330, bright: 2.2, gain: 0.12, wave: 'sawtooth' },
  none: { lo: 60, hi: 120, bright: 0.3, gain: 0, wave: 'sine' },
  // The boats (Robin, 2026-11-30: "The airboat and the other boats still sound like cars"). On the water there
  // are no gears: the note follows the throttle. An outboard burbles (`burble`: how deep its beat, `rate`: how
  // fast, idle to flat out); a jet ski whines and never holds its note; an airboat is a propeller's roar (`roar`)
  // over an aero engine; a paddled boat is only water, and a splash at each stroke. Stand-ins of mine until
  // Gordon, SD has made them.
  outboard: { lo: 36, hi: 128, bright: 0.85, gain: 0.17, wave: 'sawtooth', water: 1, burble: 0.5, rate: [9, 26] },
  jet: { lo: 95, hi: 380, bright: 2.0, gain: 0.12, wave: 'sawtooth', water: 1, burble: 0.22, rate: [30, 60], skip: 1 },
  fan: { lo: 48, hi: 132, bright: 1.1, gain: 0.14, wave: 'sawtooth', water: 1, burble: 0.35, rate: [38, 92], roar: 0.2 },
  paddle: { lo: 60, hi: 120, bright: 0.3, gain: 0, wave: 'sine', water: 1, strokes: 1 },
};

// How loud a recorded engine is against the rest (its loops are levelled to one strength: public/audio/CREDITS.md).
const REC_LEVEL = 0.75;

export function createSound({ volume = { master: 0.8, music: 0.6, sfx: 0.9 }, muted = false, context = null, fetcher = undefined, base = 'audio/' } = {}) {
  let ctx = null;
  let master = null;
  let sfx = null;
  let music = null;
  let vol = { ...volume };
  let eng = null;
  let tyre = null;
  let rumble = null;
  let hum = null;
  let noise = null;
  let kind = 'small';
  // The car's own voice within its kind (Robin, 2026-11-20: "sounds per vehicle"): how high and how bright.
  let voice = { pitch: 1, bright: 1 };
  let wind = null;
  let liftedFor = 0; // seconds off the gas, for the engine's fall back
  let birdsAt = 0;
  let tune = null;
  let day = true;
  let squeal = null; // the tyres' own note in a slide
  let scrape = null; // a board on a rail
  let songs = null;
  let wantSong = null; // the song asked for before the first tap
  let place = null; // 'sea' | 'marsh' | null: whose voices are heard for birds
  let wash = null; // a hull through the water
  let roar = null; // an airboat's propeller
  let strokeAt = 0; // when the next paddle stroke falls
  // A gear changed by hand (Robin, 2026-12-01: "Make the car sound change when shifting gear"): until `shiftAt` +
  // a moment the engine dips (the clutch), and on a shift down it blips up first. `lastRpm` the engine's last revs.
  let shiftAt = -1;
  let shiftUp = true;
  let lastRpm = 0;
  // The recorded sounds (Robin, 2026-12-22: "search online for good free sounds to use"): the bank of files, the
  // engine's recorded voice, and the car's own recorded engine as asked for (`{ set, tune, loud }`, or null: the
  // engine made in code). Until a set's loops have come the engine made in code plays, so nothing waits.
  let bank = null;
  let rec = null;
  let wantRec = null;
  let pending = null;
  // The recorded loops of the drive (the wind, the road under the tyres, gravel, tyres sliding, a rail): each silent
  // until its file has come; the sound made in code plays until then and goes silent under it.
  let loops = {};
  let lastHit = -1; // when the last recorded crash began, so a pile of bumps is not a pile of crashes
  let wasOnGas = false;
  let boost = 0; // a turbo's pressure, 0..1: it builds on the gas and is let go with a hiss
  let whistle = null;
  let lastPass = -9;
  let fxLoads = []; // the recorded effects being fetched (for the tools and the tests: `loaded`)

  function loadSet() {
    if (!ctx || !rec) return;
    const s = wantRec ? ENGINE_SETS[wantRec.set] : null;
    if (!s) {
      if (rec.set) rec.stop();
      pending = null;
      return;
    }
    if (rec.set === s) return;
    rec.stop();
    pending = Promise.all(s.layers.map((l) => bank.load(l.file))).then((bufs) => {
      if (wantRec && ENGINE_SETS[wantRec.set] === s && rec.set !== s) rec.use(s, bufs);
    });
  }

  /** Plays one of the recorded hits `names` (one by chance). False when none has come: the caller's own plays. */
  function hit(names, opts = {}) {
    if (!bank) return false;
    return bank.play(names.map((n) => FX_FILES[n] && FX_FILES[n].file).filter(Boolean), sfx, opts);
  }

  /** A recorded loop, silent, started when its file has come: { g (its level), src (once it plays), ready }. */
  function loopVoice(name) {
    const v = { g: ctx.createGain(), src: null, ready: false };
    v.g.gain.value = 0;
    v.g.connect(sfx);
    const f = FX_FILES[name];
    if (f && bank) {
      const p = bank.load(f.file).then((buf) => {
        if (!buf || !ctx) return;
        v.src = ctx.createBufferSource();
        v.src.buffer = buf;
        v.src.loop = true;
        if (f.loop) {
          v.src.loopStart = f.loop[0];
          v.src.loopEnd = f.loop[1];
        }
        v.src.connect(v.g);
        v.src.start();
        v.ready = true;
      });
      fxLoads.push(p);
    }
    return v;
  }
  /** Sets a recorded loop's level and speed; false while it has not come (the sound made in code plays). */
  function loopSet(name, gain, rate = 1, t = ctx.currentTime, ease = 0.1) {
    const v = loops[name];
    if (!v || !v.ready) return false;
    v.g.gain.setTargetAtTime(gain, t, ease);
    v.src.playbackRate.setTargetAtTime(rate, t, 0.1);
    return true;
  }

  function noiseBuffer() {
    const len = ctx.sampleRate * 2;
    const b = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      // A little brown in the white, softer on a phone's speaker.
      const w = Math.random() * 2 - 1;
      last = (last + 0.04 * w) / 1.04;
      d[i] = w * 0.6 + last * 3;
    }
    return b;
  }

  function loopNoise(filterType, freq, q = 1) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(f).connect(g).connect(sfx);
    src.start();
    return { src, f, g };
  }

  function start() {
    if (ctx || muted) return;
    const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
    if (!AC && !context) return;
    ctx = context || new AC();
    master = ctx.createGain();
    // A limiter last: a crash, the horn and the till at once never clip a phone's speaker.
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -10;
    limit.knee.value = 6;
    limit.ratio.value = 12;
    limit.attack.value = 0.003;
    limit.release.value = 0.25;
    master.connect(limit).connect(ctx.destination);
    sfx = ctx.createGain();
    sfx.connect(master);
    music = ctx.createGain();
    music.connect(master);
    noise = noiseBuffer();
    apply();
    bank = createBank(ctx, fetcher ? { base, fetcher } : { base });
    rec = createEngineVoice(ctx, sfx);
    for (const name of ['wind', 'road', 'gravel', 'squeal', 'skid', 'scrape']) loops[name] = loopVoice(name);
    // (The hits are small: fetched now, so the first crash is already a recorded one.)
    for (const f of Object.values(FX_FILES)) if (!f.loop) fxLoads.push(bank.load(f.file));
    // The engine: a saw and a square an octave down, through a low-pass that opens with the pull.
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o2.type = 'square';
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 2;
    const g = ctx.createGain();
    g.gain.value = 0;
    const g2 = ctx.createGain();
    g2.gain.value = 0.5;
    o1.connect(f);
    o2.connect(g2).connect(f);
    // (A beat on the engine's loudness for a boat: an outboard's burble, a propeller's blades. Still for a car.)
    const trem = ctx.createGain();
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 20;
    const depth = ctx.createGain();
    depth.gain.value = 0;
    lfo.connect(depth).connect(trem.gain);
    lfo.start();
    f.connect(g).connect(trem).connect(sfx);
    o1.start();
    o2.start();
    eng = { o1, o2, f, g, lfo, depth };
    wash = loopNoise('bandpass', 600, 0.5);
    roar = loopNoise('bandpass', 380, 0.9);
    roar.d = ctx.createGain();
    roar.d.gain.value = 0;
    lfo.connect(roar.d).connect(roar.g.gain);
    setKind(kind);
    tyre = loopNoise('bandpass', 1600, 4);
    rumble = loopNoise('lowpass', 260, 0.7);
    hum = loopNoise('lowpass', 220, 0.5);
    // The wind and the road, rising with the speed: what a bicycle is heard by, and what fills a long straight.
    wind = loopNoise('bandpass', 700, 0.6);
    // The drift (Robin, 2026-11-23: "Add drifting sound"): the tyres sing as well as hiss. Two notes a fifth
    // apart that never hold still, through a narrow band, under the hiss that was there before.
    {
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1500;
      f.Q.value = 5;
      const g = ctx.createGain();
      g.gain.value = 0;
      const os = [1, 1.498].map((ratio, i) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = 900 * ratio;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 5.5 + i * 2.3;
        const depth = ctx.createGain();
        depth.gain.value = 22;
        lfo.connect(depth).connect(o.frequency);
        lfo.start();
        o.connect(f);
        o.start();
        return { o, ratio };
      });
      f.connect(g).connect(sfx);
      squeal = { os, f, g };
    }
    // The grind (Robin, 2026-11-23: "Add a grind sound for the rails"): steel on steel, a bright hiss with a ring.
    {
      const n = loopNoise('bandpass', 3200, 2.5);
      const g = ctx.createGain();
      g.gain.value = 0;
      const os = [2140, 3210, 4730].map((freq) => {
        const o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.value = freq;
        o.connect(g);
        o.start();
        return o;
      });
      g.connect(sfx);
      scrape = { n, g, os };
    }
    // A turbo's whistle: a thin band of noise, higher the more it blows.
    whistle = loopNoise('bandpass', 3000, 9);
    songs = createSongs(ctx, music, noise);
    if (wantSong) songs.play(wantSong);
    loadSet();
    if (context) return;
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.visibilityState === 'hidden') ctx.suspend();
      else ctx.resume();
    });
  }

  function apply() {
    if (!ctx) return;
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(vol.master, t, 0.05);
    sfx.gain.setTargetAtTime(vol.sfx, t, 0.05);
    music.gain.setTargetAtTime(vol.music * 0.5, t, 0.05);
  }

  function setKind(k) {
    kind = ENGINES[k] ? k : 'small';
    if (!eng) return;
    eng.o1.type = ENGINES[kind].wave;
    eng.o2.type = kind === 'electric' ? 'triangle' : 'square';
  }

  /** One short tone: [freq, seconds, wave, gain, delay]. */
  function tone([freq, dur, wave, gain, delay = 0], to = sfx) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = wave;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(to);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** A paddle in the water: a short soft burst of noise, `k` how hard (0..1). */
  function splash(t, k) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1400, t);
    f.frequency.exponentialRampToValueAtTime(500, t + 0.3);
    f.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05 + 0.07 * k, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    src.connect(f).connect(g).connect(sfx);
    src.start(t, Math.random() * 1.5, 0.45);
  }

  /** A gull: two or three cries that fall, far off. */
  function gull(t) {
    const n = 2 + Math.floor(Math.random() * 2);
    const base = 1500 + Math.random() * 500;
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      const g = ctx.createGain();
      const s = t + i * 0.34;
      o.frequency.setValueAtTime(base * 1.25, s);
      o.frequency.exponentialRampToValueAtTime(base * 0.72, s + 0.26);
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(0.02, s + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.3);
      o.connect(g).connect(sfx);
      o.start(s);
      o.stop(s + 0.34);
    }
  }

  /** A frog: a few short low croaks; `k` how loud (the night's are louder). */
  function croak(t, k = 1) {
    const n = 2 + Math.floor(Math.random() * 3);
    const base = 170 + Math.random() * 110;
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator();
      o.type = 'square';
      const g = ctx.createGain();
      const s = t + i * 0.17;
      o.frequency.setValueAtTime(base, s);
      o.frequency.linearRampToValueAtTime(base * 1.18, s + 0.09);
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(0.016 * k, s + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.11);
      o.connect(g).connect(sfx);
      o.start(s);
      o.stop(s + 0.14);
    }
  }

  function chirp(t) {
    // A small bird: two or three quick rising whistles.
    const n = 2 + Math.floor(Math.random() * 3);
    const base = 2600 + Math.random() * 1800;
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      const g = ctx.createGain();
      const s = t + i * 0.12;
      o.frequency.setValueAtTime(base, s);
      o.frequency.exponentialRampToValueAtTime(base * 1.35, s + 0.07);
      g.gain.setValueAtTime(0, s);
      g.gain.linearRampToValueAtTime(0.025, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.09);
      o.connect(g).connect(sfx);
      o.start(s);
      o.stop(s + 0.12);
    }
  }

  /**
   * A crash, `strength` 0..1: a recorded one when it has come (a knock, a hit or a wreck by how hard, never the same
   * twice: one of three by chance, a little faster or slower each time), with a low thump under it; else made in code.
   */
  function crashNow(strength = 0.5) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const s = Math.min(1, Math.max(0.15, strength));
    const names = s < 0.3 ? ['crashS1', 'crashS2', 'crashS3'] : s < 0.62 ? ['crashM1', 'crashM2', 'crashM3'] : ['crashL1', 'crashL2'];
    if (t - lastHit < 0.12) return;
    if (hit(names, { gain: 0.3 + 0.6 * s, spread: 0.09 })) {
      lastHit = t;
      tone([55 + 25 * Math.random(), 0.22, 'sine', 0.3 * s]);
      if (s > 0.78) hit(['glass'], { gain: 0.45 * s, spread: 0.1, when: t + 0.07 });
      return;
    }
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500 + 1500 * s;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5 * s, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18 + 0.25 * s);
    src.connect(f).connect(g).connect(sfx);
    src.start(t, Math.random());
    src.stop(t + 0.6);
    tone([60 + 30 * Math.random(), 0.25, 'sine', 0.45 * s]);
  }

  /** A turbo letting its pressure go when the gas is let up: a short hiss that falls, `k` how much it had (0..1). */
  function blowOff(t, k) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(3400, t);
    f.frequency.exponentialRampToValueAtTime(900, t + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.11 * k, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    src.connect(f).connect(g).connect(sfx);
    src.start(t, Math.random());
    src.stop(t + 0.36);
  }

  return {
    /** The first tap: the browser lets sound start. */
    unlock() {
      start();
      if (ctx && !context && ctx.state === 'suspended') ctx.resume();
    },
    get ready() {
      return !!ctx;
    },
    setVolumes(v) {
      vol = { ...vol, ...v };
      apply();
    },
    /**
     * A gear changed by hand (`up` true for a shift up): a clunk of the gearbox, and the engine's dip (up) or blip
     * (down) on the next frames of `drive`. Nothing for an electric car or a boat, which have no gearbox to hear.
     */
    shift(up) {
      if (!ctx) return;
      shiftAt = ctx.currentTime;
      shiftUp = !!up;
      const E = ENGINES[kind];
      if (!E || E.water || kind === 'electric' || kind === 'none') return;
      if (hit(['shift1', 'shift2'], { gain: 0.42, spread: 0.07 })) return;
      // The gearbox: a short dull knock and a click over it.
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = up ? 700 : 900;
      f.Q.value = 1.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.32, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      src.connect(f).connect(g).connect(sfx);
      src.start(t, Math.random());
      src.stop(t + 0.1);
      tone([up ? 190 : 230, 0.05, 'square', 0.05]);
    },
    /** The engine's revs at the last `drive`, 0..1 (for the tests). */
    get rpm() {
      return lastRpm;
    },
    /** The engine's kind: small | sporty | big | electric | moped | none, or a boat's: outboard | jet | fan | paddle. */
    setEngine(k, v = null, recorded = null) {
      setKind(k);
      // (`v` may also say the horn ('small' | 'big' | 'van' | 'toot'), how readily the exhaust pops when the gas is
      // let up (`pops` 0..1) and whether the engine has a turbo.)
      voice = { pitch: 1, bright: 1, horn: null, pops: 0, turbo: false, ...(v || {}) };
      wantRec = recorded && ENGINE_SETS[recorded.set] ? { tune: 1, loud: 1, ...recorded } : null;
      loadSet();
    },
    /** Resolves when the car's recorded engine and the recorded effects have come (or cannot be had): for the tools and the tests. */
    loaded() {
      return Promise.all([pending, ...fxLoads]).then(() => {});
    },
    /** The recorded engine playing now (its set), or null while the engine made in code plays. */
    get recorded() {
      return rec ? rec.set : null;
    },
    /**
     * Each frame while driving: the speed (m/s), the car's top speed, the pull (0..1: the cruise asking for more),
     * the slide (the car's drift), off the road, and whether the game runs (a pause hushes the car).
     */
    drive({ speed, top, pull, drift, offRoad, running, grind = 0, gearTop = null, gas = false }) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const E = ENGINES[kind];
      const v = Math.abs(speed);
      const frac = Math.min(1, v / Math.max(1, top));
      let rpm;
      if (kind === 'electric') rpm = frac;
      // (A boat has no gears: the note follows the throttle, a little ahead of the speed.)
      else if (E.water) rpm = v < 0.3 && pull < 0.05 ? 0.06 : Math.min(1, 0.12 + 0.6 * frac + 0.28 * pull);
      else if (gearTop) {
        // The gear he chose on a keyboard (`gearTop`: how fast it goes, m/s): the revs climb through it to the top
        // of the gear, where the engine bounces on its limiter until he shifts up; a shift up drops them, a shift
        // down raises them.
        const inGear = Math.min(1, v / Math.max(1, gearTop));
        rpm = v < 0.5 ? 0.08 : 0.16 + 0.82 * inGear;
        if (inGear > 0.96 && gas && running) rpm -= 0.035 * (Math.sin(t * 52) > 0 ? 1 : 0);
      } else {
        // Five gears: the pitch climbs through each and drops at the change.
        const g = Math.min(4.999, frac * 5);
        const inGear = g - Math.floor(g);
        rpm = Math.floor(g) === 0 ? 0.12 + inGear * 0.88 : 0.38 + inGear * 0.62;
        if (v < 0.5) rpm = 0.08;
      }
      // A less monotonous drive (Robin, 2026-11-20: "less monotonous driving sound"): the engine never holds one
      // note (two slow wavers, a few Hz wide), it falls back and goes quiet when the gas is let up, and comes on
      // with a little surge when it is pressed again; the wind and the road grow with the speed.
      // (On the keys the gas is W held, whatever the speed: at the gear's top he is still on it.)
      const onGas = gearTop ? gas : pull >= 0.05;
      liftedFor = !onGas && v > 2 ? liftedFor + 1 / 60 : 0;
      let coast = Math.min(1, liftedFor / 0.6);
      // Just after a shift: the clutch in, the revs fall away and the engine goes quiet a moment; a shift down
      // blips the throttle first, so the revs jump up to the lower gear.
      const since = t - shiftAt;
      if (since >= 0 && since < 0.32 && !E.water && kind !== 'electric') {
        if (shiftUp) {
          coast = Math.max(coast, since < 0.16 ? 1 : 1 - (since - 0.16) / 0.16);
          rpm *= since < 0.16 ? 0.82 : 1;
        } else if (since < 0.14) rpm = Math.min(1, rpm + 0.22 * (1 - since / 0.14));
      }
      lastRpm = rpm;
      // (A jet ski skips over the water: its note jumps as it leaves and lands.)
      const waver = 1 + 0.012 * Math.sin(t * 5.3) + 0.009 * Math.sin(t * 2.1 + 1.3) + 0.006 * Math.sin(t * 11.7) + (E.skip ? 0.07 * frac * Math.sin(t * 7.1) * Math.sin(t * 1.9) : 0);
      const f = (E.lo + (E.hi - E.lo) * rpm) * voice.pitch * waver * (1 - 0.06 * coast);
      eng.o1.frequency.setTargetAtTime(f, t, 0.05);
      eng.o2.frequency.setTargetAtTime(f / 2, t, 0.05);
      eng.f.frequency.setTargetAtTime((300 + 2200 * rpm * (0.5 + pull * 0.5)) * E.bright * voice.bright * (1 - 0.35 * coast), t, 0.08);
      const loud = running ? E.gain * (0.45 + 0.35 * rpm + 0.3 * (gearTop && gas ? Math.max(pull, 0.6) : pull)) * (1 - 0.3 * coast) : 0;
      // The car's recorded engine, when its loops are here: the engine made in code goes silent under it.
      const real = !!(rec && rec.set) && kind !== 'none';
      eng.g.gain.setTargetAtTime(real ? 0 : loud, t, 0.1);
      if (rec && rec.set) {
        const push = gearTop && gas ? Math.max(pull, 0.6) : pull;
        rec.update({
          rpm: revsOf(rec.set, rpm) * waver * (1 - 0.04 * coast) * wantRec.tune,
          load: onGas ? 0.3 + 0.7 * push : 0.25 * (1 - coast),
          loud: real && running ? REC_LEVEL * wantRec.loud * (0.5 + 0.25 * rpm + 0.25 * push) * (1 - 0.25 * coast) : 0,
          open: (0.7 + 0.3 * push) * (1 - 0.5 * coast),
        });
      }
      // A boat's own: the beat on its engine, the propeller's roar, the hull through the water, a paddle's strokes.
      const pace = E.rate ? E.rate[0] + (E.rate[1] - E.rate[0]) * rpm : 20;
      const air = running && E.roar && !real ? E.roar * (0.25 + 0.75 * rpm) : 0;
      eng.lfo.frequency.setTargetAtTime(pace, t, 0.1);
      eng.depth.gain.setTargetAtTime(E.burble || 0, t, 0.1);
      // The gas let up at high revs: an exhaust that pops (a sporty engine now and then, a sport or race exhaust
      // nearly always, sometimes twice), and a turbo letting its pressure go.
      const combustion = !E.water && kind !== 'electric' && kind !== 'none';
      const target = combustion && voice.turbo && onGas && running ? rpm * (0.4 + 0.6 * pull) : 0;
      boost += (target - boost) * (target > boost ? 0.035 : 0.25);
      if (wasOnGas && !onGas && running && combustion) {
        if (voice.turbo && boost > 0.3) blowOff(t, Math.min(1, boost * 1.4));
        if (voice.pops > 0 && rpm > 0.55 && Math.random() < voice.pops) {
          hit(['backfire'], { gain: 0.25 + 0.3 * voice.pops, spread: 0.15, when: t + 0.09 });
          if (voice.pops > 0.5 && Math.random() < 0.5) hit(['backfire'], { gain: 0.2 + 0.2 * voice.pops, rate: 1.15, spread: 0.15, when: t + 0.24 });
        }
      }
      wasOnGas = onGas;
      whistle.g.gain.setTargetAtTime(running && voice.turbo ? 0.03 * boost * boost : 0, t, 0.08);
      whistle.f.frequency.setTargetAtTime(2600 + 4200 * boost, t, 0.1);
      roar.g.gain.setTargetAtTime(air, t, 0.12);
      roar.d.gain.setTargetAtTime(air * 0.5, t, 0.12);
      roar.f.frequency.setTargetAtTime(260 + 420 * rpm, t, 0.12);
      wash.g.gain.setTargetAtTime(running && E.water ? Math.min(0.15, 0.012 + v * 0.011) : 0, t, 0.15);
      wash.f.frequency.setTargetAtTime(420 + v * 40, t, 0.2);
      if (E.strokes && running && v > 0.4 && t > strokeAt) {
        splash(t, Math.min(1, v / 3));
        strokeAt = t + 0.95 / (0.6 + v / 4);
      }
      // The wind: recorded when it has come (it grows with the square of the speed, as wind does), else made in code.
      const blown = loopSet('wind', running ? Math.min(0.32, (v / 34) * (v / 34) * 0.26) : 0, 0.85 + Math.min(0.4, v / 110), t, 0.25);
      wind.g.gain.setTargetAtTime(running && !blown ? Math.min(0.11, v * 0.0042) : 0, t, 0.2);
      wind.f.frequency.setTargetAtTime(500 + v * 28, t, 0.2);
      // The tyres in a slide, the rumble off the road, the town's hum.
      const slide = running && v > 4 && !E.water ? Math.min(1, Math.max(0, (Math.abs(drift) - 0.05) * 5)) : 0;
      // (Recorded: a squeal that turns into a howl the further round the car is; on gravel only a little of it.
      // And the road under the tyres, which a bicycle or a board has little of and a boat none.)
      const hard = Math.max(0, Math.min(1, (slide - 0.55) / 0.45));
      const grip = offRoad ? 0.15 : 1;
      const sq = loopSet('squeal', slide * (1 - 0.55 * hard) * 0.34 * grip, 0.9 + v / 130 + 0.08 * slide, t, slide > 0 ? 0.05 : 0.12);
      loopSet('skid', hard * 0.36 * grip, 0.92 + v / 160, t, 0.08);
      loopSet('road', running && !E.water && !offRoad ? Math.min(0.2, (v / 26) * 0.17) * (kind === 'none' ? 0.35 : 1) : 0, 0.75 + v / 50, t, 0.2);
      tyre.g.gain.setTargetAtTime(sq ? 0 : slide * 0.15, t, 0.06);
      tyre.f.frequency.setTargetAtTime(1300 + v * 25, t, 0.1);
      // The tyres' note: higher the faster and the further round the car is, wavering.
      const note = 760 + v * 9 + slide * 160 + 30 * Math.sin(t * 3.1);
      for (const s of squeal.os) s.o.frequency.setTargetAtTime(note * s.ratio, t, 0.08);
      squeal.f.frequency.setTargetAtTime(note * 1.6, t, 0.08);
      squeal.g.gain.setTargetAtTime(sq ? 0 : slide * slide * 0.05, t, slide > 0 ? 0.05 : 0.12);
      // A board on a rail: louder and brighter the faster it slides.
      const gr = running && grind > 0 ? Math.min(1, grind / 8) : 0;
      const railed = loopSet('scrape', gr ? 0.2 + 0.25 * gr : 0, 0.85 + 0.4 * gr, t, 0.03);
      scrape.n.g.gain.setTargetAtTime(gr && !railed ? 0.1 + 0.12 * gr : 0, t, 0.03);
      scrape.n.f.frequency.setTargetAtTime(2600 + 1800 * gr, t, 0.05);
      scrape.g.gain.setTargetAtTime(gr && !railed ? 0.006 + 0.008 * gr : 0, t, 0.03);
      const rough = running && offRoad && !E.water;
      const stones = loopSet('gravel', rough ? Math.min(0.42, v * 0.03 + slide * 0.12) : 0, 0.8 + v / 45, t, 0.1);
      rumble.g.gain.setTargetAtTime(rough ? Math.min(0.25, v * 0.02) * (stones ? 0.35 : 1) : 0, t, 0.1);
      hum.g.gain.setTargetAtTime(E.water ? 0.012 : running ? 0.05 : 0.02, t, 0.5);
      // Birds now and then by day.
      // (By the sea the gulls cry instead; in the marsh the frogs croak, by day and louder by night.)
      if (running && t > birdsAt && (day || place === 'marsh')) {
        if (place === 'marsh') croak(t, day ? 0.6 : 1);
        else if (place === 'sea') gull(t);
        else chirp(t);
        birdsAt = t + (place === 'marsh' ? 1.2 + Math.random() * 3 : 2.5 + Math.random() * 6);
      }
    },
    /** Where he is: null (a town inland), 'sea' (gulls for birds) or 'marsh' (frogs). */
    setPlace(p) {
      place = p || null;
    },
    /** Day or night (no birds at night). */
    setDay(isDay) {
      day = isDay;
    },
    /** A bump, by how hard (0..1). */
    crash(strength = 0.5) {
      crashNow(strength);
    },
    /** The wheels come down after a jump: a recorded thud when it has come, else the bump's own. */
    land(strength = 0.3) {
      if (!ctx) return;
      if (!hit(['landing'], { gain: Math.min(0.9, 0.35 + strength), spread: 0.1 })) crashNow(strength);
    },
    /** A car going by the other way: a whoosh, `k` how fast the two pass (0..1). Not more than one every two seconds. */
    passby(k = 0.5) {
      if (!ctx || ctx.currentTime - lastPass < 2) return;
      if (hit(['passby'], { gain: 0.25 + 0.4 * k, rate: 0.95 + 0.5 * k, spread: 0.06 })) lastPass = ctx.currentTime;
    },
    /** The engine is started (he gets into a car): the starter, for an engine that burns fuel on land. */
    ignition() {
      if (!ctx) return;
      const E = ENGINES[kind];
      if (E.water || kind === 'electric' || kind === 'none') return;
      hit(['start'], { gain: 0.5, rate: kind === 'big' ? 0.92 : kind === 'small' || kind === 'moped' ? 1.12 : 1, spread: 0.03 });
    },
    /** A light thing of the street knocked away: a box, a barrel, a sack, a pot, a crate, a bin, a cone. */
    knock(kind) {
      if (!ctx) return;
      const K = KNOCKS[kind] || KNOCKS.bin;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = K.type;
      f.frequency.value = K.freq * (0.9 + Math.random() * 0.2);
      f.Q.value = K.q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(K.gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + K.dur);
      src.connect(f).connect(g).connect(sfx);
      src.start(t, Math.random());
      src.stop(t + K.dur + 0.05);
      if (K.tone) tone([K.tone * (0.92 + Math.random() * 0.16), K.dur * 1.2, 'triangle', K.gain * 0.5]);
      // A pot breaks: a few bright clicks after.
      if (kind === 'pot') for (let i = 0; i < 4; i++) tone([2800 + Math.random() * 2600, 0.03, 'square', 0.035, 0.03 + i * 0.035 + Math.random() * 0.02]);
    },
    horn() {
      if (!ctx) return;
      const own = { small: 'hornSmall', big: 'hornBig', van: 'hornVan', toot: 'hornToot' }[voice.horn];
      if (own && hit([own], { gain: 0.6 })) return;
      const t = ctx.currentTime;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 2200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.02);
      g.gain.setValueAtTime(0.16, t + 0.38);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      f.connect(g).connect(sfx);
      for (const freq of [415, 523]) {
        const o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.value = freq;
        o.connect(f);
        o.start(t);
        o.stop(t + 0.55);
      }
    },
    /** A little sound for the screens: tap, tick, door, cash, buy, level, jobDone, error, checkpoint, countdown, go, pickup. */
    ui(name) {
      if (!ctx || !UI_NOTES[name]) return;
      for (const n of UI_NOTES[name]) tone(n);
    },
    /** The start screen's quiet tune (four soft chords, round and round), or silence. */
    music(on) {
      if (!ctx) return;
      if (!on) {
        if (tune) clearInterval(tune);
        tune = null;
        return;
      }
      if (tune) return;
      wantSong = null;
      if (songs) songs.play(null);
      const chords = [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294]];
      let i = 0;
      const play = () => {
        for (const f of chords[i % 4]) tone([f, 2.2, 'sine', 0.05], music);
        tone([chords[i % 4][0] / 2, 2.2, 'triangle', 0.05], music);
        i++;
      };
      play();
      tune = setInterval(play, 2000);
    },
    /** The music while driving: one of `SONGS` (audio/songs.js), or null for none. */
    song(id) {
      wantSong = id && SONGS[id] ? id : null;
      if (songs) songs.play(wantSong);
    },
    get songPlaying() {
      return songs ? songs.playing : null;
    },
    /** For an offline check: the song's notes written up to `seconds` of the context's time. */
    scheduleSong(seconds) {
      if (songs) songs.schedule(seconds);
    },
  };
}
