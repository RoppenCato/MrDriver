// The engine as recorded loops (Robin, 2026-12-22: "massive improvements to the engine sounds"): which loops of a
// set are heard at which revs, and how fast each is played.
import { describe, expect, it } from 'vitest';
import { createEngineVoice, layerGains, layerRate, revsOf, RATE_MAX, RATE_MIN } from '../src/audio/engine.js';
import { createBank } from '../src/audio/bank.js';

const power = (g) => g.reduce((t, x) => t + x * x, 0);

describe('the loops of a recorded engine', () => {
  const four = [
    { rpm: 900, load: 'off' },
    { rpm: 3000, load: 'on' },
    { rpm: 3000, load: 'off' },
    { rpm: 6000, load: 'on' },
    { rpm: 6000, load: 'off' },
    { rpm: 900, load: 'on' },
  ];

  it('at a loop\'s own revs only that loop is heard, pulling or coasting by the load', () => {
    expect(layerGains(four, 3000, 1).map((x) => +x.toFixed(3))).toEqual([0, 1, 0, 0, 0, 0]);
    expect(layerGains(four, 3000, 0).map((x) => +x.toFixed(3))).toEqual([0, 0, 1, 0, 0, 0]);
  });

  it('between two loops both are heard and the sound keeps its strength all the way', () => {
    for (const rpm of [900, 1500, 2400, 3000, 4100, 5999, 6000]) {
      for (const load of [0, 0.3, 0.7, 1]) expect(power(layerGains(four, rpm, load)), `${rpm} ${load}`).toBeCloseTo(1, 5);
    }
    const mid = layerGains(four, 4500, 1);
    expect(mid[1]).toBeCloseTo(mid[3], 5);
    expect(mid[1]).toBeGreaterThan(0.6);
  });

  it('under the lowest loop and over the highest, the nearest one carries on alone', () => {
    expect(layerGains(four, 300, 1)[5]).toBe(1);
    expect(layerGains(four, 9000, 1)[3]).toBe(1);
  });

  it('a set with no coasting loops, or one loop only, is simply the engine at every load', () => {
    const on = [{ rpm: 1000, load: 'on' }, { rpm: 4000, load: 'on' }];
    expect(power(layerGains(on, 2500, 0))).toBeCloseTo(1, 5);
    expect(layerGains([{ rpm: 2000 }], 5000, 0.2)).toEqual([1]);
  });

  it('an idle loop that says neither pulling nor coasting serves both, at full strength', () => {
    const set = [{ rpm: 800 }, { rpm: 2200, load: 'off' }, { rpm: 2200, load: 'on' }, { rpm: 3300 }];
    for (const load of [0, 0.4, 1]) expect(layerGains(set, 700, load).map((x) => +x.toFixed(3))).toEqual([1, 0, 0, 0]);
    expect(layerGains(set, 2200, 1).map((x) => +x.toFixed(3))).toEqual([0, 0, 1, 0]);
    expect(layerGains(set, 2200, 0).map((x) => +x.toFixed(3))).toEqual([0, 1, 0, 0]);
    for (const rpm of [800, 1500, 2200, 2800, 3300, 5000]) for (const load of [0, 0.5, 1]) expect(power(layerGains(set, rpm, load)), `${rpm} ${load}`).toBeCloseTo(1, 5);
  });

  it('a loop is sped up to the revs, within what still sounds like an engine', () => {
    expect(layerRate({ rpm: 3000 }, 4500)).toBeCloseTo(1.5, 5);
    expect(layerRate({ rpm: 3000 }, 100)).toBe(RATE_MIN);
    expect(layerRate({ rpm: 1000 }, 9000)).toBe(RATE_MAX);
  });

  it('the game\'s revs of 0.08 are the engine\'s idle and 1 its top', () => {
    const set = { idle: 800, redline: 6800 };
    expect(revsOf(set, 0.08)).toBe(800);
    expect(revsOf(set, 0)).toBe(800);
    expect(revsOf(set, 1)).toBe(6800);
    expect(revsOf(set, 0.54)).toBeCloseTo(3800, 0);
  });
});

/** A sound device that plays nothing and remembers what it was told. */
function fakeContext() {
  const param = (v = 0) => ({ value: v, setTargetAtTime(x) { this.value = x; }, setValueAtTime(x) { this.value = x; } });
  const made = [];
  const node = (kind, extra = {}) => {
    const n = { kind, started: false, stopped: false, connect: (to) => to, start() { this.started = true; }, stop() { this.stopped = true; }, ...extra };
    made.push(n);
    return n;
  };
  return {
    made,
    currentTime: 2,
    createGain: () => node('gain', { gain: param(1) }),
    createBiquadFilter: () => node('filter', { type: 'lowpass', frequency: param(350), Q: param(1) }),
    createBufferSource: () => node('source', { buffer: null, loop: false, playbackRate: param(1) }),
    decodeAudioData: async (bytes) => ({ duration: 1.5, bytes }),
  };
}

