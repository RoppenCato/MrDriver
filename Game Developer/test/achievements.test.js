// Robin, 2026-11-21, asked for a list of achievements "with different goals and challenges. Some of the vehicles
// can come from there, like some fancy cars but also fun stupid ones. They should fit their respective achievement
// theme, like winning 10, 25, 50 races gets you race cars. Finding certain fun vehicles on the map (that are a bit
// hidden and out of the way) could make them unlock. When unlocked you should be able to buy them after that."
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, HIDDEN, achievementProgress, unlockedBy } from '../src/data/achievements.js';
import { CARS, ALL_RIDES, CAR_BY_ID } from '../src/data/cars.js';
import { newGame, apply, readSave, STATE_VERSION } from '../src/rules/game.js';
import { blocketOffers } from '../src/data/blocket.js';
import { PLACE_KINDS } from '../src/data/places.js';
import { buildRoadGraph } from '../src/sim/roads.js';
import { buildWorld } from '../src/sim/world.js';
import { hiddenOf } from '../src/sim/sights.js';

const act = (s, a, ctx) => apply(s, a, ctx);
const win = (s) => act(s, { t: 'jobDone', kind: 'race', mode: 'duel', km: 1, stars: 3 });

describe('the achievements', () => {
  it('every vehicle that needs unlocking has one achievement that gives it, and the other way round', () => {
    const locked = [...CARS, ...ALL_RIDES].filter((c) => c.unlock).map((c) => c.id).sort();
    const given = ACHIEVEMENTS.filter((a) => a.unlock).map((a) => a.unlock).sort();
    expect(given).toEqual(locked);
    expect(locked.length).toBeGreaterThanOrEqual(8);
    for (const a of ACHIEVEMENTS) {
      expect(!!a.unlock !== !!a.money, a.id).toBe(true);
      if (a.unlock) expect(CAR_BY_ID[a.unlock], a.id).toBeTruthy();
      expect(a.goal).toBeGreaterThan(0);
    }
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });

  it('winning 10, 25 and 50 races gives race cars, in that order', () => {
    expect(['win10', 'win25', 'win50'].map((id) => CAR_BY_ID[ACHIEVEMENTS.find((a) => a.id === id).unlock].cls)).toEqual(['race', 'race', 'rocket']);
    let s = { ...newGame(), money: 1e6 };
    // Locked: it cannot be bought, whatever he has.
    expect(act(s, { t: 'buyCar', model: 'rally' }).events[0].reason).toMatch(/upplåst/);
    const got = [];
    for (let i = 1; i <= 50; i++) {
      const r = win(s);
      s = r.state;
      for (const e of r.events) if (e.t === 'achievement' && e.unlock && e.id.startsWith('win')) got.push([i, e.unlock]);
    }
    expect(got).toEqual([[10, 'rally'], [25, 'formel'], [50, 'raket']]);
    expect(s.stats.raceWins).toBe(50);
    // A race lost is a job done, not a win.
    expect(act(s, { t: 'jobDone', kind: 'race', mode: 'pack', km: 1, stars: 1 }).state.stats.raceWins).toBe(50);
    // Unlocked, it is bought like any car: it costs its price.
    s = { ...s, money: 1e6, houses: [{ id: 'h' }, { id: 'h2' }] };
    const b = act(s, { t: 'buyCar', model: 'rally' });
    expect(b.events.some((e) => e.t === 'boughtCar')).toBe(true);
    expect(b.state.money).toBe(1e6 - CAR_BY_ID.rally.price);
  });

  it('a hidden vehicle is found once, and found it can be bought; all of them pay', () => {
    let s = newGame();
    expect(HIDDEN.map((h) => h.id)).toEqual(['mower', 'golfbil', 'glassbil', 'kundvagn', 'traktor', 'polis']);
    for (const h of HIDDEN) expect(unlockedBy(h.id).hint).toBeTruthy();
    expect(act(s, { t: 'buyCar', model: 'mower' }).events[0].t).toBe('refused');
    let r = act(s, { t: 'found', id: 'mower' });
    expect(r.state.unlocked).toEqual(['mower']);
    expect(r.events.some((e) => e.t === 'achievement' && e.unlock === 'mower')).toBe(true);
    expect(act(r.state, { t: 'found', id: 'mower' }).events[0].t).toBe('refused');
    expect(act(r.state, { t: 'found', id: 'jesko' }).events[0].t).toBe('refused');
    s = { ...r.state, money: 5000 };
    expect(act(s, { t: 'buyCar', model: 'mower' }).state.cars.some((c) => c.model === 'mower')).toBe(true);
    const before = s.money;
    r = { state: s };
    for (const id of ['golfbil', 'glassbil', 'kundvagn', 'traktor']) {
      r = act(r.state, { t: 'found', id });
      expect(r.events.some((e) => e.t === 'achievement' && e.id === 'findAll')).toBe(false);
    }
    r = act(r.state, { t: 'found', id: 'polis' });
    expect(r.events.some((e) => e.t === 'achievement' && e.id === 'findAll')).toBe(true);
    expect(r.state.money).toBe(before + 20000);
  });

  it('money is handed out once, and the list shows how far he is', () => {
    let s = newGame();
    const m0 = s.money;
    for (let i = 0; i < 9; i++) s = act(s, { t: 'knocked', n: 12 }).state;
    expect(s.stats.knocked).toBe(108);
    expect(s.ach).toContain('knock100');
    expect(s.money).toBe(m0 + 3000);
    s = act(s, { t: 'knocked', n: 5 }).state;
    expect(s.money).toBe(m0 + 3000);
    const p = Object.fromEntries(achievementProgress(s).map((a) => [a.id, a]));
    expect(p.knock100.done).toBe(true);
    expect(p.knock100.n).toBe(100);
    expect(p.win10).toMatchObject({ n: 0, goal: 10, done: false });
    // A refused action hands nothing out.
    const r = act(s, { t: 'buyCar', model: 'nothing' });
    expect(r.state).toBe(s);
  });

  it('a game saved before the achievements keeps what he had done: it is handed out at his next action', () => {
    const old = { ...newGame(), v: 4 };
    delete old.ach;
    delete old.unlocked;
    delete old.found;
    old.stats = { ...old.stats, jobs: 60 };
    delete old.stats.raceWins;
    const s = readSave(JSON.stringify(old));
    expect(s.v).toBe(STATE_VERSION);
    expect(s.ach).toEqual([]);
    expect(s.stats.raceWins).toBe(0);
    const r = act(s, { t: 'knocked', n: 1 });
    expect(r.state.ach).toEqual(expect.arrayContaining(['jobs10', 'jobs50']));
    expect(r.state.money).toBe(s.money + 13000);
  });

  it('Blocket never sells what an achievement gives', () => {
    for (let day = 0; day < 40; day++) for (const o of blocketOffers(day, 20)) expect(CAR_BY_ID[o.model].unlock, o.model).toBeFalsy();
  });
});

