// The game's money, all in kronor, and its levels (step 5 of the plan). Mine until Robin has felt them: a first part
// within about ten minutes of play (the plan's assumption 2), a cheap classic in under an hour, the Koenigsegg a long
// dream. Pure data and pure functions.
import { CAR_BY_ID, CAR_CLASSES } from './cars.js';

export const START_MONEY = 1500;
export const START_GARAGE = 2; // car places before any house: the Up and one more

/**
 * The experience a level needs: level 2 after a job or two, 10 after some twenty-five, 20 after about seventy-five
 * (it was two hundred: Robin, 2026-11-20, wants a supercar ten to fifteen missions away, not two hundred).
 */
export function xpForLevel(level) {
  return level <= 1 ? 0 : Math.round(300 * (level - 1) ** 1.4);
}
export const MAX_LEVEL = 25;
export function levelOf(xp) {
  let l = 1;
  while (l < MAX_LEVEL && xp >= xpForLevel(l + 1)) l++;
  return l;
}

// The services: per car class a factor (a big car's tank and repairs cost more).
const CLASS_FACTOR = { bike: 0.3, board: 0.3, kick: 0.3, moped: 0.4, small: 1, hatch: 1, hot: 1.4, estate: 1.25, classic: 1.15, van: 1.4, suv: 1.6, electric: 0.7, sports: 2.2, super: 4, monster: 2.6, bus: 2, limo: 2, race: 2.2, rocket: 4, kart: 0.5, mower: 0.4, golf: 0.3, mc: 0.8, cart: 0.2, tractor: 1, police: 1.4 };
// (`factor` on a model says its own: the starting Passat is as cheap to keep as the Up was.)
export const classFactor = (model) => model.factor ?? CLASS_FACTOR[model.cls] ?? 1;

export const PRICES = {
  fuelPerPercent: 7, // kronor per 1% of the tank, times the class factor (a full small tank: 700 kr)
  wash: 150,
  snack: 49,
  repairFull: 2000, // a wreck to new, times the class factor (lowered from 3 000 in step 16: a young player bumps a lot)
  hotel: 450, // a night at the hotel: the clock to the morning
  train: 120, // the train to the other town
};
// How fast a car uses its tank (share of the tank per km) and gets dirty (per km).
export const USE = { fuelPerKm: { none: 0, moped: 0.02, small: 0.035, sporty: 0.06, big: 0.05, electric: 0.04 }, dirtPerKm: 0.025, wearPerHit: 0.09 };
export function fuelPerKm(model) {
  return USE.fuelPerKm[model.engine || CAR_CLASSES[model.cls].engine] ?? 0.045;
}

/** What the dealer pays for a car: 60% of its price (an Up still 2 000), less for wear, plus a share of its parts. */
export function carValue(car) {
  const model = CAR_BY_ID[car.model];
  const base = model.ride ? model.price * 0.6 : Math.max(2000, model.price * 0.6);
  return Math.round((base * (0.6 + 0.4 * car.condition) + (car.partsValue || 0) * 0.4) / 100) * 100;
}

// The parts the garage sells (step 9): what each costs, times the class factor for the performance parts.
export const PART_PRICES = {
  rim: { steel: 900, five: 2500, mesh: 4200, turbine: 3500, split: 4800, aero: 3800 },
  spoiler: { none: 0, lip: 1800, wing: 4500, gt: 9500 },
  lower: [0, 2500, 4500, 7000],
  tint: [0, 1200, 2000, 2800],
  stripes: 1500,
  decal: 1200,
  roofbox: 2200,
  plate: 1000,
  paint: { gloss: 4000, metallic: 7500, matte: 9000 },
  rimColor: 800,
  exhaust: { stock: 0, sport: 3500, race: 8000 },
  kit: { none: 0, street: 6000, wide: 14000 },
  neon: 2500,
};
export const PERF_PRICES = { engine: [0, 6000, 14000, 28000], tyres: [0, 3000, 7000, 13000], brakes: [0, 2500, 6000, 11000], weight: [0, 5000, 12000, 24000] };
export const PERF_LEVEL_NEEDED = [0, 2, 6, 12]; // the driver's level a part's level needs

