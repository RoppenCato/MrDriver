// The sound (step 14 of the plan), made in the browser (Web Audio) until Gordon, SD's files land: the engine by the
// car's class (a small petrol, a sporty one, a big one, an electric whine), pitched with the speed through five gears
// and opened up with the pull; the tyres squealing in a slide and rumbling off the road; the bumps by how hard; the
// horn; the shop's and the jobs' little sounds (a tap, the till, a fanfare); the town's hum and birds by day; a quiet
// tune on the start screen. Volumes from the settings: all, music, the car and the town. Nothing plays before the
// first tap (the browsers' rule), and nothing at all with `?mute=1`.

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
};

export function createSound({ volume = { master: 0.8, music: 0.6, sfx: 0.9 }, muted = false } = {}) {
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
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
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
    f.connect(g).connect(sfx);
    o1.start();
    o2.start();
    eng = { o1, o2, f, g };
    setKind(kind);
    tyre = loopNoise('bandpass', 1600, 4);
    rumble = loopNoise('lowpass', 260, 0.7);
    hum = loopNoise('lowpass', 220, 0.5);
    // The wind and the road, rising with the speed: what a bicycle is heard by, and what fills a long straight.
    wind = loopNoise('bandpass', 700, 0.6);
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

  return {
    /** The first tap: the browser lets sound start. */
    unlock() {
      start();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    get ready() {
      return !!ctx;
    },
    setVolumes(v) {
      vol = { ...vol, ...v };
      apply();
    },
    /** The car's engine kind: small | sporty | big | electric. */
    setEngine(k, v = null) {
      setKind(k);
      voice = { pitch: 1, bright: 1, ...(v || {}) };
    },
    /**
     * Each frame while driving: the speed (m/s), the car's top speed, the pull (0..1: the cruise asking for more),
     * the slide (the car's drift), off the road, and whether the game runs (a pause hushes the car).
     */
    drive({ speed, top, pull, drift, offRoad, running }) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const E = ENGINES[kind];
      const v = Math.abs(speed);
      const frac = Math.min(1, v / Math.max(1, top));
      let rpm;
      if (kind === 'electric') rpm = frac;
      else {
        // Five gears: the pitch climbs through each and drops at the change.
        const g = Math.min(4.999, frac * 5);
        const inGear = g - Math.floor(g);
        rpm = Math.floor(g) === 0 ? 0.12 + inGear * 0.88 : 0.38 + inGear * 0.62;
        if (v < 0.5) rpm = 0.08;
      }
      // A less monotonous drive (Robin, 2026-11-20: "less monotonous driving sound"): the engine never holds one
      // note (two slow wavers, a few Hz wide), it falls back and goes quiet when the gas is let up, and comes on
      // with a little surge when it is pressed again; the wind and the road grow with the speed.
      liftedFor = pull < 0.05 && v > 2 ? liftedFor + 1 / 60 : 0;
      const coast = Math.min(1, liftedFor / 0.6);
      const waver = 1 + 0.012 * Math.sin(t * 5.3) + 0.009 * Math.sin(t * 2.1 + 1.3) + 0.006 * Math.sin(t * 11.7);
      const f = (E.lo + (E.hi - E.lo) * rpm) * voice.pitch * waver * (1 - 0.06 * coast);
      eng.o1.frequency.setTargetAtTime(f, t, 0.05);
      eng.o2.frequency.setTargetAtTime(f / 2, t, 0.05);
      eng.f.frequency.setTargetAtTime((300 + 2200 * rpm * (0.5 + pull * 0.5)) * E.bright * voice.bright * (1 - 0.35 * coast), t, 0.08);
      const loud = running ? E.gain * (0.45 + 0.35 * rpm + 0.3 * pull) * (1 - 0.3 * coast) : 0;
      eng.g.gain.setTargetAtTime(loud, t, 0.1);
      wind.g.gain.setTargetAtTime(running ? Math.min(0.11, v * 0.0042) : 0, t, 0.2);
      wind.f.frequency.setTargetAtTime(500 + v * 28, t, 0.2);
      // The tyres in a slide, the rumble off the road, the town's hum.
      const squeal = running && v > 6 ? Math.min(1, Math.max(0, (Math.abs(drift) - 0.06) * 5)) : 0;
      tyre.g.gain.setTargetAtTime(squeal * 0.12, t, 0.06);
      tyre.f.frequency.setTargetAtTime(1300 + v * 25, t, 0.1);
      rumble.g.gain.setTargetAtTime(running && offRoad ? Math.min(0.25, v * 0.02) : 0, t, 0.1);
      hum.g.gain.setTargetAtTime(running ? 0.05 : 0.02, t, 0.5);
      // Birds now and then by day.
      if (running && day && t > birdsAt) {
        chirp(t);
        birdsAt = t + 2.5 + Math.random() * 6;
      }
    },
    /** Day or night (no birds at night). */
    setDay(isDay) {
      day = isDay;
    },
    /** A bump, by how hard (0..1). */
    crash(strength = 0.5) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const s = Math.min(1, Math.max(0.15, strength));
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
    },
    horn() {
      if (!ctx) return;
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
  };
}