describe('the hidden vehicles in the town', () => {
  const town = JSON.parse(readFileSync(new URL('../public/towns/norrkoping.json', import.meta.url), 'utf8'));
  const graph = buildRoadGraph(town.roads);
  const world = buildWorld(town);
  const free = (x, z) => !world.collide(x, z, 2).hit;
  const hidden = hiddenOf(town, graph, free);

  it('are six, far from the centre and far from each other, each standing clear beside its ring', () => {
    expect(hidden.map((h) => h.model)).toEqual(['mower', 'golfbil', 'glassbil', 'kundvagn', 'traktor', 'polis']);
    const c = town.spawn || { x: 0, z: 0 };
    for (const h of hidden) {
      expect(Math.hypot(h.sx - c.x, h.sz - c.z), h.model).toBeGreaterThan(1500);
      expect(world.collide(h.carAt.x, h.carAt.z, 1).hit, h.model).toBe(false);
      expect(Math.hypot(h.carAt.x - h.sx, h.carAt.z - h.sz), h.model).toBeLessThan(15);
      expect(h.kind).toBe('hidden');
      for (const o of hidden) if (o !== h) expect(Math.hypot(o.sx - h.sx, o.sz - h.sz)).toBeGreaterThan(900);
    }
    // The same places every time.
    expect(hiddenOf(town, graph, free).map((h) => [h.sx, h.sz])).toEqual(hidden.map((h) => [h.sx, h.sz]));
  });
});

describe('the map tells what a place is for', () => {
  it('every kind of store has a line, and the dealer says what it sells', () => {
    for (const k of ['fuel', 'dealer', 'garage', 'carwash', 'estate', 'station', 'hotel', 'food', 'supermarket', 'pharmacy']) expect(PLACE_KINDS[k].what.length, k).toBeGreaterThan(10);
    expect(PLACE_KINDS.dealer.what).toMatch(/bilar/);
    expect(PLACE_KINDS.dealer.what).toMatch(/cyklar/);
    expect(PLACE_KINDS.garage.what).toMatch(/fälgar/);
  });
});

// Robin, 2026-11-21, to "A skatepark and ramps", "Jobs for the new vehicles" and "More hidden vehicles and more
// goals": "Do 4, 5 and 8".
describe('tricks, jumps and a vehicle\'s own jobs count', () => {
  it('twenty-five tricks give a BMX, a hundred a pro board; a trick pays no money', () => {
    let s = newGame();
    const m0 = s.money;
    const got = [];
    for (let i = 1; i <= 100; i++) {
      const r = act(s, { t: 'trick', name: 'Kickflip' });
      s = r.state;
      for (const e of r.events) if (e.t === 'achievement') got.push([i, e.unlock]);
    }
    expect(got).toEqual([[25, 'bmx'], [100, 'proboard']]);
    expect(s.money).toBe(m0);
    expect(s.stats.tricks).toBe(100);
  });

  it('the longest jump is kept, and a second and a half in the air is an achievement', () => {
    let s = newGame();
    s = act(s, { t: 'air', seconds: 1.1 }).state;
    expect(s.stats.bestAir).toBe(1.1);
    expect(s.ach).not.toContain('air');
    expect(act(s, { t: 'air', seconds: 0.9 }).events[0].t).toBe('refused');
    const r = act(s, { t: 'air', seconds: 1.7 });
    expect(r.state.ach).toContain('air');
    expect(r.state.money).toBe(s.money + 4000);
  });

  it('a round with the bus is paid and counted; a fare in a limousine pays double', () => {
    let s = { ...newGame({ bike: false }), level: 3 };
    const r = act(s, { t: 'jobDone', kind: 'bus', km: 2, stars: 3 });
    expect(r.state.stats.tours).toBe(1);
    expect(r.events.find((e) => e.t === 'jobPaid').amount).toBeGreaterThan(1500);
    const plain = act(s, { t: 'jobDone', kind: 'taxi', km: 2, stars: 2 }).events.find((e) => e.t === 'jobPaid').amount;
    s = { ...s, cars: [{ ...s.cars[0], model: 'limo' }] };
    const vip = act(s, { t: 'jobDone', kind: 'taxi', km: 2, stars: 2 }).events.find((e) => e.t === 'jobPaid').amount;
    expect(vip).toBe(plain * 2);
  });
});
