import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { newWalker, stepWalker, paceOf, WALK } from '../src/sim/walker.js';
import { newWanted, addCrime, stepWanted, fading, WANTED } from '../src/sim/wanted.js';
import { createPolice, sees, POLICE } from '../src/sim/police.js';
import { createStanding, STANDING_MAX } from '../src/sim/standing.js';
import { createTraffic, withTraffic } from '../src/sim/traffic.js';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph, route, routeTurns } from '../src/sim/roads.js';
import { placesOf } from '../src/sim/places.js';
import { newCar, stepCar } from '../src/sim/car.js';
import { drive, newDriver } from '../src/sim/autopilot.js';
import { newGame, apply, readSave, STATE_VERSION, garageSlots } from '../src/rules/game.js';
import { CAR_BY_ID } from '../src/data/cars.js';
import { stolenValue, keepPrice, bustFine, CRIME } from '../src/data/economy.js';
import { createStreet, STREET } from '../src/game/street.js';
import { footPush, FOOT_STICK } from '../src/ui/controls.js';

// "På gatan" (Robin, 2026-11-20: "the playstyle should be more like gta. Walking around with a character, stealing
// cars etc."): the walker, the wanted stars, the police, the cars left standing, the rules of the scrapyard, and the
// whole round played with no screen.
const DT = 1 / 60;
const town = JSON.parse(readFileSync(new URL('../public/towns/norrkoping.json', import.meta.url), 'utf8'));
const world = buildWorld(town);
const graph = buildRoadGraph(town.roads);

function tinyTown() {
  return {
    bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 },
    roads: [{ k: 'major', w: 8, d: 1, n: 'Storgatan', p: [0, -900, 0, 900] }],
    rails: [],
    buildings: [{ h: 6, c: 0, p: [20, -30, 40, -30, 40, 30, 20, 30] }],
    areas: [],
  };
}

describe('the walker', () => {
  it('stands, walks and runs by the size of the push, and never slower for more push', () => {
    expect(paceOf(0)).toBe(0);
    expect(paceOf(WALK.dead * 0.9)).toBe(0);
    expect(paceOf(0.4)).toBeGreaterThan(1);
    expect(paceOf(0.4)).toBeLessThanOrEqual(WALK.walk);
    expect(paceOf(1)).toBeCloseTo(WALK.run, 5);
    let last = 0;
    for (let p = 0; p <= 1.001; p += 0.02) {
      expect(paceOf(p)).toBeGreaterThanOrEqual(last);
      last = paceOf(p);
    }
  });

  it('goes at once the way he is pushed, turns to face it, and stops dead when the thumb lifts (as in Drok)', () => {
    let w = newWalker({ x: 0, z: 0, heading: 0 });
    for (let i = 0; i < 60; i++) w = stepWalker(w, { mx: 1, mz: 0 }, DT, null);
    expect(w.x).toBeGreaterThan(WALK.run * 0.97);
    expect(Math.abs(w.z)).toBeLessThan(0.01);
    expect(w.heading).toBeCloseTo(Math.PI / 2, 2);
    const at = w.x;
    w = stepWalker(w, { mx: 0, mz: 0 }, DT, null);
    expect(w.speed).toBe(0);
    expect(w.x).toBe(at);
  });

  it('is stopped by a wall and slides along it', () => {
    const tiny = buildWorld(tinyTown());
    let w = newWalker({ x: 10, z: 0, heading: 0 });
    for (let i = 0; i < 180; i++) w = stepWalker(w, { mx: 1, mz: 0 }, DT, tiny);
    expect(w.x).toBeLessThanOrEqual(20 - WALK.radius + 0.01);
    expect(w.x).toBeGreaterThan(19);
    expect(w.blocked).toBe(true);
    // Pushed at the wall at a slant, he goes along it.
    for (let i = 0; i < 120; i++) w = stepWalker(w, { mx: 0.7, mz: 0.7 }, DT, tiny);
    expect(w.z).toBeGreaterThan(5);
    expect(w.x).toBeLessThanOrEqual(20 - WALK.radius + 0.01);
  });

  it('has a stick that appears under the thumb and comes along past its reach', () => {
    const base = { x: 100, y: 500 };
    expect(footPush(base, 103, 502)).toEqual({ mx: 0, my: 0 });
    const half = footPush(base, 100 + FOOT_STICK.reach / 2, 500);
    expect(half.mx).toBeCloseTo(0.5, 5);
    const far = footPush(base, 300, 500);
    expect(far.mx).toBeCloseTo(1, 5);
    expect(base.x).toBeCloseTo(300 - FOOT_STICK.reach, 5);
    // Turning back needs only the reach, not the whole way he dragged.
    const back = footPush(base, 300 - FOOT_STICK.reach * 2, 500);
    expect(back.mx).toBeCloseTo(-1, 5);
  });
});

