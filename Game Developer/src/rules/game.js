// The rules of the game (step 5 of the plan): the wallet, the level, the cars and their parts, fuel, dirt and wear, the
// houses, the daily challenges. A pure function: `apply(state, action, ctx)` → { state, events }. The state is never
// changed in place; a refused action gives the same state and a `refused` event with its reason (in Swedish, for the
// screen). `ctx` brings what the rules cannot know: the time (`now`, ms) and the day's number (`day`).
// The screen draws from the events; intents go in ("buy the rims"), never results ("I have 2 000 kr").
import { MEET_HOURS, showScore, meetRivals, meetPlace } from '../data/meets.js';
import { HIDDEN, achievementsDue } from '../data/achievements.js';
import { CAR_BY_ID, defaultLook, RIMS, SPOILERS, DECALS, EXHAUSTS, KITS, NEONS, OWNED_PARTS, OWNED_PERF, stockPart } from '../data/cars.js';
import { START_MONEY, START_GARAGE, levelOf, classFactor, PRICES, USE, fuelPerKm, carValue, PART_PRICES, PERF_PRICES, PERF_LEVEL_NEEDED, jobPay, jobXp, HOUSE_SLOTS, houseIncome, RENT_WEEK, MEAL_BY_ID, MEAL_MINUTES, RACE_MODE_FACTOR, FAST_BONUS } from '../data/economy.js';
import { blocketOffers, buyerMax } from '../data/blocket.js';
import { mulberry32, hash } from '../sim/rand.js';

export const STATE_VERSION = 8;
export const START_HOUR = 8;
export const WAKE_HOURS = [6, 12, 18, 24];

/** A new game: the white Passat, a little money, Norrköping (the plan's assumption 6). */
export function newGame({ town = 'norrkoping', plate = 'MRD 001', bike = true } = {}) {
  const first = CAR_BY_ID[START_CAR];
  return {
    v: STATE_VERSION,
    money: START_MONEY,
    xp: 0,
    level: 1,
    // The white Passat (Robin, 2026-12-13: "make it the starting car for new players"; the Up before it) and a
    // simple bicycle (Robin, 2026-11-20: "You should start with a car and a simple bike").
    cars: [{ ...starterCar('c1', plate) }, ...(bike ? [starterBike('c0', plate)] : [])],
    active: 'c1',
    nextUid: 2,
    houses: [],
    home: null,
    town,
    day: 0,
    daily: [],
    boostUntil: 0,
    stats: { jobs: 0, km: 0, earned: 0, spent: 0, hits: 0, stars: 0, races: {}, raceWins: 0, knocked: 0, tricks: 0, bestAir: 0, tours: 0, meetWins: 0, meets: 0, bridgeTop: 0 },
    flags: { tutorialDone: false },
    ...since2(),
    ...since3(),
    ...since5(),
    ...since6(),
    ...since7(),
  };
}

/** What version 7 added (Robin, 2026-11-30, the Everglades: "scout for crocodiles"): the alligators he has found. */
function since7() {
  return { gators: [] };
}

/** What version 6 added (2026-11-21, the car meets): the last evening he showed a car at one. */
function since6() {
  return { meet: { day: -1 } };
}

/**
 * What version 5 added (Robin, 2026-11-21, of the achievements: "Some of the vehicles can come from there"):
 * the achievements done, the vehicles they unlocked at the dealer, the hidden vehicles found in the town.
 * (Two counts with them, in the stats: the races won and the things knocked over.)
 */
function since5() {
  return { ach: [], unlocked: [], found: [] };
}

/** What version 3 added (groups 9 and 10 of his list): the sights found, and a bicycle beside the car. */
function since3() {
  return { sights: [] };
}
export const SIGHT_REWARD = { money: 600, xp: 120, all: 8000 };
// An alligator found, a crocodile (one in twelve), and all of a town's. Mine.
export const GATOR_REWARD = { money: 150, croc: 600, xp: 40, all: 6000 };
// An alligator safari: for each alligator shown, and for showing them all in time. Mine.
export const SAFARI_PAY = { each: 120, all: 400, xp: 30 };
// What is hired on land, and for how much: a beach buggy for five minutes. Mine.
export const RIDE_RENT = { buggy: 150 };
export const RIDE_RENT_SECONDS = 300;
// A buoy race: for each buoy rounded, and for all of them in time. Mine.
export const BUOY_PAY = { each: 100, all: 350, xp: 25 };

/**
 * What version 2 added (Robin's second list, 2026-11-20): the game's own clock in hours since the start (a day is
 * 24 of them; the screen's hour is hours % 24), the rented flat (paid up to a game day, what is owed), the parts he
 * owns that sit on no car, the meal he last ate, and Blocket's day (who walked away, who made a last offer).
 */
function since2() {
  return {
    clock: { hours: START_HOUR },
    rental: { on: true, paidTo: 7, debt: 0 },
    parts: [],
    buff: null,
    blocket: { day: -1, gone: [], counter: {}, sellGone: [], sellCounter: {} },
  };
}

export const gameDay = (s) => Math.floor(s.clock.hours / 24);
export const gameHour = (s) => s.clock.hours % 24;
/** The meal's buff still working at `now` (ms), or null. */
export const buffNow = (s, now) => (s.buff && s.buff.until > now ? s.buff : null);

export const garageSlots = (s) => START_GARAGE + s.houses.length * HOUSE_SLOTS;
/** The cars he has (a bicycle, a board or a moped needs no garage place: it stands in the hall). */
export const carCount = (s) => s.cars.filter((c) => !CAR_BY_ID[c.model].ride).length;
/** What he has for the road: everything but the boats (they lie at the boat stations). */
export const landCars = (s) => s.cars.filter((c) => !CAR_BY_ID[c.model].water);
/** The car a game starts with, as new. */
export const START_CAR = 'passat';
function starterCar(uid, plate = 'MRD 001') {
  const m = CAR_BY_ID[START_CAR];
  return { uid, model: m.id, look: { ...defaultLook(m), plate }, perf: { engine: 0, tyres: 0, brakes: 0, weight: 0 }, condition: 1, dirt: 0, fuel: 1, partsValue: 0 };
}
function starterBike(uid, plate = 'MRD 001') {
  const m = CAR_BY_ID.cykel;
  return { uid, model: m.id, look: { ...defaultLook(m), plate }, perf: { engine: 0, tyres: 0, brakes: 0, weight: 0 }, condition: 1, dirt: 0, fuel: 1, partsValue: 0 };
}
export const activeCar = (s) => s.cars.find((c) => c.uid === s.active) || s.cars[0];

