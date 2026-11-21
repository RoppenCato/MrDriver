// The line-up (step 4 of the plan): ten cars across the classes, with what the shop sells them for, the level that
// opens them, how they drive and how they are shaped. Pure data and pure functions: the rules read the prices, the
// simulation reads `physicsOf`, the view reads `shape`. Real makes and models while the game is private (Robin,
// 2026-11-04, assumption 4 of the plan). The numbers are mine until Robin has felt them.
//
// shape (metres; the car's nose toward -z): L length, W width, H height, wb wheelbase, wr wheel radius, sill the
// body's bottom, belt the glass line, hood the hood's height at the windscreen, nose the front's top edge, tail the
// rear's top edge; along the car from the rear (0) to the front (1): rg the rear glass's foot, rr and rf the roof's
// rear and front ends, wb0 the windscreen's foot; style: hatch | wagon | sedan | fastback | van | suv | sports;
// p the cross-section's squareness (2 round, 8 boxy). A monster truck's wheels: tw their width, out how far they
// stand outside the body.

export const CAR_CLASSES = {
  small: { name: 'Småbil', engine: 'small' },
  hatch: { name: 'Halvkombi', engine: 'small' },
  hot: { name: 'Het halvkombi', engine: 'sporty' },
  estate: { name: 'Kombi', engine: 'big' },
  classic: { name: 'Klassiker', engine: 'big' },
  van: { name: 'Skåpbil', engine: 'big' },
  suv: { name: 'SUV', engine: 'big' },
  electric: { name: 'Elbil', engine: 'electric' },
  sports: { name: 'Sportbil', engine: 'sporty' },
  super: { name: 'Superbil', engine: 'sporty' },
  monster: { name: 'Monstertruck', engine: 'big' },
  // The small vehicles (group 10 of Robin's second list).
  bike: { name: 'Cykel', engine: 'none' },
  board: { name: 'Skateboard', engine: 'none' },
  kick: { name: 'Sparkcykel', engine: 'none' },
  moped: { name: 'Moped', engine: 'moped' },
};

