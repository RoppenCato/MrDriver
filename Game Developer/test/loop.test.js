// The game loop (Robin, 2026-11-20: "There needs to be a good gameloop. That you get money doing things. Then you
// have a shop you can always access to buy cars, or upgrade parts of the cars you own."): the tasks that pay, the
// bull bar (a part of his own car that helps against the aliens), a bought car brought to him, and that the loop
// turns: after the first wave there is money and level enough for a first part.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { GOAL_KINDS, GOAL_XP, firstGoals, nextGoal } from '../src/data/goals.js';
import { ALIENS, BUMPER, INVASION, FIGHT_MONEY } from '../src/data/aliens.js';
import { PERF_PRICES, PERF_LEVEL_NEEDED, levelOf, xpForLevel } from '../src/data/economy.js';
import { CAR_BY_ID, physicsOf } from '../src/data/cars.js';
import { newGame, apply, readSave, activeCar, upgradePrice, STATE_VERSION } from '../src/rules/game.js';
import { createInvasion } from '../src/sim/invasion.js';
import { createPeople } from '../src/sim/people.js';
import { createTraffic } from '../src/sim/traffic.js';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph, liftSpot } from '../src/sim/roads.js';
import { newCar } from '../src/sim/car.js';
import { createStreet } from '../src/game/street.js';
import { nearestGoal } from '../src/ui/store.js';