describe('the wanted stars', () => {
  it('come with crimes, three at most', () => {
    let w = newWanted();
    for (const k of ['alarm', 'carjack', 'hitPolice', 'alarm']) w = addCrime(w, k);
    expect(w.stars).toBe(WANTED.max);
    expect(addCrime(newWanted(), 'nothing').stars).toBe(0);
  });

  it('do not fade while the police are still on their way, and go once they found and then lost the player', () => {
    let w = addCrime(newWanted(), 'alarm');
    const events = [];
    const run = (seconds, seen) => {
      for (let i = 0; i < seconds * 10; i++) {
        const r = stepWanted(w, 0.1, seen);
        w = r.wanted;
        events.push(...r.events);
      }
    };
    run(20, { near: 150, sight: Infinity, speed: 0, onFoot: false });
    expect(w.stars).toBe(1);
    expect(fading(w)).toBe(0);
    run(2, { near: 60, sight: 60, speed: 10, onFoot: false });
    expect(w.found).toBe(true);
    run(WANTED.escape[1] - 1, { near: 30, sight: Infinity, speed: 0, onFoot: true });
    expect(w.stars).toBe(1);
    expect(fading(w)).toBeGreaterThan(0.8);
    run(1.5, { near: 300, sight: Infinity, speed: 0, onFoot: true });
    expect(w.stars).toBe(0);
    expect(events).toEqual([{ t: 'escaped', stars: 1 }]);
  });

  it('give up when the police never find the player at all', () => {
    let w = addCrime(newWanted(), 'alarm');
    let gone = null;
    for (let i = 0; i < 700 && gone === null; i++) {
      const r = stepWanted(w, 0.1, { near: Infinity, sight: Infinity, speed: 0, onFoot: true });
      w = r.wanted;
      if (r.events.length) gone = i / 10;
    }
    expect(gone).toBeGreaterThan(WANTED.giveUp - 1);
    expect(gone).toBeLessThan(WANTED.giveUp + 1);
  });

  it('end in an arrest beside a police car: standing still in a car, or within reach on foot', () => {
    const bust = (seen, seconds) => {
      let w = addCrime(newWanted(), 'carjack');
      for (let i = 0; i < seconds * 10; i++) {
        const r = stepWanted(w, 0.1, seen);
        w = r.wanted;
        if (r.events.some((e) => e.t === 'busted')) return i / 10;
      }
      return null;
    };
    expect(bust({ near: 5, sight: 5, speed: 0, onFoot: false }, 5)).toBeCloseTo(WANTED.bustTime, 0);
    expect(bust({ near: 5, sight: 5, speed: 8, onFoot: false }, 5)).toBe(null); // still driving
    expect(bust({ near: 20, sight: 20, speed: 0, onFoot: false }, 5)).toBe(null); // not near enough
    expect(bust({ near: 8, sight: 8, speed: 6, onFoot: true }, 5)).not.toBe(null); // running does not help
  });
});