// The prices (Robin, 2026-11-20: "It should take maybe 2-3 missions to buy a simple vehicle, and maybe like 10-15
// missions to buy a supercar"): set together with the jobs' pay in data/economy.js, each car about so many jobs at
// the level that opens it: the Volvo 240 three, the Saab six, the Porsche and the Koenigsegg fourteen.
export const CARS = [
  {
    id: 'up', name: 'Volkswagen up!', year: 2012, cls: 'small', price: 0, level: 1, paint: 0xf2f3f0,
    stats: { top: 115, accel: 7.5, brake: 14, grip: 1.0, steer: 1.05, mass: 0.9 },
    shape: { L: 3.54, W: 1.64, H: 1.49, wb: 2.42, wr: 0.3, sill: 0.24, belt: 0.98, hood: 0.92, nose: 0.66, tail: 0.86, rg: 0.04, rr: 0.16, rf: 0.6, wb0: 0.76, style: 'hatch', p: 3.4 },
  },
  {
    id: 'v240', name: 'Volvo 240 GL Kombi', year: 1988, cls: 'classic', price: 5000, level: 1, paint: 0x8a1f1f,
    stats: { top: 145, accel: 6.8, brake: 12, grip: 0.92, steer: 0.9, mass: 1.2 },
    shape: { L: 4.79, W: 1.71, H: 1.46, wb: 2.64, wr: 0.31, sill: 0.25, belt: 0.92, hood: 0.86, nose: 0.74, tail: 0.86, rg: 0.02, rr: 0.05, rf: 0.6, wb0: 0.69, style: 'wagon', p: 7 },
  },
  {
    id: 'saab900', name: 'Saab 900 Turbo', year: 1987, cls: 'classic', price: 14000, level: 3, paint: 0x1f2f4a,
    stats: { top: 170, accel: 9, brake: 13, grip: 1.0, steer: 0.95, mass: 1.1 },
    shape: { L: 4.69, W: 1.69, H: 1.42, wb: 2.52, wr: 0.31, sill: 0.25, belt: 0.92, hood: 0.88, nose: 0.68, tail: 0.88, rg: 0.06, rr: 0.26, rf: 0.6, wb0: 0.72, style: 'hatch', p: 4.5 },
  },
  {
    id: 'transporter', name: 'Volkswagen Transporter', year: 2021, cls: 'van', price: 22000, level: 4, paint: 0xe9e9e4,
    stats: { top: 145, accel: 6.2, brake: 12, grip: 0.9, steer: 0.85, mass: 1.6 },
    shape: { L: 4.9, W: 1.9, H: 1.97, wb: 3.0, wr: 0.33, sill: 0.3, belt: 1.15, hood: 1.08, nose: 0.8, tail: 1.1, rg: 0.01, rr: 0.02, rf: 0.8, wb0: 0.86, style: 'van', p: 6 },
  },
  {
    id: 'golf', name: 'Volkswagen Golf GTI', year: 2020, cls: 'hot', price: 36000, level: 5, paint: 0xc8102e,
    stats: { top: 175, accel: 11.5, brake: 16, grip: 1.15, steer: 1.05, mass: 1.0 },
    shape: { L: 4.28, W: 1.79, H: 1.44, wb: 2.63, wr: 0.33, sill: 0.22, belt: 0.95, hood: 0.92, nose: 0.68, tail: 0.88, rg: 0.05, rr: 0.18, rf: 0.6, wb0: 0.74, style: 'hatch', p: 3.6 },
  },
  {
    id: 'v70', name: 'Volvo V70', year: 2015, cls: 'estate', price: 30000, level: 6, paint: 0x5a6470,
    stats: { top: 170, accel: 8.6, brake: 14, grip: 1.0, steer: 0.95, mass: 1.25 },
    shape: { L: 4.82, W: 1.86, H: 1.55, wb: 2.82, wr: 0.33, sill: 0.25, belt: 1.0, hood: 0.95, nose: 0.72, tail: 0.95, rg: 0.03, rr: 0.08, rf: 0.6, wb0: 0.71, style: 'wagon', p: 3.4 },
  },
  {
    id: 'xc90', name: 'Volvo XC90', year: 2022, cls: 'suv', price: 70000, level: 9, paint: 0x2b2f36,
    stats: { top: 175, accel: 9.5, brake: 14, grip: 1.0, steer: 0.88, mass: 1.5 },
    shape: { L: 4.95, W: 1.96, H: 1.77, wb: 2.98, wr: 0.38, sill: 0.34, belt: 1.15, hood: 1.1, nose: 0.86, tail: 1.08, rg: 0.04, rr: 0.09, rf: 0.6, wb0: 0.72, style: 'suv', p: 3.6 },
  },
  {
    id: 'polestar2', name: 'Polestar 2', year: 2023, cls: 'electric', price: 70000, level: 10, paint: 0xd9d9d6,
    stats: { top: 190, accel: 14, brake: 16, grip: 1.1, steer: 1.0, mass: 1.3 },
    shape: { L: 4.61, W: 1.86, H: 1.48, wb: 2.74, wr: 0.34, sill: 0.25, belt: 0.98, hood: 0.92, nose: 0.7, tail: 0.95, rg: 0.12, rr: 0.3, rf: 0.6, wb0: 0.73, style: 'fastback', p: 3.2 },
  },
  // Three Teslas and a monster truck (Robin, 2026-11-21: "Add three teslas, a monstertruck"). Which three, their
  // prices, levels and numbers are mine: the Model 3, the Model Y and the Cybertruck, the three that look least
  // alike. The Cybertruck is heavy and is at home off the road.
  {
    id: 'model3', name: 'Tesla Model 3', year: 2024, cls: 'electric', price: 52000, level: 8, paint: 0xf2f3f0,
    stats: { top: 201, accel: 13, brake: 16, grip: 1.1, steer: 1.02, mass: 1.25 },
    shape: { L: 4.72, W: 1.85, H: 1.44, wb: 2.88, wr: 0.34, sill: 0.2, belt: 0.95, hood: 0.86, nose: 0.6, tail: 0.96, rg: 0.1, rr: 0.34, rf: 0.58, wb0: 0.76, style: 'fastback', p: 2.9 },
  },
  {
    id: 'modely', name: 'Tesla Model Y', year: 2024, cls: 'electric', price: 62000, level: 9, paint: 0x2a5ea8,
    stats: { top: 217, accel: 13.5, brake: 16, grip: 1.05, steer: 0.96, mass: 1.45 },
    shape: { L: 4.75, W: 1.92, H: 1.62, wb: 2.89, wr: 0.36, sill: 0.27, belt: 1.06, hood: 0.98, nose: 0.7, tail: 1.08, rg: 0.06, rr: 0.26, rf: 0.58, wb0: 0.77, style: 'fastback', p: 3.0 },
  },
  {
    id: 'cybertruck', name: 'Tesla Cybertruck', year: 2024, cls: 'electric', price: 150000, level: 15, paint: 0xc4c7cc, offRoad: 0.75,
    stats: { top: 180, accel: 16, brake: 15, grip: 1.0, steer: 0.82, mass: 2.2 },
    shape: { L: 5.68, W: 2.03, H: 1.79, wb: 3.63, wr: 0.44, sill: 0.4, belt: 1.2, hood: 1.16, nose: 1.0, tail: 1.2, rg: 0.04, rr: 0.52, rf: 0.56, wb0: 0.84, style: 'sedan', p: 9 },
  },
  {
    // A monster truck: a pickup's body high over four huge wheels. It goes where it likes (the grass costs it
    // little) and what it hits is sent flying; it is slow to turn and thirsty.
    id: 'monster', name: 'Monstertruck', year: 2019, cls: 'monster', price: 100000, level: 12, paint: 0xe2541c, offRoad: 0.92,
    stats: { top: 130, accel: 11, brake: 12, grip: 0.9, steer: 0.8, mass: 2.8 },
    shape: { L: 5.3, W: 2.4, H: 3.0, wb: 3.3, wr: 0.8, sill: 1.25, belt: 2.1, hood: 2.02, nose: 1.8, tail: 2.02, rg: 0.36, rr: 0.42, rf: 0.6, wb0: 0.7, style: 'sedan', p: 6, tw: 0.62, out: 0.3 },
  },
  {
    id: 'p911', name: 'Porsche 911', year: 2021, cls: 'sports', price: 130000, level: 14, paint: 0xf2b705,
    stats: { top: 250, accel: 17, brake: 19, grip: 1.3, steer: 1.1, mass: 1.0 },
    shape: { L: 4.52, W: 1.85, H: 1.3, wb: 2.45, wr: 0.34, sill: 0.18, belt: 0.86, hood: 0.78, nose: 0.6, tail: 0.84, rg: 0.12, rr: 0.36, rf: 0.6, wb0: 0.7, style: 'sports', p: 2.8 },
  },
  {
    // The made-up villa's car (Robin, 2026-11-20: "a green lambo"): to try there, to buy at the dealer.
    id: 'huracan', name: 'Lamborghini Huracán', year: 2020, cls: 'super', price: 190000, level: 17, paint: 0x35c94a,
    stats: { top: 285, accel: 20, brake: 21, grip: 1.4, steer: 1.1, mass: 1.0 },
    shape: { L: 4.52, W: 1.93, H: 1.17, wb: 2.62, wr: 0.35, sill: 0.14, belt: 0.8, hood: 0.7, nose: 0.48, tail: 0.88, rg: 0.2, rr: 0.36, rf: 0.6, wb0: 0.67, style: 'sports', p: 2.5 },
  },
  {
    id: 'jesko', name: 'Koenigsegg Jesko', year: 2022, cls: 'super', price: 280000, level: 20, paint: 0xe8e8e8,
    stats: { top: 300, accel: 22, brake: 22, grip: 1.45, steer: 1.1, mass: 0.95 },
    shape: { L: 4.61, W: 2.03, H: 1.21, wb: 2.7, wr: 0.36, sill: 0.15, belt: 0.82, hood: 0.72, nose: 0.5, tail: 0.92, rg: 0.22, rr: 0.38, rf: 0.6, wb0: 0.66, style: 'sports', p: 2.6 },
  },
];