describe('the voice', () => {
  const set = { idle: 800, redline: 6000, gain: 0.8, layers: [{ rpm: 1000 }, { rpm: 4000, gain: 0.5 }] };

  it('plays nothing until every loop of the set is here', () => {
    const ctx = fakeContext();
    const v = createEngineVoice(ctx, {});
    expect(v.use(set, [{ duration: 1 }, null])).toBe(false);
    expect(v.set).toBe(null);
    expect(ctx.made.filter((n) => n.kind === 'source').length).toBe(0);
  });

  it('starts every loop, pitches each to the revs and silences the far one', () => {
    const ctx = fakeContext();
    const v = createEngineVoice(ctx, {});
    expect(v.use(set, [{ duration: 1 }, { duration: 2 }])).toBe(true);
    const srcs = ctx.made.filter((n) => n.kind === 'source');
    expect(srcs.every((s) => s.started && s.loop)).toBe(true);
    v.update({ rpm: 4000, load: 1, loud: 0.5 });
    expect(srcs[0].playbackRate.value).toBe(RATE_MAX);
    expect(srcs[1].playbackRate.value).toBe(1);
    const gains = ctx.made.filter((n) => n.kind === 'gain');
    // (the first gain is the voice's own level, then one per loop)
    expect(gains[0].gain.value).toBeCloseTo(0.4, 5);
    expect(gains[1].gain.value).toBeCloseTo(0, 5);
    expect(gains[2].gain.value).toBeCloseTo(0.5, 5);
    v.use(null);
    expect(srcs.every((s) => s.stopped)).toBe(true);
    expect(v.set).toBe(null);
  });
});

describe('the bank of recorded sounds', () => {
  it('fetches a file once, keeps it, and plays one of the variations that are here', async () => {
    const ctx = fakeContext();
    const asked = [];
    const bank = createBank(ctx, { base: 'a/', fetcher: async (u) => (asked.push(u), { ok: !u.includes('missing'), arrayBuffer: async () => u }) });
    expect(bank.play(['hit1.ogg', 'hit2.ogg'], {})).toBe(false); // nothing here yet: the stand-in plays
    await bank.load('hit1.ogg');
    await bank.load('hit2.ogg');
    await bank.load('hit1.ogg');
    expect(asked).toEqual(['a/hit1.ogg', 'a/hit2.ogg']);
    expect(bank.play(['hit1.ogg', 'hit2.ogg'], {}, { rate: 1.2, rng: () => 0.5 })).toBe(true);
    const src = ctx.made.filter((n) => n.kind === 'source').pop();
    expect(src.started).toBe(true);
    expect(src.playbackRate.value).toBeCloseTo(1.2, 5);
  });

  it('a file that cannot be had plays nothing and is not asked for again', async () => {
    const ctx = fakeContext();
    let n = 0;
    const bank = createBank(ctx, { fetcher: async () => (n++, { ok: false }) });
    expect(await bank.load('missing.ogg')).toBe(null);
    expect(bank.get('missing.ogg')).toBe(null);
    expect(bank.play('missing.ogg', {})).toBe(false);
    expect(n).toBe(1);
  });
});

describe('the recorded engines of the game', () => {
  it('every set a car names exists, and every loop of every set is a file in the game', async () => {
    const { ALL_RIDES, CARS, soundOf } = await import('../src/data/cars.js');
    const { ENGINE_SETS } = await import('../src/audio/enginesets.js');
    const { existsSync } = await import('node:fs');
    let named = 0;
    for (const car of new Set([...CARS, ...ALL_RIDES])) {
      const s = soundOf(car);
      if (!s) continue;
      named++;
      expect(ENGINE_SETS[s.set], `${car.id} names ${s.set}`).toBeTruthy();
      expect(s.tune).toBeGreaterThan(0.6);
      expect(s.tune).toBeLessThan(1.6);
    }
    expect(named).toBeGreaterThan(40);
    for (const [name, set] of Object.entries(ENGINE_SETS)) {
      expect(set.redline, name).toBeGreaterThan(set.idle);
      for (const l of set.layers) {
        expect(existsSync(new URL('../public/audio/' + l.file, import.meta.url)), l.file).toBe(true);
        expect(l.loop[1] - l.loop[0], l.file).toBeGreaterThan(0.5);
      }
    }
  });

  it('a car with no engine, an electric one and a boat name no recorded engine', async () => {
    const { ALL_RIDES, CARS, soundOf, engineOf } = await import('../src/data/cars.js');
    for (const car of new Set([...CARS, ...ALL_RIDES])) {
      const k = engineOf(car);
      if (k === 'none' || k === 'electric' || k === 'paddle') expect(soundOf(car), car.id).toBeNull();
    }
  });
});
