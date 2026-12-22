// The test ground (Robin, 2026-11-21: "make a driving range you can go to through the menu, to test your vehicles.
// Also make options with some ramps and stuff to jump or skate"; 2026-12-22: "its better if the map is one of
// those classic racing maps where you go in a big arena with some longer paths, some turns, some ramps", and "you
// start offroad. You should start on the road"): a made-up place of its own, not on any map. A racing circuit
// in a walled arena 840 m across: a start straight of 500 m with stands beside it, a fast bend, a chicane, a
// long back stretch, two hairpins, esses and a wide last bend, 2.6 km round, on grass. Inside the circuit, by the
// start, a paved yard with its own road for the ramps and the skate things. No traffic, nobody about. It is
// built here as a town's data, so the game drives on it as on any town. Three layouts: the circuit with jumps on
// it, the yard's ramps to jump (small, big, a huge one with a landing, a row of bumps), and the yard as a skate
// park (a mini ramp, a pyramid, boxes, kickers, rails). He starts on the road in each: on the start line of the
// circuit, or on the yard's road in front of the ramps. The shape, the sizes and what stands where are mine
// (Arthur, GD). Pure.
import { makeRamp } from './ramps.js';
import { makeTerrain } from './terrain.js';


export const RANGE_ID = 'range';
export const RANGE_LAYOUTS = { race: 'Racerbana', ramps: 'Ramper', skate: 'Skate' };
/** The layout of a saved setting (an older save may say 'open', which is the circuit now). */
export const rangeLayout = (l) => (RANGE_LAYOUTS[l] ? l : 'race');

// The circuit's corners, clockwise from the start straight (x east, z south). A smooth closed line is drawn
// through them.
const CORNERS = [
  [-320, 250], [-320, 120], [-320, 0], [-320, -120], [-320, -240], // the start straight, northward
  [-290, -325], [-200, -352], // the first bend, fast, to the east
  [-90, -350], [-10, -350], // a short straight
  [50, -314], [115, -352], // the chicane
  [200, -355], [300, -330], [350, -240], // the long right-hander
  [352, -120], [352, 0], [352, 110], // the back stretch, southward
  [345, 185], [305, 235], [240, 235], [202, 185], // the first hairpin, back north
  [198, 90], [198, -30], [196, -130], // up the infield
  [172, -200], [118, -228], [62, -200], [38, -130], // the second hairpin, back south
  [32, -40], [-12, 40], [30, 120], [-12, 205], // the esses
  [-40, 290], [-120, 345], [-230, 345], [-300, 310], // the wide last bend, onto the start straight
];
const YARD_X = -235; // how far the yard's things stand from where they first stood (the start was at x 40)

/** A smooth closed line through points: [[x, z], ...], `per` steps a stretch (Catmull-Rom). */
function loop(points, per = 8) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [points[(i + n - 1) % n], points[i], points[(i + 1) % n], points[(i + 2) % n]];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const at = (j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t * t * t);
      out.push([Math.round(at(0) * 10) / 10, Math.round(at(1) * 10) / 10]);
    }
  }
  return out;
}

/** The circuit's middle line, closed: [[x, z], ...] from the start straight's south end, clockwise. */
export function rangeCircuit() {
  return loop(CORNERS);
}

/** A place on the circuit, `metres` along it from the line's first point: { x, z, heading }. */
export function onCircuit(metres) {
  const c = rangeCircuit();
  let left = metres;
  for (let i = 0; ; i = (i + 1) % c.length) {
    const [a, b] = [c[i], c[(i + 1) % c.length]];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= d) return { x: a[0] + ((b[0] - a[0]) * left) / d, z: a[1] + ((b[1] - a[1]) * left) / d, heading: Math.atan2(b[0] - a[0], -(b[1] - a[1])) };
    left -= d;
  }
}

/** How far along the circuit the place nearest (x, z) is, in metres. */
export function circuitAt(x, z) {
  const c = rangeCircuit();
  let best = 0;
  let bestD = Infinity;
  let run = 0;
  for (let i = 0; i < c.length; i++) {
    const d = Math.hypot(c[i][0] - x, c[i][1] - z);
    if (d < bestD) [bestD, best] = [d, run];
    const b = c[(i + 1) % c.length];
    run += Math.hypot(b[0] - c[i][0], b[1] - c[i][1]);
  }
  return best;
}

/** Where he starts in a layout, on a road and along it: the circuit's start line, or the yard's road. */
export function rangeSpawn(layout = 'race') {
  if (rangeLayout(layout) === 'race') return { x: -320, z: 200, heading: 0, road: 'Startrakan' };
  return { x: 40 + YARD_X, z: 246, heading: 0, road: 'Rampgatan' };
}

