// The jobs (step 8 of the plan): what a job is, where it starts and ends, how long it may take, and how many stars
// it earns. Pure: the job board, the place panels and the tests all make the same jobs from the same seed. The
// money itself is the rules' (`jobDone` in src/rules/game.js); this file only says what was done and how well.

import { route, snapToRoad } from './roads.js';
import { spotFor } from './places.js';
import { mulberry32, hash } from './rand.js';
import { signedArea } from './geom.js';
import { CARS } from '../data/cars.js';
import { FAST_BONUS } from '../data/economy.js';

// The kinds: the Swedish name, the icon, the level that opens it, where it starts, how far it goes (metres, as the
// crow flies), and the seconds it may take (a base plus a speed in m/s along the route).
// Shorter than they were (Robin, 2026-11-23: "Some drives are too long it feels like"): 1 100 m as the crow flies
// at most (it was 1 800, and 2 200 for a customer's car), and never a way round of more than `MAX_ROUTE`. And
// more time (Robin, 2026-11-23: a bonus "if you do it in half the time limit (and make it reasonably easy)"): the
// time is reckoned at 18 km/h or so, so half of it is a town's ordinary 35 to 40 km/h. Mine.
export const JOB_KINDS = {
  taxi: { name: 'Taxi', icon: '🚕', level: 1, from: ['station', 'airport', 'hotel', 'supermarket', 'home'], dist: [350, 1100], base: 30, speed: 5 },
  delivery: { name: 'Varuleverans', icon: '🛒', level: 1, from: ['supermarket'], dist: [300, 1000], base: 30, speed: 5 },
  food: { name: 'Matleverans', icon: '🍕', level: 1, from: ['food'], dist: [300, 900], base: 25, speed: 5.5, hot: true },
  pharmacy: { name: 'Medicin', icon: '💊', level: 2, from: ['pharmacy'], dist: [350, 1000], base: 30, speed: 5 },
  cardelivery: { name: 'Billeverans', icon: '🔑', level: 3, from: ['dealer'], dist: [450, 1300], base: 35, speed: 5 },
};
/** The longest way a job may be along the streets, metres. */
export const MAX_ROUTE = 1700;
/** A job done within this share of its time pays the bonus (Robin, 2026-11-23: "half the time limit"). */
export const FAST_SHARE = 0.5;
export { FAST_BONUS };
/** True when a job done in `seconds` earns the bonus. */
export const fastFor = (job, seconds) => seconds <= job.limit * FAST_SHARE;
export const RACE = { name: 'Gatulopp', icon: '🏁', level: 2 };

export const PASSENGERS = ['Anna', 'Erik', 'Maja', 'Lars', 'Elsa', 'Omar', 'Sara', 'Johan', 'Fatima', 'Nils', 'Ebba', 'Ali', 'Karin', 'Oskar', 'Lina', 'Ahmed', 'Ingrid', 'Mohammed', 'Saga', 'Viktor', 'Leila', 'Gustav', 'Alva', 'Hassan'];

function centroidOf(p) {
  let x = 0;
  let z = 0;
  for (let i = 0; i < p.length; i += 2) {
    x += p[i];
    z += p[i + 1];
  }
  return [(x * 2) / p.length, (z * 2) / p.length];
}

/**
 * The homes with an address (where the passengers live and the groceries go): { id, kind: 'home', name (the
 * address), b, x, z, sx, sz, heading, road }, each with a drive-in spot on its street. Up to `max`, in the file's
 * order, so every phone has the same.
 */
export function homesOf(town, graph, free = () => true, max = 500) {
  const out = [];
  town.buildings.forEach((b, i) => {
    if (out.length >= max || !b.a || b.o || b.n || b.c > 5) return;
    const area = Math.abs(signedArea(b.p));
    if (area < 40 || area > 3000) return;
    const [x, z] = centroidOf(b.p);
    const spot = spotFor(graph, x, z, 45);
    if (!spot || !free(spot.x, spot.z)) return;
    out.push({ id: `home:${i}`, kind: 'home', name: b.a, b: i, x, z, sx: spot.x, sz: spot.z, heading: spot.heading, road: spot.road });
  });
  return out;
}

const pick = (list, rng) => list[Math.floor(rng() * list.length)];

/** A drive-in spot as the route finder wants it. */
const at = (s) => ({ x: s.sx, z: s.sz });

