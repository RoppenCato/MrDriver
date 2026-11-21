// The car meets (Robin, 2026-11-21: "Do 1,3,4 and 13. I think car meetings are usually at big parkings like ica maxi
// etc"; 3 was "Car meets. Some evenings a car park fills with other people's cars to look at, with a small prize for
// the nicest one"). Every evening from six to midnight (the game's clock) a car park by a big shop fills with cars;
// he may show his own once an evening, and judges place it among the others. What they look at: the car itself,
// what he has done to it, and whether it is clean and whole. Pure: the cars that come and their points are a
// function of the town and the day, so the rules and the screen agree. Every number is mine (Arthur, GD).
import { CAR_BY_ID, defaultLook } from './cars.js';

export const MEET_HOURS = [18, 24];
export const MEET_PRIZES = [3000, 1500, 800];
export const MEET_THANKS = 200; // for coming, outside the first three
/** The shops whose car parks hold a meet (by a word in the name the map has for them). */
export const MEET_SHOPS = /maxi|city gross|willys|kvantum|bauhaus|ikea|ingelsta|coop|lidl/i;

// Who comes: the everyday cars often, the special ones now and then.
const POOL = [['golf', 4], ['v240', 3], ['saab900', 3], ['raggar', 3], ['epa', 2], ['model3', 2], ['xc90', 1], ['polestar2', 2], ['p911', 2], ['cybertruck', 1], ['huracan', 1], ['v70', 2], ['transporter', 1], ['monster', 1]];

function stream(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** A car's points for what it is: a dearer car is worth more, but not in step with its price. */
const modelPoints = (model) => 18 + 9 * Math.log10(1 + (model.price || 3000) / 1000);

/**
 * His car's points at a meet. `car`: one of the save's cars ({ model, look, dirt, condition }). The parts count for
 * what was done to the car (what it came with counts for nothing), then dirt and damage take a share away.
 */
export function showScore(car) {
  const model = CAR_BY_ID[car.model];
  if (!model) return 0;
  const look = car.look || {};
  const stock = defaultLook(model);
  let p = modelPoints(model);
  if (look.spoiler && look.spoiler !== 'none' && look.spoiler !== stock.spoiler) p += look.spoiler === 'gt' ? 7 : 5;
  if (look.rim && look.rim !== stock.rim) p += 4;
  if (look.rimColor !== undefined && look.rimColor !== stock.rimColor) p += 2;
  if (look.decal && look.decal !== stock.decal) p += 3;
  if (look.stripes !== null && look.stripes !== undefined) p += 3;
  p += 2 * (look.tint || 0) + 2.5 * (look.lower || 0);
  if (look.finish === 'metallic') p += 3;
  if (look.finish === 'matte') p += 4;
  if (look.paint !== undefined && look.paint !== stock.paint) p += 2;
  if (look.kit === 'street') p += 7;
  if (look.kit === 'wide') p += 12;
  if (look.exhaust === 'sport') p += 3;
  if (look.exhaust === 'race') p += 6;
  if (look.neon !== null && look.neon !== undefined) p += 7;
  if (look.plate && look.plate !== stock.plate) p += 1;
  const clean = 1 - 0.35 * Math.max(0, Math.min(1, car.dirt || 0));
  const whole = 0.6 + 0.4 * Math.max(0, Math.min(1, car.condition ?? 1));
  return Math.round(p * clean * whole * 10) / 10;
}

/** The cars that come to the meet of a day in a town: [{ model, color, score }], nine to twelve of them. */
export function meetRivals(townId, day) {
  const r = stream(hash(`meet:${townId}:${day}`));
  const bag = POOL.flatMap(([id, w]) => Array(w).fill(id));
  const n = 9 + Math.floor(r() * 4);
  const out = [];
  for (let i = 0; i < n; i++) {
    const id = bag[Math.floor(r() * bag.length)];
    // What its owner has done to it: little, some, or a lot; most are clean.
    const done = r() < 0.5 ? r() * 6 : r() < 0.8 ? 6 + r() * 12 : 18 + r() * 16;
    const score = Math.round((modelPoints(CAR_BY_ID[id]) + done) * (0.9 + r() * 0.1) * 10) / 10;
    out.push({ model: id, color: Math.floor(r() * 12), score });
  }
  return out;
}

/** His place among them (1 is best) and the prize for it. */
export function meetPlace(score, rivals) {
  const place = 1 + rivals.filter((x) => x.score > score).length;
  return { place, of: rivals.length + 1, prize: MEET_PRIZES[place - 1] || MEET_THANKS };
}
