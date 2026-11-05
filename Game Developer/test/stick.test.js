import { describe, expect, it } from 'vitest';
import { STICK_ROWS, stickRow, stickSteer } from '../src/ui/controls.js';

// The stick (Robin, 2026-11-05: "kind of like a joystick", and "you cant actually feel it. So it needs to have some
// help"): the thumb's height picks a row of speed that holds through a wobble; sideways steers, straight in the middle.
describe('the stick', () => {
  it('goes from backing up at the bottom to 90 at the top, a row each', () => {
    const n = STICK_ROWS.length;
    const speeds = STICK_ROWS.map((_, i) => STICK_ROWS[stickRow((i + 0.5) / n)]);
    expect(speeds).toEqual([-10, 0, 15, 30, 50, 70, 90]);
    expect(STICK_ROWS[stickRow(0)]).toBe(-10);
    expect(STICK_ROWS[stickRow(1)]).toBe(90);
    expect(STICK_ROWS[stickRow(1.2)]).toBe(90);
  });

  it('holds the row through a wobble past its edge, and changes row a third of a row past it', () => {
    const n = STICK_ROWS.length;
    const row = 3; // 30 km/h
    expect(stickRow((row + 1.2) / n, row)).toBe(row);
    expect(stickRow((row - 0.2) / n, row)).toBe(row);
    expect(stickRow((row + 1.4) / n, row)).toBe(row + 1);
    expect(stickRow((row - 0.4) / n, row)).toBe(row - 1);
  });

  it('steers straight in the middle, gently near it, fully at the edge, both ways', () => {
    expect(stickSteer(0)).toBe(0);
    expect(stickSteer(0.09)).toBe(0);
    expect(Math.abs(stickSteer(-0.09))).toBe(0);
    expect(stickSteer(0.3)).toBeGreaterThan(0);
    expect(stickSteer(0.3)).toBeLessThan(0.3);
    expect(stickSteer(0.85)).toBeCloseTo(1, 5);
    expect(stickSteer(1)).toBe(1);
    expect(stickSteer(-1)).toBe(-1);
    let last = 0;
    for (let dx = 0; dx <= 1; dx += 0.05) {
      expect(stickSteer(dx)).toBeGreaterThanOrEqual(last);
      last = stickSteer(dx);
    }
  });
});
