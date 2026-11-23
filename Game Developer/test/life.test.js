// Groups 5, 6 and 7 of Robin's second list (2026-11-20): the clock, sleeping at home, the week's rent; money that
// adds up ("2-3 missions to buy a simple vehicle, and maybe like 10-15 missions to buy a supercar"), Blocket with
// haggling, meals with a buff; parts he owns and moves between his cars.
import { describe, expect, it } from 'vitest';
import { newGame as newGameWithBike, apply, readSave, gameDay, gameHour, buffNow, partPrice, STATE_VERSION, START_HOUR } from '../src/rules/game.js';

// The rules of the cars are tried from a game without the bicycle a new player also has (test/rides.test.js).
const newGame = (o = {}) => newGameWithBike({ ...o, bike: false });
import { CARS, CAR_BY_ID } from '../src/data/cars.js';
import { jobPay, xpForLevel, levelOf, jobXp, RENT_WEEK, MEALS, carValue } from '../src/data/economy.js';
import { blocketOffers, buyerMax, askPrices, usedBase } from '../src/data/blocket.js';

const act = (s, a, ctx) => apply(s, a, ctx);
const ok = (r) => !r.events.some((e) => e.t === 'refused');

describe('the clock, the sleep and the rent', () => {
  it('starts at eight on day 0 and runs on the hours driven', () => {
    let s = newGame();
    expect([gameDay(s), gameHour(s)]).toEqual([0, START_HOUR]);
    s = act(s, { t: 'tick', hours: 1.5 }).state;
    expect(gameHour(s)).toBeCloseTo(9.5);
    for (let i = 0; i < 10; i++) s = act(s, { t: 'tick', hours: 2 }).state;
    expect([gameDay(s), Math.round(gameHour(s) * 10) / 10]).toEqual([1, 5.5]);
  });

  it('a sleep wakes him at 06, 12, 18 or 24, the next time the clock shows it', () => {
    let s = newGame(); // 08:00
    const r = act(s, { t: 'sleep', until: 12 });
    expect(r.events.find((e) => e.t === 'slept').hour).toBe(12);
    expect([gameDay(r.state), gameHour(r.state)]).toEqual([0, 12]);
    s = act(r.state, { t: 'sleep', until: 6 }).state; // the next morning
    expect([gameDay(s), gameHour(s)]).toEqual([1, 6]);
    s = act(s, { t: 'sleep', until: 24 }).state;
    expect([gameDay(s), gameHour(s)]).toEqual([2, 0]);
    s = act(s, { t: 'sleep', until: 18 }).state;
    expect([gameDay(s), gameHour(s)]).toEqual([2, 18]);
    expect(ok(act(s, { t: 'sleep', until: 9 }))).toBe(false);
  });

  it('the rent is taken every seventh day, and owed when he cannot pay', () => {
    let s = { ...newGame(), money: 2000 };
    for (let d = 0; d < 6; d++) s = act(s, { t: 'sleep', until: 6 }).state;
    expect(gameDay(s)).toBe(6);
    expect(s.money).toBe(2000);
    const r = act(s, { t: 'sleep', until: 6 }); // day 7
    expect(r.events.some((e) => e.t === 'rentPaid')).toBe(true);
    expect(r.state.money).toBe(2000 - RENT_WEEK);
    // A week later he has 500 kr: the rent is owed, and the flat will not let him sleep until it is paid.
    s = r.state;
    for (let i = 0; i < 6; i++) s = act(s, { t: 'sleep', until: 6, rented: true }).state;
    const due = act(s, { t: 'sleep', until: 6, rented: true });
    expect(due.events.find((e) => e.t === 'rentDue').debt).toBe(RENT_WEEK);
    s = due.state;
    expect(s.money).toBe(500);
    expect(act(s, { t: 'sleep', until: 12, rented: true }).events[0].reason).toMatch(/hyran/);
    expect(ok(act(s, { t: 'payRent' }))).toBe(false);
    // His next pay goes to the rent first.
    const job = act(s, { t: 'jobDone', kind: 'taxi', km: 2, stars: 2 });
    expect(job.state.rental.debt).toBe(0);
    expect(job.state.money).toBe(500 + jobPay('taxi', 2, 1, 2) - RENT_WEEK);
    expect(ok(act(job.state, { t: 'sleep', until: 12, rented: true }))).toBe(true);
  });

  it('a home of his own ends the rent', () => {
    let s = { ...newGame(), money: 100000 };
    expect(act(s, { t: 'endRental' }).events[0].reason).toMatch(/eget hem/);
    s = act(s, { t: 'buyHouse', house: { id: 'n:1', town: 'norrkoping', name: 'Hemgatan 1', price: 50000, x: 0, z: 0 } }).state;
    s = act(s, { t: 'endRental' }).state;
    expect(s.rental.on).toBe(false);
    const money = s.money;
    for (let d = 0; d < 9; d++) s = act(s, { t: 'sleep', until: 6 }).state;
    expect(s.money).toBe(money);
  });

  it('a save from before the clock gets the flat, the clock and room for his parts', () => {
    const old = { ...newGame(), v: 1 };
    for (const k of ['clock', 'rental', 'parts', 'buff', 'blocket']) delete old[k];
    old.cars[0].look = { ...old.cars[0].look };
    delete old.cars[0].look.decal;
    const s = readSave(JSON.stringify(old));
    expect(s.v).toBe(STATE_VERSION);
    expect(s.clock.hours).toBe(START_HOUR);
    expect(s.rental).toEqual({ on: true, paidTo: 7, debt: 0 });
    expect(s.parts).toEqual([]);
    expect(s.cars[0].look.decal).toBe(null);
  });
});

