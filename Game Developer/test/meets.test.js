// Robin, 2026-11-21: "Do 1,3,4 and 13. I think car meetings are usually at big parkings like ica maxi etc. For 13 i
// want you to look up intersting things in norrköping." (1 a garage to walk through, 3 car meets, 4 deeper tuning,
// 13 more real places.)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { showScore, meetRivals, meetPlace, MEET_PRIZES, MEET_THANKS } from '../src/data/meets.js';
import { meetSpotsOf, meetSpot, meetCars, withMeet } from '../src/sim/meets.js';
import { rampsOf } from '../src/sim/ramps.js';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph } from '../src/sim/roads.js';
import { sightsOf, SIGHTS, SIGHT_FACTS } from '../src/sim/sights.js';
import { CAR_BY_ID, CAR, EXHAUSTS, KITS, NEONS, defaultLook, physicsOf, lookHandling } from '../src/data/cars.js';
import { CAR as BASE } from '../src/sim/car.js';
import { newGame, apply, readSave, partPrice, STATE_VERSION } from '../src/rules/game.js';
import { createCarModel } from '../src/view/car/build.js';

const town = JSON.parse(readFileSync(new URL('../public/towns/norrkoping.json', import.meta.url), 'utf8'));
const world = buildWorld(town);
const clear = (x, z) => !world.collide(x, z, 1.5).hit;
const evening = (s) => ({ ...s, clock: { hours: 19 } });

