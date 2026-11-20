// The rules of the game (step 5 of the plan): the wallet, the level, the cars and their parts, fuel, dirt and wear, the
// houses, the daily challenges. A pure function: `apply(state, action, ctx)` → { state, events }. The state is never
// changed in place; a refused action gives the same state and a `refused` event with its reason (in Swedish, for the
// screen). `ctx` brings what the rules cannot know: the time (`now`, ms) and the day's number (`day`).
// The screen draws from the events; intents go in ("buy the rims"), never results ("I have 2 000 kr").
import { CAR_BY_ID, defaultLook, RIMS, SPOILERS } from '../data/cars.js';
import { START_MONEY, START_GARAGE, levelOf, classFactor, PRICES, USE, fuelPerKm, carValue, PART_PRICES, PERF_PRICES, PERF_LEVEL_NEEDED, jobPay, jobXp, HOUSE_SLOTS, houseIncome, CRIME, stolenValue, keepPrice, bustFine } from '../data/economy.js';
import { mulberry32, hash } from '../sim/rand.js';
import { PARKED_MODELS } from '../sim/parked.js';
import { ALIENS, FIGHT_MONEY, waveSize, faintBill } from '../data/aliens.js';
import { GOAL_XP, firstGoals, nextGoal } from '../data/goals.js';

export const STATE_VERSION = 4;

// "På gatan": the scrapyard's orders, three cars it wants at a time, each of another model; a filled one is replaced
// by the next in a row that is the same for everyone (`seq` counts them).
const ORDER_MODELS = PARKED_MODELS.map(([id]) => id);
function nextOrder(seq, taken) {
  for (let k = 0; k < 40; k++) {
    const model = ORDER_MODELS[hash(`order${seq}:${k}`) % ORDER_MODELS.length];
    if (!taken.includes(model)) return { id: `o${seq}`, model };
  }
  return { id: `o${seq}`, model: ORDER_MODELS[seq % ORDER_MODELS.length] };
}
function firstOrders() {
  const out = [];
  for (let seq = 1; seq <= 3; seq++) out.push(nextOrder(seq, out.map((o) => o.model)));
  return out;
}
const newCrime = () => ({ stolen: 0, sold: 0, kept: 0, busted: 0, escaped: 0 });
// The fight with the aliens ("På gatan", save version 3): what has been done, and each map's wave.
const newFight = () => ({ down: 0, byCar: 0, waves: 0, sorry: 0, fainted: 0, cash: 0, bounties: 0, rescued: 0, parcels: 0 });
const CASH_MAX = 1000; // the fattest bundle (sim/cash.js `CASH.max`; the rules take nothing from the simulation)

/** The invasion in a map: { wave, down (beaten in this wave), size, left }. A map never fought in is at wave 1. */
export function invasionOf(state, town = state.town) {
  const inv = (state.invasion && state.invasion[town]) || { wave: 1, down: 0 };
  const size = waveSize(inv.wave);
  return { wave: inv.wave, down: inv.down, size, left: Math.max(0, size - inv.down) };
}

/**
 * A new game: the white Up, a little money. `town` is the map it starts in; the rules name none (the game puts
 * in the map marked as the start in the maps' index: sim/mapfile.js `startMap`).
 */
export function newGame({ town = null, plate = 'MRD 001' } = {}) {
  const up = CAR_BY_ID.up;
  return {
    v: STATE_VERSION,
    money: START_MONEY,
    xp: 0,
    level: 1,
    cars: [{ uid: 'c1', model: 'up', look: { ...defaultLook(up), plate }, perf: { engine: 0, tyres: 0, brakes: 0, weight: 0, bumper: 0 }, condition: 1, dirt: 0, fuel: 1, partsValue: 0 }],
    active: 'c1',
    nextUid: 2,
    houses: [],
    home: null,
    town,
    day: 0,
    daily: [],
    boostUntil: 0,
    stats: { jobs: 0, km: 0, earned: 0, spent: 0, hits: 0, stars: 0, races: {} },
    flags: { tutorialDone: false },
    crime: newCrime(),
    orders: firstOrders(),
    orderSeq: 3,
    fight: newFight(),
    invasion: {},
    // The tasks that pay ("Uppdrag", save version 4): three at a time, and how many there have been.
    goals: firstGoals(),
    goalSeq: 3,
  };
}

export const garageSlots = (s) => START_GARAGE + s.houses.length * HOUSE_SLOTS;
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

/**
 * The tasks that pay: every running task of `kind` is `by` nearer done; one done is paid at once and the next of
 * the list takes its place (never a kind already running; some only from a later wave).
 */