// ---- the daily challenges ----------------------------------------------------------------------------------------

const DAILY_KINDS = [
  { kind: 'jobs', n: 3, reward: 800, text: 'Gör 3 uppdrag' },
  { kind: 'km', n: 5, reward: 600, text: 'Kör 5 km' },
  { kind: 'stars', n: 2, reward: 1000, text: 'Få tre stjärnor 2 gånger' },
  { kind: 'clean', n: 2, reward: 900, text: 'Gör 2 uppdrag utan att krocka' },
  { kind: 'taxi', n: 2, reward: 700, text: 'Kör 2 taxiresor' },
  { kind: 'delivery', n: 2, reward: 700, text: 'Gör 2 leveranser' },
  { kind: 'food', n: 1, reward: 600, text: 'Leverera mat 1 gång' },
  { kind: 'race', n: 1, reward: 900, text: 'Kör ett gatulopp' },
];

/** The day's three challenges, the same for everyone on that day. */
export function dailyFor(day) {
  const rand = mulberry32(hash(`daily${day}`));
  const pool = DAILY_KINDS.slice();
  const out = [];
  while (out.length < 3) {
    const k = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    out.push({ ...k, id: `${day}-${k.kind}`, done: 0, claimed: false });
  }
  return out;
}

// ---- apply -------------------------------------------------------------------------------------------------------

const clone = (s) => structuredClone(s);
const refuse = (state, reason) => ({ state, events: [{ t: 'refused', reason }] });
const kr = (n) => `${Math.round(n).toLocaleString('sv-SE')} kr`;

function pay(s, amount, events, what) {
  s.money -= amount;
  s.stats.spent += amount;
  events.push({ t: 'paid', amount, what });
}

function earn(s, amount, xp, events, why) {
  s.money += amount;
  s.stats.earned += amount;
  s.xp += xp;
  events.push({ t: 'earned', amount, xp, why });
  const level = levelOf(s.xp);
  if (level > s.level) {
    s.level = level;
    events.push({ t: 'levelUp', level });
  }
}

function progressDaily(s, events, kind, by = 1) {
  for (const d of s.daily) {
    if (d.claimed || d.kind !== kind) continue;
    d.done = Math.min(d.n, d.done + by);
    if (d.done >= d.n) {
      d.claimed = true;
      earn(s, d.reward, 120, events, `daily:${d.kind}`);
      events.push({ t: 'dailyDone', id: d.id, text: d.text, reward: d.reward });
    }
  }
}

/** The game's clock moved on to `hours`: the rent of every week passed is paid, or owed. */
function advanceClock(s, hours, events) {
  s.clock.hours = Math.max(s.clock.hours, hours);
  const day = gameDay(s);
  while (s.rental.on && day >= s.rental.paidTo) {
    s.rental.paidTo += 7;
    if (s.money >= RENT_WEEK) {
      pay(s, RENT_WEEK, events, 'rent');
      events.push({ t: 'rentPaid', amount: RENT_WEEK });
    } else {
      s.rental.debt += RENT_WEEK;
      events.push({ t: 'rentDue', debt: s.rental.debt });
    }
  }
}

/** Blocket's memory is of one day: a new day, new sellers and buyers. */
function blocketDay(s) {
  const day = gameDay(s);
  if (s.blocket.day !== day) s.blocket = { day, gone: [], counter: {}, sellGone: [], sellCounter: {} };
  return day;
}

/** A car leaves the garage: its rims, spoiler and roof box that are not the ones it came with stay with him. */
function keepParts(s, car) {
  const model = CAR_BY_ID[car.model];
  for (const kind of OWNED_PARTS) if (!stockPart(model, kind, car.look[kind])) s.parts.push({ k: kind, v: car.look[kind] });
  for (const kind of OWNED_PERF) if (car.perf[kind] > 0) s.parts.push({ k: kind, v: car.perf[kind] });
}

const newCar = (uid, m, plate) => ({ uid, model: m.id, look: { ...defaultLook(m), plate }, perf: { engine: 0, tyres: 0, brakes: 0, weight: 0 }, condition: 1, dirt: 0, fuel: 1, partsValue: 0 });

/**
 * Applies one action. Unknown actions are refused. After any action that went through, the achievements it
 * completed are handed out: money at once, or a vehicle unlocked at the dealer (events 'achievement').
 */
export function apply(state, action, ctx = {}) {
  const r = applyAction(state, action, ctx);
  if (r.state === state) return r;
  const s = r.state;
  // A reward of money may complete another (the money earned): until nothing more is due.
  for (let round = 0; round < 4; round++) {
    const due = achievementsDue(s);
    if (!due.length) break;
    for (const a of due) {
      s.ach.push(a.id);
      if (a.unlock && !s.unlocked.includes(a.unlock)) s.unlocked.push(a.unlock);
      if (a.money) earn(s, a.money, 150, r.events, `achievement:${a.id}`);
      r.events.push({ t: 'achievement', id: a.id, unlock: a.unlock || null, money: a.money || 0 });
    }
  }
  return r;
}

