// Robin, 2026-11-21: "Check that houses look correct with heights, roofs etc. Check that windows arent clipping in
// the ground (ive seen that)", and "some grass and textures on the grass parts".
import { describe, expect, it } from 'vitest';
import { floorsOf, buriedRows, roofBox, roofKind } from '../src/view/town/buildings.js';
import { openGround, signedArea } from '../src/sim/geom.js';

describe('the floors of a house', () => {
  it('fills the wall with whole rows of windows, whatever the height', () => {
    for (let h = 2.5; h <= 60; h += 0.1) {
      const { floors, rowH } = floorsOf(h);
      expect(floors).toBeGreaterThanOrEqual(1);
      // Past a shed's height the rows end at the eaves: no window is cut by the roof.
      if (h >= 2.6) expect(0.4 + floors * rowH).toBeCloseTo(h, 5);
      // A row is never squeezed or stretched far from three metres.
      expect(rowH).toBeGreaterThanOrEqual(2.2);
      expect(rowH).toBeLessThanOrEqual(4.5);
    }
    expect(floorsOf(5.5).floors).toBe(2);
    expect(floorsOf(12).floors).toBe(4);
  });

  it('leaves the rows the ground reaches without windows', () => {
    // On the flat the lowest row keeps its windows.
    expect(buriedRows(0.1, 3)).toBe(0);
    // The sill of row k is 0.4 + (k + 0.195) × 3 m over the house's foot; the ground stays 0.3 m under it.
    expect(buriedRows(0.6, 3)).toBe(0);
    expect(buriedRows(1.2, 3)).toBe(1);
    expect(buriedRows(3.5, 3)).toBe(1);
    expect(buriedRows(4.5, 3)).toBe(2);
    for (let lift = 0; lift < 12; lift += 0.25) {
      const k = buriedRows(lift, 3);
      expect(0.4 + (k + 0.195) * 3).toBeGreaterThanOrEqual(lift + 0.3 - 1e-6);
    }
  });
});

describe('the roof of a house that is not a plain rectangle', () => {
  // An L: 12 × 8 with a corner of 4 × 3 cut out.
  const L = { p: [0, 0, 12, 0, 12, 5, 8, 5, 8, 8, 0, 8], h: 5.5, c: 1 };
  it('gets a gable over the box round it, the ridge along the long side', () => {
    const area = Math.abs(signedArea(L.p));
    expect(roofKind(L)).toBe('flat');
    const C = roofBox(L, area);
    expect(C).not.toBeNull();
    const long = Math.hypot(C[1][0] - C[0][0], C[1][1] - C[0][1]);
    const short = Math.hypot(C[2][0] - C[1][0], C[2][1] - C[1][1]);
    expect(long).toBeCloseTo(12, 5);
    expect(short).toBeCloseTo(8, 5);
  });
  it('is left flat when it is big, tall, a shop, or far from a box', () => {
    const area = Math.abs(signedArea(L.p));
    expect(roofBox({ ...L, h: 15 }, area)).toBeNull();
    expect(roofBox({ ...L, t: 'shop' }, area)).toBeNull();
    expect(roofBox({ ...L, c: 4 }, area)).toBeNull();
    expect(roofBox(L, 900)).toBeNull();
    // A thin U fills too little of its box.
    const U = { p: [0, 0, 12, 0, 12, 10, 10, 10, 10, 2, 2, 2, 2, 10, 0, 10], h: 5, c: 0 };
    expect(roofBox(U, Math.abs(signedArea(U.p)))).toBeNull();
  });
});

describe('where the tufts of grass may stand', () => {
  const town = {
    roads: [
      { p: [0, 0, 100, 0], w: 7, d: true },
      { p: [50, 10, 50, 60], w: 2 },
    ],
    buildings: [{ p: [10, 20, 30, 20, 30, 40, 10, 40], h: 6, c: 0 }],
  };
  const open = openGround(town);
  it('is never a road, its pavement, a path or the inside of a house', () => {
    expect(open.clear(40, 0)).toBe(false);
    expect(open.clear(40, 5)).toBe(false); // the pavement
    expect(open.clear(40, 9)).toBe(true);
    expect(open.clear(50.5, 30)).toBe(false); // the path
    expect(open.clear(54, 30)).toBe(true);
    expect(open.clear(20, 30)).toBe(false); // the house
    expect(open.clear(70, 30)).toBe(true);
  });
});
