// Group 9 of Robin's second list (2026-11-20): sights to find, the made-up villa in Lindö with a green
// Lamborghini (no name on it), the tram on its rails.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph } from '../src/sim/roads.js';
import { sightsOf, villaOf, SIGHTS } from '../src/sim/sights.js';
import { tramLine, createTrams, withTrams, TRAM } from '../src/sim/tram.js';
import { newGame, apply, readSave, SIGHT_REWARD, STATE_VERSION } from '../src/rules/game.js';
import { CAR_BY_ID } from '../src/data/cars.js';

const town = JSON.parse(readFileSync(new URL('../public/towns/norrkoping.json', import.meta.url), 'utf8'));
const world = buildWorld(town);
const graph = buildRoadGraph(town.roads);
const free = (x, z) => !world.collide(x, z, 2).hit;

describe('the sights', () => {
  const sights = sightsOf(town, graph, free);

  it('are a dozen real, public places of the town, each with a ring on a road', () => {
    expect(sights.length).toBeGreaterThanOrEqual(11);
    expect(sights.map((s) => s.name)).toContain('Rådhuset');
    expect(sights.map((s) => s.name)).toContain('Stora teatern');
    for (const s of sights) {
      expect(SIGHTS.norrkoping).toContain(s.name);
      expect(world.onRoad(s.sx, s.sz), s.name).toBe(true);
      expect(Math.hypot(s.sx - s.x, s.sz - s.z), s.name).toBeLessThan(160);
    }
    expect(sightsOf(town, graph, free)).toEqual(sights);
    expect(sightsOf({ ...town, id: 'elsewhere' }, graph, free)).toEqual([]);
  });

  it('a sight is found once, with a reward; all of them, a bigger one', () => {
    let s = newGame();
    const total = sights.length;
    let r = apply(s, { t: 'sight', id: sights[0].id, total });
    expect(r.state.money).toBe(s.money + SIGHT_REWARD.money);
    expect(r.events.find((e) => e.t === 'sightFound')).toMatchObject({ found: 1, total });
    expect(apply(r.state, { t: 'sight', id: sights[0].id, total }).events[0].t).toBe('refused');
    s = r.state;
    for (const x of sights.slice(1)) {
      r = apply(s, { t: 'sight', id: x.id, total });
      s = r.state;
    }
    expect(r.events.some((e) => e.t === 'sightsAll')).toBe(true);
    // (Twenty-eight of them is an achievement too: 15 000 kr.)
    expect(s.money).toBe(newGame().money + total * SIGHT_REWARD.money + SIGHT_REWARD.all + (total >= 28 ? 15000 : 0));
  });

  it('a save from before the sights reads', () => {
    const old = { ...newGame(), v: 2 };
    delete old.sights;
    const s = readSave(JSON.stringify(old));
    expect(s.v).toBe(STATE_VERSION);
    expect(s.sights).toEqual([]);
  });
});

describe('the made-up villa', () => {
  const villa = villaOf(town, graph, free);

  it('stands in Lindö in a big house with no name, marked as made up, with a green Lamborghini on its drive', () => {
    expect(villa).toBeTruthy();
    expect(villa.name).toBe('Villan i Lindö'); // a place's name, nobody's
    expect(villa.madeUp).toBe(true);
    expect(villa.x).toBeGreaterThan(2800);
    const b = town.buildings[villa.b];
    expect(b.n).toBeFalsy();
    expect(world.onRoad(villa.sx, villa.sz)).toBe(true);
    const car = CAR_BY_ID[villa.car];
    expect(car.name).toMatch(/Lamborghini/);
    expect((car.paint >> 8) & 255).toBeGreaterThan((car.paint >> 16) & 255); // green
    // The car is off the street, and not in the house.
    expect(Math.hypot(villa.carAt.x - villa.sx, villa.carAt.z - villa.sz)).toBeGreaterThan(3);
    expect(world.solidAt(villa.carAt.x, villa.carAt.z)).toBe(null);
    expect(villaOf({ ...town, id: 'elsewhere' }, graph, free)).toBe(null);
  });
});

describe('the tram', () => {
  const line = tramLine(town);

  it('has a way of some kilometres along the rails, with no jump in it and no turn on the spot', () => {
    expect(line.L).toBeGreaterThan(3000);
    let worst = 0;
    let sharp = 0;
    const p = line.pts;
    for (let i = 2; i < p.length; i += 2) worst = Math.max(worst, Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
    for (let i = 4; i < p.length; i += 2) {
      const ax = p[i - 2] - p[i - 4];
      const az = p[i - 1] - p[i - 3];
      const bx = p[i] - p[i - 2];
      const bz = p[i + 1] - p[i - 1];
      const la = Math.hypot(ax, az);
      const lb = Math.hypot(bx, bz);
      if (la > 2 && lb > 2) sharp = Math.max(sharp, Math.acos(Math.max(-1, Math.min(1, (ax * bx + az * bz) / (la * lb)))));
    }
    expect(worst).toBeLessThan(250); // a straight stretch may be one long piece
    expect(sharp).toBeLessThan(1.4);
    expect(tramLine({ rails: [] })).toBe(null);
  });

  it('three trams run it smoothly, stop now and then, and turn back at the ends', () => {
    const trams = createTrams(town, { seed: 1, count: 3 });
    expect(trams.trams).toHaveLength(3);
    const last = trams.trams.map((t) => ({ x: t.x, z: t.z }));
    let move = 0;
    let stops = 0;
    let turns = 0;
    const dirs = trams.trams.map((t) => t.dir);
    for (let i = 0; i < 30 * 900; i++) {
      trams.step(1 / 30, null);
      trams.trams.forEach((t, k) => {
        move = Math.max(move, Math.hypot(t.x - last[k].x, t.z - last[k].z));
        last[k] = { x: t.x, z: t.z };
        if (t.wait > 0 && t.wait > 6.9) stops++;
        if (t.dir !== dirs[k]) {
          turns++;
          dirs[k] = t.dir;
        }
      });
    }
    expect(move).toBeLessThan(0.6);
    expect(stops).toBeGreaterThan(5);
    expect(turns).toBeGreaterThan(0);
    for (const t of trams.trams) {
      expect(t.s).toBeGreaterThanOrEqual(0);
      expect(t.s).toBeLessThanOrEqual(trams.line.L);
    }
  });

  it('waits for a car on the rails ahead, and is solid', () => {
    const trams = createTrams(town, { seed: 1, count: 1 });
    const t = trams.trams[0];
    for (let i = 0; i < 300; i++) trams.step(1 / 30, null);
    expect(t.v).toBeGreaterThan(3);
    const me = { x: t.x + t.dx * 32, z: t.z + t.dz * 32 };
    let nearest = Infinity;
    for (let i = 0; i < 30 * 20; i++) {
      trams.step(1 / 30, me);
      nearest = Math.min(nearest, Math.hypot(t.x - me.x, t.z - me.z));
    }
    expect(t.v).toBe(0);
    expect(nearest).toBeGreaterThan(TRAM.length / 2 + 1.5);
    // A car's end inside the tram is pushed out to its side.
    const w = withTrams({ collide: (x, z) => ({ x, z, hit: false, nx: 0, nz: 0 }) }, trams);
    const c = w.collide(t.x + -t.dz * 0.5, t.z + t.dx * 0.5, 0.8);
    expect(c.hit).toBe(true);
    expect(Math.hypot(c.x - t.x, c.z - t.z)).toBeGreaterThan(TRAM.width / 2 + 0.75);
  });
});