describe('money that adds up', () => {
  // An ordinary job, as the board offers them since 2026-11-23 (shorter, and paid double): 1.2 kilometres, two
  // stars, no bonus. With three stars and the bonus for half the time a job pays nearly twice this.
  const job = (level) => jobPay('taxi', 1.2, level, 2);

  it('a simple car is two or three jobs away, every car new at most fifteen at the level that opens it', () => {
    const offers = blocketOffers(3, 1);
    const cheapest = Math.min(...offers.map((o) => o.ask));
    expect(cheapest / job(1)).toBeLessThan(3);
    expect(CAR_BY_ID.v240.price / job(1)).toBeGreaterThanOrEqual(2);
    expect(CAR_BY_ID.v240.price / job(1)).toBeLessThanOrEqual(3);
    // (A car an achievement unlocks is gated by the achievement, not by a level.)
    for (const c of CARS.filter((x) => x.price > 0 && !x.unlock)) {
      const n = c.price / job(c.level);
      expect(n, c.name).toBeGreaterThanOrEqual(2);
      expect(n, c.name).toBeLessThanOrEqual(15);
    }
    const supercar = CAR_BY_ID.jesko;
    expect(supercar.price / job(supercar.level)).toBeGreaterThanOrEqual(10);
    expect(CAR_BY_ID.p911.price / job(CAR_BY_ID.p911.level)).toBeGreaterThanOrEqual(10);
  });

  it('the levels come with the jobs: the supercar opens after some seventy-five, not two hundred', () => {
    const xp = jobXp(2, 2);
    expect(xpForLevel(20) / xp).toBeLessThan(90);
    expect(xpForLevel(20) / xp).toBeGreaterThan(55);
    expect(xpForLevel(2) / xp).toBeLessThan(2);
    expect(levelOf(xpForLevel(14))).toBe(14);
  });

  it('a meal gives its buff for ten minutes, one at a time', () => {
    let s = { ...newGame(), money: 5000 };
    const now = 1000000;
    expect(MEALS.map((m) => m.buff).sort()).toEqual(['fuel', 'pay', 'speed', 'xp']);
    s = act(s, { t: 'meal', id: 'husman' }, { now }).state;
    expect(s.money).toBe(5000 - 140);
    expect(buffNow(s, now + 9 * 60000).kind).toBe('pay');
    expect(buffNow(s, now + 11 * 60000)).toBe(null);
    const base = act({ ...s, buff: null }, { t: 'jobDone', kind: 'taxi', km: 2, stars: 2 }, { now }).events.find((e) => e.t === 'jobPaid').amount;
    const fed = act(s, { t: 'jobDone', kind: 'taxi', km: 2, stars: 2 }, { now: now + 60000 }).events.find((e) => e.t === 'jobPaid').amount;
    expect(fed / base).toBeCloseTo(1.15, 1);
    const late = act(s, { t: 'jobDone', kind: 'taxi', km: 2, stars: 2 }, { now: now + 11 * 60000 }).events.find((e) => e.t === 'jobPaid').amount;
    expect(late).toBe(base);
    // Pizza for the experience; it takes the place of the first meal.
    s = act(s, { t: 'meal', id: 'pizza' }, { now }).state;
    expect(s.buff.kind).toBe('xp');
    const xp = act(s, { t: 'jobDone', kind: 'taxi', km: 2, stars: 2 }, { now }).events.find((e) => e.t === 'earned').xp;
    expect(xp).toBe(Math.round(jobXp(2, 2) * 1.3));
    // A salad: the tank lasts longer.
    const plain = act({ ...s, buff: null }, { t: 'drove', m: 5000 }, { now }).state.cars[0].fuel;
    const salad = act(act(s, { t: 'meal', id: 'sallad' }, { now }).state, { t: 'drove', m: 5000 }, { now }).state.cars[0].fuel;
    expect(1 - salad).toBeCloseTo((1 - plain) * 0.6);
    expect(ok(act(s, { t: 'meal', id: 'sushi' }, { now }))).toBe(false);
  });

  it('a race against others pays more than one against the clock', () => {
    const s = newGame();
    const paid = (mode) => act(s, { t: 'jobDone', kind: 'race', km: 2, stars: 3, mode }).events.find((e) => e.t === 'jobPaid').amount;
    expect(paid('duel')).toBeGreaterThan(paid('clock'));
    expect(paid('pack')).toBeGreaterThan(paid('duel'));
    expect(paid(undefined)).toBe(paid('clock'));
  });
});

