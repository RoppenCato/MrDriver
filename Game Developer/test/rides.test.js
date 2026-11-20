// Group 10 of Robin's second list (2026-11-20): "Other vehicles that should be in the game: bikes, skateboards,
// scooters, electric kickbikes. Start with 3 different models of each. Each with their own type of handling and
// crash physics. You should start with a car and a simple bike."
import { describe, expect, it } from 'vitest';
import { CARS, RIDES, CAR_BY_ID, physicsOf, engineOf } from '../src/data/cars.js';
import { CAR, newCar, stepCar, bodyOf } from '../src/sim/car.js';
import { newGame, apply, readSave, carCount, garageSlots, activeCar, STATE_VERSION } from '../src/rules/game.js';
import { carValue, fuelPerKm } from '../src/data/economy.js';
import { createRideModel } from '../src/view/car/ride.js';

const P = (id) => physicsOf(CAR_BY_ID[id], {}, CAR);
/** The speed after `seconds` of asking for 100 km/h on open ground (`onRoad` false: on the grass). */
function run(id, seconds, onRoad = true) {
  let car = newCar();
  const world = { onRoad: () => onRoad, collide: (x, z) => ({ x, z, hit: false, nx: 0, nz: 0 }) };
  for (let i = 0; i < seconds * 60; i++) car = stepCar(car, { steer: 0, cruise: 100 / 3.6 }, 1 / 60, world, P(id));
  return car.speed * 3.6;
}

describe('the small vehicles', () => {
  it('are twelve: three bicycles, three boards, three kick-scooters, three mopeds, beside the cars', () => {
    expect(RIDES).toHaveLength(12);
    for (const kind of ['bike', 'board', 'kick', 'moped']) expect(RIDES.filter((r) => r.ride === kind)).toHaveLength(3);
    expect(new Set([...CARS, ...RIDES].map((c) => c.id)).size).toBe(CARS.length + 12);
    for (const r of RIDES) {
      expect(CAR_BY_ID[r.id]).toBe(r);
      expect(CARS).not.toContain(r);
      expect(r.price).toBeLessThan(20000);
    }
  });

  it('each handles in its own way: slow and light, the racer fast, the mountain bike at home on the grass', () => {
    expect(run('cykel', 20)).toBeGreaterThan(22);
    expect(run('cykel', 20)).toBeLessThan(29);
    expect(run('racer', 25)).toBeGreaterThan(run('cykel', 25) + 12);
    expect(run('board', 20)).toBeLessThan(run('cykel', 20));
    expect(run('vespa', 30)).toBeGreaterThan(70);
    // Off the road: the mountain bike keeps its speed, the racer and the board lose most of theirs.
    expect(run('mtb', 25, false) / run('mtb', 25)).toBeGreaterThan(0.85);
    expect(run('racer', 25, false) / run('racer', 25)).toBeLessThan(0.6);
    expect(run('board', 25, false) / run('board', 25)).toBeLessThan(0.5);
    // Narrow (through a gap a car does not fit), light, and no backing up to speak of.
    for (const r of RIDES) {
      const p = P(r.id);
      expect(p.light).toBe(true);
      expect(bodyOf(p).r).toBeLessThan(0.4);
      expect(p.mass).toBeLessThan(0.2);
      expect(p.maxReverse).toBeLessThan(2);
    }
    expect(P('up').light).toBeUndefined();
    // The electric ones hum, the moped buzzes, the rest are silent.
    expect(engineOf(CAR_BY_ID.elspark)).toBe('electric');
    expect(engineOf(CAR_BY_ID.moped)).toBe('moped');
    expect(engineOf(CAR_BY_ID.cykel)).toBe('none');
  });

  it('a new player has the Up and a simple bicycle; the bicycle needs no garage place', () => {
    let s = newGame();
    expect(s.cars.map((c) => c.model)).toEqual(['up', 'cykel']);
    expect(activeCar(s).model).toBe('up');
    expect(carCount(s)).toBe(1);
    expect(garageSlots(s)).toBe(2);
    s = { ...s, money: 100000 };
    s = apply(s, { t: 'buyCar', model: 'v240' }).state;
    expect(carCount(s)).toBe(2);
    // The garage is full of cars; a skateboard and a moped still come home with him.
    expect(apply(s, { t: 'buyCar', model: 'saab900' }).events[0].t).toBe('refused');
    s = apply(s, { t: 'buyCar', model: 'board' }).state;
    s = apply({ ...s, level: 5 }, { t: 'buyCar', model: 'vespa' }).state;
    expect(s.cars.map((c) => c.model)).toEqual(['up', 'cykel', 'v240', 'board', 'vespa']);
    expect(activeCar(s).model).toBe('vespa');
    // Back onto the bicycle.
    s = apply(s, { t: 'selectCar', uid: 'c0' }).state;
    expect(activeCar(s).model).toBe('cykel');
  });

  it('a bicycle needs no petrol, and sells for less than it cost', () => {
    let s = apply(newGame(), { t: 'selectCar', uid: 'c0' }).state;
    expect(fuelPerKm(CAR_BY_ID.cykel)).toBe(0);
    s = apply(s, { t: 'drove', m: 20000 }).state;
    expect(activeCar(s).fuel).toBe(1);
    expect(apply(s, { t: 'refuel' }).events[0].reason).toMatch(/ingen bensin/);
    expect(carValue(activeCar(s))).toBeLessThan(CAR_BY_ID.cykel.price);
    expect(fuelPerKm(CAR_BY_ID.moped)).toBeGreaterThan(0);
  });

  it('a game begun before the bicycles gets one', () => {
    const old = { ...newGame({ bike: false }), v: 3 };
    const s = readSave(JSON.stringify(old));
    expect(s.v).toBe(STATE_VERSION);
    expect(s.cars.map((c) => c.model)).toEqual(['up', 'cykel']);
    expect(s.active).toBe('c1');
    expect(new Set(s.cars.map((c) => c.uid)).size).toBe(2);
    // And one who has a small vehicle already gets no second.
    const has = { ...newGame(), v: 3 };
    expect(readSave(JSON.stringify(has)).cars).toHaveLength(2);
  });

  it('every one can be built, with wheels that turn and a rider that falls', () => {
    for (const r of RIDES) {
      const m = createRideModel(r, { paint: r.paint });
      expect(m.group.children[0].children.length, r.id).toBeGreaterThan(3);
      m.roll(5, 0.5, 1 / 60);
      expect(Math.abs(m.lean)).toBeGreaterThan(0.01);
      m.fall(true);
      for (let i = 0; i < 60; i++) m.roll(0, 0, 1 / 60);
      expect(m.lean).toBeGreaterThan(1.2);
      m.fall(false);
      for (let i = 0; i < 60; i++) m.roll(0, 0, 1 / 60);
      expect(Math.abs(m.lean)).toBeLessThan(0.05);
      m.dispose();
    }
  });
});