function progressGoals(s, events, kind, by = 1) {
  if (!Array.isArray(s.goals)) return;
  for (let i = 0; i < s.goals.length; i++) {
    const g = s.goals[i];
    if (g.kind !== kind) continue;
    g.done = Math.min(g.n, g.done + by);
    if (g.done < g.n) continue;
    earn(s, g.reward, GOAL_XP, events, `goal:${g.kind}`);
    events.push({ t: 'goalDone', text: g.text, reward: g.reward });
    const taken = s.goals.filter((o, j) => j !== i).map((o) => o.kind);
    s.goals[i] = nextGoal(s.goalSeq, taken, invasionOf(s, s.town).wave);
    s.goalSeq++;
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

/** Applies one action. Unknown actions are refused. */
export function apply(state, action, ctx = {}) {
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
        car.fuel = Math.max(0, car.fuel - fuelPerKm(model) * km);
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
      } else car.look[kind] = value;
      car.partsValue += price;
      ev.push({ t: 'partFitted', kind, value });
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
      let credit = 0;
      if (action.t === 'tradeIn') {
        if (s.cars.length < 2 && car.model === m.id) return refuse(state, 'Du har redan den bilen');
        credit = carValue(car);
      } else if (s.cars.length >= garageSlots(s)) return refuse(state, 'Garaget är fullt: köp ett hus eller byt in en bil');
      if (s.money + credit < m.price) return refuse(state, `Den kostar ${kr(m.price)}`);
      if (action.t === 'tradeIn') {
        s.cars = s.cars.filter((c) => c.uid !== car.uid);
        ev.push({ t: 'sold', uid: car.uid, amount: credit });
      }
      s.money += credit;
      pay(s, m.price, ev, `car:${m.id}`);
      const uid = `c${s.nextUid++}`;
      s.cars.push({ uid, model: m.id, look: { ...defaultLook(m), plate: car.look.plate }, perf: { engine: 0, tyres: 0, brakes: 0, weight: 0, bumper: 0 }, condition: 1, dirt: 0, fuel: 1, partsValue: 0 });
      s.active = uid;
      ev.push({ t: 'boughtCar', uid, model: m.id });
      return { state: s, events: ev };
    }
    case 'sellCar': {
      if (s.cars.length <= 1) return refuse(state, 'Du kan inte sälja din sista bil');
      const sold = s.cars.find((c) => c.uid === action.uid);
      if (!sold) return refuse(state, 'Den bilen är inte din');
      const amount = carValue(sold);
      s.cars = s.cars.filter((c) => c.uid !== sold.uid);
      s.money += amount;
      if (s.active === sold.uid) s.active = s.cars[0].uid;
      ev.push({ t: 'sold', uid: sold.uid, amount });
      return { state: s, events: ev };
    }
    case 'selectCar': {
      if (!s.cars.some((c) => c.uid === action.uid)) return refuse(state, 'Den bilen är inte din');
      s.active = action.uid;
      ev.push({ t: 'selected', uid: action.uid });
      return { state: s, events: ev };
    }

    // Jobs (step 8): the job's kind and length, the stars earned; a tip on top.
    case 'jobDone': {
      const stars = Math.max(0, Math.min(3, action.stars | 0));
      const km = Math.max(0, Math.min(20, action.km || 0));
      const amount = jobPay(action.kind, km, s.level, stars) + Math.max(0, Math.min(1000, action.tip || 0));
      s.stats.jobs++;
      s.stats.stars += stars;
      earn(s, amount, jobXp(km, stars), ev, `job:${action.kind}`);
      ev.push({ t: 'jobPaid', kind: action.kind, amount, stars });
      progressGoals(s, ev, 'job');
      // A taxi fare and a race are tasks of their own, too.
      if (action.kind === 'taxi' || action.kind === 'race') progressGoals(s, ev, action.kind);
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
      ev.push({ t: 'slept' });
      return { state: s, events: ev };
    }
    case 'travel': {
      if (action.town === s.town) return refuse(state, 'Du är redan här');
      // `free`: the start screen's choice of town; the train costs a ticket.
      const ticket = action.free ? 0 : PRICES.train;
      if (s.money < ticket) return refuse(state, `Tåget kostar ${kr(ticket)}`);
      pay(s, ticket, ev, 'train');
      s.town = action.town;
      ev.push({ t: 'travelled', town: action.town });
      return { state: s, events: ev };
    }
    case 'tutorialDone': {
      s.flags.tutorialDone = true;
      return { state: s, events: [] };
    }

    // "På gatan": a car taken, sold at the scrapyard or kept with new plates; the police; a respray.
    case 'stole': {
      s.crime.stolen++;
      ev.push({ t: 'stole', from: action.from || 'parked' });
      return { state: s, events: ev };
    }
    case 'sellStolen': {
      const m = CAR_BY_ID[action.model];
      if (!m) return refuse(state, 'Den bilen finns inte');
      const order = s.orders.find((o) => o.model === m.id);
      const amount = stolenValue(m, action.condition ?? 1, !!order);
      s.crime.sold++;
      earn(s, amount, order ? CRIME.orderXp : CRIME.soldXp, ev, order ? 'order' : 'scrap');
      ev.push({ t: 'soldStolen', model: m.id, amount, ordered: !!order });
      progressGoals(s, ev, 'scrap');
      if (order) progressGoals(s, ev, 'order');
      if (order) {
        s.orderSeq++;
        const others = s.orders.filter((o) => o !== order).map((o) => o.model);
        s.orders = s.orders.map((o) => (o === order ? nextOrder(s.orderSeq, [...others, m.id]) : o));
      }
      return { state: s, events: ev };
    }
    case 'keepStolen': {
      const m = CAR_BY_ID[action.model];
      if (!m) return refuse(state, 'Den bilen finns inte');
      if (s.cars.length >= garageSlots(s)) return refuse(state, 'Garaget är fullt: köp ett hus eller sälj en bil');
      const price = keepPrice(m);
      if (s.money < price) return refuse(state, `Nya skyltar kostar ${kr(price)}`);
      pay(s, price, ev, `plates:${m.id}`);
      const uid = `c${s.nextUid++}`;
      const paint = Number.isFinite(action.paint) ? action.paint : m.paint;
      s.cars.push({ uid, model: m.id, look: { ...defaultLook(m), paint, plate: car.look.plate }, perf: { engine: 0, tyres: 0, brakes: 0, weight: 0, bumper: 0 }, condition: Math.max(0.2, Math.min(1, action.condition ?? 1)), dirt: 0.2, fuel: 0.6, partsValue: 0 });
      s.active = uid;
      s.crime.kept++;
      ev.push({ t: 'boughtCar', uid, model: m.id, kept: true });
      return { state: s, events: ev };
    }
    case 'alienDown': {
      // An alien beaten (with fists or with a car): its bounty, and the map's wave one nearer its end.
      const K = ALIENS[action.kind];
      if (!K) return refuse(state, 'Okänd sort');
      const town = action.town || s.town;
      const inv = { ...((s.invasion || {})[town] || { wave: 1, down: 0 }) };
      inv.down++;
      s.fight.down++;
      if (action.byCar) s.fight.byCar++;
      earn(s, K.pay, K.xp, ev, 'alien');
      ev.push({ t: 'alienDown', kind: action.kind, pay: K.pay, wave: inv.wave, left: Math.max(0, waveSize(inv.wave) - inv.down) });
      // The tasks it counts for: any alien, one caught unawares, one run down, one of its kind.
      progressGoals(s, ev, 'aliens');
      if (action.surprise) progressGoals(s, ev, 'surprise');
      if (action.byCar) progressGoals(s, ev, 'ram');
      progressGoals(s, ev, action.kind);
      if (inv.down >= waveSize(inv.wave)) {
        const bonus = FIGHT_MONEY.waveBonus * inv.wave;
        earn(s, bonus, FIGHT_MONEY.waveXp * inv.wave, ev, 'wave');
        ev.push({ t: 'waveCleared', wave: inv.wave, bonus });
        s.fight.waves++;
        inv.wave++;
        inv.down = 0;
      }
      s.invasion = { ...(s.invasion || {}), [town]: inv };
      return { state: s, events: ev };
    }
    case 'foundCash': {
      // A bundle of notes found on foot (sim/cash.js): never more than the fattest one there is.
      const amount = Math.max(0, Math.min(CASH_MAX, Math.round(action.amount || 0)));
      if (!amount) return refuse(state, 'Ingenting där');
      s.fight.cash = (s.fight.cash || 0) + 1;
      earn(s, amount, 15, ev, 'cash');
      ev.push({ t: 'cashFound', amount });
      progressGoals(s, ev, 'cash');
      return { state: s, events: ev };
    }
    case 'bountyDone':
    case 'rescued':
    case 'parcelDone': {
      // The street's happenings (sim/happenings.js): a wanted alien beaten, somebody saved, a parcel carried.
      const most = { bountyDone: 5000, rescued: 3000, parcelDone: 1200 }[action.t];
      const amount = Math.max(0, Math.min(most, Math.round(action.reward || 0)));
      const key = { bountyDone: 'bounties', rescued: 'rescued', parcelDone: 'parcels' }[action.t];
      s.fight[key] = (s.fight[key] || 0) + 1;
      earn(s, amount, action.t === 'parcelDone' ? 60 : 180, ev, action.t);
      ev.push({ t: action.t, reward: amount });
      progressGoals(s, ev, { bountyDone: 'bounty', rescued: 'rescue', parcelDone: 'parcel' }[action.t]);
      return { state: s, events: ev };
    }
    case 'sorry': {
      // A real person hit by mistake: he says sorry and pays.
      const cost = Math.min(Math.max(0, s.money), FIGHT_MONEY.sorry);
      s.fight.sorry++;
      if (cost > 0) pay(s, cost, ev, 'sorry');
      ev.push({ t: 'sorry', cost });
      return { state: s, events: ev };
    }
    case 'fainted': {
      // Out of health: the ambulance's bill.
      const bill = faintBill(s.money);
      s.fight.fainted++;
      if (bill > 0) pay(s, bill, ev, 'ambulance');
      ev.push({ t: 'fainted', bill });
      return { state: s, events: ev };
    }
    case 'busted': {
      const fine = bustFine(s.money);
      s.crime.busted++;
      if (fine > 0) pay(s, fine, ev, 'fine');
      ev.push({ t: 'busted', fine });
      return { state: s, events: ev };
    }
    case 'escaped': {
      s.crime.escaped++;
      const xp = CRIME.escapeXp * Math.max(1, Math.min(3, action.stars | 0));
      earn(s, 0, xp, ev, 'escaped');
      return { state: s, events: ev };
    }
    case 'fetchCar': {
      if (s.money < CRIME.fetch) return refuse(state, `Det kostar ${kr(CRIME.fetch)}`);
      pay(s, CRIME.fetch, ev, 'fetch');
      ev.push({ t: 'fetched' });
      return { state: s, events: ev };
    }
    case 'respray': {
      if (s.money < CRIME.respray) return refuse(state, `Omlackering kostar ${kr(CRIME.respray)}`);
      pay(s, CRIME.respray, ev, 'respray');
      // The player's own car keeps the new colour; a car that is not his is the screen's to repaint.
      if (action.own && Number.isFinite(action.paint)) car.look.paint = action.paint;
      ev.push({ t: 'resprayed', own: !!action.own, paint: action.paint });
      return { state: s, events: ev };
    }
    default:
      return refuse(state, `okänd handling ${action.t}`);
  }
}

