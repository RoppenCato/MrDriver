// The bot (step 16 of the plan): plays the game headless on the real streets. It takes the first job on the board,
// drives to the pickup and the drop-off with the test driver (src/sim/autopilot.js), fills the tank at the nearest
// petrol station when it runs low, and is paid through the rules. It reports where it got stuck, what it could not
// reach, its hits, and the money per hour of play: the balance.
//
//   node tools/bot.mjs                      both towns, 3 seeds, 12 jobs each
//   node tools/bot.mjs --jobs 30 --seeds 5  longer
//
// `runBot` is also what test/bot.test.js runs, shorter.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph, route, routeTurns, snapToRoad } from '../src/sim/roads.js';
import { placesOf } from '../src/sim/places.js';
import { homesOf, makeBoard, starsFor, tipFor } from '../src/sim/jobs.js';
import { newCar, stepCar, CAR } from '../src/sim/car.js';
import { drive, newDriver } from '../src/sim/autopilot.js';
import { newGame, apply, activeCar } from '../src/rules/game.js';
import { CAR_BY_ID, physicsOf } from '../src/data/cars.js';
import { jobPay } from '../src/data/economy.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DT = 1 / 60;

export function loadTown(id) {
  return JSON.parse(readFileSync(join(ROOT, 'public', 'towns', `${id}.json`), 'utf8'));
}

/** Plays `jobs` jobs in a town from its start; returns the report. */
export function runBot(town, { seed = 1, jobs = 10, kmh = 40 } = {}) {
  const world = buildWorld(town);
  const graph = buildRoadGraph(town.roads);
  const free = (x, z) => !world.collide(x, z, 2).hit;
  const places = placesOf(town, graph, free);
  const homes = homesOf(town, graph, free);
  let state = newGame({ town: town.id });
  let car = newCar(town.spawn);
  let t = 0;
  const report = { town: town.id, seed, done: 0, failed: 0, unreachable: [], stuck: [], hits: 0, stars: 0, refuels: 0, seconds: 0, earned: 0, km: 0 };
  const act = (a) => {
    const r = apply(state, a, { now: t * 1000, day: 1 });
    state = r.state;
    return r.events;
  };

  /** Drives to a spot ({ sx, sz }): { ok, seconds, hits }. */
  function leg(spot, name) {
    let r = route(graph, { x: car.x, z: car.z, heading: car.heading }, { x: spot.sx, z: spot.sz });
    if (!r) {
      report.unreachable.push({ name, x: Math.round(spot.sx), z: Math.round(spot.sz) });
      return { ok: false };
    }
    let turns = routeTurns(r);
    const d = newDriver();
    const t0 = t;
    let best = 0;
    let lastProgress = t;
    let offFor = 0;
    let hits = 0;
    let metres = 0;
    let tick = 0;
    const limit = 60 + r.length / 3;
    const P = physicsOf(CAR_BY_ID[activeCar(state).model], activeCar(state).perf, CAR);
    const trail = [];
    while (t - t0 < limit) {
      const out = drive(d, car, r, turns, DT, kmh);
      if (Math.round(t * 60) % 30 === 0) {
        trail.push(`(${car.x.toFixed(1)},${car.z.toFixed(1)}) v${car.speed.toFixed(1)} a${out.along.toFixed(0)} off${out.off.toFixed(1)} s${out.input.steer.toFixed(1)} c${out.input.cruise.toFixed(1)}${car.onRoad ? '' : ' grass'}`);
        if (trail.length > 24) trail.shift();
      }
      const before = car;
      car = stepCar(car, out.input, DT, world, P);
      t += DT;
      metres += Math.hypot(car.x - before.x, car.z - before.z);
      if (car.crash > before.crash + 0.12) {
        hits++;
        act({ t: 'hit', strength: car.crash });
      }
      tick += DT;
      if (tick >= 1) {
        tick = 0;
        act({ t: 'drove', m: metres });
        report.km += metres / 1000;
        metres = 0;
      }
      if (Math.hypot(car.x - spot.sx, car.z - spot.sz) < 5.5 && Math.abs(car.speed) < 1.4) return { ok: true, seconds: t - t0, hits };
      // No progress for 20 s: a stuck spot; lifted back onto the road like the player's "Till vägen".
      if (out.along > best + 2) {
        best = out.along;
        lastProgress = t;
      }
      if (t - lastProgress > 20) {
        if (!report.firstTrail) report.firstTrail = { near: name, trail: trail.slice(), route: r.points.length };
        report.stuck.push({ near: name, x: Math.round(car.x), z: Math.round(car.z), v: Math.round(car.speed * 10) / 10, onRoad: car.onRoad, off: Math.round(out.off), left: Math.round(out.left), along: Math.round(out.along), best: Math.round(best), hit: world.collide(car.x, car.z, 1).hit, input: out.input });
        const s = snapToRoad(graph, car.x, car.z, 400, { mainOnly: true }) || snapToRoad(graph, car.x, car.z, 400);
        if (s) car = { ...car, x: s.x, z: s.z, speed: 0, steer: 0, drift: 0 };
        lastProgress = t;
      }
      // Off the route a while: a new one, like the GPS.
      offFor = out.off > 22 ? offFor + DT : 0;
      if (offFor > 1.5) {
        const nr = route(graph, { x: car.x, z: car.z, heading: car.heading }, { x: spot.sx, z: spot.sz });
        if (nr) {
          r = nr;
          turns = routeTurns(r);
          d.hint = 0;
          best = 0;
        }
        offFor = 0;
      }
    }
    report.stuck.push({ near: name, x: Math.round(car.x), z: Math.round(car.z), timeout: true });
    return { ok: false };
  }

  for (let j = 0; j < jobs; j++) {
    // Low on fuel: the nearest petrol station first.
    if (activeCar(state).fuel < 0.25) {
      const fuel = places.filter((p) => p.kind === 'fuel').sort((a, b) => Math.hypot(a.sx - car.x, a.sz - car.z) - Math.hypot(b.sx - car.x, b.sz - car.z))[0];
      if (fuel && leg(fuel, fuel.name).ok) {
        act({ t: 'refuel' });
        report.refuels++;
      }
    }
    const board = makeBoard({ graph, places, homes, level: state.level, near: { x: car.x, z: car.z } }, `${seed}:${j}`, 3);
    const job = board[0];
    if (!job) {
      report.failed++;
      continue;
    }
    if (!leg(job.from, job.from.name || job.from.kind).ok) {
      report.failed++;
      continue;
    }
    const drop = leg(job.to, job.to.name);
    if (!drop.ok) {
      report.failed++;
      continue;
    }
    const stars = starsFor(job, drop.seconds, drop.hits, activeCar(state).condition);
    const fare = jobPay(job.kind, job.km, state.level, stars);
    const tip = tipFor(job, stars, drop.hits, fare);
    const before = state.money;
    act({ t: 'jobDone', kind: job.kind, km: job.km, stars, tip, hits: drop.hits });
    report.earned += state.money - before;
    report.done++;
    report.stars += stars;
    report.hits += drop.hits;
  }
  report.seconds = Math.round(t);
  report.level = state.level;
  report.money = state.money;
  report.perHour = Math.round((report.earned / Math.max(1, t)) * 3600);
  report.km = Math.round(report.km * 10) / 10;
  return report;
}