describe('Blocket', () => {
  it('has four used cars a day, the same all day, far under the price new, one of them cheap', () => {
    const a = blocketOffers(5, 1);
    expect(a).toEqual(blocketOffers(5, 1));
    expect(a).toHaveLength(4);
    expect(blocketOffers(6, 1)).not.toEqual(a);
    for (const o of a) {
      const m = CAR_BY_ID[o.model];
      expect(m.level).toBeLessThanOrEqual(4);
      expect(o.ask).toBeLessThan(usedBase(m) * 0.8);
      expect(o.floor).toBeLessThan(o.ask);
      expect(o.floor).toBeGreaterThan(o.ask * 0.7);
    }
    // A driver further on sees dearer cars too.
    expect(Math.max(...[...Array(20)].flatMap((_, d) => blocketOffers(d, 12).map((o) => CAR_BY_ID[o.model].level)))).toBeGreaterThan(8);
  });

  it('haggling: a fair bid is taken, a low one gets his last word, a second low one and he hangs up', () => {
    const s = { ...newGame(), money: 50000 };
    const [o] = blocketOffers(0, 1);
    // The asking price: his at once, with the wear and the paint it has.
    let r = act(s, { t: 'blocketBuy', id: o.id, bid: o.ask });
    expect(r.state.money).toBe(50000 - o.ask);
    const bought = r.state.cars[1];
    expect(bought).toMatchObject({ model: o.model, condition: o.condition });
    expect(bought.look.paint).toBe(o.paint);
    expect(r.state.active).toBe('c1'); // he drives home in his own car
    expect(act(r.state, { t: 'blocketBuy', id: o.id, bid: o.ask }).events[0].reason).toMatch(/finns inte kvar/);
    // A bid at the seller's least: taken, and cheaper.
    r = act(s, { t: 'blocketBuy', id: o.id, bid: o.floor });
    expect(r.state.money).toBe(50000 - o.floor);
    // Too low: his last word, a little over his least. Paying that buys it.
    r = act(s, { t: 'blocketBuy', id: o.id, bid: Math.round(o.floor * 0.7) });
    const counter = r.events.find((e) => e.t === 'blocketCounter').price;
    expect(counter).toBeGreaterThanOrEqual(o.floor);
    expect(counter).toBeLessThanOrEqual(o.ask);
    expect(r.state.cars).toHaveLength(1);
    expect(act(r.state, { t: 'blocketBuy', id: o.id, bid: counter }).state.cars).toHaveLength(2);
    // Too low again: gone for the day.
    const gone = act(r.state, { t: 'blocketBuy', id: o.id, bid: Math.round(o.floor * 0.7) });
    expect(gone.events[0].t).toBe('blocketWalked');
    expect(ok(act(gone.state, { t: 'blocketBuy', id: o.id, bid: o.ask }))).toBe(false);
    // The next day he is back among the new day's ads, and the old ad is no more.
    const next = act(gone.state, { t: 'sleep', until: 6 }).state;
    expect(ok(act(next, { t: 'blocketBuy', id: o.id, bid: o.ask }))).toBe(false);
    expect(ok(act(next, { t: 'blocketBuy', id: blocketOffers(1, 1)[0].id, bid: 999999 }))).toBe(true);
  });

  it('needs a place for the car and the money', () => {
    const [o, p, q] = blocketOffers(0, 1);
    let s = { ...newGame(), money: 10 };
    expect(act(s, { t: 'blocketBuy', id: o.id, bid: o.ask }).events[0].reason).toMatch(/Du har inte/);
    s = act({ ...s, money: 99999 }, { t: 'blocketBuy', id: o.id, bid: o.ask }).state;
    expect(act(s, { t: 'blocketBuy', id: p.id, bid: p.ask }).events[0].reason).toMatch(/ingen plats/);
    void q;
  });

  it('selling: a price the buyer can bear sells, a dear one gets his offer, which he may take', () => {
    let s = { ...newGame(), money: 20000 };
    s = act(s, { t: 'buyCar', model: 'v240' }).state;
    const car = s.cars[1];
    const most = buyerMax(car, 0);
    const asks = askPrices(car);
    expect(most).toBeGreaterThan(carValue(car)); // always better than the dealer
    expect(asks[0]).toBeLessThanOrEqual(most);
    let r = act(s, { t: 'blocketSell', uid: car.uid, ask: asks[0] });
    expect(r.state.cars).toHaveLength(1);
    expect(r.state.money).toBe(s.money + asks[0]);
    expect(r.state.active).toBe('c1');
    // Far too dear: the buyer's offer, just under his most.
    r = act(s, { t: 'blocketSell', uid: car.uid, ask: most * 2 });
    const offer = r.events.find((e) => e.t === 'blocketBuyerCounter').price;
    expect(offer).toBeLessThanOrEqual(most);
    expect(offer).toBeGreaterThan(carValue(car));
    expect(act(r.state, { t: 'blocketSell', uid: car.uid, accept: true }).state.money).toBe(s.money + offer);
    // Too dear again: he is gone until tomorrow.
    const gone = act(r.state, { t: 'blocketSell', uid: car.uid, ask: most * 2 });
    expect(gone.events[0].t).toBe('blocketBuyerWalked');
    expect(act(gone.state, { t: 'blocketSell', uid: car.uid, ask: asks[0] }).events[0].reason).toMatch(/i morgon/);
    // Never the last car.
    expect(act(newGame(), { t: 'blocketSell', uid: 'c1', ask: 100 }).events[0].reason).toMatch(/sista bil/);
  });
});