/** The test ground as a town's data (the form of a town file, docs/state/towns.md). */
export function rangeTown(layout = 'race') {
  const R = 420;
  const c = rangeCircuit();
  const ring = [...c, c[0]].flat();
  const yx = 40 + YARD_X;
  const roads = [
    { k: 'major', w: 16, d: 1, n: 'Startrakan', p: ring },
    // The yard's own road: from the start straight in, and north through the ramps.
    { k: 'street', w: 8, d: 1, n: 'Depån', p: [-320, 262, -280, 262, yx, 262, -110, 262] },
    { k: 'street', w: 8, d: 1, n: 'Rampgatan', p: [yx, 262, yx, 200, yx, 100, yx, 0, yx, -30] },
  ];
  // The stands along the start straight, and a tower at the line (boxes: h metres, c a colour).
  const box = (x0, z0, x1, z1, h, col) => ({ h, c: col, p: [x0, z0, x1, z0, x1, z1, x0, z1] });
  const buildings = [];
  for (let i = 0; i < 5; i++) buildings.push(box(-372, 196 - i * 92, -348, 196 - i * 92 - 78, 9 + (i % 2) * 3, i % 2 ? 3 : 5));
  buildings.push(box(-300, 232, -288, 244, 16, 1));
  return {
    v: 1,
    id: RANGE_ID,
    name: 'Testbanan',
    range: true,
    country: '',
    center: [0, 0],
    radius: 500,
    bounds: { minX: -500, maxX: 500, minZ: -500, maxZ: 500 },
    spawn: rangeSpawn(layout),
    roads,
    rails: [],
    buildings,
    areas: [
      // (The grass has a hole where the yard is, so no tree is planted among the ramps.)
      { k: 'park', p: [-R, -R, R, -R, R, R, -R, R], i: [[-290, -44, -96, -44, -96, 284, -290, 284]] },
      { k: 'plaza', p: [-286, -40, -100, -40, -100, 280, -286, 280] },
    ],
    // The arena's wall, all the way round.
    barriers: [{ k: 'wall', p: [-R, -R, R, -R, R, R, -R, R, -R, -R] }],
    spots: [],
    landmarks: [],
    places: [],
    stats: { roads: roads.length, buildings: buildings.length },
    // Flat ground as a height grid, so the ground is painted like any town's.
    terrain: makeTerrain(-700, -700, 10, 141, 141, () => 0),
  };
}