function applyAction(state, action, ctx = {}) {
  const s = clone(state);
  const ev = [];
  const car = s.cars.find((c) => c.uid === (action.uid || s.active)) || activeCar(s);
  const model = CAR_BY_ID[car.model];
  const f = classFactor(model);

  switch (action.t) {
    // The car on the road: the distance driven since the last report, and the hits.
    case 'drove': {
      const km = Math.max(0, action.m || 0) / 1000;
      s.stats.km += km;
      if (action.fuelWear !== false) {
        const before = car.fuel;
        const meal = buffNow(s, ctx.now || 0);
        car.fuel = Math.max(0, car.fuel - fuelPerKm(model) * km * (meal && meal.kind === 'fuel' ? 1 - meal.by : 1));
        car.dirt = Math.min(1, car.dirt + USE.dirtPerKm * km);
        if (before > 0.15 && car.fuel <= 0.15) ev.push({ t: 'fuelLow' });
        if (before > 0 && car.fuel <= 0) ev.push({ t: 'fuelEmpty' });
      }
      progressDaily(s, ev, 'km', km);
      return { state: s, events: ev };
    }
    case 'hit': {
      s.stats.hits++;
      if (action.fuelWear !== false) car.condition = Math.max(0.05, car.condition - USE.wearPerHit * Math.min(1, action.strength || 0));
      ev.push({ t: 'hit', condition: car.condition });
      return { state: s, events: ev };
    }

    // The petrol station.
    case 'refuel': {
      if (fuelPerKm(model) === 0) return refuse(state, 'Den behöver ingen bensin');
      if (car.fuel >= 0.995) return refuse(state, 'Tanken är redan full');
      const perPct = PRICES.fuelPerPercent * f;
      const want = Math.ceil((1 - car.fuel) * 100);
      const pct = Math.min(want, Math.floor(s.money / perPct));
      if (pct <= 0) return refuse(state, 'Du har inte råd att tanka');
      pay(s, Math.round(pct * perPct), ev, 'fuel');
      car.fuel = Math.min(1, car.fuel + pct / 100);
      ev.push({ t: 'refueled', fuel: car.fuel });
      return { state: s, events: ev };
    }
    case 'wash': {
      if (car.dirt < 0.02) return refuse(state, 'Bilen är redan ren');
      if (s.money < PRICES.wash) return refuse(state, `Biltvätten kostar ${kr(PRICES.wash)}`);
      pay(s, PRICES.wash, ev, 'wash');
      car.dirt = 0;
      ev.push({ t: 'washed' });
      return { state: s, events: ev };
    }
    case 'snack': {
      if (s.money < PRICES.snack) return refuse(state, `Fikat kostar ${kr(PRICES.snack)}`);
      pay(s, PRICES.snack, ev, 'snack');
      s.boostUntil = (ctx.now || 0) + 60000;
      ev.push({ t: 'boost', until: s.boostUntil });
      return { state: s, events: ev };
    }

    // The garage: repairs, parts, upgrades.
    case 'repair': {
      if (car.condition >= 0.995) return refuse(state, 'Bilen är hel');
      const price = Math.max(100, Math.round((PRICES.repairFull * f * (1 - car.condition)) / 10) * 10);
      if (s.money < price) return refuse(state, `Reparationen kostar ${kr(price)}`);
      pay(s, price, ev, 'repair');
      car.condition = 1;
      ev.push({ t: 'repaired' });
      return { state: s, events: ev };
    }
    case 'buyPart': {
      const { kind, value } = action;
      const price = partPrice(kind, value);
      if (price === null || price === undefined) return refuse(state, 'Den delen finns inte');
      if (s.money < price) return refuse(state, `Det kostar ${kr(price)}`);
      pay(s, price, ev, `part:${kind}`);
      if (kind === 'paint') {
        car.look.paint = value.color;
        car.look.finish = value.finish;
      } else {
        // The part that comes off is his to keep and fit to another car (unless it is the one the car came with).
        if (OWNED_PARTS.includes(kind) && !stockPart(model, kind, car.look[kind])) s.parts.push({ k: kind, v: car.look[kind] });
        car.look[kind] = value;
      }
      car.partsValue += price;
      ev.push({ t: 'partFitted', kind, value });
      return { state: s, events: ev };
    }
    // A part he owns onto this car, or the car's own part back on (free; at home or in the workshop).
    case 'fitPart': {
      const { kind, value } = action;
      // A set of tyres or brakes he owns (by its level; 0 is the car's own back on).
      if (OWNED_PERF.includes(kind)) {
        const lvl = value | 0;
        if ((car.perf[kind] || 0) === lvl) return refuse(state, 'Den sitter redan på');
        const j = s.parts.findIndex((p) => p.k === kind && p.v === lvl);
        if (lvl !== 0 && j < 0) return refuse(state, 'Du äger inte den delen');
        if (lvl !== 0) s.parts.splice(j, 1);
        if (car.perf[kind] > 0) s.parts.push({ k: kind, v: car.perf[kind] });
        car.perf[kind] = lvl;
        ev.push({ t: 'upgraded', part: kind, level: lvl, moved: true });
        return { state: s, events: ev };
      }
      if (!OWNED_PARTS.includes(kind)) return refuse(state, 'Den delen går inte att flytta');
      if (car.look[kind] === value) return refuse(state, 'Den sitter redan på');
      const stock = stockPart(model, kind, value);
      const i = s.parts.findIndex((p) => p.k === kind && p.v === value);
      if (!stock && i < 0) return refuse(state, 'Du äger inte den delen');
      if (!stock) s.parts.splice(i, 1);
      if (!stockPart(model, kind, car.look[kind])) s.parts.push({ k: kind, v: car.look[kind] });
      car.look[kind] = value;
      ev.push({ t: 'partFitted', kind, value, moved: true });
      return { state: s, events: ev };
    }
    case 'upgrade': {
      const part = action.part;
      if (!PERF_PRICES[part]) return refuse(state, 'Den delen finns inte');
      const { next, price, need } = upgradePrice(state, part);
      if (next > 3) return refuse(state, 'Redan bästa nivån');
      if (s.level < need) return refuse(state, `Kräver nivå ${need}`);
      if (s.money < price) return refuse(state, `Det kostar ${kr(price)}`);
      pay(s, price, ev, `upgrade:${part}`);
      // The tyres or brakes that come off are his to keep.
      if (OWNED_PERF.includes(part) && car.perf[part] > 0) s.parts.push({ k: part, v: car.perf[part] });
      car.perf[part] = next;
      car.partsValue += price;
      ev.push({ t: 'upgraded', part, level: next });
      return { state: s, events: ev };
    }

    // The dealer.
    case 'buyCar':
    case 'tradeIn': {
      const m = CAR_BY_ID[action.model];
      if (!m) return refuse(state, 'Den bilen finns inte');
      if (s.level < m.level) return refuse(state, `Kräver nivå ${m.level}`);
      if (m.unlock && !s.unlocked.includes(m.id)) return refuse(state, 'Den är inte upplåst än: se Utmaningar');
      let credit = 0;
      if (action.t === 'tradeIn') {
        if (s.cars.length < 2 && car.model === m.id) return refuse(state, 'Du har redan den bilen');
        credit = carValue(car);
      } else if (!m.ride && carCount(s) >= garageSlots(s)) return refuse(state, 'Garaget är fullt: köp ett hus eller byt in en bil');
      if (s.money + credit < m.price) return refuse(state, `Den kostar ${kr(m.price)}`);
      if (action.t === 'tradeIn') {
        keepParts(s, car);
        s.cars = s.cars.filter((c) => c.uid !== car.uid);
        ev.push({ t: 'sold', uid: car.uid, amount: credit });
      }
      s.money += credit;
      pay(s, m.price, ev, `car:${m.id}`);
      const uid = `c${s.nextUid++}`;
      s.cars.push(newCar(uid, m, car.look.plate));
      // (A boat is his, but it is not what he drives on the road: it waits at the boat stations.)
      if (!m.water) s.active = uid;
      ev.push({ t: 'boughtCar', uid, model: m.id });
      return { state: s, events: ev };
    }
    // A boat for one trip (Robin, 2026-11-30: "stations around the beaches where you can rent (or buy permanent
    // vehicle)"): its hire is paid, and it is his until he comes ashore.
    case 'rentBoat': {
      const m = CAR_BY_ID[action.model];
      if (!m || !m.water) return refuse(state, 'Den båten finns inte');
      if (s.money < m.rent) return refuse(state, `Hyran är ${kr(m.rent)}`);
      pay(s, m.rent, ev, `rent:${m.id}`);
      ev.push({ t: 'rented', model: m.id });
      return { state: s, events: ev };
    }
    // A vehicle hired for a while on land (a beach buggy at a beach's boat station): the hire is paid, nothing else.
    case 'rentRide': {
      const price = RIDE_RENT[action.model];
      if (!CAR_BY_ID[action.model] || !price) return refuse(state, 'Den går inte att hyra');
      if (s.money < price) return refuse(state, `Hyran är ${kr(price)}`);
      pay(s, price, ev, `rent:${action.model}`);
      ev.push({ t: 'rented', model: action.model });
      return { state: s, events: ev };
    }
    case 'sellCar': {
      const sold = s.cars.find((c) => c.uid === action.uid);
      if (!sold) return refuse(state, 'Den bilen är inte din');
      if (!CAR_BY_ID[sold.model].water && landCars(s).length <= 1) return refuse(state, 'Du kan inte sälja din sista bil');
      const amount = carValue(sold);
      keepParts(s, sold);
      s.cars = s.cars.filter((c) => c.uid !== sold.uid);
      s.money += amount;
      if (s.active === sold.uid) s.active = landCars(s)[0].uid;
      ev.push({ t: 'sold', uid: sold.uid, amount });
      return { state: s, events: ev };
    }
    case 'selectCar': {
      const picked = s.cars.find((c) => c.uid === action.uid);
      if (!picked) return refuse(state, 'Den bilen är inte din');
      if (CAR_BY_ID[picked.model].water) return refuse(state, 'En båt sjösätter du vid en båtstation');
      s.active = action.uid;
      ev.push({ t: 'selected', uid: action.uid });
      return { state: s, events: ev };
    }

    // Jobs (step 8): the job's kind and length, the stars earned; a tip on top.
    case 'jobDone': {
      const stars = Math.max(0, Math.min(3, action.stars | 0));
      const km = Math.max(0, Math.min(20, action.km || 0));
      // A race against others pays more; a meal may add to the pay or to what is learnt.
      const meal = buffNow(s, ctx.now || 0);
      // (And a fare in a limousine pays double: the car he is in is the rules' to know.)
      const mode = action.kind === 'race' ? RACE_MODE_FACTOR[action.mode] || 1 : action.kind === 'taxi' && model.cls === 'limo' ? 2 : 1;
      // Done in half its time: half again more (Robin, 2026-11-23).
      const fast = action.fast ? 1 + FAST_BONUS : 1;
      const fare = Math.round((jobPay(action.kind, km, s.level, stars) * mode * fast * (meal && meal.kind === 'pay' ? 1 + meal.by : 1)) / 10) * 10;
      const amount = fare + Math.max(0, Math.min(5000, action.tip || 0));
      s.stats.jobs++;
      s.stats.stars += stars;
      // A race won: first against other cars, or three stars against the clock.
      if (action.kind === 'race' && stars === 3) s.stats.raceWins = (s.stats.raceWins || 0) + 1;
      // A vehicle's own job: a round with the bus or the ice-cream van, a lawn mown.
      if (action.kind === 'bus' || action.kind === 'ice' || action.kind === 'mow') s.stats.tours = (s.stats.tours || 0) + 1;
      earn(s, amount, Math.round(jobXp(km, stars) * (meal && meal.kind === 'xp' ? 1 + meal.by : 1)), ev, `job:${action.kind}`);
      // What he owes on the flat comes off his pay first.
      if (s.rental.debt > 0 && s.money > 0) {
        const part = Math.min(s.rental.debt, s.money);
        s.rental.debt -= part;
        pay(s, part, ev, 'rent');
        ev.push({ t: 'rentPaid', amount: part, late: true });
      }
      ev.push({ t: 'jobPaid', kind: action.kind, amount, stars });
      progressDaily(s, ev, 'jobs');
      progressDaily(s, ev, action.kind);
      // Medicine and a customer's car are deliveries too.
      if (action.kind === 'pharmacy' || action.kind === 'cardelivery') progressDaily(s, ev, 'delivery');
      if (stars === 3) progressDaily(s, ev, 'stars');
      if (!action.hits) progressDaily(s, ev, 'clean');
      if (action.kind === 'race' && action.raceId && action.seconds > 0) {
        const best = s.stats.races[action.raceId];
        if (!best || action.seconds < best) {
          s.stats.races[action.raceId] = action.seconds;
          ev.push({ t: 'newBest', raceId: action.raceId, seconds: action.seconds });
        }
      }
      return { state: s, events: ev };
    }

    // Houses (step 11): bought with their price, a start spot, garage places, a little rent a day.
    case 'buyHouse': {
      const h = action.house;
      if (!h || !h.id || !(h.price > 0)) return refuse(state, 'Det huset finns inte');
      if (s.houses.some((x) => x.id === h.id)) return refuse(state, 'Du äger redan huset');
      if (s.money < h.price) return refuse(state, `Huset kostar ${kr(h.price)}`);
      pay(s, h.price, ev, `house:${h.id}`);
      s.houses.push({ id: h.id, town: h.town, name: h.name, price: h.price, x: h.x, z: h.z, heading: h.heading || 0 });
      if (!s.home) s.home = h.id;
      ev.push({ t: 'boughtHouse', id: h.id });
      return { state: s, events: ev };
    }
    case 'setHome': {
      if (action.id !== null && !s.houses.some((x) => x.id === action.id)) return refuse(state, 'Det huset är inte ditt');
      s.home = action.id;
      ev.push({ t: 'homeSet', id: action.id });
      return { state: s, events: ev };
    }

    // A new day: the day's challenges, the houses' rent.
    case 'newDay': {
      const day = action.day | 0;
      if (day <= s.day) return { state, events: [] };
      const days = s.day ? Math.min(7, day - s.day) : 1;
      s.day = day;
      s.daily = dailyFor(day);
      ev.push({ t: 'daily', challenges: s.daily });
      const rent = s.houses.reduce((t, h) => t + houseIncome(h.price), 0) * days;
      if (rent > 0) earn(s, rent, 0, ev, 'rent');
      return { state: s, events: ev };
    }
    case 'hotel': {
      if (s.money < PRICES.hotel) return refuse(state, `En natt kostar ${kr(PRICES.hotel)}`);
      pay(s, PRICES.hotel, ev, 'hotel');
      advanceClock(s, nextHour(s, 7), ev);
      ev.push({ t: 'slept', hour: 7 });
      return { state: s, events: ev };
    }

    // The game's clock (group 5 of Robin's second list): the hours driven, a sleep at home, the week's rent.
    case 'tick': {
      const h = Math.max(0, Math.min(2, Number(action.hours) || 0));
      if (h <= 0) return { state, events: [] };
      advanceClock(s, s.clock.hours + h, ev);
      return { state: s, events: ev };
    }
    case 'sleep': {
      const until = Number(action.until);
      if (!WAKE_HOURS.includes(until)) return refuse(state, 'Välj när du vill vakna');
      if (action.rented && s.rental.debt > 0) return refuse(state, 'Betala hyran först');
      advanceClock(s, nextHour(s, until % 24), ev);
      ev.push({ t: 'slept', hour: until % 24 });
      return { state: s, events: ev };
    }
    case 'payRent': {
      if (s.rental.debt <= 0) return refuse(state, 'Hyran är betald');
      if (s.money < s.rental.debt) return refuse(state, `Du är skyldig ${kr(s.rental.debt)}`);
      const debt = s.rental.debt;
      pay(s, debt, ev, 'rent');
      s.rental.debt = 0;
      ev.push({ t: 'rentPaid', amount: debt, late: true });
      return { state: s, events: ev };
    }
    case 'endRental': {
      if (!s.rental.on) return refuse(state, 'Du hyr ingen lägenhet');
      if (!s.houses.length) return refuse(state, 'Köp ett eget hem först');
      if (s.rental.debt > 0) return refuse(state, 'Betala hyran först');
      s.rental.on = false;
      ev.push({ t: 'rentalEnded' });
      return { state: s, events: ev };
    }

    // A hidden vehicle found in the town (its model's id): once each; its achievement unlocks it at the dealer.
    case 'found': {
      if (!HIDDEN.some((h) => h.id === action.id)) return refuse(state, 'Det fordonet finns inte');
      if (s.found.includes(action.id)) return refuse(state, 'Den har du redan hittat');
      s.found.push(action.id);
      earn(s, 0, 150, ev, 'found');
      ev.push({ t: 'foundHidden', id: action.id, found: s.found.length, total: HIDDEN.length });
      return { state: s, events: ev };
    }
    // A car shown at the evening's meet (data/meets.js): once an evening, between six and midnight, a car only.
    // The judges place it among the cars that came; the first three win money, the rest a little for coming.
    case 'meet': {
      if (model.ride) return refuse(state, 'Träffen är för bilar');
      const hour = gameHour(s);
      if (hour < MEET_HOURS[0] || hour >= MEET_HOURS[1]) return refuse(state, 'Träffen är mellan 18 och midnatt');
      const day = gameDay(s);
      if (s.meet.day === day) return refuse(state, 'Du har redan visat upp en bil i kväll');
      const score = showScore(car);
      const res = meetPlace(score, meetRivals(action.town || s.town, day));
      s.meet = { day };
      s.stats.meets = (s.stats.meets || 0) + 1;
      if (res.place === 1) s.stats.meetWins = (s.stats.meetWins || 0) + 1;
      earn(s, res.prize, res.place <= 3 ? 200 : 60, ev, 'meet');
      ev.push({ t: 'meetJudged', place: res.place, of: res.of, prize: res.prize, score });
      return { state: s, events: ev };
    }
    // A trick done in the air, and the longest he has been in the air in one jump: counted for the achievements.
    // (A trick pays nothing: a tap every two seconds would out-earn any job.)
    case 'trick': {
      s.stats.tricks = (s.stats.tricks || 0) + 1;
      s.xp += 10;
      s.level = Math.max(s.level, levelOf(s.xp));
      return { state: s, events: ev };
    }
    // A rail ground with a board (Robin, 2026-11-21: "rails to grind on"): counted, with the longest; no money.
    case 'grind': {
      const m = Math.max(0, Math.min(60, Number(action.metres) || 0));
      if (m < 1) return refuse(state, 'För kort');
      s.stats.grinds = (s.stats.grinds || 0) + 1;
      s.stats.bestGrind = Math.max(s.stats.bestGrind || 0, Math.round(m * 10) / 10);
      s.xp += 10;
      s.level = Math.max(s.level, levelOf(s.xp));
      return { state: s, events: ev };
    }
    case 'air': {
      const sec = Math.max(0, Math.min(10, Number(action.seconds) || 0));
      if (sec <= (s.stats.bestAir || 0)) return refuse(state, 'Inget nytt rekord');
      s.stats.bestAir = sec;
      return { state: s, events: ev };
    }
    // Things of the street knocked over (cones, bins, signs, posts): counted for an achievement.
    // Money found in the street (Robin, 2026-11-23): coins along the roads, and what a thing knocked down drops.
    case 'loot': {
      const amount = Math.max(0, Math.min(2000, Math.round(action.amount || 0)));
      if (!amount) return refuse(state, 'Inget att ta');
      earn(s, amount, 0, ev, action.coins ? 'coins' : 'loot');
      if (action.coins) s.stats.coins = (s.stats.coins || 0) + Math.max(0, Math.min(100, action.coins | 0));
      return { state: s, events: ev };
    }
    case 'knocked': {
      s.stats.knocked = (s.stats.knocked || 0) + Math.max(1, Math.min(20, action.n | 0));
      return { state: s, events: ev };
    }

    // A sight found (group 9): once each, a reward; all of a town's, a bigger one.
    case 'sight': {
      if (!action.id || s.sights.includes(action.id)) return refuse(state, 'Den har du redan hittat');
      s.sights.push(action.id);
      earn(s, SIGHT_REWARD.money, SIGHT_REWARD.xp, ev, 'sight');
      const town = String(action.id).split(':')[1];
      const found = s.sights.filter((x) => x.split(':')[1] === town).length;
      ev.push({ t: 'sightFound', id: action.id, found, total: action.total | 0 });
      if (action.total > 0 && found === (action.total | 0)) {
        earn(s, SIGHT_REWARD.all, 400, ev, 'sights');
        ev.push({ t: 'sightsAll', town });
      }
      return { state: s, events: ev };
    }

    // An alligator found (the Everglades, 2026-11-30): each one once, "<town>:<its number>"; a little money, more
    // for a crocodile, and a prize for every one of a town.
    case 'gator': {
      if (!action.id || s.gators.includes(action.id)) return refuse(state, 'Den har du redan hittat');
      s.gators.push(action.id);
      earn(s, action.croc ? GATOR_REWARD.croc : GATOR_REWARD.money, GATOR_REWARD.xp, ev, 'gator');
      const town = String(action.id).split(':')[0];
      const found = s.gators.filter((x) => x.split(':')[0] === town).length;
      ev.push({ t: 'gatorFound', id: action.id, croc: !!action.croc, found, total: action.total | 0 });
      if (action.total > 0 && found === (action.total | 0)) {
        earn(s, GATOR_REWARD.all, 300, ev, 'gators');
        ev.push({ t: 'gatorsAll', town });
      }
      return { state: s, events: ev };
    }

    // His fastest over the Seven Mile Bridge (km/h): kept when it beats the last.
    case 'bridgeTop': {
      const kmh = Math.round(Math.max(0, Math.min(600, Number(action.kmh) || 0)));
      if (kmh <= (s.stats.bridgeTop || 0)) return { state, events: [] };
      const before = s.stats.bridgeTop || 0;
      s.stats.bridgeTop = kmh;
      ev.push({ t: 'bridgeRecord', kmh, before });
      return { state: s, events: ev };
    }

    // An alligator safari done (the Everglades): paid by the alligators the tourists saw, and more for all of them.
    case 'safari': {
      const total = Math.max(1, action.total | 0);
      const seen = Math.max(0, Math.min(total, action.seen | 0));
      if (!seen) return { state: s, events: ev };
      // (`buoys`: the same on the sea, a race round buoys on a jet ski.)
      const pay = action.buoys ? BUOY_PAY : SAFARI_PAY;
      const amount = pay.each * seen + (seen === total ? pay.all : 0);
      earn(s, amount, pay.xp * seen, ev, action.buoys ? 'buoys' : 'safari');
      s.stats.jobs = (s.stats.jobs || 0) + 1;
      ev.push({ t: 'safariPaid', amount, seen, total });
      return { state: s, events: ev };
    }

    // A meal at a restaurant: its buff for ten minutes, one at a time.
    case 'meal': {
      const m = MEAL_BY_ID[action.id];
      if (!m) return refuse(state, 'Den rätten finns inte');
      if (s.money < m.price) return refuse(state, `${m.name} kostar ${kr(m.price)}`);
      pay(s, m.price, ev, `meal:${m.id}`);
      s.buff = { kind: m.buff, by: m.by, meal: m.id, until: (ctx.now || 0) + MEAL_MINUTES * 60000 };
      ev.push({ t: 'ate', meal: m.id, until: s.buff.until });
      return { state: s, events: ev };
    }

    // Blocket: a used car bought with a bid, a car of his own sold for a price he asks.
    case 'blocketBuy': {
      const day = blocketDay(s);
      const o = blocketOffers(day, s.level).find((x) => x.id === action.id);
      if (!o || s.blocket.gone.includes(o.id)) return refuse(state, 'Den annonsen finns inte kvar');
      if (carCount(s) >= garageSlots(s)) return refuse(state, 'Du har ingen plats för en bil till');
      const bid = Math.round(Number(action.bid) || 0);
      const last = s.blocket.counter[o.id];
      const least = last || o.floor;
      if (bid < least) {
        if (last) {
          // He said his last word and was offered less again: he hangs up.
          s.blocket.gone.push(o.id);
          ev.push({ t: 'blocketWalked', id: o.id });
          return { state: s, events: ev };
        }
        s.blocket.counter[o.id] = Math.min(o.ask, Math.round((o.floor * 1.04) / 100) * 100);
        ev.push({ t: 'blocketCounter', id: o.id, price: s.blocket.counter[o.id] });
        return { state: s, events: ev };
      }
      const price = Math.min(bid, o.ask);
      if (s.money < price) return refuse(state, `Du har inte ${kr(price)}`);
      pay(s, price, ev, `car:${o.model}`);
      s.blocket.gone.push(o.id);
      const m = CAR_BY_ID[o.model];
      const uid = `c${s.nextUid++}`;
      const bought = newCar(uid, m, car.look.plate);
      Object.assign(bought, { condition: o.condition, dirt: 0.5, fuel: 0.4 });
      bought.look.paint = o.paint;
      s.cars.push(bought);
      ev.push({ t: 'boughtCar', uid, model: m.id, used: true, price });
      return { state: s, events: ev };
    }
    case 'blocketSell': {
      const day = blocketDay(s);
      const sold = s.cars.find((c) => c.uid === action.uid);
      if (!sold) return refuse(state, 'Den bilen är inte din');
      if (landCars(s).length <= 1) return refuse(state, 'Du kan inte sälja din sista bil');
      if (s.blocket.sellGone.includes(sold.uid)) return refuse(state, 'Köparen har tröttnat. Försök i morgon.');
      const most = buyerMax(sold, day);
      const last = s.blocket.sellCounter[sold.uid];
      let price = null;
      if (action.accept) {
        if (!last) return refuse(state, 'Ingen har bjudit än');
        price = last;
      } else {
        const ask = Math.round(Number(action.ask) || 0);
        if (ask <= 0) return refuse(state, 'Sätt ett pris');
        if (ask <= most) price = ask;
        else if (last) {
          s.blocket.sellGone.push(sold.uid);
          ev.push({ t: 'blocketBuyerWalked', uid: sold.uid });
          return { state: s, events: ev };
        } else {
          s.blocket.sellCounter[sold.uid] = Math.round((most * 0.96) / 100) * 100;
          ev.push({ t: 'blocketBuyerCounter', uid: sold.uid, price: s.blocket.sellCounter[sold.uid] });
          return { state: s, events: ev };
        }
      }
      keepParts(s, sold);
      s.cars = s.cars.filter((c) => c.uid !== sold.uid);
      s.money += price;
      s.stats.earned += price;
      if (s.active === sold.uid) s.active = landCars(s)[0].uid;
      ev.push({ t: 'sold', uid: sold.uid, amount: price, blocket: true });
      return { state: s, events: ev };
    }
    case 'travel': {
      if (action.town === s.town) return refuse(state, 'Du är redan här');
      // `free`: the start screen's choice of town; the train costs a ticket.
      // (`far`: abroad, by air, five times the train's ticket.)
      // (`road`: he drives there himself, for nothing.)
      const ticket = action.free || action.road ? 0 : PRICES.train * (action.far ? 5 : 1);
      if (s.money < ticket) return refuse(state, `${action.far ? 'Flyget' : 'Tåget'} kostar ${kr(ticket)}`);
      pay(s, ticket, ev, 'train');
      s.town = action.town;
      ev.push({ t: 'travelled', town: action.town });
      return { state: s, events: ev };
    }
    case 'tutorialDone': {
      s.flags.tutorialDone = true;
      return { state: s, events: [] };
    }
    default:
      return refuse(state, `okänd handling ${action.t}`);
  }
}

