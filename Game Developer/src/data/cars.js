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
  // The fun ones and the achievements' cars (Robin, 2026-11-21).
  bus: { name: 'Buss', engine: 'big' },
  limo: { name: 'Limousin', engine: 'big' },
  race: { name: 'Tävlingsbil', engine: 'sporty' },
  rocket: { name: 'Raketbil', engine: 'sporty' },
  kart: { name: 'Gokart', engine: 'small' },
  mower: { name: 'Åkgräsklippare', engine: 'small' },
  golf: { name: 'Golfbil', engine: 'electric' },
  mc: { name: 'Motorcykel', engine: 'sporty' },
  cart: { name: 'Kundvagn', engine: 'none' },
  tractor: { name: 'Traktor', engine: 'big' },
  police: { name: 'Polisbil', engine: 'big' },
  // The small vehicles (group 10 of Robin's second list).
  bike: { name: 'Cykel', engine: 'none' },
  board: { name: 'Skateboard', engine: 'none' },
  kick: { name: 'Sparkcykel', engine: 'none' },
  moped: { name: 'Moped', engine: 'moped' },
  // Miami's fun ones (Robin, 2026-11-30: "typical fun vehicles that would be in Miami, like buggys, tricycles,
  // spyder etc").
  buggy: { name: 'Strandbuggy', engine: 'sporty' },
  slingshot: { name: 'Trehjuling', engine: 'sporty' },
  spyder: { name: 'Trehjulig MC', engine: 'sporty' },
  trike: { name: 'Trike', engine: 'big' },
  quad: { name: 'Fyrhjuling', engine: 'sporty' },
  jeep: { name: 'Öppen jeep', engine: 'big' },
  // And what goes on the water (Robin, 2026-11-30: "different types of boats and other water vehicles").
  jetski: { name: 'Vattenskoter', engine: 'sporty' },
  rib: { name: 'Gummibåt', engine: 'small' },
  boat: { name: 'Motorbåt', engine: 'big' },
  racer: { name: 'Racerbåt', engine: 'sporty' },
  yacht: { name: 'Yacht', engine: 'big' },
  airboat: { name: 'Sumpbåt', engine: 'big' },
  pedalo: { name: 'Trampbåt', engine: 'none' },
  kayak: { name: 'Kajak', engine: 'none' },
};

