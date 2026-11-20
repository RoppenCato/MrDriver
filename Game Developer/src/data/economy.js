// The game's money, all in kronor, and its levels (step 5 of the plan). Mine until Robin has felt them: a first part
// within about ten minutes of play (the plan's assumption 2), a cheap classic in under an hour, the Koenigsegg a long
// dream. Pure data and pure functions.
import { CAR_BY_ID, CAR_CLASSES } from './cars.js';

export const START_MONEY = 1500;
export const START_GARAGE = 2; // car places before any house: the Up and one more

/** The experience a level needs: level 2 after a few jobs, 10 after some seventy, 20 after about two hundred. */
export function xpForLevel(level) {
  return level <= 1 ? 0 : Math.round(400 * (level - 1) ** 1.6);
}
export const MAX_LEVEL = 25;
export function levelOf(xp) {
  let l = 1;
  while (l < MAX_LEVEL && xp >= xpForLevel(l + 1)) l++;
  return l;
}

// The services: per car class a factor (a big car's tank and repairs cost more).
const CLASS_FACTOR = { small: 1, hatch: 1, hot: 1.4, estate: 1.25, classic: 1.15, van: 1.4, suv: 1.6, electric: 0.7, sports: 2.2, super: 4 };
export const classFactor = (model) => CLASS_FACTOR[model.cls] ?? 1;

export const PRICES = {
  fuelPerPercent: 7, // kronor per 1% of the tank, times the class factor (a full small tank: 700 kr)
  wash: 150,
  snack: 49,
  repairFull: 2000, // a wreck to new, times the class factor (lowered from 3 000 in step 16: a young player bumps a lot)
  hotel: 450, // a night at the hotel: the clock to the morning
  train: 120, // the train to the other town
};
// How fast a car uses its tank (share of the tank per km) and gets dirty (per km).
export const USE = { fuelPerKm: { small: 0.035, sporty: 0.06, big: 0.05, electric: 0.04 }, dirtPerKm: 0.025, wearPerHit: 0.09 };
export function fuelPerKm(model) {
  return USE.fuelPerKm[CAR_CLASSES[model.cls].engine] ?? 0.045;
}

/** What a car sells for: 60% of its price (an Up still 9 000), less for wear, plus a share of its parts. */
export function carValue(car) {
  const model = CAR_BY_ID[car.model];
  const base = Math.max(9000, model.price * 0.6);
  return Math.round((base * (0.6 + 0.4 * car.condition) + (car.partsValue || 0) * 0.4) / 100) * 100;
}

// The parts the garage sells (step 9): what each costs, times the class factor for the performance parts.
export const PART_PRICES = {
  rim: { steel: 900, five: 2500, mesh: 4200, turbine: 3500, split: 4800, aero: 3800 },
  spoiler: { none: 0, lip: 1800, wing: 4500, gt: 9500 },
  lower: [0, 2500, 4500, 7000],
  tint: [0, 1200, 2000, 2800],
  stripes: 1500,
  roofbox: 2200,
  plate: 1000,
  paint: { gloss: 4000, metallic: 7500, matte: 9000 },
  rimColor: 800,
};
// `bumper` is "På gatan"'s own part (the bull bar: data/aliens.js `BUMPER`): it does nothing to how the car drives.
export const PERF_PRICES = { engine: [0, 6000, 14000, 28000], tyres: [0, 3000, 7000, 13000], brakes: [0, 2500, 6000, 11000], weight: [0, 5000, 12000, 24000], bumper: [0, 3000, 8000, 16000] };
export const PERF_LEVEL_NEEDED = [0, 2, 6, 12]; // the driver's level a part's level needs

// The jobs (step 8): what each kind pays, before the level and the stars. Raised by half after the bot's first runs
// (step 16, mine): it earned 3 000 to 5 000 kr an hour of play, a player about twice that; now the first car (the
// Volvo 240) is about two hours of jobs away and a first home a few hours.
export const JOB_PAY = {
  taxi: { base: 210, perKm: 480 },
  delivery: { base: 240, perKm: 420 },
  food: { base: 180, perKm: 540 },
  pharmacy: { base: 270, perKm: 450 },
  race: { base: 450, perKm: 980 },
  cardelivery: { base: 680, perKm: 630 },
};
export const STAR_FACTOR = [0.6, 0.8, 1.0, 1.25]; // by stars 0..3
export const levelFactor = (level) => 1 + 0.08 * (level - 1);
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
// "På gatan" (Robin, 2026-11-20: "stealing cars etc."): what the scrapyard pays for a car that is not the player's, as
// a share of its price in the shop (a car on its list of orders pays about three times a car that is not), with the
// car's condition; what new plates cost to keep one; what a respray costs; the fine when the police catch the player.
// All mine until Robin has felt them.
export const CRIME = { order: 0.025, orderMin: 1500, plain: 0.008, plainMin: 500, keep: 0.3, keepMin: 6000, respray: 800, fetch: 200, fine: 0.1, fineMin: 300, fineMax: 5000, soldXp: 60, orderXp: 150, escapeXp: 40 };
export function stolenValue(model, condition = 1, ordered = false) {
  const base = ordered ? Math.max(CRIME.orderMin, model.price * CRIME.order) : Math.max(CRIME.plainMin, model.price * CRIME.plain);
  return Math.round((base * (0.4 + 0.6 * Math.max(0, Math.min(1, condition)))) / 50) * 50;
}
export const keepPrice = (model) => Math.max(CRIME.keepMin, Math.round((model.price * CRIME.keep) / 500) * 500);
export function bustFine(money) {
  const fine = Math.max(CRIME.fineMin, Math.min(CRIME.fineMax, Math.round((money * CRIME.fine) / 50) * 50));
  return Math.max(0, Math.min(Math.floor(money), fine));
}

export const HOUSE_SLOTS = 2;
export const houseIncome = (price) => Math.round(price * 0.004 / 10) * 10; // a day's rent while you are away
