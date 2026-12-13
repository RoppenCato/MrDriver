import { describe, expect, it } from 'vitest';
import { newGame as newGameWithBike, apply, activeCar, garageSlots, dailyFor, readSave, saveCode, readCode, STATE_VERSION } from '../src/rules/game.js';

// The rules of the cars are tried from a game without the bicycle a new player also has (test/rides.test.js).
const newGame = (o = {}) => newGameWithBike({ ...o, bike: false });
import { levelOf, xpForLevel, jobPay, START_MONEY, carValue, housePrice } from '../src/data/economy.js';

// Step 5 of the plan: the rules of the game, every action and its refusals.
const run = (state, ...actions) => actions.reduce((acc, a) => {
  const r = apply(acc.state, a, { now: 1000, day: 20000 });
  return { state: r.state, events: acc.events.concat(r.events) };
}, { state, events: [] });

describe('a new game', () => {
  it('starts with the white Passat, a little money, in Norrköping', () => {
    const s = newGame();
    expect(s.v).toBe(STATE_VERSION);
    expect(s.money).toBe(START_MONEY);
    expect(s.town).toBe('norrkoping');
    expect(activeCar(s)).toMatchObject({ model: 'passat', fuel: 1, condition: 1, dirt: 0 });
    expect(activeCar(s).look.paint).toBe(0xf4f5f2);
    expect(garageSlots(s)).toBe(2);
  });
});

describe('driving, fuel, dirt and wear', () => {
  it('uses fuel and gathers dirt by the km, and says when the tank runs low', () => {
    const { state, events } = run(newGame(), { t: 'drove', m: 25000 });
    const car = activeCar(state);
    console.log(`  after 25 km: fuel ${(car.fuel * 100).toFixed(0)}%, dirt ${(car.dirt * 100).toFixed(0)}%`);
    expect(car.fuel).toBeCloseTo(1 - 0.035 * 25, 5);
    expect(car.dirt).toBeCloseTo(0.025 * 25, 5);
    expect(events.some((e) => e.t === 'fuelLow')).toBe(true);
    expect(state.stats.km).toBeCloseTo(25, 5);
  });

  it('uses nothing with fuel and wear turned off', () => {
    const { state } = run(newGame(), { t: 'drove', m: 10000, fuelWear: false }, { t: 'hit', strength: 1, fuelWear: false });
    expect(activeCar(state)).toMatchObject({ fuel: 1, dirt: 0, condition: 1 });
  });

  it('wears the car with each hit, never to nothing', () => {
    let s = newGame();
    for (let i = 0; i < 30; i++) s = apply(s, { t: 'hit', strength: 1 }).state;
    expect(activeCar(s).condition).toBeCloseTo(0.05, 5);
  });
});

describe('the petrol station and the garage', () => {
  it('fills the tank for its price, or as much as the money buys', () => {
    let s = run(newGame(), { t: 'drove', m: 20000 }).state; // 70% used
    const before = s.money;
    const r = apply(s, { t: 'refuel' });
    expect(activeCar(r.state).fuel).toBeCloseTo(1, 5);
    expect(before - r.state.money).toBe(70 * 7);
    s = { ...s, money: 100 };
    const partial = apply(s, { t: 'refuel' });
    expect(activeCar(partial.state).fuel).toBeCloseTo(0.3 + 0.14, 5);
    expect(apply(newGame(), { t: 'refuel' }).events[0]).toMatchObject({ t: 'refused' });
  });

  it('washes, gives a snack boost, repairs', () => {
    const { state, events } = run(newGame(), { t: 'drove', m: 8000 }, { t: 'hit', strength: 1 }, { t: 'wash' }, { t: 'snack' }, { t: 'repair' });
    expect(activeCar(state)).toMatchObject({ dirt: 0, condition: 1 });
    expect(state.boostUntil).toBe(61000);
    expect(events.filter((e) => e.t === 'paid').map((e) => e.what)).toEqual(['wash', 'snack', 'repair']);
  });

  it('fits parts and paint, each for its price, and refuses what does not exist or costs too much', () => {
    let s = { ...newGame(), money: 50000 };
    const r = run(s, { t: 'buyPart', kind: 'rim', value: 'mesh' }, { t: 'buyPart', kind: 'paint', value: { color: 0x112233, finish: 'metallic' } }, { t: 'buyPart', kind: 'spoiler', value: 'wing' }, { t: 'buyPart', kind: 'plate', value: 'ROBIN 1' });
    const car = activeCar(r.state);
    expect(car.look).toMatchObject({ rim: 'mesh', paint: 0x112233, finish: 'metallic', spoiler: 'wing', plate: 'ROBIN 1' });
    expect(r.state.money).toBe(50000 - 4200 - 7500 - 4500 - 1000);
    expect(apply(s, { t: 'buyPart', kind: 'rim', value: 'gold' }).events[0].t).toBe('refused');
    s = { ...newGame(), money: 100 };
    expect(apply(s, { t: 'buyPart', kind: 'spoiler', value: 'gt' }).events[0].reason).toMatch(/kostar/);
  });

  it("upgrades in levels that the driver's level opens", () => {
    let s = { ...newGame(), money: 100000 };
    let r = apply(s, { t: 'upgrade', part: 'engine' });
    expect(activeCar(r.state).perf.engine).toBe(0);
    expect(r.events[0].reason).toMatch(/nivå 2/);
    s = { ...s, xp: xpForLevel(6), level: 6 };
    r = run(s, { t: 'upgrade', part: 'engine' }, { t: 'upgrade', part: 'engine' }, { t: 'upgrade', part: 'engine' });
    expect(activeCar(r.state).perf.engine).toBe(2);
    expect(r.events.at(-1).reason).toMatch(/nivå 12/);
  });
});