describe('the police', () => {
  it('see the player across a street and not through a house', () => {
    const tiny = buildWorld(tinyTown());
    expect(sees(tiny, 0, 0, 0, 80)).toBe(true);
    expect(sees(tiny, 0, 0, 60, 0)).toBe(false);
    expect(sees(tiny, 15, 0, 30, 0)).toBe(true); // right beside it, they see
  });

  it('come from a street or two away, as many as asked, reach a player who stands still, and never drive through a house', () => {
    const police = createPolice(graph, { seed: 3 });
    const target = { x: town.spawn.x, z: town.spawn.z };
    police.step(0.1, target, 2, 2, world);
    expect(police.cars.length).toBe(2);
    for (const c of police.cars) {
      const d = Math.hypot(c.x - target.x, c.z - target.z);
      expect(d).toBeGreaterThan(POLICE.spawnMin * 0.6);
      expect(d).toBeLessThan(POLICE.spawnMax * 1.6);
    }
    let arrived = null;
    let inHouse = 0;
    for (let i = 0; i < 600 && arrived === null; i++) {
      police.step(0.1, target, 2, 2, world);
      for (const c of police.cars) if (world.solidAt(c.x, c.z) !== null) inHouse++;
      if (police.nearest(target.x, target.z).near < WANTED.bustCar) arrived = i / 10;
    }
    console.log(`  the first police car is beside the player after ${arrived} s`);
    expect(arrived).not.toBe(null);
    expect(arrived).toBeLessThan(45);
    expect(inHouse).toBe(0);
    // Called off: they go.
    for (let i = 0; i < 80; i++) police.step(0.1, target, 0, 0, world);
    expect(police.cars.length).toBe(0);
  });

  it('push the player out like any car', () => {
    const police = createPolice(graph, { seed: 3 });
    police.step(0.1, { x: town.spawn.x, z: town.spawn.z }, 1, 1, world);
    const c = police.cars[0];
    const r = police.pushOut(c.x + 0.2, c.z, 0.8);
    expect(r.hit).toBe(true);
    expect(Math.hypot(r.x - c.x, r.z - c.z)).toBeGreaterThan(1.5);
  });
});

describe('cars taken and left', () => {
  it('a parked car stops a walker until it is driven off', () => {
    const w = buildWorld(town);
    const i = 10;
    const p = w.parked[i];
    expect(w.collide(p.x, p.z, 0.35).hit).toBe(true);
    expect(w.parkedNear(p.x + 1, p.z, 3).i).toBe(i);
    expect(w.takeParked(i)).toBe(p);
    expect(w.takeParked(i)).toBe(null);
    expect(w.collide(p.x, p.z, 0.35).hit).toBe(false);
    const near = w.parkedNear(p.x + 1, p.z, 3);
    expect(near === null || near.i !== i).toBe(true);
  });

  it('a car taken out of the traffic comes back as another one somewhere else', () => {
    const t = createTraffic(graph, { seed: 11, count: 12 });
    const player = { x: town.spawn.x, z: town.spawn.z, heading: 0, speed: 0 };
    for (let i = 0; i < 30; i++) t.step(1 / 30, player, []);
    const car = t.cars[0];
    const before = { x: car.x, z: car.z, model: car.model };
    car.v = 0;
    expect(t.near(car.x + 1, car.z, 3, 1).car).toBe(car);
    const was = t.take(car, player);
    expect(was).toMatchObject(before);
    expect(Math.hypot(car.x - before.x, car.z - before.z)).toBeGreaterThan(20);
    expect(t.cars.length).toBe(12);
  });

  it('the traffic waits behind a car left in its lane, then eases past it', () => {
    const t = createTraffic(graph, { seed: 11, count: 12 });
    const player = { x: town.spawn.x + 400, z: town.spawn.z + 400, heading: 0, speed: 0 };
    for (let i = 0; i < 30; i++) t.step(1 / 30, player, []);
    const car = t.cars.find((c) => c.v > 5);
    const block = { x: car.x + car.dx * 16, z: car.z + car.dz * 16 };
    let stopped = false;
    let passed = false;
    for (let i = 0; i < 30 * 25 && !passed; i++) {
      t.step(1 / 30, player, [], [block]);
      const ahead = (block.x - car.x) * car.dx + (block.z - car.z) * car.dz;
      if (car.v < 0.3 && ahead > 0 && ahead < 14) stopped = true;
      if (stopped && Math.hypot(car.x - block.x, car.z - block.z) > 20 && car.v > 1) passed = true;
    }
    expect(stopped).toBe(true);
    expect(passed).toBe(true);
  });

  it('cars left standing stop the player, can be found again, and the player’s own is never the one dropped', () => {
    const s = createStanding();
    s.add({ x: 0, z: 0, heading: 0, model: 'up', paint: 1, length: 3.5, ride: { kind: 'own' } });
    for (let k = 1; k <= STANDING_MAX + 2; k++) s.add({ x: k * 20, z: 0, heading: 0, model: 'golf', paint: 2, length: 4.3, ride: { kind: 'stolen', model: 'golf' } });
    expect(s.cars.length).toBe(STANDING_MAX);
    expect(s.cars.some((c) => c.ride.kind === 'own')).toBe(true);
    expect(s.pushOut(0.3, 0, 0.35).hit).toBe(true);
    expect(s.near(1.5, 0, 2).car.ride.kind).toBe('own');
    expect(s.near(10, 0, 2)).toBe(null);
  });
});