/**
 * One job of a kind: { id, kind, from, to, length (route metres), km, limit (seconds), who, model?, fragile, hot }
 * or null when the town has nowhere for it. `ctx`: { graph, places, homes, level, near: { x, z } }; `from` a place
 * to start at (a panel's job), else a start near `near`.
 */
export function makeJob(kind, ctx, seed, from = null) {
  const K = JOB_KINDS[kind];
  if (!K) return null;
  const rng = mulberry32(hash(`${kind}:${seed}`));
  const { graph, places, homes } = ctx;
  const near = ctx.near || { x: 0, z: 0 };
  let start = from;
  if (!start) {
    const pool = [];
    for (const k of K.from) {
      const list = k === 'home' ? homes : places.filter((p) => p.kind === k);
      for (const p of list) {
        const d = Math.hypot(p.sx - near.x, p.sz - near.z);
        if (d > 80 && d < 650) pool.push(p);
      }
    }
    if (!pool.length) {
      // Nothing near: the nearest of the kinds, wherever it is.
      const all = K.from.flatMap((k) => (k === 'home' ? homes : places.filter((p) => p.kind === k)));
      all.sort((a, b) => Math.hypot(a.sx - near.x, a.sz - near.z) - Math.hypot(b.sx - near.x, b.sz - near.z));
      if (all.length) pool.push(all[Math.min(all.length - 1, Math.floor(rng() * 3))]);
    }
    if (!pool.length) return null;
    start = pick(pool, rng);
  }
  // The end: a home (a place for a taxi now and then) at the kind's distance from the start.
  const [dMin, dMax] = K.dist;
  const ends = (kind === 'taxi' && rng() < 0.35 ? places.filter((p) => p.always) : homes).filter((h) => {
    const d = Math.hypot(h.sx - start.sx, h.sz - start.sz);
    return d >= dMin && d <= dMax && h.id !== start.id;
  });
  for (let tries = 0; tries < 12 && ends.length; tries++) {
    const end = ends.splice(Math.floor(rng() * ends.length), 1)[0];
    const r = route(graph, at(start), at(end));
    if (!r || r.length < 250 || r.length > MAX_ROUTE) continue;
    const limit = Math.round((K.base + r.length / K.speed) / 5) * 5;
    const job = {
      id: `${kind}:${seed}`,
      kind,
      from: start,
      to: end,
      length: Math.round(r.length),
      km: Math.round(r.length / 100) / 10,
      limit,
      fragile: !!K.fragile,
      hot: !!K.hot,
      who: kind === 'taxi' ? pick(PASSENGERS, rng) : null,
    };
    if (kind === 'cardelivery') {
      // A customer's car the player does not own yet: from the next levels up, never the Up.
      const lv = ctx.level || 1;
      const cars = CARS.filter((c) => c.id !== 'up' && c.price > 0 && c.level > lv - 2 && c.level <= lv + 8);
      job.model = (cars.length ? pick(cars, rng) : CARS[1]).id;
    }
    return job;
  }
  return null;
}

/** The kinds the driver's level opens. */
export const kindsFor = (level) => Object.keys(JOB_KINDS).filter((k) => JOB_KINDS[k].level <= level);

/** Up to n jobs near the car for the job board, of different kinds where the level allows. */
export function makeBoard(ctx, seed, n = 3) {
  const kinds = kindsFor(ctx.level || 1);
  const rng = mulberry32(hash(`board:${seed}`));
  const out = [];
  const order = kinds.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (let i = 0; out.length < n && i < n * 3; i++) {
    const kind = order[i % order.length];
    const job = makeJob(kind, ctx, `${seed}:${i}`);
    if (job && !out.some((j) => j.from.id === job.from.id)) out.push(job);
  }
  return out;
}

/**
 * The stars for a job done in `seconds`: three within 80% of the time, two within the time, one within 140%, else
 * none. A hit costs nothing (Robin, 2026-11-23: "Remove the reward cost for hitting your car into things during
 * missions. Its not fun"), and neither does a worn car.
 */
export function starsFor(job, seconds, hits = 0, condition = 1) {
  const t = seconds / Math.max(1, job.limit);
  return t <= 0.8 ? 3 : t <= 1 ? 2 : t <= 1.4 ? 1 : 0;
}

