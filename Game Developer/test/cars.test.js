import { describe, expect, it } from 'vitest';
import { CARS, CAR_BY_ID, physicsOf, defaultLook, RIMS, SPOILERS } from '../src/data/cars.js';
import { CAR, newCar, stepCar } from '../src/sim/car.js';
import { shellGeometries } from '../src/view/car/build.js';
import { lowCarGeometry } from '../src/view/car/low.js';
import { parkedModel, PARKED_MODELS } from '../src/sim/parked.js';

// Step 4 of the plan: the line-up, how each car drives, and that every car can be built.
describe('the line-up', () => {
  it('has its cars with their own ids, and the white Passat is the free one at level 1', () => {
    // (Twenty-five, and Miami's nine since 2026-11-30: test/miami.test.js.)
    // (And the Passat since 2026-12-13: the starting car, given and never sold; the Up has a price now.)
    expect(CARS).toHaveLength(35);
    expect(new Set(CARS.map((c) => c.id)).size).toBe(35);
    expect(CAR_BY_ID.passat).toMatchObject({ price: 0, level: 1, paint: 0xf4f5f2, cls: 'estate' });
    expect(CARS.filter((c) => c.price === 0).map((c) => c.id)).toEqual(['passat']);
    expect(CAR_BY_ID.up.price).toBeGreaterThan(0);
  });

  // Robin, 2026-11-21: "Add three teslas, a monstertruck".
  it('has three Teslas, electric, and a monster truck that is high, heavy and at home on the grass', () => {
    const teslas = CARS.filter((c) => c.name.startsWith('Tesla'));
    expect(teslas).toHaveLength(3);
    for (const t of teslas) expect(t.cls).toBe('electric');
    const m = CAR_BY_ID.monster;
    expect(m.shape.wr).toBeGreaterThan(CAR_BY_ID.xc90.shape.wr * 2);
    expect(m.shape.sill).toBeGreaterThan(1);
    const P = (id) => physicsOf(CAR_BY_ID[id], {}, CAR);
    expect(P('monster').mass).toBeGreaterThan(P('transporter').mass);
    expect(P('monster').offRoadFactor).toBeGreaterThan(0.9);
    expect(P('cybertruck').offRoadFactor).toBeGreaterThan(P('model3').offRoadFactor);
    expect(P('up').offRoadFactor).toBe(CAR.offRoadFactor);
  });

  it('has shapes that hold together', () => {
    for (const c of CARS) {
      const s = c.shape;
      expect(s.rg, c.id).toBeLessThan(s.rr);
      expect(s.rr, c.id).toBeLessThan(s.rf);
      expect(s.rf, c.id).toBeLessThan(s.wb0);
      expect(s.wb0, c.id).toBeLessThan(1);
      expect(s.sill, c.id).toBeLessThan(s.belt);
      expect(s.belt, c.id).toBeLessThan(s.H);
      expect(s.wb, c.id).toBeLessThan(s.L);
      expect(s.wr * 2, c.id).toBeLessThan(s.belt);
    }
  });

  it('drives each car differently: the sports cars faster, the van slower', () => {
    const top = (id) => {
      const P = physicsOf(CAR_BY_ID[id], {}, CAR);
      let car = newCar();
      for (let i = 0; i < 60 * 40; i++) car = stepCar(car, { gas: 1 }, 1 / 60, null, P);
      return car.speed * 3.6;
    };
    const t = Object.fromEntries(['up', 'transporter', 'golf', 'p911', 'jesko'].map((id) => [id, top(id)]));
    console.log(`  top speeds after 40 s of gas: ${Object.entries(t).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')} km/h`);
    expect(t.up).toBeCloseTo(115, -1);
    expect(t.transporter).toBeLessThan(t.golf);
    expect(t.golf).toBeLessThan(t.p911);
    expect(t.p911).toBeLessThan(t.jesko);
  });

  it('makes a car better with upgrades, step by step', () => {
    const base = physicsOf(CAR_BY_ID.up, {}, CAR);
    const tuned = physicsOf(CAR_BY_ID.up, { engine: 3, tyres: 2, brakes: 1 }, CAR);
    expect(tuned.maxSpeed).toBeGreaterThan(base.maxSpeed);
    expect(tuned.accel).toBeGreaterThan(base.accel);
    expect(tuned.grip).toBeGreaterThan(base.grip);
    expect(tuned.brake).toBeGreaterThan(base.brake);
  });

  it('has a look for every car, with parts the shop sells', () => {
    for (const c of CARS) {
      const l = defaultLook(c);
      expect(RIMS).toContain(l.rim);
      expect(SPOILERS).toContain(l.spoiler);
      expect(l.plate).toMatch(/^[A-Z]{3} \d{3}$/);
    }
  });
});

describe('the car builder', () => {
  it('builds every car, the shell whole and finite', () => {
    for (const c of CARS) {
      const { bodyGeom, glassGeom } = shellGeometries(c.shape);
      for (const g of [bodyGeom, glassGeom]) {
        const p = g.attributes.position.array;
        expect(p.length, c.id).toBeGreaterThan(300);
        for (let i = 0; i < p.length; i++) expect(Number.isFinite(p[i]), `${c.id} position ${i}`).toBe(true);
        expect(g.groups.length, c.id).toBeGreaterThan(1); // paint and glass at least
      }
      // The car stands on its wheels: nothing far below the ground, the roof at its height.
      bodyGeom.computeBoundingBox();
      glassGeom.computeBoundingBox();
      expect(bodyGeom.boundingBox.min.y, c.id).toBeGreaterThan(0.1);
      expect(glassGeom.boundingBox.max.y, c.id).toBeCloseTo(c.shape.H, 1);
      expect(bodyGeom.boundingBox.max.z - bodyGeom.boundingBox.min.z, c.id).toBeCloseTo(c.shape.L, 1);
    }
  });

  it('builds the light models for the many cars, under 400 triangles each', () => {
    const counts = CARS.map((c) => [c.id, lowCarGeometry(c).attributes.position.count / 3]);
    console.log(`  low models: ${counts.map(([k, n]) => `${k} ${n}`).join(', ')} triangles`);
    for (const [id, n] of counts) {
      expect(n, id).toBeGreaterThan(100);
      expect(n, id).toBeLessThan(400);
    }
  });

  it('parks the everyday cars far more often than the rare ones', () => {
    const tally = {};
    for (let i = 0; i < 2000; i++) {
      const m = parkedModel(`k${i}`);
      tally[m] = (tally[m] || 0) + 1;
    }
    for (const [id] of PARKED_MODELS) expect(tally[id], id).toBeGreaterThan(0);
    expect(tally.up).toBeGreaterThan(tally.transporter);
  });
});
