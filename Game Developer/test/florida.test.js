// Florida's own life (Robin, 2026-11-30): "add lots of Miami/Florida vibes to the nature around and the cities.
// Like cubans smoking cigars, flamingos, aligators, lots of plantation etc."
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph } from '../src/sim/roads.js';
import { marinasOf } from '../src/sim/marinas.js';
import { wildOf, gatorNear, cigarsOf, isWarm, WILD, DOMINO_SEATS } from '../src/sim/florida.js';
import { scatterTrees } from '../src/sim/trees.js';
import { propKit } from '../src/view/town/props.js';
import { getLook, LOOKS } from '../src/view/look.js';

const DIR = join(import.meta.dirname, '..', 'public', 'towns');
const load = (id) => JSON.parse(readFileSync(join(DIR, `${id}.json`), 'utf8'));
const have = existsSync(join(DIR, 'miami.json')) && existsSync(join(DIR, 'norrkoping.json'));

describe('what makes a town warm', () => {
  it('is its look: Miami and the Keys, not a Swedish town', () => {
    expect(isWarm({ look: 'miami' })).toBe(true);
    expect(isWarm({ look: 'everglades' })).toBe(true);
    expect(isWarm({})).toBe(false);
    expect(isWarm({ look: 'varm' })).toBe(false);
  });
  it('a domino table has four seats, two cigars, and the smoke rises from between the men and the table', () => {
    expect(DOMINO_SEATS).toHaveLength(4);
    const t = { x: 100, z: 50, rot: 0.7 };
    const cigars = cigarsOf(t);
    expect(cigars).toHaveLength(DOMINO_SEATS.filter((s) => s[2]).length);
    for (const [x, y, z] of cigars) {
      expect(Math.hypot(x - t.x, z - t.z)).toBeCloseTo(0.5, 5);
      expect(y).toBeGreaterThan(1);
    }
  });
  it('the look grows bougainvillea among its bushes, keeps its lawns short, and has every new thing as a shape', () => {
    expect(LOOKS.miami.bush.length).toBeGreaterThan(LOOKS.varm.bush.length);
    expect(LOOKS.miami.tufts).toBeLessThan(1);
    const look = getLook('miami');
    expect(look.tufts).toBe(LOOKS.miami.tufts); // a number, not a colour
    for (const lite of [false, true]) {
      const kit = propKit(look, lite);
      for (const k of ['flamingo', 'flamingoFeed', 'gator', 'mangrove', 'mangroveRoots', 'palmetto', 'banana', 'reed', 'lily', 'domino']) {
        const pos = kit[k].geom.attributes.position;
        expect(pos.count, k).toBeGreaterThan(8);
        expect(pos.count % 3, k).toBe(0);
        for (let i = 0; i < pos.array.length; i++) expect(Number.isFinite(pos.array[i]), k).toBe(true);
      }
      // A flamingo stands a metre and a third tall, an alligator is long and low.
      kit.flamingo.geom.computeBoundingBox();
      kit.gator.geom.computeBoundingBox();
      expect(kit.flamingo.geom.boundingBox.max.y).toBeGreaterThan(1.2);
      expect(kit.gator.geom.boundingBox.max.y).toBeLessThan(0.5);
      expect(kit.gator.geom.boundingBox.max.z - kit.gator.geom.boundingBox.min.z).toBeGreaterThan(4);
      // Light enough to stand by the hundred.
      expect(kit.flamingo.geom.attributes.position.count / 3).toBeLessThan(120);
      expect(kit.palmetto.geom.attributes.position.count / 3).toBeLessThan(24);
      expect(kit.domino.geom.attributes.position.count / 3).toBeLessThan(700);
    }
  });
});