/** A taxi's tip: a tenth of the fare for three stars (a hit costs nothing). */
export const tipFor = (job, stars, hits, fare) => (job.kind === 'taxi' && stars === 3 ? Math.round(fare / 100) * 10 : 0);

const RACE_NAMES = ['Centrumvarvet', 'Kvarterssprinten', 'Stora rundan'];

/**
 * The town's street races: three loops of five checkpoints at junctions round a point near the centre, each with
 * its route, its length and its par time (an average of 45 km/h): { id, name, checkpoints [{ x, z }], route, length,
 * par }. The same for every player of the town.
 */
export function raceCourses(town, graph) {
  const junctions = graph.nodes.filter((n) => n.degree >= 3 && n.out.some((o) => ['major', 'street'].includes(graph.edges[o.e].road.k)));
  const races = [];
  const R = Math.min(520, (town.radius || 700) * 0.55);
  for (let i = 0; races.length < 3 && i < 12; i++) {
    const rng = mulberry32(hash(`race:${town.id}:${i}`));
    const cx = (rng() - 0.5) * R * 0.6;
    const cz = (rng() - 0.5) * R * 0.6;
    const radius = R * (0.45 + 0.4 * rng());
    const a0 = rng() * Math.PI * 2;
    const cps = [];
    for (let k = 0; k < 5; k++) {
      const a = a0 + (k / 5) * Math.PI * 2;
      const tx = cx + Math.cos(a) * radius;
      const tz = cz + Math.sin(a) * radius;
      let best = null;
      let bestD = 140;
      for (const n of junctions) {
        const d = Math.hypot(n.x - tx, n.z - tz);
        if (d < bestD && !cps.some((c) => Math.hypot(c.x - n.x, c.z - n.z) < 120)) {
          bestD = d;
          best = n;
        }
      }
      if (best) cps.push({ x: best.x, z: best.z });
    }
    if (cps.length < 4) continue;
    // The route through them and back to the start; every leg must exist.
    const points = [];
    const roads = [];
    let length = 0;
    let ok = true;
    for (let k = 0; k < cps.length; k++) {
      const a = cps[k];
      const b = cps[(k + 1) % cps.length];
      const r = route(graph, a, b);
      if (!r) {
        ok = false;
        break;
      }
      const skip = points.length ? 2 : 0;
      for (let j = skip; j < r.points.length; j += 2) {
        points.push(r.points[j], r.points[j + 1]);
        roads.push(r.roads[j / 2]);
      }
      length += r.length;
    }
    if (!ok || length < 1000 || length > 4000) continue;
    const name = RACE_NAMES[races.length];
    races.push({ id: `${town.id}:race${races.length}`, name, checkpoints: cps, route: { points, roads, length, edges: [], wrongWay: false }, length: Math.round(length), par: Math.round(length / 12.5 / 5) * 5 });
  }
  return races;
}

/**
 * Where a race starts: on its first checkpoint, facing along the course (Robin, 2026-11-20: "When i entered a race,
 * the race was actually going the other direction ... it should fade to black, then start me in the right
 * direction"). The heading is along the route's first stretch of 6 m or more.
 */
export function raceStart(race) {
  const p = race.route.points;
  let i = 2;
  while (i + 2 < p.length && Math.hypot(p[i] - p[0], p[i + 1] - p[1]) < 6) i += 2;
  return { x: p[0], z: p[1], heading: Math.atan2(p[i] - p[0], -(p[i + 1] - p[1])) };
}

/** The stars for a race: three at par or better, two within 20% over, one within 50%. */
export function raceStars(race, seconds) {
  const t = seconds / race.par;
  return t <= 1 ? 3 : t <= 1.2 ? 2 : t <= 1.5 ? 1 : 0;
}

/** Whether (x, z) is on a drivable road near a spot, for a test. */
export const nearRoad = (graph, x, z, r = 5) => !!snapToRoad(graph, x, z, r);