describe('the rules of the scrapyard and the police', () => {
  const ctx = { now: 0, day: 1 };
  it('a new game has three orders of three models, and an old save gets them', () => {
    const s = newGame();
    expect(s.v).toBe(STATE_VERSION);
    expect(new Set(s.orders.map((o) => o.model)).size).toBe(3);
    const old = { ...newGame(), v: 1 };
    delete old.crime;
    delete old.orders;
    delete old.orderSeq;
    const read = readSave(JSON.stringify(old));
    expect(read.v).toBe(STATE_VERSION);
    expect(read.orders.length).toBe(3);
    expect(read.crime).toEqual({ stolen: 0, sold: 0, kept: 0, busted: 0, escaped: 0 });
    expect(read.money).toBe(old.money);
  });

  it('a car on the list pays about three times one that is not, less for a battered one, and the order is replaced', () => {
    const s = { ...newGame(), goals: [] }; // the tasks that pay have their own tests (loop.test.js)
    const wanted = s.orders[0].model;
    const other = ['up', 'golf', 'v70', 'v240', 'xc90', 'polestar2', 'saab900', 'transporter'].find((m) => !s.orders.some((o) => o.model === m));
    const a = apply(s, { t: 'sellStolen', model: wanted, condition: 1 }, ctx);
    expect(a.state.money - s.money).toBe(stolenValue(CAR_BY_ID[wanted], 1, true));
    expect(a.state.orders.some((o) => o.model === wanted)).toBe(false);
    expect(new Set(a.state.orders.map((o) => o.model)).size).toBe(3);
    expect(a.state.crime.sold).toBe(1);
    const b = apply(s, { t: 'sellStolen', model: other, condition: 1 }, ctx);
    expect(b.state.money - s.money).toBe(stolenValue(CAR_BY_ID[other], 1, false));
    expect(b.state.orders).toEqual(s.orders);
    const m = CAR_BY_ID.xc90;
    expect(stolenValue(m, 1, true)).toBeGreaterThan(stolenValue(m, 1, false) * 2.5);
    expect(stolenValue(m, 0.2, true)).toBeLessThan(stolenValue(m, 1, true) * 0.6);
    console.log(`  a Volvo XC90: ${stolenValue(m, 1, true)} kr on the list, ${stolenValue(m, 1, false)} kr off it; new plates ${keepPrice(m)} kr`);
  });

  it('new plates make a taken car the player’s own, for a price and a place in the garage', () => {
    const poor = newGame();
    expect(apply(poor, { t: 'keepStolen', model: 'v240', condition: 0.8, paint: 0x123456 }, ctx).events[0].t).toBe('refused');
    const rich = { ...newGame(), money: 50000 };
    const r = apply(rich, { t: 'keepStolen', model: 'v240', condition: 0.8, paint: 0x123456 }, ctx);
    expect(r.state.money).toBe(50000 - keepPrice(CAR_BY_ID.v240));
    expect(r.state.cars.length).toBe(2);
    const kept = r.state.cars.find((c) => c.uid === r.state.active);
    expect(kept).toMatchObject({ model: 'v240', condition: 0.8 });
    expect(kept.look.paint).toBe(0x123456);
    // The garage is full now (two places before any house).
    expect(garageSlots(r.state)).toBe(2);
    expect(apply({ ...r.state, money: 900000 }, { t: 'keepStolen', model: 'golf' }, ctx).events[0].t).toBe('refused');
  });

  it('being caught costs a tenth of the money, between 300 and 5 000 kr, never more than there is', () => {
    expect(bustFine(1500)).toBe(300);
    expect(bustFine(20000)).toBe(2000);
    expect(bustFine(900000)).toBe(CRIME.fineMax);
    expect(bustFine(120)).toBe(120);
    const r = apply({ ...newGame(), money: 20000 }, { t: 'busted' }, ctx);
    expect(r.state.money).toBe(18000);
    expect(r.state.crime.busted).toBe(1);
    expect(r.events.find((e) => e.t === 'busted').fine).toBe(2000);
  });

  it('a respray, the car brought round and a getaway are paid and counted', () => {
    const s = { ...newGame(), money: 5000 };
    const r = apply(s, { t: 'respray', own: true, paint: 0x00ff00 }, ctx);
    expect(r.state.money).toBe(5000 - CRIME.respray);
    expect(r.state.cars[0].look.paint).toBe(0x00ff00);
    expect(apply(s, { t: 'fetchCar' }, ctx).state.money).toBe(5000 - CRIME.fetch);
    const e = apply(s, { t: 'escaped', stars: 2 }, ctx);
    expect(e.state.xp).toBe(CRIME.escapeXp * 2);
    expect(e.state.crime.escaped).toBe(1);
    expect(apply({ ...s, money: 10 }, { t: 'respray' }, ctx).events[0].t).toBe('refused');
  });
});