// The prices (Robin, 2026-11-20: "It should take maybe 2-3 missions to buy a simple vehicle, and maybe like 10-15
// missions to buy a supercar"): set together with the jobs' pay in data/economy.js, each car about so many jobs at
// the level that opens it: the Volvo 240 three, the Saab six, the Porsche and the Koenigsegg fourteen.
export const CARS = [
  {
    id: 'up', name: 'Volkswagen up!', year: 2012, cls: 'small', price: 4800, level: 1, paint: 0xf2f3f0,
    stats: { top: 115, accel: 7.5, brake: 14, grip: 1.0, steer: 1.05, mass: 0.9 },
    shape: { L: 3.54, W: 1.64, H: 1.49, wb: 2.42, wr: 0.3, sill: 0.24, belt: 0.98, hood: 0.92, nose: 0.66, tail: 0.86, rg: 0.04, rr: 0.16, rf: 0.6, wb0: 0.76, style: 'hatch', p: 3.4 },
  },
  {
    // The starting car (Robin, 2026-12-13: "add a Volkswagen passat (white) to the game. Look up reference pictures
    // and try to make it look as similar as possible. Then give my character that car, and also make it the
    // starting car for new players"). Which Passat is mine: the estate of 2015 to 2019 (the B8 Variant), the one
    // most often seen in Sweden, in its real length, width, height and wheelbase, with its own face
    // (view/car/exotic.js). No price new, as the Up had none: it is given, not sold. Its numbers are mine: a
    // little over the Up's, under the first cars he buys; and it is as cheap to fill, mend and tune as the Up was
    // (`engine`, `factor`), so a new game's money is what it was.
    id: 'passat', name: 'Volkswagen Passat Kombi', year: 2017, cls: 'estate', price: 0, level: 1, paint: 0xf4f5f2, detail: 'passat', engine: 'small', factor: 1,
    look: { rim: 'split', rimColor: 0xb9bec5 },
    stats: { top: 135, accel: 7.6, brake: 14, grip: 1.0, steer: 0.98, mass: 1.15 },
    shape: { L: 4.77, W: 1.83, H: 1.46, wb: 2.79, wr: 0.335, sill: 0.24, belt: 1.0, hood: 0.95, nose: 0.66, tail: 0.84, rg: 0.03, rr: 0.11, rf: 0.6, wb0: 0.72, style: 'wagon', p: 3.8, fo: 0.47, cabB: 0.95, cabT: 0.8, rails: 'bright', fin: true,
      top: [[0, 0.96], [0.008, 1.0], [0.03, 1.0], [0.4, 0.98], [0.72, 0.95], [0.88, 0.87], [0.975, 0.78], [1, 0.73]],
      bot: [[0, 0.3], [0.025, 0.24], [0.975, 0.24], [1, 0.28]],
      plan: [[0, 0.95], [0.04, 0.99], [0.12, 1.0], [0.82, 1.0], [0.94, 0.97], [1, 0.91]] },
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
  // Fun ones for the road (Robin, 2026-11-21: "Add some fun ones that you drive on road"), at the dealer like any
  // car. Mine: an EPA tractor (a Swedish teenager's car, an old Volvo cut to a pickup and held to 30 km/h, with
  // the slow vehicle's triangle on its tail) and a raggarbil (a long American cruiser of the fifties).
  {
    id: 'epa', name: 'EPA-traktor', year: 1979, cls: 'classic', price: 6000, level: 1, paint: 0x2f6b3a, extra: 'epa',
    stats: { top: 30, accel: 5, brake: 10, grip: 0.9, steer: 0.9, mass: 1.15 },
    shape: { L: 4.6, W: 1.71, H: 1.46, wb: 2.64, wr: 0.31, sill: 0.27, belt: 0.92, hood: 0.86, nose: 0.74, tail: 0.9, rg: 0.36, rr: 0.4, rf: 0.6, wb0: 0.69, style: 'sedan', p: 7 },
  },
  {
    id: 'raggar', name: 'Raggarbil', year: 1959, cls: 'classic', price: 42000, level: 7, paint: 0x2fb5b0,
    stats: { top: 165, accel: 8, brake: 11, grip: 0.85, steer: 0.75, mass: 1.7 },
    shape: { L: 5.7, W: 2.03, H: 1.42, wb: 3.3, wr: 0.36, sill: 0.22, belt: 0.9, hood: 0.88, nose: 0.78, tail: 0.86, rg: 0.2, rr: 0.33, rf: 0.55, wb0: 0.66, style: 'sedan', p: 5 },
  },
  // The achievements' vehicles (`unlock`: sold only once its achievement is done; data/achievements.js). Their
  // level is 1: the achievement is the gate.
  {
    id: 'rally', name: 'Volvo 240 Rally', year: 1985, cls: 'race', price: 35000, level: 1, paint: 0xf2f3f0, unlock: true, offRoad: 0.85,
    look: { decal: 'seven', spoiler: 'lip', rimColor: 0xf2b705 },
    stats: { top: 195, accel: 13.5, brake: 17, grip: 1.25, steer: 1.1, mass: 1.05 },
    shape: { L: 4.79, W: 1.71, H: 1.44, wb: 2.64, wr: 0.32, sill: 0.27, belt: 0.92, hood: 0.86, nose: 0.74, tail: 0.88, rg: 0.14, rr: 0.26, rf: 0.6, wb0: 0.69, style: 'sedan', p: 7 },
  },
  {
    // Open wheels, a wing at each end: the most grip in the game.
    id: 'formel', name: 'Formelbil', year: 2023, cls: 'race', price: 150000, level: 1, paint: 0xd61f26, unlock: true, extra: 'formel',
    look: { spoiler: 'gt' },
    stats: { top: 320, accel: 26, brake: 26, grip: 1.7, steer: 1.15, mass: 0.6 },
    shape: { L: 5.0, W: 1.0, cw: 1.8, H: 0.98, wb: 3.2, wr: 0.3, sill: 0.13, belt: 0.62, hood: 0.52, nose: 0.26, tail: 0.6, rg: 0.26, rr: 0.38, rf: 0.44, wb0: 0.52, style: 'sports', p: 3, tw: 0.34, out: 0.42 },
  },
  {
    // A jet on wheels: nothing is faster in a straight line, and it hardly turns.
    id: 'raket', name: 'Raketbil', year: 2025, cls: 'rocket', price: 250000, level: 1, paint: 0x1d4ed8, unlock: true, extra: 'raket',
    stats: { top: 350, accel: 30, brake: 20, grip: 1.2, steer: 0.55, mass: 1.2 },
    shape: { L: 7.4, W: 1.3, cw: 1.9, H: 1.1, wb: 5.0, wr: 0.32, sill: 0.13, belt: 0.7, hood: 0.6, nose: 0.3, tail: 0.72, rg: 0.3, rr: 0.4, rf: 0.46, wb0: 0.52, style: 'sports', p: 2.4, tw: 0.3, out: 0.35 },
  },
  {
    id: 'limo', name: 'Limousin', year: 2018, cls: 'limo', price: 90000, level: 1, paint: 0x15171a, unlock: true,
    look: { tint: 2 },
    stats: { top: 180, accel: 8, brake: 13, grip: 0.95, steer: 0.8, mass: 2.2 },
    shape: { L: 8.2, W: 1.95, H: 1.48, wb: 5.6, wr: 0.35, sill: 0.22, belt: 0.95, hood: 0.9, nose: 0.74, tail: 0.92, rg: 0.08, rr: 0.14, rf: 0.72, wb0: 0.8, style: 'sedan', p: 3.6 },
  },
  {
    id: 'buss', name: 'Sightseeingbuss', year: 2016, cls: 'bus', price: 60000, level: 1, paint: 0xc8102e, unlock: true,
    stats: { top: 95, accel: 4.5, brake: 10, grip: 0.9, steer: 0.95, mass: 3.2 },
    shape: { L: 10.5, W: 2.5, H: 3.1, wb: 5.6, wr: 0.5, sill: 0.36, belt: 1.45, hood: 1.4, nose: 1.15, tail: 1.45, rg: 0.005, rr: 0.012, rf: 0.93, wb0: 0.97, style: 'van', p: 7 },
  },
  {
    id: 'guld', name: 'Lamborghini i guld', year: 2022, cls: 'super', price: 300000, level: 1, paint: 0xd9a514, unlock: true,
    stats: { top: 295, accel: 21, brake: 22, grip: 1.42, steer: 1.1, mass: 1.0 },
    shape: { L: 4.52, W: 1.93, H: 1.17, wb: 2.62, wr: 0.35, sill: 0.14, belt: 0.8, hood: 0.7, nose: 0.48, tail: 0.88, rg: 0.2, rr: 0.36, rf: 0.6, wb0: 0.67, style: 'sports', p: 2.5 },
  },
  {
    // Hidden in the town: a police car, blue lamps on its roof.
    id: 'polis', name: 'Polisbil', year: 2021, cls: 'police', price: 55000, level: 1, paint: 0xf2f3f0, unlock: true, extra: 'polis',
    stats: { top: 230, accel: 13, brake: 17, grip: 1.15, steer: 1.0, mass: 1.3 },
    shape: { L: 4.82, W: 1.86, H: 1.55, wb: 2.82, wr: 0.33, sill: 0.25, belt: 1.0, hood: 0.95, nose: 0.72, tail: 0.95, rg: 0.03, rr: 0.08, rf: 0.6, wb0: 0.71, style: 'wagon', p: 3.4 },
  },
  {
    // Hidden in the town: an ice-cream van with a cone on its roof.
    id: 'glassbil', name: 'Glassbil', year: 2005, cls: 'van', price: 18000, level: 1, paint: 0xbfe6f5, unlock: true, extra: 'glass',
    stats: { top: 105, accel: 5.5, brake: 11, grip: 0.9, steer: 0.85, mass: 1.6 },
    shape: { L: 4.9, W: 1.9, H: 2.1, wb: 3.0, wr: 0.33, sill: 0.3, belt: 1.15, hood: 1.08, nose: 0.8, tail: 1.1, rg: 0.01, rr: 0.02, rf: 0.8, wb0: 0.86, style: 'van', p: 6 },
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

// Miami's sports cars (Robin, 2026-11-30: "Lets add Miami to the available towns. With new fancy sports cars. Work
// extra hard on making the sports cars look like they do in real life (look up reference pictures)"). Which cars
// are mine: the two posters of the eighties (a white Testarossa, a red Countach), America's own (a Corvette, an
// open Mustang), today's exotics (a Ferrari F8, a McLaren 720S, an Aventador SVJ, a Bugatti Chiron) and the big
// square Mercedes that stands outside every hotel there. `town`: sold at that town's dealers only (his once
// bought, wherever he drives). Each has its real length, width, height and wheelbase, and its own lines:
//   top   the body's top edge from the tail (u 0) to the nose (u 1), [u, metres]
//   roof  the glasshouse's top from the rear glass's foot to the windscreen's
//   plan  the half width along the car as a share of W / 2 (the hips, the waist, the nose)
//   cabB, cabT  the glasshouse's width at its foot and at the roof, as shares of the body's
//   fo    the share of the overhangs that is in front of the front axle
//   rearDeck 'louvre': the rear glass is a black slatted engine cover; `open`: no roof, the driver seen
//   detail  the lamps, grilles, intakes, wings and pipes of that car (view/car/exotic.js)
// The prices, levels and driving numbers are mine.
CARS.push(
  {
    id: 'mustang', name: 'Ford Mustang GT Cabriolet', year: 2024, cls: 'sports', price: 85000, level: 8, paint: 0x1479d8, town: 'miami', detail: 'mustang',
    look: { stripes: 0xf4f4f0, rim: 'split', rimColor: 0x2b2d33 },
    stats: { top: 250, accel: 14.5, brake: 17, grip: 1.2, steer: 1.0, mass: 1.25 },
    shape: { L: 4.81, W: 1.92, H: 1.39, wb: 2.72, wr: 0.345, sill: 0.2, belt: 1.0, hood: 1.02, nose: 0.76, tail: 0.94, rg: 0.19, rr: 0.48, rf: 0.5, wb0: 0.6, style: 'sports', p: 3.6, fo: 0.445, open: true, cabB: 0.9, cabT: 0.78,
      top: [[0, 0.9], [0.015, 1.01], [0.17, 1.03], [0.6, 1.02], [0.86, 0.95], [0.97, 0.86], [1, 0.76]],
      roof: [[0.19, 1.03], [0.5, 1.39], [0.5, 1.39], [0.6, 1.02]],
      plan: [[0, 0.9], [0.06, 0.98], [0.2, 1.0], [0.5, 0.97], [0.8, 1.0], [0.94, 0.95], [1, 0.84]] },
  },
  {
    id: 'g63', name: 'Mercedes-AMG G 63', year: 2023, cls: 'suv', price: 105000, level: 10, paint: 0x17191c, town: 'miami', detail: 'g63', offRoad: 0.8,
    look: { rim: 'split', rimColor: 0x2b2d33 },
    stats: { top: 220, accel: 15, brake: 16, grip: 1.05, steer: 0.86, mass: 1.9 },
    shape: { L: 4.87, W: 1.98, H: 1.97, wb: 2.89, wr: 0.42, sill: 0.42, belt: 1.32, hood: 1.3, nose: 1.22, tail: 1.3, rg: 0.008, rr: 0.02, rf: 0.6, wb0: 0.665, style: 'suv', p: 10, fo: 0.47, cabB: 0.97, cabT: 0.9,
      plan: [[0, 0.97], [0.04, 1.0], [0.95, 1.0], [1, 0.95]] },
  },
  {
    id: 'c8', name: 'Chevrolet Corvette Stingray', year: 2023, cls: 'sports', price: 120000, level: 11, paint: 0xf7b500, town: 'miami', detail: 'c8',
    look: { rim: 'split', rimColor: 0x2b2d33 },
    stats: { top: 270, accel: 18, brake: 20, grip: 1.35, steer: 1.1, mass: 1.1 },
    shape: { L: 4.63, W: 1.93, H: 1.23, wb: 2.72, wr: 0.345, sill: 0.14, belt: 0.98, hood: 0.86, nose: 0.5, tail: 0.96, rg: 0.09, rr: 0.42, rf: 0.56, wb0: 0.71, style: 'sports', p: 3.4, fo: 0.5, cabB: 0.86, cabT: 0.66, rearDeck: 'glass', smooth: true, roofGlass: true,
      top: [[0, 0.76], [0.02, 0.96], [0.2, 0.99], [0.71, 0.86], [0.88, 0.71], [0.97, 0.58], [1, 0.5]],
      roof: [[0.09, 0.98], [0.42, 1.2], [0.56, 1.23], [0.71, 0.87]],
      plan: [[0, 0.9], [0.08, 1.0], [0.28, 1.0], [0.45, 0.92], [0.6, 0.93], [0.8, 0.97], [0.93, 0.88], [1, 0.62]] },
  },
  {
    id: 'testarossa', name: 'Ferrari Testarossa', year: 1986, cls: 'super', price: 160000, level: 13, paint: 0xf4f4f0, town: 'miami', detail: 'testarossa',
    look: { rim: 'five', rimColor: 0xd9dbde },
    stats: { top: 290, accel: 16.5, brake: 19, grip: 1.3, steer: 1.05, mass: 1.15 },
    shape: { L: 4.49, W: 1.98, H: 1.13, wb: 2.55, wr: 0.325, sill: 0.14, belt: 0.92, hood: 0.79, nose: 0.5, tail: 0.86, rg: 0.26, rr: 0.4, rf: 0.52, wb0: 0.67, style: 'sports', p: 4.6, fo: 0.52, cabB: 0.82, cabT: 0.64, rearDeck: 'louvre', tw: 0.3,
      top: [[0, 0.82], [0.02, 0.9], [0.3, 0.92], [0.67, 0.79], [0.82, 0.67], [0.95, 0.55], [1, 0.5]],
      roof: [[0.26, 0.92], [0.4, 1.13], [0.52, 1.13], [0.67, 0.79]],
      plan: [[0, 0.95], [0.06, 1.0], [0.3, 1.0], [0.45, 0.93], [0.6, 0.88], [0.85, 0.87], [0.96, 0.83], [1, 0.76]] },
  },
  {
    id: 'countach', name: 'Lamborghini Countach', year: 1988, cls: 'super', price: 200000, level: 15, paint: 0xc4120f, town: 'miami', detail: 'countach',
    look: { rim: 'mesh', rimColor: 0xd9dbde },
    stats: { top: 295, accel: 17.5, brake: 19, grip: 1.3, steer: 1.0, mass: 1.1 },
    shape: { L: 4.14, W: 2.0, H: 1.07, wb: 2.45, wr: 0.32, sill: 0.13, belt: 0.93, hood: 0.69, nose: 0.42, tail: 0.84, rg: 0.2, rr: 0.36, rf: 0.5, wb0: 0.7, style: 'sports', p: 6.5, fo: 0.56, cabB: 0.8, cabT: 0.6, rearDeck: 'louvre', tw: 0.32,
      top: [[0, 0.78], [0.025, 0.9], [0.25, 0.93], [0.7, 0.69], [0.85, 0.57], [0.96, 0.46], [1, 0.42]],
      roof: [[0.2, 0.93], [0.36, 1.07], [0.5, 1.07], [0.7, 0.69]],
      plan: [[0, 0.9], [0.06, 1.0], [0.3, 1.0], [0.48, 0.9], [0.75, 0.9], [0.92, 0.85], [1, 0.76]] },
  },
  {
    id: 'f8', name: 'Ferrari F8 Tributo', year: 2021, cls: 'super', price: 230000, level: 16, paint: 0xb40a0a, town: 'miami', detail: 'f8',
    look: { rim: 'five', rimColor: 0x8d9299 },
    stats: { top: 305, accel: 21, brake: 22, grip: 1.45, steer: 1.12, mass: 1.0 },
    shape: { L: 4.61, W: 1.98, H: 1.21, wb: 2.65, wr: 0.345, sill: 0.13, belt: 0.98, hood: 0.84, nose: 0.48, tail: 0.98, rg: 0.1, rr: 0.42, rf: 0.54, wb0: 0.71, style: 'sports', p: 3.0, fo: 0.56, cabB: 0.84, cabT: 0.64, rearDeck: 'glass', smooth: true,
      top: [[0, 0.74], [0.02, 0.98], [0.06, 1.0], [0.28, 0.98], [0.71, 0.84], [0.9, 0.66], [0.97, 0.56], [1, 0.48]],
      roof: [[0.1, 0.99], [0.42, 1.2], [0.54, 1.21], [0.71, 0.85]],
      plan: [[0, 0.88], [0.08, 1.0], [0.3, 1.0], [0.48, 0.91], [0.62, 0.92], [0.82, 0.96], [0.94, 0.86], [1, 0.64]] },
  },
  {
    id: 'm720s', name: 'McLaren 720S', year: 2020, cls: 'super', price: 260000, level: 17, paint: 0xf26400, town: 'miami', detail: 'm720s',
    look: { rim: 'split', rimColor: 0x2b2d33 },
    stats: { top: 310, accel: 22, brake: 22, grip: 1.45, steer: 1.12, mass: 0.95 },
    shape: { L: 4.54, W: 1.93, H: 1.2, wb: 2.67, wr: 0.345, sill: 0.13, belt: 0.98, hood: 0.82, nose: 0.48, tail: 0.96, rg: 0.08, rr: 0.42, rf: 0.54, wb0: 0.73, style: 'sports', p: 2.8, fo: 0.57, cabB: 0.82, cabT: 0.58, rearDeck: 'glass', smooth: true, roofGlass: true,
      top: [[0, 0.72], [0.02, 0.96], [0.25, 0.98], [0.73, 0.82], [0.9, 0.66], [0.97, 0.56], [1, 0.48]],
      roof: [[0.08, 0.98], [0.42, 1.19], [0.54, 1.2], [0.73, 0.83]],
      plan: [[0, 0.86], [0.08, 0.99], [0.28, 1.0], [0.48, 0.9], [0.62, 0.9], [0.82, 0.97], [0.94, 0.86], [1, 0.6]] },
  },
  {
    id: 'svj', name: 'Lamborghini Aventador SVJ', year: 2021, cls: 'super', price: 300000, level: 18, paint: 0x5a1fb0, town: 'miami', detail: 'svj',
    look: { rim: 'split', rimColor: 0x2b2d33 },
    stats: { top: 315, accel: 22.5, brake: 23, grip: 1.5, steer: 1.08, mass: 1.1 },
    shape: { L: 4.94, W: 2.1, H: 1.14, wb: 2.7, wr: 0.35, sill: 0.12, belt: 0.93, hood: 0.73, nose: 0.43, tail: 0.88, rg: 0.19, rr: 0.4, rf: 0.52, wb0: 0.72, style: 'sports', p: 5, fo: 0.55, cabB: 0.8, cabT: 0.58, rearDeck: 'louvre', tw: 0.33,
      top: [[0, 0.7], [0.02, 0.9], [0.27, 0.93], [0.72, 0.73], [0.88, 0.6], [0.96, 0.5], [1, 0.43]],
      roof: [[0.19, 0.93], [0.4, 1.14], [0.52, 1.14], [0.72, 0.73]],
      plan: [[0, 0.88], [0.07, 1.0], [0.3, 1.0], [0.47, 0.9], [0.62, 0.9], [0.82, 0.95], [0.94, 0.88], [1, 0.7]] },
  },
  {
    id: 'chiron', name: 'Bugatti Chiron', year: 2020, cls: 'super', price: 390000, level: 20, paint: 0x1f63d6, paint2: 0x0b1c46, town: 'miami', detail: 'chiron',
    look: { rim: 'turbine', rimColor: 0xb9bec5 },
    stats: { top: 345, accel: 25, brake: 24, grip: 1.5, steer: 1.05, mass: 1.3 },
    shape: { L: 4.54, W: 2.04, H: 1.21, wb: 2.71, wr: 0.36, sill: 0.13, belt: 1.02, hood: 0.9, nose: 0.56, tail: 0.94, rg: 0.1, rr: 0.42, rf: 0.54, wb0: 0.69, style: 'sports', p: 2.7, fo: 0.52, cabB: 0.84, cabT: 0.64, rearDeck: 'glass', smooth: true, two: [0.5, 0.42],
      top: [[0, 0.76], [0.02, 0.98], [0.26, 1.02], [0.69, 0.9], [0.88, 0.77], [0.97, 0.65], [1, 0.56]],
      roof: [[0.1, 1.01], [0.42, 1.2], [0.54, 1.21], [0.69, 0.91]],
      plan: [[0, 0.9], [0.08, 1.0], [0.3, 1.0], [0.5, 0.94], [0.7, 0.96], [0.9, 0.93], [1, 0.76]] },
  },
);

// The small vehicles (Robin, 2026-11-20: "Other vehicles that should be in the game: bikes, skateboards, scooters,
// electric kickbikes. Start with 3 different models of each. Each with their own type of handling and crash
// physics. You should start with a car and a simple bike."): `ride` says which kind. They need no garage place
// (they stand in the hall). `engine` over the class's: an electric one hums. In `shape`, `pwb` is the wheelbase the
// steering reckons with (a real skateboard's 40 cm would spin on the spot). The numbers are mine.
const ride = (id, name, kind, price, level, paint, top, accel, extra = {}) => ({
  id, name, year: 2024, cls: kind, ride: kind, price, level, paint, engine: extra.engine, solid: !!extra.solid,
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
// More small ones with a rider (Robin, 2026-11-21: fun ones for the road, and "fun stupid ones" to find). A
// go-kart and a motorcycle at the dealer; a ride-on lawn mower and a golf cart hidden in the town. `solid`: on
// four wheels, so the rider never falls off and it does not lean. Mine.
export const MORE_RIDES = [
  ride('gokart', 'Gokart', 'kart', 9000, 2, 0xe2541c, 85, 12, { solid: true, grip: 1.5, steer: 1.2, mass: 0.2, brake: 14, offRoad: 0.4, shape: { L: 1.9, W: 1.3, H: 1.1, wb: 1.15, pwb: 1.3, wr: 0.14 } }),
  ride('mc', 'Motorcykel', 'mc', 28000, 5, 0x15171a, 180, 16, { grip: 1.2, steer: 0.75, mass: 0.25, brake: 15, offRoad: 0.5, shape: { L: 2.1, W: 0.8, H: 1.5, wb: 1.45, pwb: 1.6, wr: 0.31 } }),
  { ...ride('mower', 'Åkgräsklippare', 'mower', 3000, 1, 0x2f8f3a, 14, 2.5, { solid: true, steer: 1.1, mass: 0.25, brake: 6, offRoad: 1.0, shape: { L: 1.8, W: 1.0, H: 1.3, wb: 1.2, pwb: 1.3, wr: 0.2 } }), unlock: true },
  { ...ride('golfbil', 'Golfbil', 'golf', 6000, 1, 0xf2f3f0, 28, 4, { solid: true, steer: 1.0, mass: 0.4, brake: 8, offRoad: 0.9, shape: { L: 2.4, W: 1.2, H: 1.9, wb: 1.7, pwb: 1.7, wr: 0.2 } }), unlock: true },
];
// And from the second round of achievements (2026-11-21): a BMX and a pro board that jump higher (`hop`, the speed
// up off the ground), given for tricks; a shopping trolley (pushed with a foot, as a kick-scooter is) and a
// tractor, hidden in the town.
MORE_RIDES.push(
  { ...ride('bmx', 'BMX-cykel', 'bike', 4000, 1, 0xf2b705, 34, 4.2, { brake: 10, steer: 1.05, offRoad: 0.8 }), unlock: true, hop: 5.3 },
  { ...ride('proboard', 'Proffsbräda', 'board', 3500, 1, 0x7c3aed, 30, 3.2, { brake: 5, steer: 1.05, mass: 0.07, offRoad: 0.4 }), unlock: true, hop: 5.3 },
  { ...ride('kundvagn', 'Kundvagn', 'cart', 400, 1, 0xc9ccd1, 16, 2.2, { solid: true, steer: 1.1, brake: 4, mass: 0.1, offRoad: 0.3, shape: { L: 1.3, W: 0.75, H: 1.6, wb: 0.8, pwb: 1.1, wr: 0.07 } }), unlock: true },
  { ...ride('traktor', 'Traktor', 'tractor', 25000, 1, 0xc8102e, 40, 4, { solid: true, steer: 0.9, mass: 1.2, brake: 8, offRoad: 1.0, shape: { L: 3.2, W: 1.8, H: 2.4, wb: 2.0, pwb: 2.2, wr: 0.38 } }), unlock: true },
);
// Miami's fun ones (Robin, 2026-11-30: "typical fun vehicles that would be in Miami, like buggys, tricycles, spyder
// etc"): a dune buggy at home on the sand, a three-wheeled Slingshot (two wheels in front, he sits low in it), a
// Can-Am Spyder (two in front, he sits astride), a chopper trike (two behind), a quad bike, an open jeep and a
// beach cruiser bicycle. Sold in Miami. All on three or four wheels are `solid`: nobody falls off. Mine.
export const MIAMI_RIDES = [
  { ...ride('cruiser', 'Strandcykel', 'bike', 1800, 1, 0x2fc4c0, 24, 2.8, { brake: 7, steer: 0.75, offRoad: 0.8 }), town: 'miami', sand: 1 },
  { ...ride('quad', 'Fyrhjuling', 'quad', 22000, 2, 0xe2541c, 95, 12, { solid: true, grip: 1.15, steer: 1.05, mass: 0.35, brake: 13, offRoad: 1.0, engine: 'sporty', shape: { L: 2.1, W: 1.2, H: 1.25, wb: 1.3, pwb: 1.5, wr: 0.3 } }), town: 'miami' },
  { ...ride('buggy', 'Strandbuggy', 'buggy', 35000, 3, 0xff8a1f, 115, 11, { solid: true, grip: 1.1, steer: 1.05, mass: 0.6, brake: 13, offRoad: 1.0, engine: 'sporty', shape: { L: 3.3, W: 1.75, H: 1.5, wb: 2.1, pwb: 2.1, wr: 0.34 } }), town: 'miami' },
  { ...ride('trike', 'Trike', 'trike', 38000, 4, 0x15171a, 160, 12, { solid: true, grip: 1.1, steer: 0.85, mass: 0.5, brake: 14, offRoad: 0.45, engine: 'big', shape: { L: 3.3, W: 1.8, H: 1.35, wb: 2.3, pwb: 2.3, wr: 0.33 } }), town: 'miami' },
  { ...ride('spyder', 'Can-Am Spyder', 'spyder', 45000, 5, 0xf2f3f0, 185, 16, { solid: true, grip: 1.25, steer: 1.0, mass: 0.45, brake: 16, offRoad: 0.4, engine: 'sporty', shape: { L: 2.7, W: 1.5, H: 1.45, wb: 1.71, pwb: 1.8, wr: 0.3 } }), town: 'miami' },
  { ...ride('jeep', 'Öppen jeep', 'jeep', 55000, 6, 0xf2c200, 160, 10, { solid: true, grip: 1.0, steer: 0.9, mass: 1.5, brake: 14, offRoad: 0.95, engine: 'big', shape: { L: 4.3, W: 1.9, H: 1.85, wb: 2.46, pwb: 2.46, wr: 0.4 } }), town: 'miami' },
  { ...ride('slingshot', 'Polaris Slingshot', 'slingshot', 60000, 6, 0xd61f26, 200, 17, { solid: true, grip: 1.3, steer: 1.1, mass: 0.75, brake: 18, offRoad: 0.35, engine: 'sporty', shape: { L: 3.8, W: 1.97, H: 1.3, wb: 2.67, pwb: 2.67, wr: 0.33 } }), town: 'miami' },
];
// What goes on the water (Robin, 2026-11-30: "Add different types of boats and other water vehicles for driving on
// the water around the beach. There will need to be stations around the beaches where you can rent (or buy
// permanent vehicle) those"): `water` marks them; they are rented (`rent`, kronor a trip) or bought at a boat
// station and never stand in the garage. Which boats, their prices and how they go are mine.
// How each kind of boat sounds (audio/sound.js): paddled, a jet ski's whine, an airboat's propeller, an outboard.
const BOAT_ENGINE = { kayak: 'paddle', pedalo: 'paddle', jetski: 'jet', airboat: 'fan' };
const boat = (id, name, kind, price, rent, level, paint, top, accel, shape, extra = {}) => ({
  id, name, year: 2024, cls: kind, ride: kind, water: true, solid: true, price, rent, level, paint, engine: extra.engine || BOAT_ENGINE[kind] || 'outboard',
  stats: { top, accel, brake: extra.brake ?? 5, grip: extra.grip ?? 1.0, steer: extra.steer ?? 1.0, mass: extra.mass ?? 1 },
  shape: { style: kind, wb: shape.L * 0.5, wr: 0.01, ...shape },
});
export const BOATS = [
  boat('kajak', 'Kajak', 'kayak', 3000, 40, 1, 0xffc21f, 11, 1.6, { L: 4.2, W: 0.7, H: 1.0 }, { brake: 2.5, steer: 1.1, mass: 0.05 }),
  boat('trampbat', 'Trampbåt Flamingo', 'pedalo', 6000, 60, 1, 0xff7fb0, 9, 1.3, { L: 2.8, W: 1.8, H: 2.2 }, { brake: 2, steer: 1.0, mass: 0.2 }),
  boat('gummibat', 'Gummibåt', 'rib', 25000, 200, 1, 0xe2541c, 70, 8, { L: 4.8, W: 2.0, H: 1.3 }, { steer: 1.1, mass: 0.4 }),
  boat('vattenskoter', 'Vattenskoter', 'jetski', 30000, 250, 2, 0x19b5c8, 105, 14, { L: 3.3, W: 1.2, H: 1.2 }, { brake: 7, steer: 1.25, grip: 1.2, mass: 0.3 }),
  boat('sumpbat', 'Sumpbåt', 'airboat', 45000, 350, 3, 0x2f8f3a, 90, 9, { L: 5.0, W: 2.3, H: 2.9 }, { brake: 3, steer: 0.9, grip: 0.7, mass: 0.6 }),
  boat('vattenskoterturbo', 'Vattenskoter Turbo', 'jetski', 60000, 400, 5, 0xe01f6b, 125, 18, { L: 3.4, W: 1.25, H: 1.2 }, { brake: 8, steer: 1.3, grip: 1.25, mass: 0.32 }),
  boat('motorbat', 'Motorbåt', 'boat', 80000, 500, 4, 0xf4f4f0, 95, 10, { L: 6.5, W: 2.4, H: 1.9 }, { brake: 5, mass: 1.2 }),
  boat('racerbat', 'Racerbåt', 'racer', 250000, 1500, 8, 0xf2f3f0, 160, 16, { L: 11.5, W: 2.6, H: 1.9 }, { brake: 6, steer: 0.85, grip: 1.1, mass: 2.5 }),
  boat('yacht', 'Lyxyacht', 'yacht', 900000, 4000, 10, 0xffffff, 60, 3.5, { L: 24, W: 6, H: 8.5 }, { brake: 2.5, steer: 0.7, mass: 30 }),
];
export const ALL_RIDES = [...RIDES, ...MORE_RIDES, ...MIAMI_RIDES, ...BOATS];
// Whose cars a town's dealers sell (a vehicle's `town`): the Keys sell what Miami sells. Mine.
const MARKET = { keywest: 'miami', everglades: 'miami', sevenmile: 'miami' };
// What a swamp's boat stations have: an airboat goes over the grass, a kayak through it; nothing with a keel.
export const SWAMP_BOATS = ['kajak', 'sumpbat'];
export const marketOf = (townId) => MARKET[townId] || townId;
// The hall's shelves (Robin, 2026-11-21: "There needs to be vehicle cathegories in the stores so you dont have to
// flip through everything like cars, bikes etc."). Which vehicle stands on which is mine.
export const CAR_CATS = [
  ['car', 'Bilar'],
  ['sport', 'Sportbilar'],
  ['fun', 'Stora & roliga'],
  ['bike', 'Cyklar'],
  ['board', 'Brädor'],
  ['kick', 'Sparkcyklar'],
  ['moped', 'Moped & MC'],
];
// The boat station's shelves (2026-11-30).
export const BOAT_CATS = [
  ['paddle', 'Paddla & trampa'],
  ['jet', 'Vattenskotrar'],
  ['motor', 'Motorbåtar'],
];
export function catOf(model) {
  if (model.water) return { kayak: 'paddle', pedalo: 'paddle', jetski: 'jet' }[model.ride] || 'motor';
  if (model.ride) return { bike: 'bike', board: 'board', kick: 'kick', moped: 'moped', mc: 'moped', spyder: 'moped', trike: 'moped' }[model.ride] || 'fun';
  if (['hot', 'sports', 'super', 'race', 'rocket'].includes(model.cls)) return 'sport';
  if (['monster', 'bus', 'limo', 'police'].includes(model.cls)) return 'fun';
  return 'car';
}
/** The engine a vehicle sounds like and drinks like: its own, or its class's. */
export const engineOf = (model) => model.engine || CAR_CLASSES[model.cls].engine;

// The car's recorded engine (Robin, 2026-12-22: "some variation and also different car sounds"): which set of
// loops (audio/enginesets.js), tuned how (1 = as recorded; a little higher or lower so two cars with one set are not
// the same car) and how loud. A car's own `sound` ('set' or ['set', tune, loud]) wins over its class's. A sport
// exhaust is deeper and louder, a race one more so (Robin, 2026-11-21: "Exhausts that change the sound"). Null: the
// engine made in code (audio/sound.js), as before.
export const SOUND_BY_CLASS = {
  small: 'small', estate: 'diesel2', classic: 'oldcarb', van: 'van', hot: 'turbo4', suv: 'diesel2', monster: ['v8', 0.85, 1.25],
  race: 'rally', limo: ['v8', 0.9, 0.8], bus: 'bus', police: ['diesel2', 1.05], sports: 'v8', super: 'v10',
  moped: ['scooter', 1.25], kart: ['scooter', 1.45], mc: 'bike', mower: ['scooter', 0.7, 0.9], tractor: ['van', 0.72, 1.1],
  quad: 'quad', buggy: ['rally', 0.9], trike: 'harley', spyder: ['bike', 0.85], jeep: ['v8', 0.92], slingshot: ['turbo4', 1.05],
  // The boats: an outboard, a speedboat, a marine diesel, a jet ski, an airboat.
  rib: 'outboard', boat: 'speedboat', racer: ['outboard2', 1.08], yacht: 'marine', jetski: 'jetski', airboat: 'airboat',
};
// The cars that have their own (mine, 2026-12-22; nobody has heard them side by side yet). The supercars all have
// the one V10 there is a free recording of, each tuned a little: no free recording of a V12, a flat-six or a
// flat-plane V8 held at steady revs was found (docs/sound-sources.md). The rocket car keeps the engine made in code.
export const SOUND_BY_CAR = {
  passat: 'diesel', v70: 'diesel2', xc90: ['diesel2', 0.93], saab900: ['turbo4', 0.95], raggar: ['v8', 0.9, 1.1],
  epa: ['oldcarb', 1.08], vespa: 'scooter', raket: null, formel: ['v10', 1.2, 1.1],
  p911: ['v10', 0.86], huracan: 'v10', guld: ['v10', 1.02], jesko: ['v10', 0.9, 1.15], testarossa: ['v10', 1.1],
  countach: ['v10', 1.13, 1.1], f8: ['v10', 0.94], m720s: ['v10', 0.91], svj: ['v10', 1.16, 1.15], chiron: ['v8', 1.12, 1.2],
  mustang: 'v8', c8: ['v8', 1.08], g63: ['v8', 0.95, 1.1], vattenskoterturbo: ['jetski', 1.12, 1.1],
};
// The horn by the kind of vehicle (recorded: a small car's, a bigger car's, a van's, a toot for the small rides).
// A bicycle, a board and a boat keep the one made in code.
const HORN_BY_CLASS = {
  small: 'small', hot: 'small', electric: 'small', race: 'small', slingshot: 'small',
  estate: 'big', classic: 'big', suv: 'big', limo: 'big', police: 'big', sports: 'big', super: 'big', rocket: 'big',
  van: 'van', bus: 'van', monster: 'van', tractor: 'van', jeep: 'van',
  moped: 'toot', kart: 'toot', mc: 'toot', quad: 'toot', mower: 'toot', golf: 'toot', buggy: 'toot', spyder: 'toot', trike: 'toot',
};
export const hornOf = (model) => HORN_BY_CLASS[model.cls] ?? null;
// The petrol engines with a turbo: a whistle on the gas and a hiss when it is let up.
export const TURBO = new Set(['golf', 'saab900', 'rally', 'jesko', 'chiron', 'm720s', 'f8', 'g63']);
export function soundOf(model, look = {}) {
  const s = model.sound !== undefined ? model.sound : model.id in SOUND_BY_CAR ? SOUND_BY_CAR[model.id] : SOUND_BY_CLASS[model.cls] ?? null;
  if (!s) return null;
  const [set, tune = 1, loud = 1] = Array.isArray(s) ? s : [s];
  const exh = look.exhaust === 'race' ? { t: 0.94, l: 1.3 } : look.exhaust === 'sport' ? { t: 0.97, l: 1.15 } : { t: 1, l: 1 };
  return { set, tune: tune * exh.t, loud: loud * exh.l };
}

// Every vehicle by its id: the cars and the small ones.
export const CAR_BY_ID = Object.fromEntries([...CARS, ...ALL_RIDES].map((c) => [c.id, c]));

// The parts the garage fits (step 9): what shows on the car. Rims by design, spoilers, and the rest.
export const RIMS = ['steel', 'five', 'mesh', 'turbine', 'split', 'aero'];
export const SPOILERS = ['none', 'lip', 'wing', 'gt'];
// Ready-made decals for the roof (Robin, 2026-11-20: "adding pre-made decals").
export const DECALS = ['flames', 'star', 'seven', 'checker', 'bolt'];
// Deeper tuning (Robin, 2026-11-21: "Do 1,3,4 and 13"; 4 was "Deeper tuning. Exhausts that change the sound,
// lowering that changes how it handles, body kits, neon under the car, his own number plate text"): an exhaust (it
// changes the engine's voice and gives a little pull), a body kit (skirts and a splitter; the wide one flares the
// arches and holds the road a little better), a light under the car. Lowering now changes the driving: more grip
// and a quicker turn-in a step, and worse off the road. Mine: the steps and the numbers.
export const EXHAUSTS = ['stock', 'sport', 'race'];
export const KITS = ['none', 'street', 'wide'];
export const NEONS = [null, 0x22d3ee, 0xa855f7, 0x22c55e, 0xef4444, 0xf2b705, 0xffffff];
/** What a car's look does to how it drives: { grip, steer, accel, offRoad } as factors. */
export function lookHandling(look = {}) {
  const lower = look.lower || 0;
  return {
    grip: (1 + 0.025 * lower) * (look.kit === 'wide' ? 1.03 : 1),
    steer: 1 + 0.02 * lower,
    accel: look.exhaust === 'race' ? 1.04 : look.exhaust === 'sport' ? 1.02 : 1,
    offRoad: 1 - 0.12 * lower,
  };
}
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
  if (kind === 'spoiler') return value === 'none' || !value || value === defaultLook(model).spoiler;
  if (kind === 'roofbox') return !value;
  if (kind === 'rim') return value === defaultLook(model).rim;
  return true;
}

/** A car's look as bought: its own paint, the first rims, nothing fitted. */
export function defaultLook(model) {
  return { paint: model.paint, finish: 'gloss', rim: model.cls === 'classic' ? 'turbine' : model.cls === 'small' || model.cls === 'van' ? 'steel' : 'five', rimColor: 0xc9ccd1, spoiler: 'none', lower: 0, tint: 0, stripes: null, decal: null, roofbox: false, exhaust: 'stock', kit: 'none', neon: null, plate: 'MRD 001', ...(model.look || {}) };
}

// The engine, tyres, brakes and weight in levels 0..3, each a step on the car's own numbers (step 9).
export const PERF_STEP = { engine: { top: 0.06, accel: 0.12 }, tyres: { grip: 0.08, steer: 0.03 }, brakes: { brake: 0.12 }, weight: { accel: 0.05, mass: -0.05 } };

/**
 * The simulation's numbers for a car with its upgrades: top speed (m/s), pull, brake, wheelbase, length and width (the body for the walls),
 * how far the wheels turn, how much the tail slides and how fast the grip catches it. `base` is the simulation's own
 * defaults (`CAR` in sim/car.js), passed in so this file needs nothing from the simulation.
 */
export function physicsOf(model, perf = {}, base = {}, look = null) {
  const s = { ...model.stats };
  for (const [part, level] of Object.entries(perf)) {
    const step = PERF_STEP[part];
    if (!step || !level) continue;
    for (const [k, v] of Object.entries(step)) s[k] = s[k] * (1 + v * level);
  }
  const sh = model.shape;
  // A boat (2026-11-30): it slides where a car grips, answers its helm slowly, keeps turning at speed, loses its
  // way quickly when the throttle comes off and barely backs. There is no road on the water: nothing slows it
  // but the water. Mine, until Robin has felt them.
  if (model.water) {
    return {
      ...base,
      boat: true,
      light: false,
      length: sh.L,
      width: sh.W,
      wheelbase: Math.max(1.6, sh.L * 0.5),
      maxSpeed: s.top / 3.6,
      maxReverse: Math.min(3, s.top / 3.6 / 3),
      accel: s.accel,
      brake: s.brake,
      reverseAccel: Math.min(2, s.accel),
      drag: 0.12,
      rolling: 0.9 + s.brake * 0.12,
      offRoadFactor: 1,
      offRoadDrag: 0,
      steerMax: 0.5 * s.steer,
      steerMin: 0.2 * s.steer,
      steerRate: 2.6 * s.steer,
      driftGain: 1.3 / s.grip,
      grip: 1.7 * s.grip,
      driftMax: 0.6,
      bounce: 0.3,
      scrape: 0.15,
      mass: s.mass,
    };
  }
  // A small vehicle: light (a hard hit and the rider is off), barely backs up, and at home off the road.
  const small = model.ride ? { light: true, maxReverse: 1.5, offRoadFactor: model.offRoad ?? 0.75, offRoadDrag: 0.6, driftMax: 0.25, bounce: 0.1 } : {};
  // Without an engine it glides: little is lost when he stops pedalling or kicking. A board and a kick-scooter are
  // pushed with a foot, a kick every 0.85 s; a board is steered by leaning, so it comes into its turn more slowly
  // than a wheel is turned. Mine, until Robin has felt them.
  // A car at home off the road (the Cybertruck, the monster truck) keeps most of its speed on the grass.
  if (!model.ride && model.offRoad) Object.assign(small, { offRoadFactor: model.offRoad, offRoadDrag: 1 });
  // On four wheels (a go-kart, a mower, a golf cart): nobody falls off, and it backs up like a car.
  if (model.ride && model.solid) Object.assign(small, { light: false, maxReverse: 4, driftMax: 0.35 });
  if (model.ride && engineOf(model) === 'none') Object.assign(small, { rolling: 0.22, drag: 0.07 });
  if (engineOf(model) === 'none' && (model.ride === 'board' || model.ride === 'kick' || model.ride === 'cart')) small.push = 0.85;
  if (model.ride === 'board') Object.assign(small, { steerRate: 3.6, driftMax: 0.3 });
  // What can be jumped with (a tap of the left thumb; Robin, 2026-11-21: "when riding skateboard/bike/etc that
  // makes sense"): a board, a bicycle and a kick-scooter. Not what has an engine and a seat.
  if (['board', 'bike', 'kick'].includes(model.ride)) small.hops = true;
  // What the car's look does to it (lowering, a wide kit, an exhaust): cars only.
  if (look && !model.ride) {
    const h = lookHandling(look);
    s.grip *= h.grip;
    s.steer *= h.steer;
    s.accel *= h.accel;
    small.offRoadFactor = (small.offRoadFactor ?? base.offRoadFactor ?? 0.35) * h.offRoad;
  }
  // On sand: how much of a beach vehicle it is, from how it goes off the road at all (`offRoad`: a buggy, a quad
  // and a mountain bike 1, the open jeep 0.95, a G 63 0.8, a road car nothing). A whole one keeps on the beach
  // what it has on grass and loses nothing to the sand; a road car has little more than half its grass speed
  // there and is dragged down hard. `sand` on a model says it outright (the beach bicycle).
  const offF = small.offRoadFactor ?? base.offRoadFactor ?? 0.35;
  const offD = small.offRoadDrag ?? base.offRoadDrag ?? 2;
  const beach = model.sand ?? Math.max(0, Math.min(1, ((model.offRoad ?? 0.5) - 0.5) / 0.45));
  small.sandFactor = offF * (0.55 + 0.45 * beach);
  small.sandDrag = offD * (1.7 - 0.7 * beach) * (1 - 0.7 * beach);
  // (However fast on the road, a road car wades through sand at thirty at most.)
  small.sandFactor = Math.min(small.sandFactor, (8.5 + beach * 60) / (s.top / 3.6));
  return {
    ...base,
    ...small,
    length: sh.L,
    width: sh.cw || sh.W,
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