// The small vehicles (Robin, 2026-11-20: "Other vehicles that should be in the game: bikes, skateboards, scooters,
// electric kickbikes. Start with 3 different models of each. Each with their own type of handling and crash
// physics. You should start with a car and a simple bike."): `ride` says which kind. They need no garage place
// (they stand in the hall). `engine` over the class's: an electric one hums. In `shape`, `pwb` is the wheelbase the
// steering reckons with (a real skateboard's 40 cm would spin on the spot). The numbers are mine.
const ride = (id, name, kind, price, level, paint, top, accel, extra = {}) => ({
  id, name, year: 2024, cls: kind, ride: kind, price, level, paint, engine: extra.engine,
  stats: { top, accel, brake: extra.brake ?? 7, grip: extra.grip ?? 1.0, steer: extra.steer ?? 0.8, mass: extra.mass ?? 0.09 },
  offRoad: extra.offRoad ?? 0.75,
  shape: { style: kind, ...(kind === 'bike' ? { L: 1.8, W: 0.6, H: 1.6, wb: 1.1, pwb: 1.3, wr: 0.34 } : kind === 'moped' ? { L: 1.85, W: 0.7, H: 1.5, wb: 1.25, pwb: 1.4, wr: 0.24 } : kind === 'kick' ? { L: 1.1, W: 0.55, H: 1.7, wb: 0.8, pwb: 1.2, wr: 0.1 } : { L: 0.84, W: 0.55, H: 1.6, wb: 0.46, pwb: 1.2, wr: 0.045 }), ...(extra.shape || {}) },
});
export const RIDES = [
  ride('cykel', 'Standardcykel', 'bike', 900, 1, 0x2f6fde, 27, 3.0),
  ride('mtb', 'Mountainbike', 'bike', 2500, 2, 0xe2541c, 33, 3.6, { grip: 1.2, offRoad: 1.0, brake: 9 }),
  ride('racer', 'Racercykel', 'bike', 6000, 3, 0xf2f3f0, 46, 4.2, { steer: 0.7, offRoad: 0.5, brake: 8 }),
  // The boards (Robin, 2026-11-21: "Skateboard looks and feels bad"): each its own size; the wheels are drawn a
  // little bigger than life. The street board is quick to turn, the long one faster and steadier with bigger, softer
  // wheels, the electric one needs no foot. Mine.
  ride('board', 'Skateboard', 'board', 600, 1, 0xd94f4f, 24, 2.6, { brake: 4.5, steer: 1.0, mass: 0.07, offRoad: 0.35 }),
  ride('longboard', 'Longboard', 'board', 1200, 1, 0x14b8a6, 32, 2.6, { brake: 4.5, steer: 0.72, mass: 0.07, offRoad: 0.4, shape: { L: 1.12, wb: 0.74, pwb: 1.5, wr: 0.055 } }),
  ride('elboard', 'Elskateboard', 'board', 5000, 3, 0xf2b705, 38, 4.5, { brake: 7, steer: 0.85, mass: 0.08, offRoad: 0.45, engine: 'electric', shape: { L: 0.96, wb: 0.62, pwb: 1.35, wr: 0.062 } }),
  ride('spark', 'Sparkcykel', 'kick', 500, 1, 0x84cc16, 17, 2.4, { brake: 5, steer: 1.0, offRoad: 0.4 }),
  ride('elspark', 'Elsparkcykel', 'kick', 3000, 2, 0x38bdf8, 25, 4.5, { brake: 7, offRoad: 0.45, engine: 'electric' }),
  ride('elsparkpro', 'Elsparkcykel Pro', 'kick', 8000, 4, 0x15171a, 42, 6.5, { brake: 9, grip: 1.1, offRoad: 0.5, engine: 'electric' }),
  ride('moped', 'Moped klass 2', 'moped', 4000, 1, 0xc8102e, 30, 3.5, { mass: 0.14, brake: 8 }),
  ride('eumoped', 'EU-moped', 'moped', 9000, 3, 0x1d4ed8, 48, 5, { mass: 0.15, brake: 9 }),
  ride('vespa', 'Vespa 125', 'moped', 18000, 5, 0x9fd8c4, 88, 7.5, { mass: 0.18, brake: 11, grip: 1.1 }),
];
/** The engine a vehicle sounds like and drinks like: its own, or its class's. */
export const engineOf = (model) => model.engine || CAR_CLASSES[model.cls].engine;