const ctx = { now: 0, day: 1 };
const DT = 1 / 60;
const run = (s, ...actions) => {
  const events = [];
  for (const a of actions) {
    const r = apply(s, a, ctx);
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
};

describe('the tasks that pay', () => {
  it('a new game has three of different kinds: one to fight, one to find, one for a car', () => {
    const g = firstGoals();
    expect(g.map((x) => x.kind)).toEqual(['aliens', 'surprise', 'scrap']);
    expect(newGame().goals).toEqual(g);
    for (const x of g) expect(x.done).toBe(0);
    for (const k of GOAL_KINDS) {
      expect(k.n).toBeGreaterThan(0);
      expect(k.reward).toBeGreaterThanOrEqual(500);
      expect(k.text.length).toBeGreaterThan(8);
    }
  });

  it('the next one is never a kind already running, and a Bjässe or Löpare task waits for the second wave', () => {
    for (let seq = 3; seq < 40; seq++) {
      const g = nextGoal(seq, ['aliens', 'scrap'], 1);
      expect(['aliens', 'scrap', 'runner', 'brute']).not.toContain(g.kind);
      expect(g.id).toBe(seq + 1);
    }
    const kinds = new Set();
    for (let seq = 3; seq < 40; seq++) kinds.add(nextGoal(seq, [], 2).kind);
    expect(kinds.has('brute')).toBe(true);
    expect(kinds.has('runner')).toBe(true);
  });

  it('three aliens beaten finish "Slå 3 utomjordingar": paid at once, and another task takes its place', () => {
    const s0 = newGame({ town: 'here' });
    const two = run(s0, { t: 'alienDown', kind: 'sneak' }, { t: 'alienDown', kind: 'sneak' });
    expect(two.state.goals[0]).toMatchObject({ kind: 'aliens', done: 2 });
    expect(two.events.some((e) => e.t === 'goalDone')).toBe(false);
    const three = run(two.state, { t: 'alienDown', kind: 'sneak' });
    const done = three.events.find((e) => e.t === 'goalDone');
    expect(done).toEqual({ t: 'goalDone', text: 'Slå 3 utomjordingar', reward: 700 });
    expect(three.state.money).toBe(s0.money + 3 * ALIENS.sneak.pay + 700);
    expect(three.state.xp).toBe(3 * ALIENS.sneak.xp + GOAL_XP);
    expect(three.state.goalSeq).toBe(4);
    // The new one is of a kind the other two are not, and starts at nothing.
    const kinds = three.state.goals.map((g) => g.kind);
    expect(new Set(kinds).size).toBe(3);
    expect(three.state.goals[0].done).toBe(0);
    expect(three.state.goals[0].id).toBe(4);
  });

  it('each thing counts for its own task: a surprise, a car, a kind, the scrapyard, a wanted car, a job', () => {
    const with_ = (kind, n = 1) => ({ ...newGame({ town: 'here' }), goals: [{ id: 9, kind, n, reward: 500, text: 'x', done: 0 }, { id: 8, kind: 'none', n: 1, reward: 1, text: 'y', done: 0 }, { id: 7, kind: 'nothing', n: 1, reward: 1, text: 'z', done: 0 }] });
    const doneBy = (kind, action) => run(with_(kind), action).events.some((e) => e.t === 'goalDone');
    expect(doneBy('surprise', { t: 'alienDown', kind: 'sneak' })).toBe(false);
    expect(doneBy('surprise', { t: 'alienDown', kind: 'sneak', surprise: true })).toBe(true);
    expect(doneBy('ram', { t: 'alienDown', kind: 'sneak' })).toBe(false);
    expect(doneBy('ram', { t: 'alienDown', kind: 'sneak', byCar: true })).toBe(true);
    expect(doneBy('brute', { t: 'alienDown', kind: 'sneak' })).toBe(false);
    expect(doneBy('brute', { t: 'alienDown', kind: 'brute' })).toBe(true);
    expect(doneBy('runner', { t: 'alienDown', kind: 'runner' })).toBe(true);
    expect(doneBy('scrap', { t: 'sellStolen', model: 'golf', condition: 1 })).toBe(true);
    const s = with_('order');
    expect(run(s, { t: 'sellStolen', model: s.orders[0].model, condition: 1 }).events.some((e) => e.t === 'goalDone')).toBe(true);
    const other = Object.keys(CAR_BY_ID).find((id) => !s.orders.some((o) => o.model === id));
    expect(run(s, { t: 'sellStolen', model: other, condition: 1 }).events.some((e) => e.t === 'goalDone')).toBe(false);
    expect(doneBy('job', { t: 'jobDone', kind: 'taxi', km: 1, stars: 2 })).toBe(true);
    // A game with no tasks (an odd save) still plays.
    expect(run({ ...newGame(), goals: undefined }, { t: 'alienDown', kind: 'sneak' }).events.some((e) => e.t === 'alienDown')).toBe(true);
  });

  it('the screen shows the task nearest done', () => {
    const goals = [{ text: 'a', n: 3, done: 1 }, { text: 'b', n: 2, done: 1 }, { text: 'c', n: 1, done: 0 }];
    expect(nearestGoal(goals).text).toBe('b');
    expect(nearestGoal(firstGoals()).kind).toBe('aliens');
    expect(nearestGoal([])).toBe(null);
  });

  it('an older save gets its three tasks and a bull bar of none on every car', () => {
    expect(STATE_VERSION).toBe(4);
    const old = { ...newGame({ town: 'here' }), v: 3, money: 777 };
    delete old.goals;
    delete old.goalSeq;
    old.cars = old.cars.map((c) => ({ ...c, perf: { engine: 2, tyres: 0, brakes: 0, weight: 0 } }));
    const s = readSave(JSON.stringify(old));
    expect(s.v).toBe(4);
    expect(s.money).toBe(777);
    expect(s.goals.length).toBe(3);
    expect(s.goalSeq).toBe(3);
    expect(s.cars[0].perf).toEqual({ bumper: 0, engine: 2, tyres: 0, brakes: 0, weight: 0 });
    // Broken tasks in a save are put right.
    expect(readSave(JSON.stringify({ ...newGame(), goals: [1, 2] })).goals).toEqual(firstGoals());
  });
});

describe('the bull bar ("Kofångare")', () => {
  it('is a part of his own car in three levels, each hitting harder and keeping more speed, and changes nothing in how it drives', () => {
    expect(PERF_PRICES.bumper.length).toBe(4);
    for (let l = 1; l <= 3; l++) {
      expect(BUMPER.dmg[l]).toBeGreaterThan(BUMPER.dmg[l - 1]);
      expect(BUMPER.keep[l]).toBeGreaterThan(BUMPER.keep[l - 1]);
      expect(PERF_PRICES.bumper[l]).toBeGreaterThan(PERF_PRICES.bumper[l - 1]);
    }
    expect(BUMPER.dmg[0]).toBe(1);
    expect(physicsOf(CAR_BY_ID.up, { bumper: 3 })).toEqual(physicsOf(CAR_BY_ID.up, {}));
  });

  it('is bought like any part: for money, at the driver’s level, on the active car', () => {
    const s = { ...newGame(), money: 50000 };
    expect(upgradePrice(s, 'bumper')).toEqual({ next: 1, price: 3000, need: PERF_LEVEL_NEEDED[1] });
    expect(apply(s, { t: 'upgrade', part: 'bumper' }, ctx).events[0].t).toBe('refused'); // level 1
    const able = { ...s, level: 2, xp: xpForLevel(2) };
    const r = apply(able, { t: 'upgrade', part: 'bumper' }, ctx);
    expect(activeCar(r.state).perf.bumper).toBe(1);
    expect(r.state.money).toBe(47000);
    expect(apply({ ...able, money: 100 }, { t: 'upgrade', part: 'bumper' }, ctx).events[0].t).toBe('refused');
  });

  it('a car with the best bar ends a Bjässe at a speed that only hurts it without', () => {
    const crowd = (list) => ({ people: list.map((p, i) => ({ id: i, gen: i + 1, v: 1.3, speed: 1.3, heading: 0, flee: 0, stand: 0, free: false, ...p })), scare() {}, rejoin(p) { p.free = false; }, respawn(p) { p.gen += 100; } });
    const hit = (power) => {
      const c = crowd([{ x: 0, z: -3 }]);
      const inv = createInvasion(c, { wave: () => ({ n: 1, left: 0 }) });
      inv.plant(c.people[0], 'brute');
      inv.noise(0, -3, 5);
      for (let i = 0; i < 60; i++) inv.step(DT, { x: 0, z: 30, speed: 0, onFoot: false }, null);
      const p = c.people[0];
      return inv.car({ x: p.x, z: p.z + 2, heading: 0, speed: 14 }, 1.8, power)[0];
    };
    expect(hit(1).t).toBe('rammed');
    expect(hit(1).hp).toBe(ALIENS.brute.hp - 12 * INVASION.carDamage);
    expect(hit(BUMPER.dmg[3]).t).toBe('down');
  });
});

describe('the loop turns', () => {
  it('the first wave beaten with fists, with its tasks, gives money and level enough for a first part', () => {
    let s = newGame({ town: 'here' });
    const start = s.money;
    const all = [];
    // Ten aliens: nine Smygare (two of them caught unawares) and a Löpare.
    for (let i = 0; i < 10; i++) {
      const r = apply(s, { t: 'alienDown', kind: i === 4 ? 'runner' : 'sneak', surprise: i < 2 }, ctx);
      s = r.state;
      all.push(...r.events);
    }
    const goals = all.filter((e) => e.t === 'goalDone');
    expect(goals.length).toBeGreaterThanOrEqual(3);
    expect(all.some((e) => e.t === 'waveCleared')).toBe(true);
    const earned = s.money - start;
    console.log(`  wave 1: +${earned} kr (bounties ${9 * 250 + 200}, the wave ${FIGHT_MONEY.waveBonus}, ${goals.length} tasks ${goals.reduce((t, g) => t + g.reward, 0)}), level ${s.level} at ${s.xp} xp`);
    // Bounties 2 450, the wave 1 500, three tasks or more: over 6 000 kr.
    expect(earned).toBeGreaterThanOrEqual(6000);
    expect(s.level).toBeGreaterThanOrEqual(PERF_LEVEL_NEEDED[1]);
    expect(levelOf(s.xp)).toBe(s.level);
    // A first part is within reach: the bull bar, or brakes, or tyres.
    const bar = apply(s, { t: 'upgrade', part: 'bumper' }, ctx);
    expect(bar.events.some((e) => e.t === 'upgraded')).toBe(true);
    expect(apply(bar.state, { t: 'upgrade', part: 'brakes' }, ctx).events.some((e) => e.t === 'upgraded')).toBe(true);
  });

  it('the first car to buy is about ten waves’ work on foot, less with the scrapyard and jobs', () => {
    // A wave pays its bounties, its bonus and some tasks: wave n has 6 + 4n aliens.
    let total = 0;
    let waves = 0;
    while (total < CAR_BY_ID.v240.price && waves < 30) {
      waves++;
      const aliens = 6 + 4 * waves;
      total += aliens * 250 + FIGHT_MONEY.waveBonus * waves + Math.floor(aliens / 3) * 700;
    }
    console.log(`  the Volvo 240 (${CAR_BY_ID.v240.price} kr) after ${waves} waves of fists alone`);
    expect(waves).toBeGreaterThanOrEqual(3);
    expect(waves).toBeLessThanOrEqual(6);
  });
});

// ---- on the real town: the bar in play, and a bought car brought to him -------------------------------------------

const town = JSON.parse(readFileSync(new URL('../public/towns/norrkoping.json', import.meta.url), 'utf8'));
const world = buildWorld(town);
const graph = buildRoadGraph(town.roads);

function game() {
  const people = createPeople(graph, town.spots, { seed: 9, count: 30 });
  const state = { town, world, graph, traffic: createTraffic(graph, { seed: 21, count: 6 }), people, car: newCar(town.spawn), time: 0 };
  const session = {
    state: newGame({ town: town.id }),
    act(a) {
      const r = apply(this.state, a, ctx);
      this.state = r.state;
      return r;
    },
    get car() {
      return activeCar(this.state);
    },
  };
  const said = [];
  let entry = CAR_BY_ID.up;
  const street = createStreet({
    state,
    session,
    rng: () => 0.99,
    entry: () => entry,
    paint: () => 0xffffff,
    setRide: (ride) => {
      entry = CAR_BY_ID[ride.kind === 'own' ? session.car.model : ride.model];
    },
    mode: () => {},
    locked: () => false,
    hideParked: () => 0x112233,
    paintOf: () => 0x445566,
    say: (t) => said.push(t),
    sound: () => {},
    restart: () => {},
  });
  street.start();
  const tick = (n) => {
    for (let i = 0; i < n; i++) {
      if (street.onFoot) street.stepFoot(DT, { mx: 0, my: 0 });
      people.step(DT, street.me());
      street.update(DT);
    }
  };
  tick(2);
  const spot = (x, z, h) => liftSpot(graph, x, z, h, (sx, sz) => !world.collide(sx, sz, 1.2).hit && Math.hypot(sx - street.me().x, sz - street.me().z) > 2.6);
  return { state, session, street, people, said, tick, spot };
}

describe('the loop on the street, with no screen', () => {
  it('a Smygare he caught unawares and beat counts for both tasks, and the screen is told when one is done', () => {
    const g = game();
    const alien = g.people.people.find((p) => p.al && p.al.kind === 'sneak');
    g.street.place(alien.x, alien.z + 1.2, 0);
    let taps = 0;
    while (g.session.state.fight.down === 0 && taps++ < 30) {
      g.street.attack();
      g.tick(12);
    }
    const goals = g.session.state.goals;
    expect(goals.find((x) => x.kind === 'aliens').done).toBe(1);
    expect(goals.find((x) => x.kind === 'surprise').done).toBe(1);
  });

  it('his own car’s bull bar is what counts: the same hit ends a Bjässe with it and not without, and a car that is not his has none', () => {
    const ram = (bar) => {
      const g = game();
      g.session.state = { ...g.session.state, cars: g.session.state.cars.map((c) => ({ ...c, perf: { ...c.perf, bumper: bar } })) };
      const alien = g.people.people.find((p) => p.al);
      g.street.invasion.plant(alien, 'brute');
      g.street.action(); // into his own car
      g.state.car = { ...g.state.car, x: alien.x, z: alien.z + 9, heading: 0, speed: 0 };
      g.street.invasion.noise(alien.x, alien.z, 3);
      g.tick(Math.round(INVASION.reveal / DT) + 3);
      g.state.car = { ...g.state.car, x: alien.x, z: alien.z + 2.4, heading: 0, speed: 14 };
      g.tick(1);
      return { down: g.session.state.fight.down, speed: g.state.car.speed };
    };
    const none = ram(0);
    const best = ram(3);
    expect(none.down).toBe(0);
    expect(best.down).toBe(1);
    expect(none.speed).toBeCloseTo(14 * BUMPER.keep[0], 5);
    expect(best.speed).toBeCloseTo(14 * BUMPER.keep[3], 5);
  });

  it('a car bought while he is on foot far from his own is brought to a road beside him', () => {
    const g = game();
    g.street.place(g.state.car.x + 120, g.state.car.z + 40);
    g.tick(5);
    const me = g.street.me();
    expect(Math.hypot(g.state.car.x - me.x, g.state.car.z - me.z)).toBeGreaterThan(100);
    expect(g.street.deliver(g.spot, { model: 'v240', paint: 0x8a1f1f, length: CAR_BY_ID.v240.shape.L })).toBe(true);
    const d = Math.hypot(g.state.car.x - me.x, g.state.car.z - me.z);
    expect(d).toBeLessThan(45);
    expect(d).toBeGreaterThan(2);
    expect(world.onRoad(g.state.car.x, g.state.car.z)).toBe(true);
    // He can walk up and get in.
    g.street.place(g.state.car.x + 1.6, g.state.car.z + 0.2);
    g.tick(10);
    expect(g.street.button()).toMatchObject({ label: 'Din bil' });
  });

  it('in his own car nothing is brought anywhere; in a taken car his own, left behind, is the new one and comes to him', () => {
    const g = game();
    g.street.action();
    expect(g.street.onFoot).toBe(false);
    expect(g.street.deliver(g.spot, { model: 'v240', paint: 1, length: 4.8 })).toBe(false);
    // Out, and into a parked car some way off: his own stays where he left it.
    g.street.action();
    const parked = world.parkedNear(g.street.foot.x, g.street.foot.z, 400);
    g.street.place(parked.car.x + 1.9, parked.car.z);
    g.tick(10);
    g.street.action();
    g.tick(Math.round(1.5 / DT) + 5);
    expect(g.street.ride.kind).toBe('stolen');
    const own = g.street.standing.cars.find((c) => c.ride && c.ride.kind === 'own');
    expect(own).toBeTruthy();
    g.state.car = { ...g.state.car, x: g.state.car.x + 150, z: g.state.car.z + 60 };
    expect(g.street.deliver(g.spot, { model: 'v240', paint: 0x8a1f1f, length: CAR_BY_ID.v240.shape.L })).toBe(true);
    expect(own.model).toBe('v240');
    expect(Math.hypot(own.x - g.state.car.x, own.z - g.state.car.z)).toBeLessThan(45);
  });
});
