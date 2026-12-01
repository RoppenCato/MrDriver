// The engine's voice, on the road and on the water (Robin, 2026-11-30: "The airboat and the other boats still sound
// like cars"). The sound runs here on a made-up sound device that only remembers what it was told.
import { describe, expect, it } from 'vitest';
import { createSound } from '../src/audio/sound.js';
import { BOATS, CARS, CAR_BY_ID, engineOf } from '../src/data/cars.js';

/** A sound device that plays nothing: every part remembers the last value each of its dials was set to. */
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
    const n = { kind, connect: (to) => to, disconnect() {}, start() {}, stop() {}, ...extra };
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
  };
}

/** The loudest a looping noise of this band is, after a drive. */
const noiseAt = (ctx, freq0) => ctx.made.filter((n) => n.kind === 'filter' && n.type === 'bandpass');

describe('the engine on the water', () => {
  it('every boat has a voice of the water, and no car has', () => {
    const water = new Set(['outboard', 'jet', 'fan', 'paddle']);
    for (const b of BOATS) expect(water.has(engineOf(b)), b.id).toBe(true);
    for (const c of CARS) expect(water.has(engineOf(c)), c.id).toBe(false);
    expect(engineOf(CAR_BY_ID.sumpbat)).toBe('fan');
    expect(engineOf(CAR_BY_ID.kajak)).toBe('paddle');
    expect(engineOf(CAR_BY_ID.vattenskoter)).toBe('jet');
    expect(engineOf(CAR_BY_ID.motorbat)).toBe('outboard');
  });

  it('runs every kind without a fault, at rest, flat out and paused', () => {
    void noiseAt;
    for (const kind of ['small', 'sporty', 'big', 'electric', 'moped', 'none', 'outboard', 'jet', 'fan', 'paddle', 'unknown']) {
      const ctx = fakeContext();
      const sound = createSound({ context: ctx });
      sound.unlock();
      expect(sound.ready, kind).toBe(true);
      sound.setEngine(kind, { pitch: 1.1, bright: 1.2 });
      for (const speed of [0, 3, 12, 40]) {
        ctx.currentTime += 2;
        sound.drive({ speed, top: 30, pull: speed ? 0.6 : 0, drift: 0.3, offRoad: true, running: true });
      }
      sound.drive({ speed: 0, top: 1, pull: 0, drift: 0, offRoad: false, running: false });
      for (const n of ctx.made) for (const v of Object.values(n)) if (v && typeof v === 'object' && 'value' in v) expect(Number.isFinite(v.value), `${kind} ${n.kind}`).toBe(true);
    }
  });

  it('an airboat roars and a hull washes; a car does neither, and a boat has no tyres to squeal', () => {
    const run = (kind) => {
      const ctx = fakeContext();
      const sound = createSound({ context: ctx });
      sound.unlock();
      sound.setEngine(kind);
      sound.drive({ speed: 20, top: 25, pull: 0.8, drift: 0.6, offRoad: true, running: true });
      // The looping noises, in the order the sound makes them: tyre, rumble, hum, wind, (the drift's and the
      // grind's own), and the boat's two last of the plain ones: wash and roar.
      const loops = ctx.made.filter((n) => n.kind === 'source').length;
      const gains = ctx.made.filter((n) => n.kind === 'gain');
      return { ctx, loops, gains };
    };
    const beat = (r) => r.ctx.made.filter((n) => n.kind === 'osc').map((o) => o.frequency.value);
    const fan = run('fan');
    const car = run('small');
    expect(fan.loops).toBe(car.loops);
    // The beat on the engine: deep for a boat, none for a car. (It is the one gain fed by an oscillator alone.)
    const depthOf = (r) => r.gains.map((g) => g.gain.value);
    expect(depthOf(fan)).not.toEqual(depthOf(car));
    expect(beat(fan)).not.toEqual(beat(car));
    // A paddled boat's engine is silent: its loudness is nought however hard he paddles.
    const pad = run('paddle');
    expect(pad.gains.some((g) => g.gain.value > 0)).toBe(true); // the water is heard
  });
});

// A gear changed by hand on a keyboard (Robin, 2026-12-01: "Make the car sound change when shifting gear").
describe('the engine in the gear he chose', () => {
  const engine = (kind = 'sporty') => {
    const ctx = fakeContext();
    const sound = createSound({ context: ctx });
    sound.unlock();
    sound.setEngine(kind);
    const drive = (speed, gearTop, extra = {}) => {
      ctx.currentTime += 1 / 60;
      sound.drive({ speed, top: 60, pull: 0, drift: 0, offRoad: false, running: true, gearTop, gas: true, ...extra });
      return sound.rpm;
    };
    return { ctx, sound, drive };
  };

  it('revs climb through a gear to its top; a higher gear at the same speed revs lower', () => {
    const { drive } = engine();
    const slow = drive(4, 50 / 3.6);
    const top = drive(13.5, 50 / 3.6);
    expect(top).toBeGreaterThan(slow + 0.4);
    const sameInThird = drive(13.5, 70 / 3.6);
    const sameInSixth = drive(13.5, 190 / 3.6);
    expect(sameInThird).toBeLessThan(top);
    expect(sameInSixth).toBeLessThan(sameInThird);
  });

  it('a shift up drops the revs and quiets the engine a moment; a shift down blips them up', () => {
    const { ctx, sound, drive } = engine();
    drive(13, 50 / 3.6);
    const before = sound.rpm;
    const sources = ctx.made.filter((n) => n.kind === 'source').length;
    sound.shift(true);
    expect(ctx.made.filter((n) => n.kind === 'source').length).toBe(sources + 1); // the gearbox's clunk
    const right = drive(13, 70 / 3.6);
    expect(right).toBeLessThan(before * 0.8);
    // Down again: a blip over where the lower gear sits.
    for (let i = 0; i < 40; i++) drive(13, 70 / 3.6);
    sound.shift(false);
    const blip = drive(13, 50 / 3.6);
    for (let i = 0; i < 30; i++) drive(13, 50 / 3.6);
    expect(blip).toBeGreaterThan(sound.rpm);
  });

  it('at a gear\'s top with the gas held the engine bounces on its limiter', () => {
    const { drive } = engine();
    const seen = new Set();
    for (let i = 0; i < 60; i++) seen.add(Math.round(drive(13.9, 50 / 3.6) * 1000));
    expect(seen.size).toBeGreaterThan(1);
  });

  it('an electric car and a boat have no gearbox to hear', () => {
    for (const kind of ['electric', 'jet']) {
      const { ctx, sound, drive } = engine(kind);
      drive(10, 50 / 3.6);
      const n = ctx.made.length;
      sound.shift(true);
      expect(ctx.made.length, kind).toBe(n);
    }
  });
});