// Every vehicle by its id: the cars and the small ones.
export const CAR_BY_ID = Object.fromEntries([...CARS, ...RIDES].map((c) => [c.id, c]));

// The parts the garage fits (step 9): what shows on the car. Rims by design, spoilers, and the rest.
export const RIMS = ['steel', 'five', 'mesh', 'turbine', 'split', 'aero'];
export const SPOILERS = ['none', 'lip', 'wing', 'gt'];
// Ready-made decals for the roof (Robin, 2026-11-20: "adding pre-made decals").
export const DECALS = ['flames', 'star', 'seven', 'checker', 'bolt'];
// The parts that are things he owns and moves between his cars ("Vehicle parts should be things you own, so they
// are swappable between vehicles"): a set of rims, a spoiler, a roof box. Paint, tint, lowering and the engine's
// work stay with the car they were done on.
export const OWNED_PARTS = ['rim', 'spoiler', 'roofbox'];
// And of the engine's tab, what is a thing and not work (Robin, 2026-11-21, asked whether these should move too:
// "That which makes sense i guess"): a set of tyres and a set of brakes, by their level. The engine's tune and the
// weight taken out are work done on one car and stay with it. Mine.
export const OWNED_PERF = ['tyres', 'brakes'];
/** True when a car's part of an owned kind is the one it came with (or none): nothing to take off and keep. */
export function stockPart(model, kind, value) {
  if (kind === 'spoiler') return value === 'none' || !value;
  if (kind === 'roofbox') return !value;
  if (kind === 'rim') return value === defaultLook(model).rim;
  return true;
}