describe('the car meets', () => {
  const ramps = rampsOf(town, clear).ramps;
  const spots = meetSpotsOf(town, clear, ramps);

  it('are held on the car parks of the big shops, ICA Maxi first', () => {
    expect(spots.length).toBeGreaterThanOrEqual(4);
    expect(spots[0].name).toBe('Bilträff vid ICA Maxi');
    expect(new Set(spots.map((s) => s.shop)).size).toBe(spots.length);
    for (const s of spots) {
      expect(world.onRoad(s.sx, s.sz), s.name).toBe(true);
      expect(s.slots.length, s.name).toBeGreaterThanOrEqual(9);
      for (const p of s.slots) {
        expect(clear(p.x, p.z)).toBe(true);
        expect(Math.hypot(p.x - s.sx, p.z - s.sz)).toBeGreaterThan(4); // the ring between the rows stays clear
        for (const r of ramps) expect(Math.hypot(r.x - p.x, r.z - p.z)).toBeGreaterThan(10);
      }
    }
    expect(meetSpot(spots, 0)).toBe(spots[0]);
    expect(meetSpot(spots, 1)).toBe(spots[1]);
    expect(meetSpot(spots, spots.length)).toBe(spots[0]);
    expect(meetSpot([], 3)).toBeNull();
  });

  it('nine to twelve cars come, each in a place of its own, the same for everybody that day, and they are in the way', () => {
    const cars = meetCars(spots[0], town.id, 4);
    expect(cars.length).toBeGreaterThanOrEqual(9);
    expect(cars.length).toBeLessThanOrEqual(12);
    expect(new Set(cars.map((c) => `${c.x.toFixed(1)},${c.z.toFixed(1)}`)).size).toBe(cars.length);
    expect(meetCars(spots[0], town.id, 4)).toEqual(cars);
    expect(meetCars(spots[0], town.id, 5).map((c) => c.model)).not.toEqual(cars.map((c) => c.model));
    for (const c of cars) expect(CAR_BY_ID[c.model]).toBeTruthy();
    const w = withMeet(world, () => cars);
    expect(w.collide(cars[0].x, cars[0].z, 0.8).hit).toBe(true);
    expect(w.collide(spots[0].sx, spots[0].sz, 0.8).hit).toBe(false);
    expect(withMeet(world, () => []).collide(cars[0].x, cars[0].z, 0.8).hit).toBe(false);
  });

  it('a car is judged for what it is, what was done to it, and how clean and whole it is', () => {
    const car = (model, look = {}, more = {}) => ({ model, look: { ...defaultLook(CAR_BY_ID[model]), ...look }, dirt: 0, condition: 1, ...more });
    const plain = showScore(car('golf'));
    expect(showScore(car('p911'))).toBeGreaterThan(plain);
    expect(showScore(car('golf', { kit: 'wide', neon: NEONS[1], exhaust: 'race', spoiler: 'gt', lower: 2 }))).toBeGreaterThan(plain + 25);
    expect(showScore(car('golf', {}, { dirt: 1 }))).toBeLessThan(plain * 0.7);
    expect(showScore(car('golf', {}, { condition: 0.3 }))).toBeLessThan(plain * 0.8);
    // What a car came with counts for nothing: the rally car's own decal and spoiler are not his doing.
    expect(showScore(car('rally'))).toBeCloseTo(showScore({ ...car('rally'), look: { ...defaultLook(CAR_BY_ID.rally) } }), 5);
    const rivals = meetRivals('norrkoping', 2);
    expect(meetPlace(999, rivals)).toMatchObject({ place: 1, prize: MEET_PRIZES[0], of: rivals.length + 1 });
    expect(meetPlace(0, rivals)).toMatchObject({ place: rivals.length + 1, prize: MEET_THANKS });
  });

  it('he shows a car once an evening, between six and midnight; a tuned clean car beats a plain one', () => {
    let s = { ...newGame({ bike: false }), money: 0 };
    expect(apply(s, { t: 'meet' }).events[0].reason).toMatch(/18/); // eight in the morning
    s = evening(s);
    const plain = apply(s, { t: 'meet', town: 'norrkoping' });
    const j = plain.events.find((e) => e.t === 'meetJudged');
    expect(j.prize).toBeGreaterThanOrEqual(MEET_THANKS);
    expect(plain.state.money).toBe(j.prize);
    expect(plain.state.stats.meets).toBe(1);
    expect(apply(plain.state, { t: 'meet', town: 'norrkoping' }).events[0].reason).toMatch(/redan/);
    // The next evening he may again.
    expect(apply({ ...plain.state, clock: { hours: 24 + 19 } }, { t: 'meet', town: 'norrkoping' }).events.some((e) => e.t === 'meetJudged')).toBe(true);
    const tuned = { ...s, cars: [{ ...s.cars[0], model: 'huracan', look: { ...defaultLook(CAR_BY_ID.huracan), kit: 'wide', neon: NEONS[2], exhaust: 'race', spoiler: 'gt', lower: 3, tint: 3, finish: 'matte' } }] };
    const best = apply(tuned, { t: 'meet', town: 'norrkoping' }).events.find((e) => e.t === 'meetJudged');
    expect(best.place).toBe(1);
    expect(best.place).toBeLessThan(j.place);
    // On a bicycle: no.
    const onBike = { ...evening(newGame()), active: 'c0' };
    expect(apply(onBike, { t: 'meet' }).events[0].reason).toMatch(/bilar/);
  });

  it('a save from before the meets is read', () => {
    const old = { ...newGame(), v: 5 };
    delete old.meet;
    const s = readSave(JSON.stringify(old));
    expect(s.v).toBe(STATE_VERSION);
    expect(s.meet).toEqual({ day: -1 });
  });
});

