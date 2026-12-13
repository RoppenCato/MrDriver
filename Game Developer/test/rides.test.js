// Group 10 of Robin's second list (2026-11-20): "Other vehicles that should be in the game: bikes, skateboards,
// scooters, electric kickbikes. Start with 3 different models of each. Each with their own type of handling and
// crash physics. You should start with a car and a simple bike."
import { describe, expect, it } from 'vitest';
import { CARS, RIDES, MORE_RIDES, ALL_RIDES, CAR_BY_ID, physicsOf, engineOf, defaultLook } from '../src/data/cars.js';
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

  it('a new player has the Passat and a simple bicycle; the bicycle needs no garage place', () => {
    let s = newGame();
    expect(s.cars.map((c) => c.model)).toEqual(['passat', 'cykel']);
    expect(activeCar(s).model).toBe('passat');
    expect(carCount(s)).toBe(1);
    expect(garageSlots(s)).toBe(2);
    s = { ...s, money: 100000 };
    s = apply(s, { t: 'buyCar', model: 'v240' }).state;
    expect(carCount(s)).toBe(2);
    // The garage is full of cars; a skateboard and a moped still come home with him.
    expect(apply(s, { t: 'buyCar', model: 'saab900' }).events[0].t).toBe('refused');
    s = apply(s, { t: 'buyCar', model: 'board' }).state;
    s = apply({ ...s, level: 5 }, { t: 'buyCar', model: 'vespa' }).state;
    expect(s.cars.map((c) => c.model)).toEqual(['passat', 'cykel', 'v240', 'board', 'vespa']);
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
    expect(s.cars.map((c) => c.model)).toEqual(['passat', 'cykel']);
    expect(s.active).toBe('c1');
    expect(new Set(s.cars.map((c) => c.uid)).size).toBe(2);
    // And one who has a small vehicle already gets no second.
    const has = { ...newGame(), v: 3 };
    expect(readSave(JSON.stringify(has)).cars).toHaveLength(2);
  });

  // Robin, 2026-12-13: "give my character that car, and also make it the starting car for new players".
  it('a game begun in the Up gets the white Passat beside it, and sits in it; nothing is lost', () => {
    const fresh = newGame();
    const up = { ...fresh.cars[0], model: 'up', look: { ...defaultLook(CAR_BY_ID.up), plate: 'ROBIN 1', paint: 0x123456 }, perf: { engine: 2, tyres: 0, brakes: 0, weight: 0 } };
    const old = { ...fresh, v: 7, cars: [up, fresh.cars[1]], money: 4321 };
    const s = readSave(JSON.stringify(old));
    expect(s.v).toBe(STATE_VERSION);
    expect(s.cars.map((c) => c.model)).toEqual(['up', 'cykel', 'passat']);
    expect(s.cars[0]).toEqual(up);
    expect(s.money).toBe(4321);
    expect(activeCar(s).model).toBe('passat');
    expect(activeCar(s).look).toMatchObject({ paint: 0xf4f5f2, plate: 'ROBIN 1' });
    expect(new Set(s.cars.map((c) => c.uid)).size).toBe(3);
    // Read again, it gets no second one; and it can be driven, sold for little, never bought.
    expect(readSave(JSON.stringify(s)).cars).toHaveLength(3);
    expect(apply({ ...s, money: 999999 }, { t: 'buyCar', model: 'up' }).state.cars.length).toBeGreaterThanOrEqual(3);
    expect(CAR_BY_ID.passat.price).toBe(0);
  });

  it('every one can be built, with wheels that turn and a rider that falls', () => {
    for (const r of RIDES) {
      const m = createRideModel(r, { paint: r.paint });
      // (A board's own parts are a group of their own, so it can turn under his feet.)
      let parts = 0;
      m.group.traverse((o) => (parts += o.isMesh ? 1 : 0));
      expect(parts, r.id).toBeGreaterThan(20);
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

// Robin, 2026-11-21: "Skateboard looks and feels bad. Have a look at the graphics and feeling of it."
describe('a board is pushed with a foot and glides', () => {
  const world = { onRoad: () => true, collide: (x, z) => ({ x, z, hit: false, nx: 0, nz: 0 }) };
  const drive = (id, input, seconds, car = newCar()) => {
    const trace = [];
    for (let i = 0; i < seconds * 60; i++) {
      car = stepCar(car, input, 1 / 60, world, P(id));
      trace.push(car);
    }
    return trace;
  };

  it('the speed comes in kicks: it grows in the first part of each and glides in the rest', () => {
    const t = drive('board', { steer: 0, gas: 1 }, 2);
    let up = 0;
    let flat = 0;
    for (let i = 1; i < t.length; i++) {
      const gain = t[i].speed - t[i - 1].speed;
      expect(t[i].push).toBeGreaterThan(0);
      if (t[i].push < 0.45) {
        expect(gain).toBeGreaterThan(0);
        up++;
      } else {
        expect(gain).toBeLessThanOrEqual(0);
        flat++;
      }
    }
    expect(up).toBeGreaterThan(30);
    expect(flat).toBeGreaterThan(30);
    // As quick off the line, all in all, as its pull says (within a fifth).
    const steady = drive('elboard', { steer: 0, gas: 1 }, 2);
    expect(t[t.length - 1].speed).toBeGreaterThan(3.5);
    expect(steady.every((c) => c.push === 0)).toBe(true);
  });

  it('a board, a kick-scooter and a bicycle roll on when left alone; a car does not roll as far', () => {
    const glide = (id) => {
      const from = { ...newCar(), speed: 5 };
      const t = drive(id, { steer: 0 }, 6, from);
      return t[t.length - 1].speed;
    };
    expect(glide('board')).toBeGreaterThan(1.5);
    expect(glide('spark')).toBeGreaterThan(1.5);
    expect(glide('cykel')).toBeGreaterThan(1.5);
    expect(glide('up')).toBeLessThan(glide('board'));
    expect(P('up').push).toBeUndefined();
    expect(P('moped').push).toBeUndefined();
  });

  it('holding a set speed he kicks now and then; stopped, he does not', () => {
    const t = drive('board', { steer: 0, cruise: 4 }, 12);
    const held = t.slice(-360);
    expect(held.every((c) => Math.abs(c.speed - 4) < 0.4)).toBe(true);
    expect(held.some((c) => c.push > 0)).toBe(true);
    expect(held.some((c) => c.push < 0)).toBe(true);
    const still = drive('board', { steer: 0, stop: true }, 1, t[t.length - 1]);
    expect(still[still.length - 1].push).toBe(0);
  });

  it('the three boards are three sizes, and a board comes into its turn more slowly than a wheel is turned', () => {
    const L = ['board', 'longboard', 'elboard'].map((id) => CAR_BY_ID[id].shape.L);
    expect(new Set(L).size).toBe(3);
    expect(CAR_BY_ID.longboard.shape.L).toBeGreaterThan(CAR_BY_ID.board.shape.L);
    expect(P('board').steerRate).toBeLessThan(P('cykel').steerRate);
    expect(P('board').hops).toBe(true);
  });

  it('the rider stands on his board with a pose for every moment, and kicks', () => {
    for (const id of ['board', 'longboard', 'elboard', 'spark', 'cykel', 'moped']) {
      const m = createRideModel(CAR_BY_ID[id]);
      expect(m.doll.group.parent).toBe(m.group.children[0]);
      for (const ex of [{}, { push: 0.2 }, { push: 0.8 }, { flying: true }]) m.roll(4, 0.5, 1 / 60, ex);
      m.group.updateMatrixWorld(true);
      let bad = 0;
      m.group.traverse((o) => {
        if (o.matrixWorld.elements.some((v) => !Number.isFinite(v))) bad++;
      });
      expect(bad).toBe(0);
      m.dispose();
    }
  });
});

// Robin, 2026-11-21: "Add some fun ones that you drive on road"; "You should also be able to jump when tapping with
// left thumb on screen when riding skateboard/bike/etc that makes sense, and do a trick if tapping again while in air".
describe('more small ones, the jump and the trick', () => {
  it('a go-kart and a motorcycle are sold; a mower and a golf cart wait to be found', () => {
    expect(MORE_RIDES.map((r) => r.id).sort()).toEqual(['bmx', 'gokart', 'golfbil', 'kundvagn', 'mc', 'mower', 'proboard', 'traktor']);
    // (Twenty, and Miami's seven and the nine boats since 2026-11-30: test/miami.test.js.)
    expect(ALL_RIDES).toHaveLength(36);
    expect(MORE_RIDES.filter((r) => !r.unlock).map((r) => r.id).sort()).toEqual(['gokart', 'mc']);
    // A shopping trolley is pushed with a foot; a BMX and a pro board jump higher than the others.
    expect(P('kundvagn').push).toBeGreaterThan(0);
    expect(CAR_BY_ID.bmx.hop).toBeGreaterThan(4.3);
    expect(CAR_BY_ID.proboard.hop).toBeGreaterThan(4.3);
    // On four wheels nobody falls off; on two he does.
    expect(P('gokart').light).toBe(false);
    expect(P('mower').light).toBe(false);
    expect(P('mc').light).toBe(true);
    for (const r of MORE_RIDES) {
      const m = createRideModel(r);
      m.roll(5, 0.5, 1 / 60);
      expect(Math.abs(m.lean) > 0.01, r.id).toBe(!r.solid);
      m.group.updateMatrixWorld(true);
      m.group.traverse((o) => expect(o.matrixWorld.elements.every((v) => Number.isFinite(v)), r.id).toBe(true));
      m.dispose();
    }
  });

  it('a board, a bicycle and a kick-scooter jump; what has an engine and a seat does not', () => {
    for (const id of ['board', 'longboard', 'elboard', 'cykel', 'mtb', 'spark', 'elspark']) expect(P(id).hops, id).toBe(true);
    for (const id of ['moped', 'vespa', 'mc', 'gokart', 'mower', 'golfbil', 'kundvagn', 'traktor', 'up']) expect(P(id).hops, id).toBeUndefined();
  });

  it('a trick takes its time: done, it has a name; cut short early it is a fall, late it counts', () => {
    const m = createRideModel(CAR_BY_ID.board);
    expect(m.trick()).toBe('Kickflip');
    expect(m.trick()).toBeNull(); // one at a time
    for (let i = 0; i < 30; i++) m.roll(5, 0, 1 / 60, { flying: true });
    expect(m.tricking).toBe(false);
    expect(m.landed).toBe('Kickflip');
    // The next is another one; the wheels touch a tenth of a second in: not done.
    m.landed = null;
    expect(m.trick()).toBe('Shove-it');
    for (let i = 0; i < 6; i++) m.roll(5, 0, 1 / 60, { flying: true });
    expect(m.cancelTrick()).toBe(false);
    expect(m.landed).toBeNull();
    // Nearly round when they touch: it counts.
    m.trick();
    for (let i = 0; i < 16; i++) m.roll(5, 0, 1 / 60, { flying: true });
    expect(m.cancelTrick()).toBe(true);
    expect(m.landed).toBe('Heelflip');
    // A bicycle goes once round.
    expect(createRideModel(CAR_BY_ID.cykel).trick()).toBe('360');
  });
});
