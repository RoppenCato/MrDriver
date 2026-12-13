import { describe, it, expect } from 'vitest';
import { showerOf, weatherAt, SHOWER_HOURS, DRY_HOURS } from '../src/sim/weather.js';

describe('the weather', () => {
  it('keeps the first day dry', () => {
    expect(showerOf(0)).toBe(null);
    for (let h = 0; h < 24; h += 0.5) expect(weatherAt(0, h)).toEqual({ rain: 0, wet: 0 });
  });
  it('rains on some days and not on others, the same every time', () => {
    let wetDays = 0;
    for (let d = 1; d <= 200; d++) {
      const s = showerOf(d);
      expect(showerOf(d)).toEqual(s);
      if (s) {
        wetDays++;
        expect(s.from).toBeGreaterThanOrEqual(7);
        expect(s.to - s.from).toBeCloseTo(SHOWER_HOURS);
      }
    }
    expect(wetDays).toBeGreaterThan(50);
    expect(wetDays).toBeLessThan(110);
  });
  it('wets the roads in the shower and dries them after it', () => {
    let d = 1;
    while (!showerOf(d)) d++;
    const s = showerOf(d);
    expect(weatherAt(d, s.from - 0.1)).toEqual({ rain: 0, wet: 0 });
    const mid = weatherAt(d, s.from + SHOWER_HOURS / 2);
    expect(mid.rain).toBe(1);
    expect(mid.wet).toBe(1);
    const after = weatherAt(d, s.to + DRY_HOURS / 2);
    expect(after.rain).toBe(0);
    expect(after.wet).toBeCloseTo(0.5);
    expect(weatherAt(d, s.to + DRY_HOURS + 0.1).wet).toBe(0);
    for (let h = 0; h < 24; h += 0.1) {
      const w = weatherAt(d, h);
      expect(w.rain).toBeGreaterThanOrEqual(0);
      expect(w.rain).toBeLessThanOrEqual(1);
      expect(w.wet).toBeGreaterThanOrEqual(0);
      expect(w.wet).toBeLessThanOrEqual(1);
    }
  });
});
