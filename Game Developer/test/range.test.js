// Robin, 2026-11-21: "I want you to make a driving range you can go to through the menu, to test your vehicles.
// Also make options with some ramps and stuff to jump or skate."
import { describe, expect, it } from 'vitest';
import { RANGE_ID, RANGE_LAYOUTS, rangeTown, rangeRamps } from '../src/sim/range.js';
import { rampHeight } from '../src/sim/ramps.js';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph } from '../src/sim/roads.js';
import { newCar, stepCar, CAR } from '../src/sim/car.js';
import { CAR_BY_ID, physicsOf } from '../src/data/cars.js';

describe('the test ground', () => {
  const town = rangeTown();
  const world = buildWorld(town);

  it('is a place of its own: paved, flat, empty, with a track and a straight', () => {
    expect(town.id).toBe(RANGE_ID);
    expect(town.range).toBe(true);
    expect(town.buildings).toHaveLength(0);
    expect(buildRoadGraph(town.roads).edges.length).toBeGreaterThan(2);
    const s = town.spawn;
    expect(world.onRoad(s.x, s.z)).toBe(true);
    // Paved everywhere a ramp may stand, and nothing to hit there.
    for (const [x, z] of [[40, 100], [-200, -200], [300, 50], [0, 0]]) {
      expect(world.onRoad(x, z)).toBe(true);
      expect(world.collide(x, z, 2).hit).toBe(false);
      expect(world.heightAt(x, z)).toBeCloseTo(0, 5);
    }
    expect(world.onRoad(480, 480)).toBe(false); // the grass round it
  });

  it('any vehicle drives off from the start and reaches its speed on the open ground', () => {
    for (const id of ['up', 'board', 'jesko', 'gokart']) {
      const P = physicsOf(CAR_BY_ID[id], {}, CAR);
      let car = newCar(town.spawn);
      for (let i = 0; i < 60 * 6; i++) car = stepCar(car, { steer: 0, gas: 1 }, 1 / 60, world, P);
      expect(car.speed, id).toBeGreaterThan(P.maxSpeed * 0.5);
      expect(car.z, id).toBeLessThan(town.spawn.z - 10); // north, the way he faces
      expect(car.crash, id).toBe(0);
    }
  });

  it('has three layouts: the open ground, ramps to jump, a skate layout', () => {
    expect(Object.keys(RANGE_LAYOUTS)).toEqual(['open', 'ramps', 'skate']);
    expect(rangeRamps('open').ramps).toHaveLength(0);
    const jump = rangeRamps('ramps');
    const skate = rangeRamps('skate');
    expect(jump.ramps.length).toBeGreaterThan(8);
    expect(Math.max(...jump.ramps.map((r) => r.h))).toBeGreaterThanOrEqual(3);
    expect(skate.ramps.filter((r) => r.profile === 'quarter').length).toBeGreaterThanOrEqual(4);
    expect(skate.ramps.some((r) => r.profile === 'box')).toBe(true);
    expect(skate.rails.length).toBeGreaterThanOrEqual(3);
    expect(Math.max(...skate.ramps.map((r) => r.h))).toBeLessThan(2); // a board's sizes
    for (const l of [jump, skate]) {
      for (const r of l.ramps) {
        // On the paving, and not on the start line.
        expect(world.onRoad(r.x + r.fx * r.len, r.z + r.fz * r.len)).toBe(true);
        expect(Math.hypot(r.x - town.spawn.x, r.z - town.spawn.z)).toBeGreaterThan(15);
      }
      expect(rampHeight(l.ramps, town.spawn.x, town.spawn.z)).toBe(0);
    }
  });

  it('the first ramp of each layout is straight ahead of the start', () => {
    for (const l of ['ramps', 'skate']) {
      const { ramps } = rangeRamps(l);
      let found = 0;
      for (let d = 10; d < 80; d += 0.5) if (rampHeight(ramps, town.spawn.x, town.spawn.z - d) > 0.2) found++;
      expect(found, l).toBeGreaterThan(2);
    }
  });
});