/** The clock's next time it shows `hour` (0..23), at least half an hour from now, in hours since the start. */
function nextHour(s, hour) {
  const now = s.clock.hours;
  let t = Math.floor(now / 24) * 24 + hour;
  while (t < now + 0.5) t += 24;
  return t;
}

// ---- the save ----------------------------------------------------------------------------------------------------

/** What a visual part costs (the same for every car), or null when there is no such part. Taking one off is free. */
export function partPrice(kind, value) {
  if (kind === 'rim') return RIMS.includes(value) ? PART_PRICES.rim[value] : null;
  if (kind === 'spoiler') return SPOILERS.includes(value) ? PART_PRICES.spoiler[value] : null;
  if (kind === 'lower' || kind === 'tint') return Number.isInteger(value) && value >= 0 && value <= 3 ? PART_PRICES[kind][value] : null;
  if (kind === 'stripes') return value === null ? 0 : Number.isInteger(value) ? PART_PRICES.stripes : null;
  if (kind === 'decal') return value === null ? 0 : DECALS.includes(value) ? PART_PRICES.decal : null;
  if (kind === 'roofbox') return value ? PART_PRICES.roofbox : 0;
  if (kind === 'plate') return /^[A-ZÅÄÖ0-9 ]{2,7}$/.test(String(value || '')) ? PART_PRICES.plate : null;
  if (kind === 'paint') return value && Number.isInteger(value.color) && PART_PRICES.paint[value.finish] ? PART_PRICES.paint[value.finish] : null;
  if (kind === 'rimColor') return Number.isInteger(value) ? PART_PRICES.rimColor : null;
  if (kind === 'exhaust') return EXHAUSTS.includes(value) ? PART_PRICES.exhaust[value] : null;
  if (kind === 'kit') return KITS.includes(value) ? PART_PRICES.kit[value] : null;
  if (kind === 'neon') return value === null ? 0 : NEONS.includes(value) ? PART_PRICES.neon : null;
  return null;
}