describe('the dealer', () => {
  it('sells a car the level and the money allow, while the garage has room', () => {
    let s = { ...newGame(), money: 60000 };
    expect(apply(s, { t: 'buyCar', model: 'golf' }).events[0].reason).toMatch(/nivå 5/);
    const r = apply(s, { t: 'buyCar', model: 'v240' });
    expect(r.state.cars).toHaveLength(2);
    expect(activeCar(r.state).model).toBe('v240');
    expect(r.state.money).toBe(60000 - 5000);
    expect(apply({ ...r.state, money: 99999 }, { t: 'buyCar', model: 'v240' }).events[0].reason).toMatch(/Garaget är fullt/);
  });

  it('trades a car in, and sells one for its value', () => {
    let s = { ...newGame(), money: 30000 };
    const r = apply(s, { t: 'tradeIn', model: 'v240' });
    expect(r.state.cars.map((c) => c.model)).toEqual(['v240']);
    expect(r.state.money).toBe(30000 + carValue(activeCar(s)) - 5000);
    s = { ...newGame(), money: 60000 };
    s = apply(s, { t: 'buyCar', model: 'v240' }).state;
    const sold = apply(s, { t: 'sellCar', uid: 'c1' });
    expect(sold.state.cars).toHaveLength(1);
    expect(apply(sold.state, { t: 'sellCar', uid: sold.state.cars[0].uid }).events[0].reason).toMatch(/sista/);
  });
});