// ---- the whole round with no screen: the street's controller on the real town ------------------------------------

// The police are switched off in the game for now (Robin, 2026-11-20: "skip the police for now"); these rounds
// keep them on, so their part is still checked.
function game({ alarm }) {
  const state = { town, world, graph, traffic: createTraffic(graph, { seed: 21, count: 10 }), people: null, car: newCar(town.spawn), time: 0 };
  const session = {
    // No tasks running here, so the sums are the scrapyard's alone (the tasks: loop.test.js).
    state: { ...newGame(), goals: [] },
    act(a) {
      const r = apply(this.state, a, { now: 0, day: 1 });
      this.state = r.state;
      return r;
    },
  };
  const said = [];
  let entry = CAR_BY_ID.up;
  let restarts = 0;
  const street = createStreet({
    state,
    session,
    rng: () => (alarm ? 0 : 0.99),
    police: true,
    entry: () => entry,
    paint: () => 0xffffff,
    setRide: (ride) => {
      entry = CAR_BY_ID[ride.kind === 'own' ? 'up' : ride.model];
    },
    mode: () => {},
    locked: () => false,
    hideParked: () => 0x112233,
    paintOf: () => 0x445566,
    say: (text) => said.push(text),
    sound: () => {},
    restart: () => {
      restarts++;
      state.car = newCar(town.spawn);
      street.start();
    },
  });
  street.start();
  return { state, session, street, said, restarts: () => restarts };
}