/** The active car's next level of a performance part: { next (1..3, 4 when done), price, need (the driver's level) }. */
export function upgradePrice(state, part) {
  const car = activeCar(state);
  const next = (car.perf[part] || 0) + 1;
  if (next > 3) return { next, price: null, need: null };
  const f = classFactor(CAR_BY_ID[car.model]);
  return { next, price: Math.round((PERF_PRICES[part][next] * f) / 100) * 100, need: PERF_LEVEL_NEEDED[next] };
}

/**
 * What a service costs the active car now, for the shops' buttons (the same sums the actions charge): refuel (to
 * full), wash, snack, repair, hotel, train. Null when there is nothing to do (a full tank, a clean or whole car).
 */
export function priceOf(state, what) {
  const car = activeCar(state);
  const f = classFactor(CAR_BY_ID[car.model]);
  switch (what) {
    case 'refuel':
      return car.fuel >= 0.995 ? null : Math.round(Math.ceil((1 - car.fuel) * 100) * PRICES.fuelPerPercent * f);
    case 'wash':
      return car.dirt < 0.02 ? null : PRICES.wash;
    case 'snack':
      return PRICES.snack;
    case 'repair':
      return car.condition >= 0.995 ? null : Math.max(100, Math.round((PRICES.repairFull * f * (1 - car.condition)) / 10) * 10);
    case 'hotel':
      return PRICES.hotel;
    case 'train':
      return PRICES.train;
    default:
      return null;
  }
}

