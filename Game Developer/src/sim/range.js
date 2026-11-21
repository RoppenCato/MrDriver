// The test ground (Robin, 2026-11-21: "make a driving range you can go to through the menu, to test your vehicles.
// Also make options with some ramps and stuff to jump or skate"): a made-up place of its own, not on any map. A
// paved square 840 m across with a round track and a long straight, no houses, no traffic, nobody about. It is
// built here as a town's data, so the game drives on it as on any town. Three layouts to choose from: the open
// ground, ramps to jump (small, big, a huge one with a landing, a row of bumps), and a skate layout (a mini ramp,
// a pyramid, boxes, kickers, rails). Sizes and what stands where are mine (Arthur, GD). Pure.
import { makeRamp } from './ramps.js';
import { makeTerrain } from './terrain.js';

export const RANGE_ID = 'range';
export const RANGE_LAYOUTS = { open: 'Öppen yta', ramps: 'Ramper', skate: 'Skate' };

/** The test ground as a town's data (the form of a town file, docs/state/towns.md). */
export function rangeTown() {
  const R = 420;
  const ring = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    ring.push(Math.round(Math.sin(a) * 330 * 10) / 10, Math.round(-Math.cos(a) * 330 * 10) / 10);
  }
  const roads = [
    { k: 'major', w: 12, d: 1, n: 'Ovalen', p: ring },
    { k: 'major', w: 14, d: 1, n: 'Rakan', p: [-80, 400, -80, 200, -80, 0, -80, -200, -80, -400] },
    { k: 'street', w: 8, d: 1, n: 'Depån', p: [-80, 250, -20, 250, 40, 250, 120, 250, 200, 250] },
  ];
  return {
    v: 1,
    id: RANGE_ID,
    name: 'Testbanan',
    range: true,
    country: '',
    center: [0, 0],
    radius: 500,
    bounds: { minX: -500, maxX: 500, minZ: -500, maxZ: 500 },
    spawn: { x: 40, z: 246, heading: 0, road: 'Depån' },
    roads,
    rails: [],
    buildings: [],
    areas: [{ k: 'plaza', p: [-R, -R, R, -R, R, R, -R, R] }],
    barriers: [],
    spots: [],
    landmarks: [],
    places: [],
    stats: { roads: roads.length, buildings: 0 },
    // Flat ground as a height grid, so the paved square is painted like any town's.
    terrain: makeTerrain(-700, -700, 10, 141, 141, () => 0),
  };
}

/** The ramps and rails of a layout: { park: null, ramps, rails }, as sim/ramps.js gives a town's. */
export function rangeRamps(layout = 'ramps') {
  const ramps = [];
  const rails = [];
  const N = 0; // a heading: north, the way he faces at the start
  const S = Math.PI;
  const E = Math.PI / 2;
  const W = -Math.PI / 2;
  if (layout === 'ramps') {
    // Straight ahead of the start, bigger and bigger: a small kicker, a big one, a huge one with a landing.
    ramps.push(makeRamp(40, 205, N, 2.8, 4, 0.8));
    ramps.push(makeRamp(40, 150, N, 6, 6, 1.5));
    ramps.push(makeRamp(40, 60, N, 11, 8, 3));
    ramps.push(makeRamp(40, 4, S, 12, 8, 2.4)); // the landing: its high end toward the jump
    // To the left a row of bumps; to the right a long box to drive over, and a ramp each way to jump across.
    for (let i = 0; i < 6; i++) ramps.push(makeRamp(0, 200 - i * 16, N, 3, 5, 0.5));
    ramps.push(makeRamp(84, 200, N, 18, 6, 1.1, 'box'));
    ramps.push(makeRamp(84, 120, N, 7, 6, 1.8));
    ramps.push(makeRamp(84, 78, S, 7, 6, 1.8));
    // And one big ramp on the straight, for the fastest cars.
    ramps.push(makeRamp(-80, 20, N, 14, 10, 3.2));
  } else if (layout === 'skate') {
    // In front of the start: a mini ramp (two quarter pipes facing each other), a pyramid, boxes, kickers, rails.
    // (Straight ahead of him three kickers, each higher; the mini ramp and the pyramid to his left.)
    ramps.push(makeRamp(14, 214, S, 3.4, 9, 1.6, 'quarter', true));
    ramps.push(makeRamp(14, 190, N, 3.4, 9, 1.6, 'quarter', true));
    ramps.push(makeRamp(14, 164, N, 10, 4.5, 0.8, 'box', true));
    ramps.push(makeRamp(9, 159, E, 10, 4.5, 0.8, 'box', true));
    ramps.push(makeRamp(40, 214, N, 2.6, 3.2, 0.7, 'kicker', true));
    ramps.push(makeRamp(40, 190, N, 2.6, 3.2, 0.9, 'kicker', true));
    ramps.push(makeRamp(40, 166, N, 3.4, 3.2, 1.2, 'kicker', true));
    ramps.push(makeRamp(66, 216, N, 9, 3, 0.35, 'box', true));
    ramps.push(makeRamp(66, 196, N, 12, 4, 0.9, 'box', true));
    ramps.push(makeRamp(66, 172, N, 3.2, 8, 1.5, 'quarter', true));
    ramps.push(makeRamp(90, 190, W, 3.2, 12, 1.5, 'quarter', true));
    ramps.push(makeRamp(-8, 190, E, 3.2, 12, 1.5, 'quarter', true));
    rails.push({ x: 28, z: 205, heading: N, len: 8 }, { x: 52, z: 178, heading: N, len: 6 }, { x: 78, z: 206, heading: N, len: 10 });
  }
  return { park: null, ramps, rails };
}
