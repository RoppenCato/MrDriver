import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildRoadGraph } from '../src/sim/roads.js';
import { placesOf } from '../src/sim/places.js';
import { buildWorld } from '../src/sim/world.js';
import { homesOf, makeJob, makeBoard, starsFor, tipFor, raceCourses, raceStars, kindsFor, JOB_KINDS } from '../src/sim/jobs.js';

// Step 8 of the plan: the jobs.
const towns = {};
function ctxFor(id, level = 10) {
  if (!towns[id]) {
    const town = JSON.parse(readFileSync(new URL(`../public/towns/${id}.json`, import.meta.url), 'utf8'));
    const world = buildWorld(town);
    const graph = buildRoadGraph(town.roads);
    const free = (x, z) => !world.collide(x, z, 2).hit;
    towns[id] = { town, graph, places: placesOf(town, graph, free), homes: homesOf(town, graph, free) };
  }
  return { ...towns[id], level, near: { x: 0, z: 0 } };
}

describe('the jobs of the real towns', () => {
  for (const id of ['norrkoping', 'knivsta']) {
    it(`${id}: homes to deliver to, every kind of job, the same from the same seed`, () => {
      const ctx = ctxFor(id);
      expect(ctx.homes.length).toBeGreaterThan(id === 'knivsta' ? 40 : 150);
      const lines = [];
      for (const kind of Object.keys(JOB_KINDS)) {
        const job = makeJob(kind, ctx, 7);
        expect(job, kind).not.toBeNull();
        expect(job.limit).toBeGreaterThan(30);
        expect(job.km).toBeGreaterThan(0.2);
        const crow = Math.hypot(job.to.sx - job.from.sx, job.to.sz - job.from.sz);
        expect(crow).toBeGreaterThanOrEqual(JOB_KINDS[kind].dist[0] - 0.01);
        expect(job.length).toBeGreaterThanOrEqual(crow - 1);
        expect(makeJob(kind, ctx, 7)).toEqual(job);
        lines.push(`${kind} ${job.from.name || job.from.kind} → ${job.to.name} ${job.km} km ${job.limit} s${job.model ? ' in a ' + job.model : ''}${job.who ? ' with ' + job.who : ''}`);
      }
      console.log(`  ${id}:\n    ${lines.join('\n    ')}`);
    });
  }

  it('fills the board with jobs the level opens, from different places', () => {
    const ctx = ctxFor('norrkoping', 1);
    expect(kindsFor(1)).toEqual(['taxi', 'delivery', 'food']);
    const board = makeBoard(ctx, 1);
    expect(board).toHaveLength(3);
    expect(new Set(board.map((j) => j.from.id)).size).toBe(3);
    for (const j of board) expect(kindsFor(1)).toContain(j.kind);
    expect(makeBoard(ctx, 2).map((j) => j.id)).not.toEqual(board.map((j) => j.id));
  });

  it('starts a job at the place it is taken from', () => {
    const ctx = ctxFor('norrkoping');
    const shop = ctx.places.find((p) => p.kind === 'supermarket');
    const job = makeJob('delivery', ctx, 3, shop);
    expect(job.from).toBe(shop);
  });
});

describe('stars and tips', () => {
  const job = { kind: 'taxi', limit: 100, fragile: false };
  it('gives stars by the time alone: a hit and a worn car cost nothing (Robin, 2026-11-23)', () => {
    expect(starsFor(job, 70)).toBe(3);
    expect(starsFor(job, 95)).toBe(2);
    expect(starsFor(job, 130)).toBe(1);
    expect(starsFor(job, 150)).toBe(0);
    expect(starsFor(job, 70, 5)).toBe(3);
    expect(starsFor({ ...job, fragile: true }, 70, 5)).toBe(3);
    expect(starsFor(job, 70, 0, 0.1)).toBe(3);
    expect(tipFor(job, 3, 0, 780)).toBe(80);
    expect(tipFor(job, 3, 4, 780)).toBe(80);
    expect(tipFor({ kind: 'food' }, 3, 0, 780)).toBe(0);
  });
});

describe('street races', () => {
  for (const id of ['norrkoping', 'knivsta']) {
    it(`${id}: loops of checkpoints with a route and a par time`, () => {
      const { town, graph } = ctxFor(id);
      const races = raceCourses(town, graph);
      console.log(`  ${id}: ${races.map((r) => `${r.name} ${r.checkpoints.length} checkpoints ${r.length} m par ${r.par} s`).join('; ')}`);
      expect(races.length).toBeGreaterThanOrEqual(2);
      for (const r of races) {
        expect(r.checkpoints.length).toBeGreaterThanOrEqual(4);
        expect(r.route.points.length / 2).toBe(r.route.roads.length);
        expect(raceStars(r, r.par)).toBe(3);
        expect(raceStars(r, r.par * 1.6)).toBe(0);
      }
      expect(raceCourses(town, graph)).toEqual(races);
    });
  }
});

// Robin, 2026-11-23: "Some drives are too long it feels like", and a bonus "if you do it in half the time limit
// (and make it reasonably easy)".
describe('shorter jobs with a bonus for half the time', () => {
  it('no job is longer than 1.7 km by the streets, and half its time is a town speed', async () => {
    const { MAX_ROUTE, fastFor, FAST_BONUS } = await import('../src/sim/jobs.js');
    const { apply, newGame } = await import('../src/rules/game.js');
    const { jobPay } = await import('../src/data/economy.js');
    const ctx = ctxFor('norrkoping');
    let n = 0;
    let sum = 0;
    let worst = 0;
    let fastest = 0;
    for (let seed = 0; seed < 60; seed++) {
      for (const kind of Object.keys(JOB_KINDS)) {
        const job = makeJob(kind, { ...ctx, level: 5, near: { x: (seed % 7) * 150 - 450, z: (seed % 5) * 160 - 320 } }, seed);
        if (!job) continue;
        n++;
        sum += job.length;
        worst = Math.max(worst, job.length);
        expect(job.length, job.id).toBeLessThanOrEqual(MAX_ROUTE);
        // The speed the bonus asks for, the whole way: never over 45 km/h.
        const need = (job.length / (job.limit * 0.5)) * 3.6;
        fastest = Math.max(fastest, need);
        expect(need, job.id).toBeLessThan(45);
        expect(fastFor(job, job.limit * 0.5)).toBe(true);
        expect(fastFor(job, job.limit * 0.5 + 1)).toBe(false);
      }
    }
    expect(n).toBeGreaterThan(150);
    console.log(`  ${n} jobs: ${Math.round(sum / n)} m on average, ${Math.round(worst)} m the longest; the bonus asks ${fastest.toFixed(0)} km/h at most`);
    const s = newGame();
    const plain = apply(s, { t: 'jobDone', kind: 'taxi', km: 1, stars: 3 }, {}).events.find((e) => e.t === 'jobPaid').amount;
    const fast = apply(s, { t: 'jobDone', kind: 'taxi', km: 1, stars: 3, fast: true }, {}).events.find((e) => e.t === 'jobPaid').amount;
    expect(plain).toBe(jobPay('taxi', 1, 1, 3));
    expect(fast).toBeCloseTo(plain * (1 + FAST_BONUS), -1);
  });
});