const MIGRATIONS = {
  // 1 → 2 and on go here, one per step; never removed.
  // 2 (2026-11-20): the game's clock, the rented flat, the parts owned, the meal, Blocket. A game begun before it
  // gets the flat with its first week paid, like a new one.
  1: (s) => ({ ...s, v: 2, ...since2(), cars: (s.cars || []).map((c) => ({ ...c, look: { decal: null, ...c.look } })) }),
  // 3 (2026-11-21): the sights found.
  2: (s) => ({ ...s, v: 3, ...since3() }),
  // 4 (2026-11-21): a simple bicycle for a player who began before there were any.
  3: (s) => {
    const cars = s.cars || [];
    if (cars.some((c) => CAR_BY_ID[c.model] && CAR_BY_ID[c.model].ride)) return { ...s, v: 4 };
    const n = s.nextUid || cars.length + 1;
    return { ...s, v: 4, cars: [...cars, starterBike(`c${n}`, cars[0] && cars[0].look ? cars[0].look.plate : undefined)], nextUid: n + 1 };
  },
  // 5 (2026-11-21): the achievements, what they unlocked, the hidden vehicles found. What a player had already
  // done counts: the first action after loading hands out what is due.
  4: (s) => ({ ...s, v: 5, ...since5() }),
  // 6 (2026-11-21): the car meets.
  5: (s) => ({ ...s, v: 6, ...since6() }),
  // 7 (2026-11-30): the alligators found.
  6: (s) => ({ ...s, v: 7, ...since7() }),
  // 8 (2026-12-13): the white Passat (Robin: "give my character that car"). A game begun before it gets one beside
  // what it has, and sits in it; nothing is taken away (it may stand one over the garage's places). Mine: that
  // every earlier game gets it, his brother's too.
  7: (s) => {
    const cars = s.cars || [];
    if (cars.some((c) => c.model === START_CAR)) return { ...s, v: 8 };
    const n = s.nextUid || cars.length + 1;
    const car = starterCar(`c${n}`, cars[0] && cars[0].look ? cars[0].look.plate : undefined);
    const driving = cars.find((c) => c.uid === s.active);
    const afloat = driving && CAR_BY_ID[driving.model] && CAR_BY_ID[driving.model].water;
    return { ...s, v: 8, cars: [...cars, car], nextUid: n + 1, active: afloat ? s.active : car.uid };
  },
};