/** The ramps and rails of a layout: { park: null, ramps, rails }, as sim/ramps.js gives a town's. */
export function rangeRamps(layout = 'race') {
  layout = rangeLayout(layout);
  const ramps = [];
  const rails = [];
  const N = 0; // a heading: north, the way he faces at the start
  const S = Math.PI;
  const E = Math.PI / 2;
  const W = -Math.PI / 2;
  const X = YARD_X;
  if (layout === 'race') {
    // On the circuit: a jump with a landing on the start straight (half the road wide, so it can be passed), a
    // big one on the back stretch, and three bumps before the esses.
    const put = (metres, len, w, h, side = 0, back = false) => {
      const p = onCircuit(metres);
      const rx = Math.cos(p.heading);
      const rz = Math.sin(p.heading);
      ramps.push(makeRamp(Math.round((p.x + rx * side) * 10) / 10, Math.round((p.z + rz * side) * 10) / 10, back ? p.heading + Math.PI : p.heading, len, w, h));
    };
    put(circuitAt(-320, 0), 6, 7, 1.4, 4);
    const jump = circuitAt(352, -90);
    put(jump, 10, 8, 2.6);
    put(jump + 10 + 34 + 11, 11, 8, 2, 0, true); // its landing: the high end toward the jump
    const bumps = circuitAt(198, 30);
    for (let i = 0; i < 3; i++) put(bumps + i * 14, 3, 12, 0.45);
  } else if (layout === 'ramps') {
    // Straight ahead of the start, bigger and bigger: a small kicker, a big one, a huge one with a landing.
    ramps.push(makeRamp(40 + X, 205, N, 2.8, 4, 0.8));
    ramps.push(makeRamp(40 + X, 150, N, 6, 6, 1.5));
    ramps.push(makeRamp(40 + X, 60, N, 11, 8, 3));
    ramps.push(makeRamp(40 + X, 4, S, 12, 8, 2.4)); // the landing: its high end toward the jump
    // To the left a row of bumps; to the right a long box to drive over, and a ramp each way to jump across.
    for (let i = 0; i < 6; i++) ramps.push(makeRamp(0 + X, 200 - i * 16, N, 3, 5, 0.5));
    ramps.push(makeRamp(84 + X, 200, N, 18, 6, 1.1, 'box'));
    ramps.push(makeRamp(84 + X, 120, N, 7, 6, 1.8));
    ramps.push(makeRamp(84 + X, 78, S, 7, 6, 1.8));
    // And one big ramp on the start straight, for the fastest cars.
    ramps.push(makeRamp(-320, 60, N, 14, 10, 3.2));
  } else if (layout === 'skate') {
    // In front of the start: a mini ramp (two quarter pipes facing each other), a pyramid, boxes, kickers, rails.
    // (Straight ahead of him three kickers, each higher; the mini ramp and the pyramid to his left.)
    ramps.push(makeRamp(14 + X, 214, S, 3.4, 9, 1.6, 'quarter', true));
    ramps.push(makeRamp(14 + X, 190, N, 3.4, 9, 1.6, 'quarter', true));
    ramps.push(makeRamp(14 + X, 164, N, 10, 4.5, 0.8, 'box', true));
    ramps.push(makeRamp(9 + X, 159, E, 10, 4.5, 0.8, 'box', true));
    ramps.push(makeRamp(40 + X, 214, N, 2.6, 3.2, 0.7, 'kicker', true));
    ramps.push(makeRamp(40 + X, 190, N, 2.6, 3.2, 0.9, 'kicker', true));
    ramps.push(makeRamp(40 + X, 166, N, 3.4, 3.2, 1.2, 'kicker', true));
    ramps.push(makeRamp(66 + X, 216, N, 9, 3, 0.35, 'box', true));
    ramps.push(makeRamp(66 + X, 196, N, 12, 4, 0.9, 'box', true));
    ramps.push(makeRamp(66 + X, 172, N, 3.2, 8, 1.5, 'quarter', true));
    ramps.push(makeRamp(90 + X, 190, W, 3.2, 12, 1.5, 'quarter', true));
    ramps.push(makeRamp(-8 + X, 190, E, 3.2, 12, 1.5, 'quarter', true));
    rails.push({ x: 28 + X, z: 205, heading: N, len: 8 }, { x: 52 + X, z: 178, heading: N, len: 6 }, { x: 78 + X, z: 206, heading: N, len: 10 });
  }
  return { park: null, ramps, rails };
}

// The skate park (Robin, 2026-12-22: "add a skating park on the main menu too. There you should only be able to
// drive what makes sense, like skate, bike etc"): a place of its own beside the test ground, entered from the
// start screen. A fenced concrete yard 68 by 52 m on grass with a path in through its gate: quarter pipes along
// all four sides, a pyramid in the middle, a mini ramp, a row of kickers, a low box and three rails. Only
// boards, bicycles and kick-scooters go there (`SKATE_CLASSES`). What stands where is mine (Arthur, GD).
export const SKATE_ID = 'skatepark';
export const SKATE_CLASSES = ['board', 'bike', 'kick'];