// ---- the save ----------------------------------------------------------------------------------------------------

/** What a visual part costs (the same for every car), or null when there is no such part. Taking one off is free. */
export function partPrice(kind, value) {
  if (kind === 'rim') return RIMS.includes(value) ? PART_PRICES.rim[value] : null;
  if (kind === 'spoiler') return SPOILERS.includes(value) ? PART_PRICES.spoiler[value] : null;
  if (kind === 'lower' || kind === 'tint') return Number.isInteger(value) && value >= 0 && value <= 3 ? PART_PRICES[kind][value] : null;
  if (kind === 'stripes') return value === null ? 0 : Number.isInteger(value) ? PART_PRICES.stripes : null;
  if (kind === 'roofbox') return value ? PART_PRICES.roofbox : 0;
  if (kind === 'plate') return /^[A-ZÅÄÖ0-9 ]{2,7}$/.test(String(value || '')) ? PART_PRICES.plate : null;
  if (kind === 'paint') return value && Number.isInteger(value.color) && PART_PRICES.paint[value.finish] ? PART_PRICES.paint[value.finish] : null;
  if (kind === 'rimColor') return Number.isInteger(value) ? PART_PRICES.rimColor : null;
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
  // One per step; never removed.
  // 1 → 2 ("På gatan", 2026-11-20): the crime counts and the scrapyard's orders.
  1: (s) => ({ ...s, v: 2, crime: newCrime(), orders: firstOrders(), orderSeq: 3 }),
  // 2 → 3 ("På gatan", the aliens, 2026-11-20): the fight's counts and each map's wave.
  2: (s) => ({ ...s, v: 3, fight: newFight(), invasion: {} }),
  // 3 → 4 (the game loop, 2026-11-20): the tasks that pay, and a bull bar (none yet) on every car.
  3: (s) => ({ ...s, v: 4, goals: firstGoals(), goalSeq: 3, cars: (s.cars || []).map((c) => ({ ...c, perf: { bumper: 0, ...c.perf } })) }),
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
    const out = { ...fresh, ...s, stats: { ...fresh.stats, ...s.stats }, flags: { ...fresh.flags, ...s.flags }, crime: { ...fresh.crime, ...s.crime }, fight: { ...fresh.fight, ...s.fight }, invasion: { ...(s.invasion || {}) } };
    if (!Array.isArray(out.orders) || out.orders.length !== 3 || !out.orders.every((o) => o && CAR_BY_ID[o.model])) {
      out.orders = fresh.orders;
      out.orderSeq = fresh.orderSeq;
    }
    if (!out.cars.some((c) => c.uid === out.active)) out.active = out.cars[0].uid;
    if (!Array.isArray(out.goals) || out.goals.length !== 3 || !out.goals.every((g) => g && g.kind && g.n > 0)) {
      out.goals = fresh.goals;
      out.goalSeq = fresh.goalSeq;
    }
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
