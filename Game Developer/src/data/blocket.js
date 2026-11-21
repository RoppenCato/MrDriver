// Blocket (Robin, 2026-11-20: "When you're in your apartment you should be able to access blocket, where you can
// buy vehicles second hand with a lot cheaper price and also haggle the price. You can also sell your vehicles."):
// the day's used cars, each with what the seller asks and the least he would take (hidden), and what a buyer would
// give at most for a car of the player's. All from the game day's number, so the same list all day. Pure data and
// pure functions; the numbers are mine until Robin has haggled.
import { CARS } from './cars.js';
import { carValue } from './economy.js';
import { mulberry32, hash } from '../sim/rand.js';

const PAINTS = [0xf2f3f0, 0xc9ccd1, 0x5a6470, 0x15171a, 0xc8102e, 0x8a1f1f, 0x1d4ed8, 0x1f2f4a, 0x166534, 0xf2b705, 0x7a5c3e, 0x0f766e];
const SELLERS = ['Bengt i Hageby', 'Lena i Eneby', 'Micke i Ingelsta', 'Fatima i Haga', 'Sven i Lindö', 'Amir i Klockaretorpet', 'Gunilla i Åby', 'Jonas i Vilbergen'];
export const OFFERS_A_DAY = 4;
/** What a used car of a model is listed from: the Up has no price new, so a sum of its own. */
export const usedBase = (model) => model.price || 5000;

/**
 * The day's offers for a driver of `level`: [{ id, model, seller, condition (0.45..0.9), km (thousands), paint,
 * ask, floor }]. Cars up to three levels above the driver (he may buy one he cannot yet buy new), the cheapest
 * always among them. `ask` is 45 to 75% of the price new, less for wear; `floor` 72 to 94% of the ask.
 */
export function blocketOffers(day, level = 1) {
  const rand = mulberry32(hash(`blocket:${day}`));
  const pool = CARS.filter((c) => !c.unlock && c.level <= level + 3).sort((a, b) => usedBase(a) - usedBase(b));
  const out = [];
  for (let i = 0; i < OFFERS_A_DAY; i++) {
    // The first is always one of the two cheapest; the rest from the whole pool, the dear ones more seldom.
    const model = i === 0 ? pool[Math.floor(rand() * Math.min(2, pool.length))] : pool[Math.floor(rand() ** 1.4 * pool.length)];
    const condition = Math.round((0.45 + rand() * 0.45) * 100) / 100;
    const share = 0.45 + rand() * 0.3;
    const ask = Math.max(1500, Math.round((usedBase(model) * share * (0.55 + 0.45 * condition)) / 100) * 100);
    const floor = Math.round((ask * (0.72 + rand() * 0.22)) / 100) * 100;
    out.push({ id: `${day}-${i}`, model: model.id, seller: SELLERS[Math.floor(rand() * SELLERS.length)], condition, km: Math.round(60 + (1 - condition) * 300 + rand() * 40), paint: PAINTS[Math.floor(rand() * PAINTS.length)], ask, floor });
  }
  return out;
}

/** The most a buyer gives today for the player's car: 8 to 38% over what the dealer pays. */
export function buyerMax(car, day) {
  const rand = mulberry32(hash(`buyer:${day}:${car.uid}`));
  return Math.round((carValue(car) * (1.08 + rand() * 0.3)) / 100) * 100;
}

/** The three prices the player may ask for his car: a quick sale, a fair one, a hopeful one. */
export function askPrices(car) {
  const v = carValue(car);
  return [1.1, 1.25, 1.4].map((f) => Math.round((v * f) / 100) * 100);
}
