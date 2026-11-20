// Group 8 of Robin's second list (2026-11-20): "Three race types: against the clock, against one car, against
// five"; the other cars drive the course's line, each in a set share of its par time.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildRoadGraph } from '../src/sim/roads.js';
import { raceCourses, raceStart } from '../src/sim/jobs.js';
import { createRivals, courseLine, withRivals, PACE } from '../src/sim/rivals.js';
import { stepCar, newCar, CAR } from '../src/sim/car.js';

const town = JSON.parse(readFileSync(new URL('../public/towns/norrkoping.json', import.meta.url), 'utf8'));
const graph = buildRoadGraph(town.roads);
const races = raceCourses(town, graph);
const away = { x: 99999, z: 99999, speed: 0 };

/** Runs the rivals alone to the end; returns each one's time and the worst jump and turn of a step. */
function solo(race, mode, level = 6) {
  const rivals = createRivals(race, { mode, seed: 4, level });
  const last = rivals.cars.map((c) => ({ x: c.x, z: c.z, h: c.heading }));
  let move = 0;
  let turn = 0;
  for (let i = 0; i < 60 * 600 && rivals.cars.some((c) => !c.done); i++) {
    rivals.step(1 / 60, null);
    rivals.cars.forEach((c, k) => {
      move = Math.max(move, Math.hypot(c.x - last[k].x, c.z - last[k].z));
      let dh = c.heading - last[k].h;
      while (dh > Math.PI) dh -= 2 * Math.PI;
      while (dh < -Math.PI) dh += 2 * Math.PI;
      turn = Math.max(turn, Math.abs(dh));
      last[k] = { x: c.x, z: c.z, h: c.heading };
    });
  }
  return { rivals, move, turn };
}

