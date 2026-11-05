// How easily the car gets stuck on what it hits (Robin, 2026-11-05: "When you hit cars/walls etc you get stuck very
// easily and its hard to move"). Drives into walls, trees, parked cars and traffic in a real town the way a player
// does with the tap controls, then tries to get free the way a player would: steer away first, then back up with
// taps on BRAKE and go again with taps on GAS. Reports how often the car is free in time, the seconds and the taps
// it took, and the hits counted on the way (each one costs the car's condition and a job's stars).
//
//   node tools/dev/stuck.mjs              Norrköping, 300 hits at each speed
//   node tools/dev/stuck.mjs knivsta 500
//   --trace prints the first failures step by step (ALL=1 any three); DBG=<seconds> prints the car round that time
import { buildWorld } from '../../src/sim/world.js';
import { buildRoadGraph } from '../../src/sim/roads.js';
import { createTraffic, withTraffic } from '../../src/sim/traffic.js';
import { newCar, stepCar, CAR } from '../../src/sim/car.js';
import { CARS, physicsOf } from '../../src/data/cars.js';
import { NOTCHES, REVERSE_KMH } from '../../src/ui/controls.js';
import { mulberry32 } from '../../src/sim/rand.js';
import { loadTown } from '../bot.mjs';

const DT = 1 / 60;
const id = process.argv[2] || 'norrkoping';
const trials = Number(process.argv[3] || 300);
const town = loadTown(id);
const world = buildWorld(town);
const graph = buildRoadGraph(town.roads);
const P = physicsOf(CARS[0], {}, CAR);
const rng = mulberry32(7);

function speedOf(notch) {
  return (notch < 0 ? REVERSE_KMH : NOTCHES[notch]) / 3.6;
}

/** One hit and the way out of it; `w` the world the car drives in (with or without traffic). */
function trial(w, start, notch0, onStep) {
  let car = newCar(start);
  car.speed = speedOf(notch0) * 0.9;
  let notch = notch0;
  let t = 0;
  let hitAt = null;
  let hitPos = null;
  let steer = 0;
  let taps = 0;
  let hits = 0;
  let lastCrash = -9;
  let phase = 'in';
  let phaseAt = 0;
  let nextTap = 0;
  let pinned = 0;
  const trail = [];
  while (t < 14) {
    if (Math.round(t * 60) % 15 === 0) trail.push(`${t.toFixed(2)} ${phase} n${notch} v${car.speed.toFixed(1)} (${car.x.toFixed(1)},${car.z.toFixed(1)}) h${((car.heading * 180) / Math.PI).toFixed(0)} st${steer} b${car.blocked || 0} cr${car.crash.toFixed(2)}`);
    if (onStep) onStep(t, car);
    const before = car;
    if (process.env.DBG && t > Number(process.env.DBG) && t < Number(process.env.DBG) + 0.3) console.log('step', t.toFixed(3), phase, notch, JSON.stringify(car));
    car = stepCar(car, { steer, cruise: speedOf(notch), stop: false }, DT, w, P);
    t += DT;
    if (car.crash > before.crash + 0.12 && t - lastCrash > 0.6) {
      hits++;
      lastCrash = t;
    }
    // The controls' own rule after a block, when the car reports one (main.js does the same).
    if (car.blocked && Math.sign(notch) === car.blocked) notch = 0;
    if (!hitAt && car.crash > 0.02) {
      hitAt = t;
      hitPos = { x: car.x, z: car.z };
      phase = 'react';
      phaseAt = t;
    }
    if (!hitAt) {
      if (t > 4) return null; // drove past it: no hit to learn from
      continue;
    }
    const away = Math.hypot(car.x - hitPos.x, car.z - hitPos.z);
    if (away > 8 && Math.abs(car.speed) > 1.5) return { free: true, seconds: t - hitAt, taps, hits, trail, start };
    pinned = Math.abs(car.speed) < 0.5 ? pinned + DT : 0;
    // The player: half a second to see it; stopped dead, back up (taps on BRAKE until it backs up), else steer away
    // from what was hit with the speed kept, and back up if that does not get it off; then go again.
    if (phase === 'react' && t - phaseAt > 0.5 && pinned > 0.3) {
      // Stopped dead: back up at once.
      steer = rng() < 0.5 ? -1 : 1;
      phase = 'back';
      phaseAt = t;
    } else if (phase === 'react' && t - phaseAt > 0.5) {
      const n = w.collide(car.x, car.z, 1.6);
      const rx = Math.cos(car.heading);
      const rz = Math.sin(car.heading);
      const side = n.hit ? n.nx * rx + n.nz * rz : 0;
      steer = Math.abs(side) > 0.15 ? Math.sign(side) : rng() < 0.5 ? -1 : 1;
      phase = 'steer';
      phaseAt = t;
    } else if (phase === 'steer' && t - phaseAt > 0.8 && pinned <= 0.3) {
      steer = 0; // turned off it: straight on (held at full lock it drove in circles)
    }
    if (phase === 'steer' && t - phaseAt > 1.5 && pinned > 0.3) {
      phase = 'back';
      phaseAt = t;
    } else if (phase === 'back') {
      if (notch >= 0 && t > nextTap) {
        notch--;
        taps++;
        nextTap = t + 0.25;
      }
      if (notch < 0) {
        steer = -steer || 1;
        phase = 'backing';
        phaseAt = t;
      }
    } else if (phase === 'backing' && t - phaseAt > 1.5) {
      phase = 'go';
      phaseAt = t;
      steer = -steer;
    } else if (phase === 'go') {
      if (notch < 1 && t > nextTap) {
        notch = notch < 0 && goJump ? 1 : notch + 1;
        taps++;
        nextTap = t + 0.25;
      }
      if (notch >= 1) {
        phase = 'steer';
        phaseAt = t;
      }
    }
  }
  return { free: false, seconds: 14 - hitAt, taps, hits, trail, start };
}
// The controls' rule that a tap on GAS while backing up goes forward at once; `--two-taps` for the rule before it.
const goJump = !process.argv.includes('--two-taps');

