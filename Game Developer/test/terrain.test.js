import { describe, expect, it } from 'vitest';
import { decodeTerrain, heightAt, makeTerrain, TERRAIN_SCALE } from '../src/sim/terrain.js';

describe('the terrain block', () => {
  it('round-trips through base64 and reads on the cell triangles', () => {
    const t = makeTerrain(-20, -20, 10, 5, 5, (x, z) => 50 + x * 0.1 + z * 0.2);
    expect(t.min).toBeCloseTo(44, 1);
    expect(t.max).toBeCloseTo(56, 1);
    const d = decodeTerrain(t, 1);
    expect(d.h.length).toBe(25);
    expect(heightAt(d, 0, 0)).toBeCloseTo(50, 1);
    expect(heightAt(d, 20, 20)).toBeCloseTo(56, 1);
    expect(heightAt(d, 5, 5)).toBeCloseTo(51.5, 1);
    expect(heightAt(d, 8, 8)).toBeCloseTo(52.4, 1); // on the cell's second triangle
    // Beyond the grid: the edge's height, never NaN.
    expect(heightAt(d, 500, 500)).toBeCloseTo(56, 1);
    expect(heightAt(d, -500, -500)).toBeCloseTo(44, 1);
  });

  it('stretches the relief from the lowest point by the scale', () => {
    const t = makeTerrain(0, 0, 10, 3, 3, (x) => 10 + x * 0.5);
    const d = decodeTerrain(t);
    expect(TERRAIN_SCALE).toBe(1.5);
    expect(d.min).toBe(10);
    expect(heightAt(d, 0, 0)).toBeCloseTo(10, 5);
    expect(heightAt(d, 20, 0)).toBeCloseTo(25, 2); // 10 + 10 × 1.5 (the grid's edge, read a hair inside it)
    expect(d.max).toBeCloseTo(25, 5);
  });

  it('is flat at 0 without a block', () => {
    expect(decodeTerrain(null)).toBeNull();
    expect(heightAt(null, 3, 4)).toBe(0);
  });

  it('refuses a block whose size does not match', () => {
    const t = makeTerrain(0, 0, 10, 3, 3, () => 1);
    expect(() => decodeTerrain({ ...t, cols: 4 })).toThrow();
  });
});
