import { describe, expect, it } from 'vitest';
import { distPointSeg, pointInRing, signedArea, ribbon, dedupe, lineLength } from '../src/sim/geom.js';

describe('geometry', () => {
  it('measures the distance to a segment', () => {
    expect(distPointSeg(5, 3, 0, 0, 10, 0)).toMatchObject({ d: 3, cx: 5, cz: 0, t: 0.5 });
    expect(distPointSeg(-4, 0, 0, 0, 10, 0).d).toBe(4);
    expect(distPointSeg(13, 4, 0, 0, 10, 0).d).toBe(5);
  });

  it('knows inside from outside', () => {
    const square = [0, 0, 10, 0, 10, 10, 0, 10];
    expect(pointInRing(5, 5, square)).toBe(true);
    expect(pointInRing(11, 5, square)).toBe(false);
    expect(pointInRing(-1, -1, square)).toBe(false);
  });

  it('signs the area by the turning direction', () => {
    expect(signedArea([0, 0, 10, 0, 10, 10, 0, 10])).toBe(100);
    expect(signedArea([0, 0, 0, 10, 10, 10, 10, 0])).toBe(-100);
  });

  it('drops repeated points', () => {
    expect(dedupe([0, 0, 0, 0, 1, 1, 1, 1.001, 2, 2])).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it('makes a ribbon of the right width with square ends', () => {
    const { L, R, n } = ribbon([0, 0, 10, 0], 6);
    expect(n).toBe(2);
    // Heading east, left is north (-z).
    expect(L).toEqual([0, -3, 10, -3]);
    expect(R).toEqual([0, 3, 10, 3]);
  });

  it('mitres a right-angle corner without a spike', () => {
    const { L, R } = ribbon([0, 0, 10, 0, 10, 10], 4);
    const width = Math.hypot(L[2] - R[2], L[3] - R[3]);
    expect(width).toBeCloseTo(4 * Math.SQRT2, 5);
    expect(L[2]).toBeCloseTo(12, 5);
    expect(L[3]).toBeCloseTo(-2, 5);
  });

  it('clamps a hairpin', () => {
    const { L, R } = ribbon([0, 0, 10, 0, 0, 0.5], 4);
    const width = Math.hypot(L[2] - R[2], L[3] - R[3]);
    expect(width).toBeLessThan(4 / 0.4 + 1e-6);
  });

  it('measures a line', () => {
    expect(lineLength([0, 0, 3, 4, 3, 10])).toBe(11);
  });
});