/** A saved game read back: migrated to the current version and checked; null when it cannot be read. */
export function readSave(raw) {
  try {
    let s = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!s || typeof s !== 'object' || !Number.isInteger(s.v)) return null;
    while (s.v < STATE_VERSION) {
      const m = MIGRATIONS[s.v];
      if (!m) return null;
      s = m(s);
    }
    if (s.v !== STATE_VERSION) return null;
    if (!Array.isArray(s.cars) || !s.cars.length || !s.cars.every((c) => CAR_BY_ID[c.model])) return null;
    if (!Number.isFinite(s.money) || !Number.isFinite(s.xp)) return null;
    const fresh = newGame();
    const out = { ...fresh, ...s, stats: { ...fresh.stats, ...s.stats }, flags: { ...fresh.flags, ...s.flags }, clock: { ...fresh.clock, ...s.clock }, rental: { ...fresh.rental, ...s.rental }, blocket: { ...fresh.blocket, ...s.blocket } };
    if (!Array.isArray(out.parts)) out.parts = [];
    if (!Array.isArray(out.sights)) out.sights = [];
    if (!Array.isArray(out.gators)) out.gators = [];
    for (const k of ['ach', 'unlocked', 'found']) if (!Array.isArray(out[k])) out[k] = [];
    out.meet = { ...fresh.meet, ...(s.meet || {}) };
    if (!Number.isFinite(out.clock.hours)) out.clock.hours = START_HOUR;
    if (!out.cars.some((c) => c.uid === out.active)) out.active = out.cars[0].uid;
    out.level = levelOf(out.xp);
    return out;
  } catch {
    return null;
  }
}

/** A save as a short code to copy to another phone (base64 of the JSON). */
export function saveCode(state) {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return `MRD1:${btoa(bin)}`;
}

/** A code back into a state; null when it is not a save. */
export function readCode(code) {
  try {
    const m = /^MRD1:([A-Za-z0-9+/=]+)$/.exec(String(code).trim());
    if (!m) return null;
    const bin = atob(m[1]);
    const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
    return readSave(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}