describe('parts he owns', () => {
  it('a part taken off is kept, and goes onto another car for nothing', () => {
    let s = { ...newGame(), money: 100000 };
    s = act(s, { t: 'buyPart', kind: 'rim', value: 'mesh' }).state;
    expect(s.parts).toEqual([]); // the Up's own steel rims are no part to keep
    s = act(s, { t: 'buyPart', kind: 'rim', value: 'aero' }).state;
    expect(s.parts).toEqual([{ k: 'rim', v: 'mesh' }]);
    s = act(s, { t: 'buyPart', kind: 'spoiler', value: 'wing' }).state;
    s = act(s, { t: 'buyCar', model: 'v240' }).state; // now driving the Volvo
    const money = s.money;
    let r = act(s, { t: 'fitPart', kind: 'rim', value: 'mesh' });
    expect(r.state.money).toBe(money);
    expect(r.state.cars[1].look.rim).toBe('mesh');
    expect(r.state.parts).toEqual([]);
    // A part he does not own, a part on the other car: no.
    expect(act(r.state, { t: 'fitPart', kind: 'rim', value: 'split' }).events[0].reason).toMatch(/äger inte/);
    expect(act(r.state, { t: 'fitPart', kind: 'spoiler', value: 'wing' }).events[0].reason).toMatch(/äger inte/);
    expect(act(r.state, { t: 'fitPart', kind: 'tint', value: 2 }).events[0].reason).toMatch(/flytta/);
    // The car's own rims back on: the mesh ones are his again.
    r = act(r.state, { t: 'fitPart', kind: 'rim', value: 'turbine' });
    expect(r.state.parts).toEqual([{ k: 'rim', v: 'mesh' }]);
  });

  it('a car sold leaves its parts with him', () => {
    let s = { ...newGame(), money: 100000 };
    s = act(s, { t: 'buyCar', model: 'v240' }).state;
    s = act(s, { t: 'buyPart', kind: 'spoiler', value: 'gt' }).state;
    s = act(s, { t: 'buyPart', kind: 'roofbox', value: true }).state;
    s = act(s, { t: 'sellCar', uid: s.active }).state;
    expect(s.parts).toEqual([{ k: 'spoiler', v: 'gt' }, { k: 'roofbox', v: true }]);
    s = act(s, { t: 'fitPart', kind: 'roofbox', value: true }).state;
    expect(s.cars[0].look.roofbox).toBe(true);
  });

  it('tyres and brakes are sets he owns and moves; the engine and the weight stay with the car', () => {
    let s = { ...newGame(), money: 200000, level: 12, xp: 99999 };
    s = act(s, { t: 'upgrade', part: 'tyres' }).state;
    s = act(s, { t: 'upgrade', part: 'tyres' }).state; // level 2 on; level 1 in the store
    s = act(s, { t: 'upgrade', part: 'engine' }).state;
    expect(s.parts).toEqual([{ k: 'tyres', v: 1 }]);
    s = act(s, { t: 'buyCar', model: 'v240' }).state;
    const money = s.money;
    let r = act(s, { t: 'fitPart', kind: 'tyres', value: 1 });
    expect(r.state.cars[1].perf.tyres).toBe(1);
    expect(r.state.parts).toEqual([]);
    expect(r.state.money).toBe(money);
    // The level 2 set is on the Up, not in the store; the engine's work cannot be moved at all.
    expect(act(r.state, { t: 'fitPart', kind: 'tyres', value: 2 }).events[0].reason).toMatch(/äger inte/);
    expect(act(r.state, { t: 'fitPart', kind: 'engine', value: 1 }).events[0].reason).toMatch(/flytta/);
    // Taken off again: back in the store.
    r = act(r.state, { t: 'fitPart', kind: 'tyres', value: 0 });
    expect(r.state.parts).toEqual([{ k: 'tyres', v: 1 }]);
    // The Up sold: its level 2 tyres come home, its engine's work is gone with it.
    r = act(r.state, { t: 'sellCar', uid: 'c1' });
    expect(r.state.parts).toEqual([{ k: 'tyres', v: 1 }, { k: 'tyres', v: 2 }]);
  });

  it('paint is any colour he picks; a decal is one of the ready-made', () => {
    expect(partPrice('paint', { color: 0x12ab9f, finish: 'gloss' })).toBe(4000);
    expect(partPrice('decal', 'flames')).toBe(1200);
    expect(partPrice('decal', null)).toBe(0);
    expect(partPrice('decal', 'dragon')).toBe(null);
    const s = act({ ...newGame(), money: 9000 }, { t: 'buyPart', kind: 'decal', value: 'star' }).state;
    expect(s.cars[0].look.decal).toBe('star');
  });
});
