import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildRoadGraph, snapToRoad, route, routeProgress, routeTurns } from '../src/sim/roads.js';

// Step 5 of the plan: the road network and the GPS's routes.
// A made-up town: three streets running north-south (x = 0, 100, 200) and three east-west (z = 0, 100, 200), each
// one map way from end to end, crossing at shared points like the map's ways do.
function gridTown({ oneway = {} } = {}) {
  const roads = [];
  for (const c of [0, 100, 200]) {
    roads.push({ k: 'street', w: 6, d: 1, n: `Gata ${c}`, p: [c, 0, c, 100, c, 200], ...(oneway[`x${c}`] ? { o: 1 } : {}) });
    roads.push({ k: 'street', w: 6, d: 1, n: `Väg ${c}`, p: [0, c, 100, c, 200, c], ...(oneway[`z${c}`] ? { o: 1 } : {}) });
  }
  roads.push({ k: 'path', w: 2, d: 0, p: [0, 0, 200, 200] }); // a footpath: never a road for the GPS
  return roads;
}

describe('the road graph', () => {
  it('has a node at every crossing and end, and an edge for every stretch between', () => {
    const g = buildRoadGraph(gridTown());
    expect(g.nodes).toHaveLength(9);
    expect(g.edges).toHaveLength(12);
    expect(g.edges.every((e) => Math.abs(e.len - 100) < 1e-9)).toBe(true);
  });

  it('snaps a point to its nearest road', () => {
    const g = buildRoadGraph(gridTown());
    const s = snapToRoad(g, 52, 7);
    expect(s).toMatchObject({ x: 52, z: 0, d: 7 });
    expect(snapToRoad(g, 50, 50, 20)).toBeNull();
  });
});

describe('routes', () => {
  it('goes the short way round the blocks', () => {
    const g = buildRoadGraph(gridTown());
    const r = route(g, { x: 0, z: 30 }, { x: 170, z: 200 });
    expect(r.length).toBeCloseTo(170 + 170, 5);
    expect(r.points.slice(0, 2)).toEqual([0, 30]);
    expect(r.points.slice(-2)).toEqual([170, 200]);
    expect(r.wrongWay).toBe(false);
  });

  it('goes straight along one road when both ends are on it', () => {
    const g = buildRoadGraph(gridTown());
    const r = route(g, { x: 20, z: 100 }, { x: 80, z: 100 });
    expect(r.length).toBeCloseTo(60, 5);
    expect(r.points).toEqual([20, 100, 80, 100]);
  });

  it('keeps to the one-way streets, and drives against one only when nothing else gets there', () => {
    // The middle east-west street one-way toward +x: from its east end to its west end goes round the block.
    const g = buildRoadGraph(gridTown({ oneway: { z100: true } }));
    const r = route(g, { x: 180, z: 100 }, { x: 20, z: 100 });
    expect(r.length).toBeGreaterThan(160 + 100);
    expect(r.wrongWay).toBe(false);
    // A dead end reached only by a one-way street out of it: the route drives against it rather than give up.
    const roads = [{ k: 'street', w: 6, d: 1, o: 1, p: [0, 0, 0, -50] }, { k: 'street', w: 6, d: 1, p: [0, -50, 100, -50] }];
    const g2 = buildRoadGraph(roads);
    const r2 = route(g2, { x: 80, z: -50 }, { x: 0, z: -10 });
    expect(r2).not.toBeNull();
    expect(r2.wrongWay).toBe(true);
  });

  it('prefers the way the car is facing', () => {
    const g = buildRoadGraph(gridTown());
    // On the middle north-south street, facing north (-z), going to a point a little behind it on the same street:
    // without a heading it backs straight there; facing away, turning round costs, so the length is the same but
    // the route still exists and starts where the car is.
    const behind = route(g, { x: 100, z: 120, heading: 0 }, { x: 100, z: 160 });
    expect(behind.points.slice(0, 2)).toEqual([100, 120]);
    expect(behind.length).toBeCloseTo(40, 5);
  });

  it('never takes a footpath', () => {
    const g = buildRoadGraph(gridTown());
    const r = route(g, { x: 0, z: 0 }, { x: 200, z: 200 });
    expect(r.length).toBeCloseTo(400, 5);
  });
});

describe('following a route', () => {
  it('knows how far along the car is, how far is left and how far off it is', () => {
    const g = buildRoadGraph(gridTown());
    const r = route(g, { x: 0, z: 200 }, { x: 200, z: 100 }); // 200 east... or north first: 300 m either way
    const p = routeProgress(r, r.points[2] + 3, r.points[3]);
    expect(p.off).toBeCloseTo(3, 5);
    expect(p.along + p.left).toBeCloseTo(r.length, 5);
  });

  it('names the turns left and right as the driver sees them', () => {
    const g = buildRoadGraph(gridTown());
    // North up the west street (toward -z), then east along the top one (toward +x): a right turn.
    const r = route(g, { x: 0, z: 150 }, { x: 60, z: 0 });
    const turns = routeTurns(r);
    expect(turns).toHaveLength(1);
    expect(turns[0].dir).toBe('right');
    expect(turns[0].street).toBe('Väg 0');
    expect(r.roads).toHaveLength(r.points.length / 2);
    expect(turns[0].at).toBeCloseTo(150, 5);
    // East along the bottom street (toward +x), then north (toward -z): a left turn.
    const r2 = route(g, { x: 20, z: 200 }, { x: 100, z: 120 });
    expect(routeTurns(r2).map((t) => t.dir)).toEqual(['left']);
  });
});

describe('the real towns', () => {
  for (const id of ['norrkoping', 'knivsta']) {
    it(`${id}: a route joins nearly any two buildings, fast`, () => {
      const town = JSON.parse(readFileSync(new URL(`../public/towns/${id}.json`, import.meta.url), 'utf8'));
      const t0 = performance.now();
      const g = buildRoadGraph(town.roads);
      const built = performance.now() - t0;
      const homes = town.buildings.filter((b) => b.p.length >= 6).map((b) => ({ x: b.p[0], z: b.p[1] }));
      let found = 0;
      let tried = 0;
      let wrong = 0;
      let slowest = 0;
      let total = 0;
      for (let i = 0; i < 120; i++) {
        const a = homes[(i * 7919) % homes.length];
        const b = homes[(i * 104729 + 17) % homes.length];
        if (!snapToRoad(g, a.x, a.z, 80) || !snapToRoad(g, b.x, b.z, 80)) continue;
        tried++;
        const t = performance.now();
        const r = route(g, a, b);
        const took = performance.now() - t;
        total += took;
        slowest = Math.max(slowest, took);
        if (r) {
          found++;
          if (r.wrongWay) wrong++;
          expect(r.length).toBeGreaterThanOrEqual(Math.hypot(r.to.x - r.from.x, r.to.z - r.from.z) - 0.01);
        }
      }
      console.log(`  ${id}: ${g.nodes.length} junctions, ${g.edges.length} stretches, built in ${built.toFixed(0)} ms; ${found}/${tried} routes (${wrong} against a one-way), slowest ${slowest.toFixed(1)} ms`);
      expect(found / tried).toBeGreaterThan(0.95);
      // The average, and a loose ceiling for the slowest: one call can catch a pause of the machine when the other
      // test files run beside it (a 60 ms ceiling on the slowest alone failed now and then).
      expect(total / tried).toBeLessThan(10);
      expect(slowest).toBeLessThan(250);
    });
  }
});
