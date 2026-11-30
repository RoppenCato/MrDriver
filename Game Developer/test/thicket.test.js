// Mangrove tunnels, bigger alligators (Robin, 2026-11-30): "Everglades borde ha mangroves som man åker emellan,
// alltså som tunnlar osv överallt. Nu är det bara ett öppet träsk. Alligatorer borde också vara större."
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph } from '../src/sim/roads.js';
import { marinasOf } from '../src/sim/marinas.js';
import { thicketOf, THICKET } from '../src/sim/thicket.js';
import { wildOf, GATOR_SIZE } from '../src/sim/florida.js';
import { propKit } from '../src/view/town/props.js';
import { getLook } from '../src/view/look.js';
import { moneyIn, THINGS } from '../src/sim/furniture.js';

const DIR = join(import.meta.dirname, '..', 'public', 'towns');
const load = (id) => JSON.parse(readFileSync(join(DIR, `${id}.json`), 'utf8'));
const have = existsSync(join(DIR, 'everglades.json')) && existsSync(join(DIR, 'miami.json'));

describe.skipIf(!have)('the Everglades\' mangrove thickets', () => {
  const town = load('everglades');
  const world = buildWorld(town);
  const graph = buildRoadGraph(town.roads);
  const marinas = marinasOf(town, world, graph);
  const thicket = thicketOf(town, world, marinas);
  // A square kilometre of the marsh north of the road.
  const trees = [];
  const c = thicket.cell;
  for (let j = Math.floor(200 / c); j < Math.floor(1200 / c); j++) for (let i = Math.floor(0 / c); i < Math.floor(1000 / c); i++) if (thicket.at(i, j)) trees.push(thicket.at(i, j));

  it('only a swamp has them', () => {
    const miami = load('miami');
    expect(thicketOf(miami, buildWorld(miami), [])).toBe(null);
    expect(thicket).not.toBe(null);
  });
  it('stand all over the marsh, thousands a square kilometre, the same every time', () => {
    expect(trees.length).toBeGreaterThan(2500);
    expect(trees.length).toBeLessThan(6500);
    const again = thicketOf(town, world, marinas);
    expect(again.at(Math.floor(trees[7].x / c), Math.floor(trees[7].z / c))).toEqual(trees[7]);
    // Nowhere in it is far from a tree: no open marsh left.
    let far = 0;
    let n = 0;
    for (let z = 250; z < 1150; z += 45) {
      for (let x = 50; x < 950; x += 45) {
        if (!world.openSea(x, z, 30)) continue;
        n++;
        if (!thicket.around(x, z, 45).length) far++;
      }
    }
    expect(n).toBeGreaterThan(100);
    expect(far / n).toBeLessThan(0.08);
  });
  it('line channels: no tree in a channel\'s water, by a shore, or before a boat station', () => {
    for (const t of trees) {
      expect(thicket.channel(t.x, t.z)).toBe(false);
      expect(world.openSea(t.x, t.z, THICKET.shore - 1)).toBe(true);
    }
    for (const m of marinas) expect(thicket.around(m.launch.x, m.launch.z, THICKET.station - 6)).toHaveLength(0);
    // A good share of the water is channel: there is a way through everywhere.
    let ch = 0;
    let n = 0;
    for (let z = 250; z < 1150; z += 9) for (let x = 50; x < 950; x += 9) {
      n++;
      if (thicket.channel(x, z)) ch++;
    }
    expect(ch / n).toBeGreaterThan(0.12);
    expect(ch / n).toBeLessThan(0.4);
  });
  it('a boat does not go through a tree, and goes free down a channel', () => {
    const t = trees[20];
    const hit = thicket.pushOut(t.x + 0.5, t.z, 1.2);
    expect(hit.hit).toBe(true);
    expect(Math.hypot(hit.x - t.x, hit.z - t.z)).toBeCloseTo(1.2 + THICKET.trunk * t.s, 4);
    let free = 0;
    let n = 0;
    for (let z = 250; z < 1150; z += 7) for (let x = 50; x < 950; x += 7) {
      if (!thicket.channel(x, z)) continue;
      n++;
      if (!thicket.pushOut(x, z, 1.0).hit) free++;
    }
    expect(free / n).toBeGreaterThan(0.95);
  });
  it('a tree is leaves from the water up and light enough to stand by the ten thousand', () => {
    for (const lite of [false, true]) {
      const kit = propKit(getLook('everglades'), lite);
      const p = kit.thicket.geom.attributes.position;
      expect(p.count / 3).toBe(40);
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 0; i < p.count; i++) {
        lo = Math.min(lo, p.getY(i));
        hi = Math.max(hi, p.getY(i));
      }
      expect(lo).toBeLessThan(0.5);
      expect(hi).toBeGreaterThan(7.5);
      expect(kit.thicketRoots.geom.attributes.position.count / 3).toBe(10);
    }
  });
  it('the alligators are longer than a man is tall: three and a half to five metres', () => {
    const gators = wildOf(town, world, graph, marinas).filter((w) => w.k === 'gator');
    expect(gators.length).toBeGreaterThan(100);
    expect(GATOR_SIZE).toBeGreaterThan(0.9);
    for (const g of gators) {
      expect(g.s * 3.7).toBeGreaterThan(3.4);
      expect(g.s * 3.7).toBeLessThan(5.3);
    }
  });
});

describe('what glitters', () => {
  it('is what has money in it: some of the bins, sacks and meters, never all', () => {
    let rich = 0;
    let n = 0;
    for (const k of Object.keys(THINGS)) {
      for (let id = 0; id < 200; id++) {
        n++;
        const kr = moneyIn({ k, id });
        if (kr > 0) rich++;
        if (!THINGS[k].money) expect(kr).toBe(0);
      }
    }
    expect(rich).toBeGreaterThan(n * 0.03);
    expect(rich).toBeLessThan(n * 0.6);
  });
});
