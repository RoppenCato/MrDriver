// The recorded driving sounds (Robin, 2026-12-22: "massive improvements to the engine sounds and driving sounds...
// search online for good free sounds"): each plays when its file has come, and the sound made in code when it has
// not, so nothing in the game waits for a file.
import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { createSound } from '../src/audio/sound.js';
import { FX_FILES } from '../src/audio/fxfiles.js';
import { ALL_RIDES, CARS, CAR_BY_ID, hornOf, TURBO } from '../src/data/cars.js';

function fakeContext() {
  const made = [];
  const param = (v = 0) => ({
    value: v,
    setValueAtTime(x) { this.value = x; },
    setTargetAtTime(x) { this.value = x; },
    linearRampToValueAtTime(x) { this.value = x; },
    exponentialRampToValueAtTime(x) { this.value = x; },
    cancelScheduledValues() {},
  });
  const node = (kind, extra = {}) => {
    const n = { kind, connect: (to) => to, disconnect() {}, start() { this.started = true; }, stop() {}, ...extra };
    made.push(n);
    return n;
  };
  return {
    made,
    currentTime: 1,
    sampleRate: 8000,
    state: 'running',
    destination: node('out'),
    resume() {},
    suspend() {},
    createGain: () => node('gain', { gain: param(1) }),
    createOscillator: () => node('osc', { type: 'sine', frequency: param(440), detune: param(0) }),
    createBiquadFilter: () => node('filter', { type: 'lowpass', frequency: param(350), Q: param(1), gain: param(0) }),
    createDynamicsCompressor: () => node('limit', { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }),
    createBufferSource: () => node('source', { buffer: null, loop: false, playbackRate: param(1) }),
    createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
    createDelay: () => node('delay', { delayTime: param(0) }),
    createConvolver: () => node('convolver', { buffer: null }),
    createStereoPanner: () => node('pan', { pan: param(0) }),
    createWaveShaper: () => node('shaper', { curve: null }),
    // (a decoded file is known here by its address)
    decodeAudioData: async (bytes) => ({ duration: 2, file: bytes }),
  };
}
const here = async (url) => ({ ok: true, arrayBuffer: async () => url });
const gone = async () => ({ ok: false });
/** The recorded files that were played or started, by name ("crashS1", "wind"), in order. */
const played = (ctx) => ctx.made.filter((n) => n.kind === 'source' && n.buffer && n.buffer.file && n.started).map((n) => n.buffer.file.replace(/^.*\/([^/]+)\.mp3$/, '$1'));
const noises = (ctx) => ctx.made.filter((n) => n.kind === 'source' && n.buffer && !n.buffer.file && n.started).length;

async function sounding(fetcher, voice = {}) {
  const ctx = fakeContext();
  const sound = createSound({ context: ctx, fetcher });
  sound.unlock();
  sound.setEngine('sporty', { horn: 'small', pops: 1, turbo: true, ...voice });
  await sound.loaded();
  return { ctx, sound };
}