/** A start on a road of the main network, facing something solid 6 to 20 m off. */
function startNearSomething() {
  const edges = graph.edges.filter((e) => e.main && e.len > 20);
  for (let tries = 0; tries < 200; tries++) {
    const e = edges[Math.floor(rng() * edges.length)];
    const k = Math.floor(rng() * (e.pts.length / 2 - 1));
    const f = rng();
    const x = e.pts[k * 2] + (e.pts[k * 2 + 2] - e.pts[k * 2]) * f;
    const z = e.pts[k * 2 + 1] + (e.pts[k * 2 + 3] - e.pts[k * 2 + 1]) * f;
    if (world.collide(x, z, 1.6).hit) continue;
    const h0 = rng() * Math.PI * 2;
    for (let a = 0; a < 16; a++) {
      const h = h0 + (a / 16) * Math.PI * 2;
      for (let d = 6; d <= 20; d += 1) {
        if (world.collide(x + Math.sin(h) * d, z - Math.cos(h) * d, 0.4).hit) return { x, z, heading: h };
      }
    }
  }
  return null;
}

function summary(name, rs) {
  const got = rs.filter(Boolean);
  if (process.argv.includes('--trace')) for (const r of got.filter((g) => process.env.ALL || !g.free).slice(0, 3)) console.log(JSON.stringify(r.start), '\n  ' + r.trail.join('\n  '));
  const free = got.filter((r) => r.free);
  const avg = (l, k) => (l.length ? l.reduce((s, r) => s + r[k], 0) / l.length : 0);
  const quick = free.filter((r) => r.seconds < 6).length;
  console.log(`${name}: ${got.length} hits; free ${free.length} (${Math.round((free.length / got.length) * 100)}%), within 6 s ${quick} (${Math.round((quick / got.length) * 100)}%); ${avg(free, 'seconds').toFixed(1)} s and ${avg(got, 'taps').toFixed(1)} taps on average; ${avg(got, 'hits').toFixed(2)} hits counted per bump`);
}

// Walls, trees and parked cars, at the two speeds a player drives the streets.
for (const notch of [2, 3]) {
  const rs = [];
  for (let i = 0; i < trials; i++) {
    const s = startNearSomething();
    if (s) rs.push(trial(world, s, notch));
  }
  summary(`${id}, walls, trees, parked cars at ${NOTCHES[notch]} km/h`, rs);
}

// Traffic: into the back or the side of a moving car.
{
  const rs = [];
  for (let i = 0; i < Math.round(trials / 3); i++) {
    const traffic = createTraffic(graph, { seed: 100 + i, count: 1 });
    const anchor = graph.edges.find((e) => e.main && e.len > 60 && e.road.k === 'street');
    const near = { x: anchor.pts[0], z: anchor.pts[1], heading: 0, speed: 0 };
    traffic.step(DT, near, []);
    const tc = traffic.cars[0];
    if (!tc) continue;
    const side = i % 2 === 0;
    // Behind it in its lane, or beside it coming in at 50°.
    const back = side ? 4 : 14;
    const a = side ? (i % 4 === 0 ? 0.9 : -0.9) : 0;
    const h = Math.atan2(tc.dx, -tc.dz) + a;
    const start = { x: tc.x - tc.dx * back - Math.sin(h) * (side ? 6 : 0), z: tc.z - tc.dz * back + Math.cos(h) * (side ? 6 : 0), heading: h };
    const w = withTraffic(world, traffic);
    let last = 0;
    rs.push(
      trial(w, start, 3, (t, car) => {
        const steps = Math.round((t - last) / DT);
        for (let k = 0; k < steps; k++) traffic.step(DT, car, []);
        last += steps * DT;
      }),
    );
  }
  summary(`${id}, traffic (back and side) at 50 km/h`, rs);
}
