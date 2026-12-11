import { describe, expect, it } from 'vitest';
import { SCALES, createAutoQuality, scriptSpeed, smaller, softwareGraphics } from '../src/view/quality.js';

// Robin, 2026-12-11: "Its laggy like crazy on pc". On his computer the game drew sixty pictures a second in every
// test with the graphics card; it was laggy like that in a browser drawing without the card (one to six pictures
// a second), and stopped for half a second at a time with the browser's fast script engine off. The watch counted
// 120 pictures before its first step down: over a minute at two a second, and the log said "10 pictures a
// second" because the time was cut at a tenth.

/** Feeds the watch pictures of `ms` each until it says something or `most` have gone; the verdict and the count. */
function watch(auto, ms, most = 400) {
  for (let n = 1; n <= most; n++) {
    const v = auto.frame(ms);
    if (v) return { v, n, seconds: (n * ms) / 1000 };
  }
  return { v: null, n: most, seconds: (most * ms) / 1000 };
}

describe('the watch over the picture speed', () => {
  it('says nothing at sixty pictures a second', () => {
    const auto = createAutoQuality();
    expect(auto.early).toBe(true);
    expect(watch(auto, 16.7).v).toBe(null);
    expect(auto.last).toBeCloseTo(16.7);
    expect(auto.early).toBe(false);
    expect(auto.watches).toBeGreaterThan(2);
  });

  it('keeps watching: a game that turns slow later is seen, after two slow watches in a row', () => {
    const auto = createAutoQuality();
    watch(auto, 16.7);
    const r = watch(auto, 125);
    expect(r.v).toBe('far');
    expect(auto.early).toBe(false); // (about the moment, not the device: not kept for next time)
    expect(r.seconds).toBeGreaterThan(4);
    expect(r.seconds).toBeLessThan(9);
  });

  it('a short slow moment later (three seconds of another program) is no verdict', () => {
    const auto = createAutoQuality();
    watch(auto, 16.7);
    for (let i = 0; i < 24; i++) expect(auto.frame(125)).toBe(null);
    expect(watch(auto, 16.7).v).toBe(null);
  });

  it('steps down at thirty pictures a second as before: after 120 pictures', () => {
    const r = watch(createAutoQuality(), 33.3);
    expect(r.v).toBe('down');
    expect(r.n).toBeLessThanOrEqual(120);
  });

  it('judges a very slow picture by the clock: two a second is "far" within five seconds, not a minute', () => {
    const r = watch(createAutoQuality(), 500);
    expect(r.v).toBe('far');
    expect(r.seconds).toBeLessThanOrEqual(6);
  });

  it('fifteen pictures a second is "down" within five seconds', () => {
    const r = watch(createAutoQuality(), 66);
    expect(r.v).toBe('down');
    expect(r.seconds).toBeLessThanOrEqual(5);
  });

  it('keeps watching after a step down, and says it again while the picture is slow: all of it early', () => {
    const auto = createAutoQuality();
    expect(watch(auto, 200).v).toBe('far');
    expect(auto.early).toBe(true);
    const before = auto.watches;
    expect(watch(auto, 50).v).toBe('down');
    expect(auto.watches).toBe(before + 1);
    expect(auto.early).toBe(true);
    expect(watch(auto, 16.7).v).toBe(null);
    expect(auto.early).toBe(false);
  });

  it('one long picture among fast ones (a town being built) is no verdict', () => {
    const auto = createAutoQuality();
    for (let i = 0; i < 40; i++) auto.frame(16.7);
    expect(auto.frame(3000)).toBe(null);
    expect(watch(auto, 16.7).v).toBe(null);
  });

  it('starts again at a new town: early once more', () => {
    const auto = createAutoQuality();
    watch(auto, 16.7);
    auto.reset();
    expect(auto.early).toBe(true);
    const r = watch(auto, 100);
    expect(r.v).toBe('far');
    expect(r.seconds).toBeLessThanOrEqual(5);
  });
});

describe('the picture made smaller', () => {
  it('goes a step at a time to the smallest and stays there', () => {
    expect(smaller(1)).toBe(SCALES[1]);
    expect(smaller(SCALES[1])).toBe(SCALES[2]);
    expect(smaller(SCALES[SCALES.length - 1])).toBe(SCALES[SCALES.length - 1]);
    expect(SCALES[SCALES.length - 1]).toBeGreaterThanOrEqual(0.4); // (smaller than this the road signs are mush)
  });
});

describe('what the browser draws and runs with', () => {
  it('knows a program standing in for a graphics card by its name', () => {
    expect(softwareGraphics('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)')).toBe(true);
    expect(softwareGraphics('ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe(true);
    expect(softwareGraphics('llvmpipe (LLVM 15.0.7, 256 bits)')).toBe(true);
    expect(softwareGraphics('ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 Ti (0x00002C05) Direct3D11 vs_5_0 ps_5_0, D3D11)')).toBe(false);
    expect(softwareGraphics('Adreno (TM) 740')).toBe(false);
    expect(softwareGraphics('Apple GPU')).toBe(false);
    expect(softwareGraphics(null)).toBe(false);
  });

  /** A clock where the loop takes `loop` ms and the browser's own part `own` ms, as `scriptSpeed` reads it. */
  const clock = (loop, own) => {
    let t = 0;
    let n = 0;
    return () => {
      const at = t;
      t += n % 4 === 0 ? loop : n % 4 === 2 ? own : 0;
      n++;
      return at;
    };
  };

  it('a fast script engine is fast: the numbers of Robin\'s computer, and of a slow phone', () => {
    expect(scriptSpeed(clock(0.4, 2)).slow).toBe(false);
    expect(scriptSpeed(clock(6, 9)).slow).toBe(false);
  });

  it('a script engine switched off is slow: the numbers of Robin\'s computer in that mode, and of a phone', () => {
    expect(scriptSpeed(clock(8.3, 0.8)).slow).toBe(true);
    expect(scriptSpeed(clock(4.4, 0.8)).slow).toBe(true); // (only the strongest part of the engine off)
    expect(scriptSpeed(clock(150, 9)).slow).toBe(true);
  });

  it('a coarse clock says nothing', () => {
    expect(scriptSpeed(clock(0, 0)).slow).toBe(false);
    expect(scriptSpeed(clock(1, 0)).slow).toBe(false);
  });

  it('measures with a real clock', () => {
    // (Not "fast" here: with every core busy on the other tests, one reading can say slow. The game asks again.)
    const s = scriptSpeed(() => performance.now());
    expect(s.loopMs).toBeGreaterThanOrEqual(0);
    expect(s.ownMs).toBeGreaterThanOrEqual(0);
    expect(typeof s.slow).toBe('boolean');
  });
});