/** The skate park as a town's data. */
export function skateTown() {
  const G = 140;
  const [X, Z] = [34, 26];
  const roads = [
    { k: 'street', w: 5, d: 1, n: 'Parkgången', p: [0, 120, 0, 90, 0, 60, 0, Z + 2] },
    // The way in to the car park, and footpaths round the yard and out to the pitch (benches stand along them).
    { k: 'service', w: 5, d: 1, n: 'Parkeringen', p: [0, 70, 30, 70, 62, 70] },
    { k: 'path', w: 2.5, d: 0, p: [-5, Z + 6, -X - 7, Z + 6, -X - 7, -Z - 7, X + 7, -Z - 7, X + 7, Z + 6, 5, Z + 6] },
    { k: 'path', w: 2.5, d: 0, p: [-X - 7, 4, -58, 4, -88, 4] },
    { k: 'path', w: 2.5, d: 0, p: [0, -Z - 7, 0, -52, 30, -70, 70, -80] },
  ];
  const box = (x0, z0, x1, z1, h, col) => ({ h, c: col, p: [x0, z0, x1, z0, x1, z1, x0, z1] });
  return {
    v: 1,
    id: SKATE_ID,
    name: 'Skateparken',
    range: true,
    skate: true,
    country: '',
    center: [0, 0],
    radius: 160,
    bounds: { minX: -G, maxX: G, minZ: -G, maxZ: G },
    spawn: { x: 0, z: 42, heading: 0, road: 'Parkgången' },
    roads,
    rails: [],
    // Round the yard, so it stands in a place and not in a field (Robin, 2026-12-22: "there should be some more
    // details around. It looks empty and weird"): a clubhouse and a kiosk by the gate, a stand along the east
    // fence, a row of houses behind, a car park, a football pitch, woods in the corners, hedges. Mine.
    buildings: [
      box(-30, 33, -12, 45, 4.5, 2), box(9, 31, 15, 37, 3, 6), box(X + 2.5, -15, X + 6, 15, 2.6, 4),
      box(-70, -92, -52, -78, 7, 1), box(-44, -94, -26, -80, 6, 3), box(-16, -92, 4, -78, 8, 5), box(14, -94, 32, -80, 6, 0), box(42, -92, 60, -78, 7, 2),
      box(84, 20, 100, 36, 6, 7), box(84, -6, 100, 10, 7, 1),
    ],
    areas: [
      // (The grass has holes where the yard and the pitch are, so no tree is planted on a ramp or in a goal.)
      { k: 'park', p: [-G, -G, G, -G, G, G, -G, G], i: [[-X - 3, -Z - 3, X + 3, -Z - 3, X + 3, Z + 3, -X - 3, Z + 3], [-124, -34, -52, -34, -52, 44, -124, 44], [16, 50, 76, 50, 76, 90, 16, 90]] },
      { k: 'plaza', p: [-X, -Z, X, -Z, X, Z, -X, Z] },
      { k: 'pitch', p: [-120, -30, -56, -30, -56, 40, -120, 40] },
      { k: 'parking', p: [20, 54, 72, 54, 72, 86, 20, 86] },
      { k: 'wood', p: [-G, -G, -84, -G, -84, -56, -G, -56] },
      { k: 'wood', p: [76, -G, G, -G, G, -30, 76, -30] },
      { k: 'wood', p: [-G, 70, -40, 70, -40, G, -G, G] },
      { k: 'wood', p: [90, 96, G, 96, G, G, 90, G] },
    ],
    // A fence round the yard, open at the gate in the south; hedges by the pitch and the car park.
    barriers: [
      { k: 'fence', p: [4, Z, X, Z, X, -Z, -X, -Z, -X, Z, -4, Z] },
      { k: 'hedge', p: [-52, -30, -52, -2] },
      { k: 'hedge', p: [-52, 10, -52, 40] },
      { k: 'hedge', p: [18, 90, 76, 90, 76, 52] },
    ],
    spots: [],
    landmarks: [],
    places: [],
    stats: { roads: roads.length, buildings: 10 },
    terrain: makeTerrain(-300, -300, 10, 61, 61, () => 0),
  };
}

/** The skate park's ramps and rails: { park: null, ramps, rails }. */
export function skateRamps() {
  const [N, S, E, W] = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
  const q = (x, z, h, w, high = 1.5) => makeRamp(x, z, h, 3.2, w, high, 'quarter', true);
  const ramps = [
    // Quarter pipes along the sides: the big one across the north end, two by the gate, one east, one west.
    makeRamp(0, -20, N, 3.8, 30, 1.9, 'quarter', true),
    q(-20, 20.5, S, 16), q(20, 20.5, S, 16), q(28.5, 2, E, 18), q(-28.5, 6, W, 14),
    // The pyramid in the middle: two boxes across each other.
    makeRamp(0, 6, N, 12, 5, 0.9, 'box', true),
    makeRamp(-6, 0, E, 12, 5, 0.9, 'box', true),
    // A mini ramp in the north-west corner: two quarter pipes facing each other.
    q(-20, -13, N, 9, 1.6), q(-20, -6.5, S, 9, 1.6),
    // A row of kickers up the east side, each higher; a low box to the south-west.
    makeRamp(16, 14, N, 2.6, 3.2, 0.7, 'kicker', true),
    makeRamp(16, 4, N, 2.6, 3.2, 0.9, 'kicker', true),
    makeRamp(16, -7, N, 3.4, 3.2, 1.2, 'kicker', true),
    makeRamp(-18, 13, E, 9, 3, 0.35, 'box', true),
    // A spine between the pyramid and the mini ramp (two quarter pipes back to back), and a low box by the kickers.
    makeRamp(-11.2, -12, E, 3.2, 6, 1.2, 'quarter', true),
    makeRamp(-4.8, -12, W, 3.2, 6, 1.2, 'quarter', true),
    makeRamp(24, 18, N, 6, 2.5, 0.4, 'box', true),
  ];
  const rails = [{ x: 8, z: 15, heading: N, len: 8 }, { x: -10, z: 9, heading: N, len: 6 }, { x: 22, z: -15, heading: E, len: 8 }, { x: -13, z: 18, heading: E, len: 9 }];
  return { park: null, ramps, rails };
}