// ---- The jobs of a vehicle's own (Robin, 2026-11-21: "Do 4, 5 and 8"; 5 was "Jobs for the new vehicles. Bus
// routes with passengers, ice-cream selling in the parks with the ice-cream van, mowing a park with the mower,
// limousine fares that pay more"). A tour is a round of stops (the bus: the town's sights; the ice-cream van:
// parks), or a lawn to mow (so many metres driven on the grass of a park). Offered only to who drives the vehicle.
// The limousine's fare is a taxi job the rules pay double. Pure; the numbers are mine.
export const TOUR_KINDS = {
  bus: { name: 'Sightseeingtur', icon: '🚌', model: 'buss', stops: 4, stopWord: 'Hållplats', wait: 2.2, arrive: 'Turisterna kliver av och på.' },
  ice: { name: 'Glassrunda', icon: '🍦', model: 'glassbil', stops: 4, stopWord: 'Park', wait: 3, arrive: 'Barnen köper glass!' },
  mow: { name: 'Klipp gräset', icon: '🌱', model: 'mower', metres: 220 },
};
/** The tour a vehicle does, or null. */
export const tourOf = (modelId) => Object.keys(TOUR_KINDS).find((k) => TOUR_KINDS[k].model === modelId) || null;

/** The parks worth a stop: [{ id, name, x, z (its middle), sx, sz (a spot on a street by it) }], biggest first. */
export function parksOf(town, graph, free = () => true, max = 60) {
  const out = [];
  const parks = (town.areas || []).filter((a) => a.k === 'park' && a.p && a.p.length >= 6).map((a) => ({ a, size: Math.abs(signedArea(a.p)) })).filter((p) => p.size >= 2500).sort((a, b) => b.size - a.size);
  for (const p of parks) {
    if (out.length >= max) break;
    const [x, z] = centroidOf(p.a.p);
    const spot = spotFor(graph, x, z, 160);
    if (!spot || !free(spot.x, spot.z)) continue;
    if (out.some((o) => Math.hypot(o.sx - spot.x, o.sz - spot.z) < 150)) continue;
    out.push({ id: `park:${out.length}`, name: `parken vid ${spot.road.n || 'gatan'}`, x, z, sx: spot.x, sz: spot.z, size: p.size });
  }
  return out;
}

/**
 * A tour of a kind: { kind, tour: true, from, to (its first and last stop, for the board), stops: [{ name, sx, sz }],
 * km, limit, park (to mow: { x, z }), metres } or null when the town has not the places. `ctx`: { places, parks,
 * near: { x, z } }.
 */
export function makeTour(kind, ctx, seed = 0) {
  const K = TOUR_KINDS[kind];
  if (!K) return null;
  const near = ctx.near || { x: 0, z: 0 };
  const rng = mulberry32(hash(`tour:${kind}:${seed}`));
  const d = (a, b) => Math.hypot(a.sx - b.sx, a.sz - b.sz);
  if (kind === 'mow') {
    const parks = (ctx.parks || []).slice().sort((a, b) => Math.hypot(a.sx - near.x, a.sz - near.z) - Math.hypot(b.sx - near.x, b.sz - near.z));
    const p = parks[Math.floor(rng() * Math.min(3, parks.length))];
    if (!p) return null;
    return { id: `tour:mow:${seed}`, kind, tour: true, from: p, to: p, stops: [p], park: { x: p.x, z: p.z }, metres: K.metres, km: 0.3, limit: 240 };
  }
  const pool = kind === 'bus' ? (ctx.places || []).filter((p) => p.kind === 'sight') : ctx.parks || [];
  if (pool.length < 3) return null;
  // The first stop: one of the three nearest; then the nearest not yet visited, each time.
  const byNear = pool.slice().sort((a, b) => Math.hypot(a.sx - near.x, a.sz - near.z) - Math.hypot(b.sx - near.x, b.sz - near.z));
  const stops = [byNear[Math.floor(rng() * Math.min(3, byNear.length))]];
  while (stops.length < Math.min(K.stops, pool.length)) {
    const last = stops[stops.length - 1];
    const rest = pool.filter((p) => !stops.includes(p) && d(p, last) > 120).sort((a, b) => d(a, last) - d(b, last));
    if (!rest.length) break;
    stops.push(rest[Math.floor(rng() * Math.min(2, rest.length))]);
  }
  if (stops.length < 3) return null;
  let m = Math.hypot(stops[0].sx - near.x, stops[0].sz - near.z);
  for (let i = 1; i < stops.length; i++) m += d(stops[i], stops[i - 1]);
  const km = Math.round((m * 1.3) / 100) / 10;
  return { id: `tour:${kind}:${seed}`, kind, tour: true, from: stops[0], to: stops[stops.length - 1], stops, km, limit: Math.round(km * 1000 / 6 + stops.length * 12) };
}