describe('a round on the street, played with no screen', () => {
  it('starts on foot beside his own car, gets in, drives, and gets out where he stops', () => {
    const g = game({ alarm: false });
    const { street, state } = g;
    expect(street.onFoot).toBe(true);
    expect(Math.hypot(street.foot.x - state.car.x, street.foot.z - state.car.z)).toBeLessThan(3);
    expect(world.collide(street.foot.x, street.foot.z, WALK.radius).hit).toBe(false);
    street.update(0.2);
    expect(street.button().label).toBe('Din bil');
    expect(street.action()).toBe(true);
    expect(street.onFoot).toBe(false);
    // Out is refused at speed, allowed standing.
    state.car = { ...state.car, speed: 9 };
    expect(street.action()).toBe(false);
    state.car = { ...state.car, speed: 0 };
    expect(street.button().label).toBe('Kliv ur');
    expect(street.action()).toBe(true);
    expect(street.onFoot).toBe(true);
    // His own car stops him: he cannot walk through it.
    const f = street.foot;
    const dx = state.car.x - f.x;
    const dz = state.car.z - f.z;
    const l = Math.hypot(dx, dz);
    for (let i = 0; i < 90; i++) street.stepFoot(DT, { mx: 0, my: 0 }); // no push: stays
    expect(street.foot.x).toBe(f.x);
    expect(l).toBeGreaterThan(1);
  });

  it('takes a parked car unseen, drives it to the scrapyard and is paid; his own car waits where he left it', () => {
    const g = game({ alarm: false });
    const { street, state, session } = g;
    const own = { x: state.car.x, z: state.car.z };
    // The nearest parked car: he is put by its door (the walk there is the walker's own test).
    let best = null;
    world.parked.forEach((p, i) => {
      if (world.taken.has(i)) return;
      const d = Math.hypot(p.x - own.x, p.z - own.z);
      if (!best || d < best.d) best = { i, d, p };
    });
    street.place(best.p.x - Math.cos(best.p.heading) * 1.6, best.p.z - Math.sin(best.p.heading) * 1.6);
    street.update(0.2);
    expect(street.button().label).toBe('Ta bilen');
    street.action();
    expect(street.button().label).toBe('Öppnar…');
    for (let i = 0; i < 12 && street.onFoot; i++) street.update(0.2);
    expect(street.onFoot).toBe(false);
    expect(street.ride).toMatchObject({ kind: 'stolen', model: best.p.m });
    expect(street.wanted.stars).toBe(0);
    expect(world.taken.has(best.i)).toBe(true);
    expect(street.standing.cars.length).toBe(1);
    expect(street.standing.cars[0]).toMatchObject({ x: own.x, z: own.z, ride: { kind: 'own' } });
    expect(session.state.crime.stolen).toBe(1);
    // To the scrapyard along the streets, with the test driver.
    const places = placesOf(town, graph, (x, z) => !world.collide(x, z, 2).hit);
    const scrap = places.find((p) => p.kind === 'scrap');
    expect(scrap).toBeTruthy();
    const r = route(graph, { x: state.car.x, z: state.car.z, heading: state.car.heading }, { x: scrap.sx, z: scrap.sz });
    expect(r).toBeTruthy();
    const turns = routeTurns(r);
    const d = newDriver();
    let arrived = false;
    for (let i = 0; i < 60 * 240 && !arrived; i++) {
      const out = drive(d, state.car, r, turns, DT, 40);
      state.car = stepCar(state.car, out.input, DT, street.carWorld, undefined);
      if (i % 2 === 0) state.traffic.step(1 / 30, state.car, [], street.blocks());
      if (i % 6 === 0) street.update(0.1);
      if (Math.hypot(state.car.x - scrap.sx, state.car.z - scrap.sz) < 6 && Math.abs(state.car.speed) < 1.4) arrived = true;
    }
    expect(arrived).toBe(true);
    const rows = street.rows(scrap, []);
    const sell = rows.find((x) => x.key === 'sellStolen');
    expect(sell.gain).toBe(stolenValue(CAR_BY_ID[best.p.m], street.ride.condition, session.state.orders.some((o) => o.model === best.p.m)));
    const money = session.state.money;
    expect(street.placeAction('sellStolen', scrap)).toBe(true);
    expect(session.state.money).toBe(money + sell.gain);
    expect(street.onFoot).toBe(true);
    expect(street.ride.kind).toBe('own');
    // His own car is still where he left it, and can be brought round.
    expect(Math.hypot(state.car.x - own.x, state.car.z - own.z)).toBeLessThan(0.01);
    expect(street.rows(scrap, []).some((x) => x.key === 'fetchCar')).toBe(true);
    street.placeAction('fetchCar', scrap);
    expect(Math.hypot(state.car.x - scrap.sx, state.car.z - scrap.sz)).toBeLessThan(1);
    expect(Math.hypot(street.foot.x - state.car.x, street.foot.z - state.car.z)).toBeGreaterThan(1);
  });

  it('sets off the alarm, gets a star, and is caught when he just sits there: fined, and back at his start on foot', () => {
    const g = game({ alarm: true });
    const { street, state, session } = g;
    const p = world.parked.find((x, i) => !world.taken.has(i) && Math.hypot(x.x - state.car.x, x.z - state.car.z) < 120);
    street.place(p.x - Math.cos(p.heading) * 1.6, p.z - Math.sin(p.heading) * 1.6);
    street.update(0.2);
    street.action();
    for (let i = 0; i < 12 && street.onFoot; i++) street.update(0.2);
    expect(street.wanted.stars).toBe(1);
    expect(g.said.some((t) => /Larmet/.test(t))).toBe(true);
    let t = 0;
    while (g.restarts() === 0 && t < 90) {
      street.update(0.1);
      t += 0.1;
    }
    console.log(`  caught ${t.toFixed(0)} s after the alarm`);
    expect(g.restarts()).toBe(1);
    expect(session.state.crime.busted).toBe(1);
    expect(session.state.money).toBe(1500 - 300);
    expect(street.wanted.stars).toBe(0);
    expect(street.onFoot).toBe(true);
    expect(street.ride.kind).toBe('own');
    expect(street.police.cars.length).toBe(0);
  });

  it('takes a car from the traffic that stopped for him: its driver runs off and a star comes', () => {
    const g = game({ alarm: false });
    const { street, state } = g;
    for (let i = 0; i < 60; i++) state.traffic.step(1 / 30, street.me(), []);
    const car = state.traffic.cars.find((c) => c.v > 4);
    // He stands in its lane a little way ahead (a car at 50 km/h needs some 15 m to stop); it stops for him.
    street.place(car.x + car.dx * 24, car.z + car.dz * 24);
    for (let i = 0; i < 30 * 12 && car.v > 0.2; i++) state.traffic.step(1 / 30, street.me(), street.inRoad(), street.blocks());
    expect(car.v).toBeLessThan(0.3);
    expect(Math.hypot(car.x - street.foot.x, car.z - street.foot.z)).toBeGreaterThan(2.5);
    const model = car.model;
    street.place(car.x - Math.cos(car.heading) * 1.7, car.z - Math.sin(car.heading) * 1.7);
    street.update(0.2);
    expect(street.button().label).toBe('Ta bilen');
    street.action();
    for (let i = 0; i < 10 && street.onFoot; i++) street.update(0.2);
    expect(street.onFoot).toBe(false);
    expect(street.ride).toMatchObject({ kind: 'stolen', model });
    expect(street.wanted.stars).toBe(1);
    expect(street.victims.length).toBe(1);
    expect(state.traffic.cars.length).toBe(10);
  });

  it('a respray loses the police, but not while they are looking', () => {
    const g = game({ alarm: false });
    const { street, state, session } = g;
    street.update(0.2);
    street.action();
    session.state = { ...session.state, money: 5000 };
    street.crime('alarm');
    street.update(0.1);
    expect(street.police.cars.length).toBe(1);
    const garage = { kind: 'garage', services: ['repair', 'shop', 'respray'], sx: state.car.x, sz: state.car.z, heading: 0 };
    expect(street.rows(garage, []).find((r) => r.key === 'respray').price).toBe(CRIME.respray);
    // A police car right there: no.
    const pc = street.police.cars[0];
    pc.x = state.car.x + 10;
    pc.z = state.car.z;
    street.placeAction('respray', garage);
    expect(street.wanted.stars).toBe(1);
    expect(session.state.money).toBe(5000);
    pc.x = state.car.x + STREET.seePolice + 30;
    street.placeAction('respray', garage);
    expect(street.wanted.stars).toBe(0);
    expect(session.state.money).toBe(5000 - CRIME.respray);
  });
});