// The jobs (step 8): what each kind pays, before the level and the stars. Raised by half after the bot's first runs
// (step 16, mine): it earned 3 000 to 5 000 kr an hour of play, a player about twice that; now the first car (the
// Volvo 240) is about two hours of jobs away and a first home a few hours.
// Then set together with the cars' prices (Robin, 2026-11-20: "The money balance needs to be rebalanced. It should
// take maybe 2-3 missions to buy a simple vehicle, and maybe like 10-15 missions to buy a supercar"): a first job
// of two kilometres pays about 1 800 kr, a used car on Blocket costs 2 500 to 4 500 and the Volvo 240 new 5 000;
// the pay grows 13.5% a level, so at level 20 a job is about 19 000 kr and the Koenigsegg (280 000) fourteen of
// them. Mine.
// Doubled (Robin, 2026-11-23: "Double the reward money. Its too little now"), and the jobs are shorter since the
// same day, so a job pays about what it did and a good one, with the bonus for half the time, half again more.
export const JOB_PAY = {
  taxi: { base: 620, perKm: 1440 },
  delivery: { base: 720, perKm: 1260 },
  food: { base: 540, perKm: 1620 },
  pharmacy: { base: 820, perKm: 1340 },
  race: { base: 660, perKm: 1480 }, // as a taxi fare: a win against five cars pays twice that
  cardelivery: { base: 2040, perKm: 1900 },
  // A vehicle's own jobs (sim/jobs.js, TOUR_KINDS): a round of the sights with the bus, of the parks with the
  // ice-cream van, a lawn mowed. A little better than a fare of the same length: the vehicle had to be earned.
  bus: { base: 1000, perKm: 1800 },
  ice: { base: 900, perKm: 1700 },
  mow: { base: 2600, perKm: 0 },
};
/** What a job done in half its time adds to its pay (Robin, 2026-11-23: a bonus; how much is mine). */
export const FAST_BONUS = 0.5;
export const STAR_FACTOR = [0.6, 0.8, 1.0, 1.25]; // by stars 0..3
export const levelFactor = (level) => 1.135 ** (level - 1);
// A race against others pays more than one against the clock (group 8 of his list).
export const RACE_MODE_FACTOR = { clock: 1, duel: 1.3, pack: 1.6 };

// The rented flat (Robin, 2026-11-20: "Its a rental, so you need to pay rent every week"): a week is seven game
// days, about five and a half hours of play. Mine.
export const RENT_WEEK = 1500;

// A meal (Robin, 2026-11-20: "you can buy different meals that give you different buffs for like 10 min"). One at
// a time; a new meal replaces the old one. Mine.
export const MEAL_MINUTES = 10;
export const MEALS = [
  { id: 'husman', name: 'Husmanskost', icon: '🍲', price: 140, buff: 'pay', by: 0.15, note: '+15 % lön' },
  { id: 'pizza', name: 'Pizza', icon: '🍕', price: 110, buff: 'xp', by: 0.3, note: '+30 % XP' },
  { id: 'kebab', name: 'Kebabtallrik', icon: '🥙', price: 120, buff: 'speed', by: 0.06, note: 'Piggare bil: mer fart och drag' },
  { id: 'sallad', name: 'Sallad', icon: '🥗', price: 90, buff: 'fuel', by: 0.4, note: 'Lugn körning: 40 % mindre bensin' },
];
export const MEAL_BY_ID = Object.fromEntries(MEALS.map((m) => [m.id, m]));
export function jobPay(kind, km, level, stars) {
  const p = JOB_PAY[kind] || JOB_PAY.taxi;
  return Math.round(((p.base + p.perKm * km) * levelFactor(level) * STAR_FACTOR[stars]) / 10) * 10;
}
export function jobXp(km, stars) {
  return Math.round(80 + 60 * km + 40 * stars);
}

// Houses (step 11): what a home costs, by its size and how near the centre it stands; what it pays a day.
// A first small house is a goal for a few hours of jobs (about 60 000 kr), a big central one for many (mine).
export function housePrice(area, distFromCentre, floors = 1) {
  const size = Math.max(60, Math.min(400, area)) * Math.max(1, floors) ** 0.5;
  const central = 1.6 - Math.min(1, distFromCentre / 1200) * 0.7;
  return Math.max(40000, Math.round((size * 650 * central) / 5000) * 5000);
}
export const HOUSE_SLOTS = 2;
export const houseIncome = (price) => Math.round(price * 0.004 / 10) * 10; // a day's rent while you are away