describe('the recorded sounds of the drive', () => {
  it('every sound the game plays is a file of the game, and no file is there for nothing', () => {
    const used = ['start', 'shift1', 'shift2', 'backfire', 'landing', 'crashS1', 'crashS2', 'crashS3', 'crashM1', 'crashM2', 'crashM3', 'crashL1', 'crashL2', 'glass', 'hornSmall', 'hornBig', 'hornVan', 'hornToot', 'passby', 'wind', 'road', 'gravel', 'squeal', 'skid', 'scrape'];
    expect(Object.keys(FX_FILES).sort()).toEqual([...used].sort());
    for (const [name, f] of Object.entries(FX_FILES)) {
      expect(existsSync(new URL('../public/audio/' + f.file, import.meta.url)), name).toBe(true);
      if (f.loop) expect(f.loop[1] - f.loop[0], name).toBeGreaterThan(1);
    }
    for (const name of ['wind', 'road', 'gravel', 'squeal', 'skid', 'scrape']) expect(FX_FILES[name].loop, name).toBeTruthy();
    expect(existsSync(new URL('../public/audio/CREDITS.md', import.meta.url))).toBe(true);
  });

  it('with the files here the six loops of the drive run, and a drive with a slide, gravel and a rail has no fault', async () => {
    const { ctx, sound } = await sounding(here);
    const loops = ctx.made.filter((n) => n.kind === 'source' && n.buffer && n.buffer.file && n.loop);
    expect(loops.map((n) => n.buffer.file.replace(/^.*\/([^/]+)\.mp3$/, '$1')).sort()).toEqual(['gravel', 'road', 'scrape', 'skid', 'squeal', 'wind']);
    for (const l of loops) expect(l.loopEnd).toBeGreaterThan(l.loopStart);
    for (let i = 0; i < 120; i++) sound.drive({ speed: 5 + i * 0.3, top: 60, pull: i < 80 ? 1 : 0, drift: i > 40 && i < 70 ? 0.6 : 0, offRoad: i > 90, running: true, grind: i > 100 ? 6 : 0 });
    for (const n of ctx.made) for (const k of ['gain', 'frequency', 'playbackRate']) if (n[k]) expect(Number.isFinite(n[k].value), `${n.kind}.${k}`).toBe(true);
  });

  it('a crash is a recorded one by how hard, with glass when it is a wreck', async () => {
    const { ctx, sound } = await sounding(here);
    const before = played(ctx).length;
    sound.crash(0.15);
    ctx.currentTime += 1;
    sound.crash(0.5);
    ctx.currentTime += 1;
    sound.crash(0.95);
    const got = played(ctx).slice(before);
    expect(got[0]).toMatch(/^crashS[123]$/);
    expect(got[1]).toMatch(/^crashM[123]$/);
    expect(got[2]).toMatch(/^crashL[12]$/);
    expect(got[3]).toBe('glass');
  });

  it('bumps that pile up are one crash, and cars going by are heard one at a time', async () => {
    const { ctx, sound } = await sounding(here);
    const before = played(ctx).length;
    sound.crash(0.2);
    sound.crash(0.2);
    sound.crash(0.2);
    sound.passby(0.5);
    sound.passby(0.5);
    ctx.currentTime += 3;
    sound.passby(0.5);
    const got = played(ctx).slice(before);
    expect(got.filter((n) => n.startsWith('crash')).length).toBe(1);
    expect(got.filter((n) => n === 'passby').length).toBe(2);
  });

  it('the horn is the vehicle\'s own; a bicycle keeps the one made in code', async () => {
    for (const [horn, file] of [['small', 'hornSmall'], ['big', 'hornBig'], ['van', 'hornVan'], ['toot', 'hornToot']]) {
      const { ctx, sound } = await sounding(here, { horn });
      sound.horn();
      expect(played(ctx)).toContain(file);
    }
    const { ctx, sound } = await sounding(here, { horn: null });
    const oscs = ctx.made.filter((n) => n.kind === 'osc').length;
    sound.horn();
    expect(played(ctx).filter((n) => n.startsWith('horn'))).toEqual([]);
    expect(ctx.made.filter((n) => n.kind === 'osc').length).toBe(oscs + 2);
  });

  it('the gearbox, a landing and the starter are recorded; an electric car has no starter', async () => {
    const { ctx, sound } = await sounding(here);
    sound.shift(true);
    sound.land(0.3);
    sound.ignition();
    const got = played(ctx);
    expect(got.some((n) => n === 'shift1' || n === 'shift2')).toBe(true);
    expect(got).toContain('landing');
    expect(got).toContain('start');
    const e = await sounding(here);
    e.sound.setEngine('electric');
    e.sound.ignition();
    expect(played(e.ctx)).not.toContain('start');
  });

  it('the gas let up at high revs: a race exhaust pops, and a stock family car does not', async () => {
    const lift = (sound) => {
      for (let i = 0; i < 30; i++) sound.drive({ speed: 55, top: 60, pull: 1, drift: 0, offRoad: false, running: true });
      sound.drive({ speed: 55, top: 60, pull: 0, drift: 0, offRoad: false, running: true });
    };
    const loud = await sounding(here, { pops: 1 });
    lift(loud.sound);
    expect(played(loud.ctx)).toContain('backfire');
    const quiet = await sounding(here, { pops: 0, turbo: false });
    lift(quiet.sound);
    expect(played(quiet.ctx)).not.toContain('backfire');
  });

  it('with no file to be had, everything still sounds: made in code as before', async () => {
    const { ctx, sound } = await sounding(gone);
    expect(played(ctx)).toEqual([]);
    const n0 = noises(ctx);
    sound.crash(0.6);
    sound.shift(true);
    sound.land(0.3);
    expect(noises(ctx)).toBe(n0 + 3);
    const oscs = ctx.made.filter((n) => n.kind === 'osc').length;
    sound.horn();
    expect(ctx.made.filter((n) => n.kind === 'osc').length).toBe(oscs + 2);
    sound.ignition();
    sound.passby(1);
    for (let i = 0; i < 60; i++) sound.drive({ speed: 30, top: 60, pull: 1, drift: 0.5, offRoad: i > 30, running: true, grind: 4 });
    for (const n of ctx.made) for (const k of ['gain', 'frequency', 'playbackRate']) if (n[k]) expect(Number.isFinite(n[k].value), `${n.kind}.${k}`).toBe(true);
  });
});

describe('which horn and which turbo', () => {
  it('a car, a van and a moped have their own horn; a bicycle, a board and a boat have none recorded', () => {
    expect(hornOf(CAR_BY_ID.passat)).toBe('big');
    expect(hornOf(CAR_BY_ID.up)).toBe('small');
    expect(hornOf(CAR_BY_ID.transporter)).toBe('van');
    expect(hornOf(CAR_BY_ID.moped)).toBe('toot');
    for (const id of ['cykel', 'board', 'kajak', 'motorbat']) expect(hornOf(CAR_BY_ID[id]), id).toBeNull();
    for (const car of new Set([...CARS, ...ALL_RIDES])) expect([null, 'small', 'big', 'van', 'toot']).toContain(hornOf(car));
  });

  it('every engine said to have a turbo is a vehicle of the game', () => {
    for (const id of TURBO) expect(CAR_BY_ID[id], id).toBeTruthy();
  });
});