describe('jobs, levels and the day', () => {
  it('pays a job by its kind, length, the level and the stars, and levels up', () => {
    const { state, events } = run(newGame(), { t: 'jobDone', kind: 'taxi', km: 1.5, stars: 3, hits: 0 }, { t: 'jobDone', kind: 'delivery', km: 2, stars: 2, hits: 1 });
    expect(events.find((e) => e.t === 'jobPaid').amount).toBe(jobPay('taxi', 1.5, 1, 3));
    expect(state.stats.jobs).toBe(2);
    expect(state.level).toBe(levelOf(state.xp));
    console.log(`  two jobs: ${state.money - START_MONEY} kr earned, ${state.xp} xp, level ${state.level}`);
    expect(events.some((e) => e.t === 'levelUp')).toBe(true);
  });

  it("keeps a race's best time", () => {
    const { events, state } = run(newGame(), { t: 'jobDone', kind: 'race', km: 2, stars: 2, raceId: 'r1', seconds: 90 }, { t: 'jobDone', kind: 'race', km: 2, stars: 2, raceId: 'r1', seconds: 95 }, { t: 'jobDone', kind: 'race', km: 2, stars: 3, raceId: 'r1', seconds: 80 });
    expect(state.stats.races.r1).toBe(80);
    expect(events.filter((e) => e.t === 'newBest')).toHaveLength(2);
  });

  it('gives three challenges a day, the same for everyone, paid when done', () => {
    expect(dailyFor(20000)).toEqual(dailyFor(20000));
    expect(new Set(dailyFor(20000).map((d) => d.kind)).size).toBe(3);
    let s = apply(newGame(), { t: 'newDay', day: 20000 }).state;
    s = { ...s, daily: [{ id: 'x', kind: 'jobs', n: 1, reward: 800, text: 'Gör 1 uppdrag', done: 0, claimed: false }] };
    const r = apply(s, { t: 'jobDone', kind: 'taxi', km: 1, stars: 1 });
    expect(r.events.some((e) => e.t === 'dailyDone')).toBe(true);
    expect(r.state.daily[0].claimed).toBe(true);
  });

  it("pays the houses' rent each new day", () => {
    let s = { ...newGame(), money: 2000000 };
    s = apply(s, { t: 'buyHouse', house: { id: 'n:1', town: 'norrkoping', name: 'Östra Promenaden 9', price: housePrice(150, 300), x: 0, z: 0 } }).state;
    expect(s.home).toBe('n:1');
    expect(garageSlots(s)).toBe(4);
    const before = s.money;
    s = apply(s, { t: 'newDay', day: 20001 }).state;
    expect(s.money).toBeGreaterThan(before);
    expect(apply(s, { t: 'buyHouse', house: { id: 'n:1', price: 10 } }).events[0].reason).toMatch(/redan/);
  });

  it('takes the train to the other town for a ticket', () => {
    const r = apply(newGame(), { t: 'travel', town: 'knivsta' });
    expect(r.state.town).toBe('knivsta');
    expect(r.state.money).toBe(START_MONEY - 120);
  });
});

describe('the save', () => {
  it('round-trips through JSON and through a backup code', () => {
    const s = run({ ...newGame(), money: 9999 }, { t: 'jobDone', kind: 'taxi', km: 1, stars: 2 }).state;
    expect(readSave(JSON.stringify(s))).toEqual(s);
    const code = saveCode(s);
    expect(code.startsWith('MRD1:')).toBe(true);
    expect(readCode(code)).toEqual(s);
  });

  it('gives nothing, never a crash, for a broken or unknown save', () => {
    expect(readSave('not json')).toBeNull();
    expect(readSave({ v: 99 })).toBeNull();
    expect(readSave({ v: 1, cars: [{ model: 'trabant' }], money: 1, xp: 0 })).toBeNull();
    expect(readCode('hello')).toBeNull();
  });

  it('never changes the state it was given', () => {
    const s = newGame();
    const copy = structuredClone(s);
    apply(s, { t: 'drove', m: 5000 });
    apply(s, { t: 'buyPart', kind: 'rim', value: 'five' });
    expect(s).toEqual(copy);
  });
});

describe('the shop prices (step 9)', () => {
  it('prices parts the way the rules charge them, taking a part off for free', async () => {
    const { partPrice, upgradePrice } = await import('../src/rules/game.js');
    expect(partPrice('rim', 'mesh')).toBe(4200);
    expect(partPrice('rim', 'gold')).toBeNull();
    expect(partPrice('stripes', null)).toBe(0);
    expect(partPrice('stripes', 0xffffff)).toBe(1500);
    expect(partPrice('paint', { color: 0x123456, finish: 'matte' })).toBe(9000);
    expect(partPrice('paint', { color: 'red', finish: 'matte' })).toBeNull();
    expect(partPrice('plate', 'ROBIN 1')).toBe(1000);
    expect(partPrice('plate', 'robin')).toBeNull();
    const s = { ...newGame(), money: 99999 };
    expect(upgradePrice(s, 'engine')).toEqual({ next: 1, price: 6000, need: 2 });
    const r = apply({ ...s, level: 2, xp: xpForLevel(2) }, { t: 'upgrade', part: 'engine' });
    expect(r.state.money).toBe(99999 - 6000);
    const off = apply(apply(s, { t: 'buyPart', kind: 'stripes', value: 0xffffff }).state, { t: 'buyPart', kind: 'stripes', value: null });
    expect(off.state.money).toBe(99999 - 1500);
  });

  it('lets the start screen change town for free; the train costs a ticket', () => {
    expect(apply(newGame(), { t: 'travel', town: 'knivsta', free: true }).state.money).toBe(START_MONEY);
  });
});