// Run from the command line: both towns, the seeds, a table, and the reports kept in tools/cache/.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const arg = (k, v) => {
    const i = process.argv.indexOf(k);
    return i > 0 ? Number(process.argv[i + 1]) : v;
  };
  const jobs = arg('--jobs', 12);
  const seeds = arg('--seeds', 3);
  const all = [];
  for (const id of ['norrkoping', 'knivsta']) {
    const town = loadTown(id);
    for (let s = 1; s <= seeds; s++) {
      const t0 = Date.now();
      const r = runBot(town, { seed: s, jobs });
      all.push(r);
      console.log(`${id} seed ${s}: ${r.done}/${jobs} jobs, ${r.failed} failed, ${(r.stars / Math.max(1, r.done)).toFixed(1)} stars, ${r.hits} hits, ${r.km} km in ${Math.round(r.seconds / 60)} min, ${r.earned} kr (${r.perHour} kr/h), level ${r.level}, ${r.refuels} refuels, ${r.stuck.length} stuck, ${r.unreachable.length} unreachable (${Date.now() - t0} ms)`);
      for (const st of r.stuck) console.log(`    stuck near ${st.near} at (${st.x}, ${st.z})${st.timeout ? ' (gave up)' : ''}`);
      for (const u of r.unreachable) console.log(`    no way to ${u.name} at (${u.x}, ${u.z})`);
    }
  }
  mkdirSync(join(ROOT, 'tools', 'cache'), { recursive: true });
  writeFileSync(join(ROOT, 'tools', 'cache', 'bot-report.json'), JSON.stringify(all, null, 1));
}