describe('a race against others', () => {
  it('has three courses in the town, each a line the rivals can follow', () => {
    expect(races.length).toBe(3);
    for (const r of races) {
      const line = courseLine(r);
      expect(Math.abs(line.L - r.length)).toBeLessThan(5);
      expect(line.time).toBeGreaterThan(r.par * 0.4);
      expect(line.time).toBeLessThan(r.par * 2.5);
    }
  });

  it('a duel has one car that drives the course in about the par time; a pack five, from slower to faster', () => {
    for (const race of races) {
      const duel = solo(race, 'duel').rivals;
      expect(duel.cars).toHaveLength(1);
      expect(duel.cars[0].time / race.par).toBeGreaterThan(0.9);
      expect(duel.cars[0].time / race.par).toBeLessThan(1.08);
      const pack = solo(race, 'pack').rivals;
      expect(pack.cars).toHaveLength(5);
      const times = pack.cars.map((c) => c.time / race.par);
      // Each within a tenth of its share (they give way to each other on the first metres), the last the fastest.
      times.forEach((t, i) => expect(Math.abs(t - PACE.pack[i]), `rival ${i}: ${t.toFixed(2)}`).toBeLessThan(0.1));
      expect(times[4]).toBeLessThan(times[0]);
      expect(times[4]).toBeLessThan(1);
      expect(times[0]).toBeGreaterThan(1);
    }
  });

  it('is gentler for a new driver', () => {
    const hard = solo(races[0], 'duel', 8).rivals.cars[0].time;
    const easy = solo(races[0], 'duel', 2).rivals.cars[0].time;
    expect(easy).toBeGreaterThan(hard * 1.05);
  });

  it('the cars drive smoothly: no jump, no snap round, and none through another', () => {
    const race = races[1];
    const { move, turn } = solo(race, 'pack');
    expect(move).toBeLessThan(0.9); // 34 m/s is 57 cm a step, a lane change a little more
    expect(turn).toBeLessThan(0.2);
    const rivals = createRivals(race, { mode: 'pack', seed: 9 });
    let nearest = Infinity;
    for (let i = 0; i < 60 * 40; i++) {
      rivals.step(1 / 60, null);
      for (const a of rivals.cars) for (const b of rivals.cars) if (a !== b && !a.done && !b.done) nearest = Math.min(nearest, Math.hypot(a.x - b.x, a.z - b.z));
    }
    expect(nearest).toBeGreaterThan(1.7);
  });

  it('they start on the grid ahead of him, and his place is counted', () => {
    const race = races[0];
    const rivals = createRivals(race, { mode: 'pack', seed: 2 });
    const start = raceStart(race);
    for (const c of rivals.cars) {
      const d = Math.hypot(c.x - start.x, c.z - start.z);
      expect(d).toBeGreaterThan(4);
      expect(d).toBeLessThan(40);
    }
    const me = { x: start.x, z: start.z, speed: 0 };
    rivals.step(1 / 60, me);
    expect(rivals.place()).toBe(6);
    // Put far along the course he is first; over the line his place stands while the others come in.
    const p = rivals.line.at(Math.min(rivals.line.L - 5, 400));
    for (let i = 0; i < 12; i++) rivals.step(1 / 60, { x: rivals.line.at(40 * i)[0], z: rivals.line.at(40 * i)[1], speed: 20 });
    rivals.step(1 / 60, { x: p[0], z: p[1], speed: 20 });
    expect(rivals.place()).toBe(1);
    expect(rivals.finish()).toBe(1);
    for (let i = 0; i < 60 * 300; i++) rivals.step(1 / 60, away);
    expect(rivals.place()).toBe(1);
    expect(rivals.cars.every((c) => c.done)).toBe(true);
  });

  it('a rival goes round a player standing in its lane, and is shoved when run into', () => {
    // A wide straight street of 600 m, so there is room to pass.
    const race = { route: { points: [0, 0, 0, -600], roads: [{ w: 10 }, { w: 10 }] }, length: 600, par: 48 };
    const rivals = createRivals(race, { mode: 'duel', seed: 3 });
    const c = rivals.cars[0];
    // The player stands 60 m on, in the rival's lane.
    const s = c.s + 60;
    const q = rivals.line.at(s);
    const d = rivals.line.dir(s);
    const me = { x: q[0] - d[1] * c.side, z: q[1] + d[0] * c.side, speed: 0 };
    let nearest = Infinity;
    for (let i = 0; i < 60 * 25; i++) {
      rivals.step(1 / 60, me);
      nearest = Math.min(nearest, Math.hypot(c.x - me.x, c.z - me.z));
    }
    expect(c.s).toBeGreaterThan(s + 20); // it got past
    expect(nearest).toBeGreaterThan(1.95); // without driving through him
    // In a narrow street there is no room: it waits behind him.
    const lane = { route: { points: [0, 0, 0, -600], roads: [{ w: 5.5 }, { w: 5.5 }] }, length: 600, par: 48 };
    const r3 = createRivals(lane, { mode: 'duel', seed: 3 });
    const w = r3.cars[0];
    const here = { x: 0, z: -(w.s + 40), speed: 0 };
    let near3 = Infinity;
    for (let i = 0; i < 60 * 25; i++) {
      r3.step(1 / 60, here);
      near3 = Math.min(near3, Math.hypot(w.x - here.x, w.z - here.z));
    }
    expect(w.s).toBeLessThan(40 + 6);
    expect(near3).toBeGreaterThan(3.5);
    // Run into from behind at speed: the player keeps going, slower; the rival is knocked on.
    const r2 = createRivals(race, { mode: 'duel', seed: 3 });
    const o = r2.cars[0];
    const world = withRivals({ collide: (x, z) => ({ x, z, hit: false, nx: 0, nz: 0 }), onRoad: () => true }, r2);
    let car = { ...newCar({ x: o.x - o.dx * 7, z: o.z - o.dz * 7, heading: o.heading }), speed: 15 };
    let least = 15;
    for (let i = 0; i < 30; i++) {
      car = stepCar(car, { steer: 0, cruise: 15 }, 1 / 60, world, { ...CAR, mass: 1 });
      least = Math.min(least, car.speed);
    }
    expect(least).toBeLessThan(13);
    expect(least).toBeGreaterThan(2);
    expect(o.v).toBeGreaterThan(4);
  });
});