/** A car's look as bought: its own paint, the first rims, nothing fitted. */
export function defaultLook(model) {
  return { paint: model.paint, finish: 'gloss', rim: model.cls === 'classic' ? 'turbine' : model.cls === 'small' || model.cls === 'van' ? 'steel' : 'five', rimColor: 0xc9ccd1, spoiler: 'none', lower: 0, tint: 0, stripes: null, decal: null, roofbox: false, plate: 'MRD 001' };
}

// The engine, tyres, brakes and weight in levels 0..3, each a step on the car's own numbers (step 9).
export const PERF_STEP = { engine: { top: 0.06, accel: 0.12 }, tyres: { grip: 0.08, steer: 0.03 }, brakes: { brake: 0.12 }, weight: { accel: 0.05, mass: -0.05 } };

/**
 * The simulation's numbers for a car with its upgrades: top speed (m/s), pull, brake, wheelbase, length and width (the body for the walls),
 * how far the wheels turn, how much the tail slides and how fast the grip catches it. `base` is the simulation's own
 * defaults (`CAR` in sim/car.js), passed in so this file needs nothing from the simulation.
 */
export function physicsOf(model, perf = {}, base = {}) {
  const s = { ...model.stats };
  for (const [part, level] of Object.entries(perf)) {
    const step = PERF_STEP[part];
    if (!step || !level) continue;
    for (const [k, v] of Object.entries(step)) s[k] = s[k] * (1 + v * level);
  }
  const sh = model.shape;
  // A small vehicle: light (a hard hit and the rider is off), barely backs up, and at home off the road.
  const small = model.ride ? { light: true, maxReverse: 1.5, offRoadFactor: model.offRoad ?? 0.75, offRoadDrag: 0.6, driftMax: 0.25, bounce: 0.1 } : {};
  // Without an engine it glides: little is lost when he stops pedalling or kicking. A board and a kick-scooter are
  // pushed with a foot, a kick every 0.85 s; a board is steered by leaning, so it comes into its turn more slowly
  // than a wheel is turned. Mine, until Robin has felt them.
  // A car at home off the road (the Cybertruck, the monster truck) keeps most of its speed on the grass.
  if (!model.ride && model.offRoad) Object.assign(small, { offRoadFactor: model.offRoad, offRoadDrag: 1 });
  if (model.ride && engineOf(model) === 'none') Object.assign(small, { rolling: 0.22, drag: 0.07 });
  if (engineOf(model) === 'none' && (model.ride === 'board' || model.ride === 'kick')) small.push = 0.85;
  if (model.ride === 'board') Object.assign(small, { steerRate: 3.6, driftMax: 0.3, hops: true });
  return {
    ...base,
    ...small,
    length: sh.L,
    width: sh.W,
    wheelbase: sh.pwb || sh.wb,
    maxSpeed: s.top / 3.6,
    accel: s.accel,
    brake: s.brake,
    steerMax: (base.steerMax ?? 0.55) * s.steer,
    steerMin: (base.steerMin ?? 0.16) * s.steer,
    grip: (base.grip ?? 4) * s.grip,
    driftGain: (base.driftGain ?? 0.55) / s.grip,
    mass: s.mass,
  };
}
