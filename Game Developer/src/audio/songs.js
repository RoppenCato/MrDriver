// The music while driving (Robin, 2026-11-23: "Add some ambient background music", with a piece of his own as the
// start: a slow pad on Gm(add9), Ebmaj7, Bbmaj7, F(add9), a far piano with echo, a warm low sine, a breath of
// noise; "make it more happy, casual and more fitting of a car game"). Made in the browser as the other sounds are,
// until Gordon, SD has made the real ones. Three pieces to pick from (the studios' rule: any song comes in three):
//  - Solsken: his four chords turned to their bright side (Bbmaj7, F(add9), Gm7, Ebmaj7), quicker, with a light beat.
//  - Kvällstur: his chords in his order and his melody's notes, a little quicker than his, with a lazy beat.
//  - Landsväg: a brighter key and a rolling bass, for the open road.
// Which is the default (Solsken) and every note of the three are mine (Arthur, GD).

const N = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
/** 'bb3' → the MIDI number. */
export function midi(name) {
  const m = /^([a-g])([b#]?)(\d)$/.exec(name);
  return 12 * (Number(m[3]) + 1) + N[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0);
}
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const notes = (s) => s.split(' ').map(midi);

// A bar is 16 steps. `melody`: per bar, [step, note, steps long]. `kick`, `snare`, `hat`, `bass`: per bar, 16
// marks ('x' plays; for the bass a digit says which note of the chord's root: 0 the root, 1 an octave up, 2 the fifth).
export const SONGS = {
  solsken: {
    name: 'Solsken',
    bpm: 96,
    swing: 0.12,
    chords: ['bb3 d4 f4 a4', 'f3 a3 c4 g4', 'g3 bb3 d4 f4', 'eb3 g3 bb3 d4'].map(notes),
    roots: notes('bb1 f2 g2 eb2'),
    kick: 'x.......x.x.....',
    snare: '....x.......x...',
    hat: '..x...x...x...x.',
    bass: '0.....0.1...2.0.',
    melody: [
      [[0, 'd5', 3], [4, 'f5', 2], [6, 'd5', 2], [10, 'c5', 2], [12, 'bb4', 4]],
      [[0, 'c5', 3], [4, 'a4', 2], [8, 'c5', 2], [10, 'f5', 4]],
      [[0, 'd5', 3], [4, 'bb4', 2], [6, 'd5', 2], [10, 'g5', 2], [12, 'f5', 4]],
      [[0, 'eb5', 2], [2, 'd5', 2], [4, 'bb4', 4], [10, 'g4', 2], [12, 'bb4', 4]],
      [[0, 'f5', 3], [4, 'd5', 2], [6, 'f5', 2], [10, 'a5', 2], [12, 'f5', 4]],
      [[0, 'g5', 3], [4, 'f5', 2], [8, 'c5', 2], [10, 'a4', 4]],
      [[0, 'bb4', 2], [2, 'd5', 2], [4, 'g5', 4], [10, 'f5', 2], [12, 'd5', 4]],
      [[0, 'bb4', 3], [4, 'g4', 2], [8, 'bb4', 6]],
    ],
  },
  kvall: {
    name: 'Kvällstur',
    bpm: 82,
    swing: 0.18,
    chords: ['g3 bb3 d4 a4', 'eb3 g3 bb3 d4', 'bb2 d3 f3 a3', 'f3 a3 c4 g4'].map(notes),
    roots: notes('g2 eb2 bb1 f2'),
    kick: 'x.........x.....',
    snare: '........x.......',
    hat: '....x.......x.x.',
    bass: '0.........0...2.',
    // His melody's notes (d5 a4 bb4 | g4 bb4 d5 | f5 d5 a4 | c5 g4 a4), each line answered a step higher.
    melody: [
      [[0, 'd5', 4], [6, 'a4', 2], [8, 'bb4', 8]],
      [[0, 'g4', 4], [6, 'bb4', 2], [8, 'd5', 8]],
      [[0, 'f5', 4], [6, 'd5', 2], [8, 'a4', 8]],
      [[0, 'c5', 4], [6, 'g4', 2], [8, 'a4', 6], [14, 'c5', 2]],
      [[0, 'd5', 2], [2, 'f5', 2], [6, 'a5', 2], [8, 'g5', 8]],
      [[0, 'bb4', 4], [6, 'd5', 2], [8, 'g5', 8]],
      [[0, 'f5', 4], [6, 'a5', 2], [8, 'f5', 4], [12, 'd5', 4]],
      [[0, 'c5', 4], [6, 'a4', 2], [8, 'c5', 8]],
    ],
  },
  landsvag: {
    name: 'Landsväg',
    bpm: 112,
    swing: 0,
    chords: ['d3 f#3 a3 e4', 'g3 b3 d4 a4', 'b2 d3 f#3 a3', 'a2 c#3 e3 b3'].map(notes),
    roots: notes('d2 g2 b1 a1'),
    kick: 'x...x...x...x...',
    snare: '....x.......x..x',
    hat: '..x...x...x...x.',
    bass: '0.0.1.0.0.0.2.1.',
    melody: [
      [[0, 'f#5', 2], [2, 'a5', 2], [4, 'f#5', 2], [8, 'e5', 2], [10, 'd5', 4]],
      [[0, 'b4', 2], [2, 'd5', 2], [4, 'g5', 4], [10, 'a5', 2], [12, 'g5', 4]],
      [[0, 'f#5', 2], [2, 'd5', 2], [4, 'b4', 2], [8, 'd5', 2], [10, 'f#5', 4]],
      [[0, 'e5', 4], [6, 'c#5', 2], [8, 'e5', 2], [10, 'a5', 4]],
      [[0, 'a5', 2], [2, 'f#5', 2], [4, 'd5', 2], [8, 'f#5', 2], [10, 'a5', 4]],
      [[0, 'b5', 2], [2, 'a5', 2], [4, 'g5', 4], [10, 'd5', 2], [12, 'g5', 4]],
      [[0, 'f#5', 4], [6, 'a5', 2], [8, 'b5', 2], [10, 'a5', 4]],
      [[0, 'e5', 2], [2, 'c#5', 2], [4, 'a4', 4], [10, 'c#5', 2], [12, 'e5', 4]],
    ],
  },
};
export const SONG_IDS = Object.keys(SONGS);

/** A hall for the music: a second and a half of fading noise as a convolver's answer. */
function hall(ctx) {
  const len = Math.floor(ctx.sampleRate * 1.6);
  const b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6;
  }
  const c = ctx.createConvolver();
  c.buffer = b;
  return c;
}

/**
 * A player of the songs on an audio context, into `out` (the music's volume). `play(id)` starts one (null stops),
 * `schedule(until)` writes its notes up to that time of the context (the player calls it itself, a quarter of a
 * second ahead; an offline check calls it once for the whole stretch).
 */
export function createSongs(ctx, out, noise) {
  const bus = ctx.createGain();
  bus.gain.value = 0;
  const dry = ctx.createGain();
  dry.gain.value = 0.85;
  const wet = ctx.createGain();
  wet.gain.value = 0.3;
  const rev = hall(ctx);
  // The melody's echo (his piece's: a dotted repeat that fades).
  const echo = ctx.createDelay(1.5);
  const fb = ctx.createGain();
  fb.gain.value = 0.32;
  const echoOut = ctx.createGain();
  echoOut.gain.value = 0.3;
  echo.connect(fb).connect(echo);
  echo.connect(echoOut).connect(bus);
  bus.connect(dry).connect(out);
  bus.connect(rev).connect(wet).connect(out);
  // The pad's own filter, so the chords stay soft and far.
  const padF = ctx.createBiquadFilter();
  padF.type = 'lowpass';
  padF.frequency.value = 1100;
  padF.Q.value = 0.4;
  padF.connect(bus);

  let song = null;
  let step = 0; // the next step to write
  let at = 0; // its time
  let timer = null;

  const env = (g, t, a, peak, hold, rel) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  };
  function osc(type, f, t, dur, peak, to, a = 0.01, detune = 0) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    const g = ctx.createGain();
    env(g, t, a, peak, Math.max(0, dur - a - 0.02), Math.min(1.2, dur * 0.9 + 0.05));
    o.connect(g).connect(to);
    o.start(t);
    o.stop(t + dur * 1.9 + a + 0.3);
  }
  function burst(t, type, freq, q, peak, dur) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(bus);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }
  function kick(t) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(125, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.12);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(dry);
    o.start(t);
    o.stop(t + 0.3);
  }

  function write(s, i, t, len) {
    const bar = Math.floor(i / 16);
    const k = i % 16;
    const c = bar % s.chords.length;
    if (k === 0) {
      // The pad: the whole chord for the bar, two voices a note, soft in and soft out.
      for (const n of s.chords[c]) {
        osc('sawtooth', hz(n), t, len * 16, 0.02, padF, len * 3, -6);
        osc('triangle', hz(n), t, len * 16, 0.03, padF, len * 3, 5);
      }
    }
    if (s.kick[k] === 'x') kick(t);
    if (s.snare[k] === 'x') burst(t, 'bandpass', 1700, 0.9, 0.11, 0.13);
    if (s.hat[k] === 'x') burst(t, 'highpass', 7200, 0.7, 0.035, 0.045);
    const b = s.bass[k];
    if (b !== '.') {
      const n = s.roots[c] + (b === '1' ? 12 : b === '2' ? 7 : 0);
      osc('sine', hz(n), t, len * 2.2, 0.2, dry, 0.012);
      osc('triangle', hz(n + 12), t, len * 1.6, 0.035, bus, 0.012);
    }
    // The melody: every other time round it rests in the second half, so the tune breathes.
    const round = Math.floor(bar / s.melody.length);
    for (const [st, name, l] of s.melody[bar % s.melody.length]) {
      if (st !== k) continue;
      if (round % 4 === 3 && bar % 2 === 1) continue;
      const f = hz(midi(name));
      const g = ctx.createGain();
      g.gain.value = 1;
      g.connect(bus);
      g.connect(echo);
      osc('triangle', f, t, Math.min(0.9, len * l), 0.085, g, 0.008);
      osc('sine', f * 2, t, Math.min(0.5, len * l * 0.6), 0.022, g, 0.008);
    }
  }

  function schedule(until) {
    if (!song) return;
    const s = SONGS[song];
    const len = 60 / s.bpm / 4;
    while (at < until) {
      write(s, step, at + (step % 2 ? len * s.swing : 0), len);
      step++;
      at += len;
    }
  }

  return {
    get playing() {
      return song;
    },
    schedule,
    play(id) {
      const t = ctx.currentTime;
      if (!id || !SONGS[id]) {
        song = null;
        bus.gain.setTargetAtTime(0, t, 0.25);
        if (timer) clearInterval(timer);
        timer = null;
        return;
      }
      if (song === id) return;
      song = id;
      step = 0;
      at = t + 0.15;
      echo.delayTime.value = (60 / SONGS[id].bpm) * 0.75;
      bus.gain.cancelScheduledValues(t);
      bus.gain.setValueAtTime(0, t);
      bus.gain.linearRampToValueAtTime(1, t + 1.2);
      if (timer) clearInterval(timer);
      // (An offline context has no clock of its own: its checker calls `schedule` for the whole stretch.)
      if (typeof ctx.suspend === 'function' && !ctx.startRendering) timer = setInterval(() => schedule(ctx.currentTime + 0.3), 80);
    },
  };
}