describe.runIf(have)('Miami\'s own life', () => {
  const town = load('miami');
  const world = buildWorld(town);
  const graph = buildRoadGraph(town.roads);
  const marinas = marinasOf(town, world, graph);
  const wild = wildOf(town, world, graph, marinas);
  const of = (k) => wild.filter((w) => w.k === k);
  const wet = (x, z) => world.waterAt(x, z) !== null;

  it('a Swedish town has none of it', () => {
    const n = load('norrkoping');
    expect(wildOf(n, buildWorld(n), buildRoadGraph(n.roads))).toEqual([]);
  });

  it('is the same on every phone', () => {
    expect(wildOf(town, world, graph, marinas)).toEqual(wild);
  });

  it('has flamingos in flocks: most in the shallows, a few on the bank, no two on one spot', () => {
    const birds = of('flamingo');
    expect(birds.length).toBeGreaterThan(120);
    expect(birds.some((b) => b.pose === 1)).toBe(true);
    expect(birds.some((b) => b.pose === 0)).toBe(true);
    let inWater = 0;
    for (const b of birds) {
      if (b.inWater) {
        inWater++;
        expect(wet(b.x, b.z)).toBe(true);
      } else {
        expect(wet(b.x, b.z)).toBe(false);
        expect(world.free(b.x, b.z, 0.5)).toBe(true);
      }
    }
    expect(inWater / birds.length).toBeGreaterThan(0.6);
    const seen = new Set(birds.map((b) => `${b.x},${b.z}`));
    expect(seen.size).toBeGreaterThan(birds.length * 0.97);
  });

  it('has alligators on the banks of its ponds and canals: dry, off the street, the water a few steps away', () => {
    const gators = of('gator');
    expect(gators.length).toBeGreaterThan(10);
    expect(gators.length).toBeLessThanOrEqual(WILD.gators);
    expect(gators.map((g) => g.id)).toEqual(gators.map((_, i) => i));
    for (const g of gators) {
      expect(wet(g.x, g.z), `gator ${g.id}`).toBe(false);
      expect(world.free(g.x, g.z, 1.5), `gator ${g.id}`).toBe(true);
      let near = false;
      for (let a = 0; a < 12; a++) if (wet(g.x + Math.cos(a * 0.5236) * 5, g.z + Math.sin(a * 0.5236) * 5)) near = true;
      expect(near, `gator ${g.id} by the water`).toBe(true);
    }
  });

  it('has mangroves standing in the sea along the wild shores, and none in front of a boat station', () => {
    const trees = of('mangrove');
    expect(trees.length).toBeGreaterThan(400);
    for (const m of trees) {
      expect(world.inSea(m.x, m.z)).toBe(true);
      expect(marinas.some((s) => Math.hypot(s.shore.x - m.x, s.shore.z - m.z) < 40)).toBe(false);
    }
  });

  it('has domino tables outside its cafés: on free ground, apart from each other, each with its cigars', () => {
    const tables = of('domino');
    expect(tables.length).toBeGreaterThan(10);
    expect(tables.length).toBeLessThanOrEqual(WILD.tables);
    tables.forEach((t, i) => {
      expect(wet(t.x, t.z)).toBe(false);
      expect(world.free(t.x, t.z, 1.4), `table ${i}`).toBe(true);
      expect(world.collide(t.x, t.z, 1.2).hit, `table ${i}`).toBe(false);
      expect(t.cigars).toEqual(cigarsOf(t));
      expect(/burger|mcdonald|wendy|subway/i.test(t.place || '')).toBe(false);
      for (const o of tables.slice(0, i)) expect(Math.hypot(o.x - t.x, o.z - t.z)).toBeGreaterThanOrEqual(WILD.tableGap);
    });
  });

  it('an alligator is found from near by, the nearest first, and not twice', () => {
    const g = of('gator')[0];
    expect(gatorNear(wild, g.x + 3, g.z, new Set())).toBe(g);
    expect(gatorNear(wild, g.x + 3, g.z, new Set([g.id]))).not.toBe(g);
    expect(gatorNear(wild, g.x + WILD.spot + 400, g.z + 4000, new Set())).toBeNull();
  });

  it('lines its streets with palms on both sides: more street trees than the same map would have in Sweden', () => {
    const warm = scatterTrees(town, 60000).filter((t) => t.kind === 'street').length;
    const cold = scatterTrees({ ...town, look: 'varm' }, 60000).filter((t) => t.kind === 'street').length;
    expect(warm).toBeGreaterThan(cold * 1.5);
  });
});