describe('deeper tuning', () => {
  it('an exhaust, a body kit and a light under the car are sold; a wrong one is not', () => {
    expect(EXHAUSTS).toEqual(['stock', 'sport', 'race']);
    expect(KITS).toEqual(['none', 'street', 'wide']);
    expect(partPrice('exhaust', 'race')).toBeGreaterThan(partPrice('exhaust', 'sport'));
    expect(partPrice('kit', 'wide')).toBeGreaterThan(partPrice('kit', 'street'));
    expect(partPrice('exhaust', 'stock')).toBe(0);
    expect(partPrice('neon', NEONS[1])).toBeGreaterThan(0);
    expect(partPrice('neon', null)).toBe(0);
    expect(partPrice('neon', 12345)).toBeNull();
    expect(partPrice('kit', 'huge')).toBeNull();
    let s = { ...newGame({ bike: false }), money: 50000 };
    s = apply(s, { t: 'buyPart', kind: 'kit', value: 'wide' }).state;
    s = apply(s, { t: 'buyPart', kind: 'neon', value: NEONS[3] }).state;
    s = apply(s, { t: 'buyPart', kind: 'exhaust', value: 'sport' }).state;
    expect(s.cars[0].look).toMatchObject({ kit: 'wide', neon: NEONS[3], exhaust: 'sport' });
    expect(s.money).toBe(50000 - partPrice('kit', 'wide') - partPrice('neon', NEONS[3]) - partPrice('exhaust', 'sport'));
  });

  it('lowering changes the driving: more grip and a quicker wheel a step, worse off the road', () => {
    const m = CAR_BY_ID.golf;
    const plain = physicsOf(m, {}, BASE, defaultLook(m));
    const low = physicsOf(m, {}, BASE, { ...defaultLook(m), lower: 3 });
    expect(low.grip).toBeGreaterThan(plain.grip);
    expect(low.steerMax).toBeGreaterThan(plain.steerMax);
    expect(low.offRoadFactor).toBeLessThan(plain.offRoadFactor);
    expect(physicsOf(m, {}, BASE, { ...defaultLook(m), exhaust: 'race' }).accel).toBeGreaterThan(plain.accel);
    expect(physicsOf(m, {}, BASE, { ...defaultLook(m), kit: 'wide' }).grip).toBeGreaterThan(plain.grip);
    // With no look given, and for a look with nothing done, the car is as it was.
    expect(physicsOf(m, {}, BASE)).toEqual(plain);
    expect(lookHandling({})).toEqual({ grip: 1, steer: 1, accel: 1, offRoad: 1 });
    expect(CAR).toBeUndefined(); // (the simulation's defaults live in sim/car.js, not in the catalog)
  });

  it('a car with every part on can be built, and one from an old save with none of the new ones too', () => {
    const m = CAR_BY_ID.golf;
    const full = createCarModel(m, { ...defaultLook(m), kit: 'wide', exhaust: 'race', neon: NEONS[1], spoiler: 'gt', lower: 3 });
    const old = { ...defaultLook(m) };
    delete old.kit;
    delete old.exhaust;
    delete old.neon;
    const plain = createCarModel(m, old);
    let a = 0;
    let b = 0;
    full.group.traverse((o) => (a += o.isMesh ? 1 : 0));
    plain.group.traverse((o) => (b += o.isMesh ? 1 : 0));
    expect(a).toBeGreaterThan(b + 10);
    full.dispose();
    plain.dispose();
  });
});

describe('more of Norrköping', () => {
  const graph = buildRoadGraph(town.roads);
  const sights = sightsOf(town, graph, (x, z) => !world.collide(x, z, 2).hit);

  it('has twenty-eight places or more to find, the first fourteen as they were', () => {
    expect(sights.length).toBeGreaterThanOrEqual(28);
    expect(SIGHTS.norrkoping.slice(0, 14)).toEqual(['Rådhuset', 'Louis De Geer Konsert', 'Arbetets Museum', 'Visualiseringscenter C', 'Norrköpings stadsmuseum', 'Stora teatern', 'Sankt Olai kyrka', 'Hedvigs kyrka', 'Matteus kyrka', 'Idrottsparken', 'Stadium Arena', 'Lindö kapell', 'Östra Eneby kyrka', 'Cnema']);
    expect(new Set(sights.map((s) => s.id)).size).toBe(sights.length);
    for (const n of ['Hällristningsmuséet', 'Raceland Gokart', 'IKEA', 'Himmelstalundshallen']) expect(sights.some((s) => s.name === n), n).toBe(true);
  });

  it('a fact belongs to a place the game has, and is a short line', () => {
    for (const [name, fact] of Object.entries(SIGHT_FACTS)) {
      // (Any town's: Miami and Key West have sights of their own since 2026-11-30.)
      expect(Object.values(SIGHTS).flat(), name).toContain(name);
      expect(fact.length, name).toBeGreaterThan(10);
      expect(fact.length, name).toBeLessThan(110);
    }
    expect(SIGHT_FACTS['Arbetets Museum']).toMatch(/Strykjärnet/);
    for (const x of sights) expect(x.fact, x.name).toBe(SIGHT_FACTS[x.name] || null);
    expect(sights.filter((s) => s.fact).length).toBeGreaterThanOrEqual(12);
  });
});
