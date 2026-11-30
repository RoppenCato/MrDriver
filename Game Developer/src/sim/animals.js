// The animals that live (Robin, 2026-11-30: "Nothing moves: a flamingo does not walk, a gator does not slide into
// the water or cross the road. You drive straight through the animals. They are not in the way."). The flamingos
// and alligators of a warm town (sim/florida.js says where they are at home) are awake when he is near:
//
//   a flamingo stands on one leg, feeds, takes a few slow steps about its place, and runs off from a car or a
//   boat that comes close, keeping to the water or to the land as it was;
//   an alligator basks. One on a bank slides into the water when he comes close, swims a while and climbs back.
//   One on the verge of the road crosses it now and then, slowly, and the traffic waits for it.
//
// And by the beaches and out at sea (Robin, 2026-11-30: "people tanning, chilling, bathing", "Add some life in the
// water like dolphins and sharks"):
//
//   a bather bobs in the shallows, wades or swims a few metres now and then, and gets out of a fast boat's way;
//   the dolphins of a pod swim together about their part of the sea, come up to breathe in a roll and leap now and
//   then; a boat going fast draws them: they run beside it and leap the more;
//   a shark goes round its place with its fin out of the water, dives from a boat that comes at it fast, and comes
//   to circle a boat that lies still.
//
// They are in the way: a car is stopped by an alligator, a flamingo, a domino table (`withAnimals`). Each animal
// has its own stream of numbers from the town's seed, so a town's animals do the same things on every phone.
// Pure: no clock but the steps it is given.
import { mulberry32, hash } from './rand.js';

// How near he must be for them to wake, run or slide, and how fast each goes (m/s). Mine.
export const ANIMAL = {
  wake: 340, fleeAt: 11, slideAt: 10, flamingoWalk: 0.55, flamingoRun: 3.6, gatorCrawl: 1.7, gatorSwim: 1.0, gatorCross: 0.85, crossFrom: 24, crossTo: 170, flyFrom: 5, flyAt: 16, flySpeed: 8.5, flyHigh: 7, honk: 70,
  // A bather: how fast it wades, swims and gets out of the way, and of what (a boat within `dodgeAt` at `dodgeFrom`).
  wade: 0.45, swim: 0.75, dodge: 1.8, dodgeAt: 16, dodgeFrom: 3,
  // A pod of dolphins: its own pace, how far it roams, the boat that draws it (within `podJoin`, over `podFrom`
  // m/s) and how fast it can run with it; how high a leap is and how long a roll and a leap take.
  podCruise: 2.3, podRoam: 170, podJoin: 80, podFrom: 5, podMax: 24, podAhead: 11, leapHigh: 1.6, roll: 1.4, leap: 1.15,
  // A shark: its pace round its place and round a boat, the boat it dives from (within `sharkDive` over
  // `sharkFrom` m/s), the still boat it comes to (within `sharkCome`, under `sharkStill` m/s, after `sharkWait` s).
  sharkCruise: 1.5, sharkCircle: 2.4, sharkDive: 13, sharkFrom: 6, sharkCome: 70, sharkStill: 2.5, sharkWait: 3, sharkRing: 9.5,
};
const LIVE = new Set(['flamingo', 'gator', 'bather', 'dolphin', 'shark']);
const CELL = 80;

const turn = (from, to, max) => {
  let d = to - from;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return from + Math.max(-max, Math.min(max, d));
};
const headingTo = (x, z, tx, tz) => Math.atan2(tx - x, -(tz - z));

/**
 * The live animals of a town. `wild` is sim/florida.js's list; `world` the town's (waterAt, free). Returns
 * { list, step(dt, player), near(x, z, r, out), onRoad(), pushOut(x, z, r) }. An animal: { k, id, x, z, rot (its
 * heading, as a car's), s, state, pose (a flamingo: 0 standing, 1 feeding), moving, gait (its legs' clock),
 * sunk (an alligator: 0 on land .. 1 swimming), croc, inWater, hx, hz (its home); a bather's `deep`; a dolphin's
 * `alt` (its middle over the water, under it when negative), `pitch` (its nose up) and `leap`; a shark's `depth`
 * (0 its fin out .. 1 dived) }. `player`: { x, z, speed, heading, afloat (true in a boat) }.
 */
export function createAnimals(wild, world, { seed = 1, solids = [] } = {}) {
  const wet = (x, z) => world.waterAt(x, z) !== null;
  const list = [];
  const grid = new Map();
  const cellOf = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  const pods = new Map();
  const FIRST = { gator: 'bask', flamingo: 'stand', bather: 'bob', dolphin: 'under', shark: 'patrol' };
  (wild || []).forEach((w, i) => {
    if (!LIVE.has(w.k)) return;
    const rng = mulberry32(hash(`animal:${seed}:${i}`));
    const a = { ...w, n: list.length, alt: 0, hx: w.x, hz: w.z, hrot: w.rot, state: w.k === 'gator' && w.low ? 'swim' : w.k === 'flamingo' && w.pose ? 'feed' : FIRST[w.k], pose: w.pose || 0, t: 1 + rng() * (w.k === 'gator' ? 40 : 7), gait: rng() * 6, sunk: w.low ? 1 : 0, moving: false, dir: w.rot, side: 0, rng };
    if (w.k === 'dolphin') {
      // The pod it swims in: the pod has the way and the pace, each dolphin its place in it and its own breath.
      let pod = pods.get(w.pod);
      if (!pod) pods.set(w.pod, (pod = { x: w.x, z: w.z, hx: w.x, hz: w.z, dir: w.rot, rot: w.rot, v: ANIMAL.podCruise, t: 2 + rng() * 6, joy: 0, stamp: -1, rng, turn: rng() < 0.5 ? 1 : -1, roam: w.roam || ANIMAL.podRoam }));
      a.podOf = pod;
      a.alt = -1;
      a.pitch = 0;
      a.arc = 0;
      a.leap = false;
      a.c = rng() * 5;
    } else if (w.k === 'shark') {
      a.depth = 0;
      a.turn = rng() < 0.5 ? 1 : -1;
      a.near = 0;
    }
    list.push(a);
    a.cell = cellOf(a.x, a.z);
    if (!grid.has(a.cell)) grid.set(a.cell, []);
    grid.get(a.cell).push(a);
  });
  /** A roamer (a dolphin, a shark) is kept where it is now, not where it is at home. */
  const moved = (a) => {
    const key = cellOf(a.x, a.z);
    if (key === a.cell) return;
    const old = grid.get(a.cell);
    old.splice(old.indexOf(a), 1);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(a);
    a.cell = key;
  };
  // The open sea, for those that live in it: clear of the shores and inside the map.
  const wb = world.bounds;
  const open = (x, z) => (wb ? x > wb.minX + 40 && x < wb.maxX - 40 && z > wb.minZ + 40 && z < wb.maxZ - 40 : true) && (world.openSea ? world.openSea(x, z, 8) : wet(x, z));
  // What stands still and is in the way (a domino table, a camp on a beach, a lifeguard's tower), by the same cells.
  const solidGrid = new Map();
  for (const s of solids) {
    const key = cellOf(s.x, s.z);
    if (!solidGrid.has(key)) solidGrid.set(key, []);
    solidGrid.get(key).push(s);
  }
  let tick = 0;

  /** The animals at home within r of (x, z), and those that have wandered a little further (a cell to spare). */
  function near(x, z, r, out = []) {
    out.length = 0;
    const i0 = Math.floor((x - r) / CELL) - 1;
    const i1 = Math.floor((x + r) / CELL) + 1;
    const j0 = Math.floor((z - r) / CELL) - 1;
    const j1 = Math.floor((z + r) / CELL) + 1;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const cell = grid.get(`${i},${j}`);
        if (!cell) continue;
        for (const a of cell) if ((a.x - x) * (a.x - x) + (a.z - z) * (a.z - z) <= r * r) out.push(a);
      }
    }
    return out;
  }

  /** A step along its heading, if the ground there is the animal's own (water or land); else it turns aside. */
  function go(a, v, dt, ok) {
    a.rot = turn(a.rot, a.dir, dt * 5);
    const nx = a.x + Math.sin(a.rot) * v * dt;
    const nz = a.z - Math.cos(a.rot) * v * dt;
    if (ok && !ok(nx, nz)) {
      a.dir += (a.rng() < 0.5 ? 1 : -1) * (0.9 + a.rng());
      return false;
    }
    a.x = nx;
    a.z = nz;
    return true;
  }

  /** Up it goes: away from (x, z), round over its place, and down again where it stood. */
  function takeOff(a, x, z) {
    a.state = 'fly';
    a.t = 9 + a.rng() * 6;
    a.dir = headingTo(x, z, a.x, a.z) + (a.rng() - 0.5) * 0.7;
    a.rot = a.dir;
    a.turn = a.rng() < 0.5 ? 1 : -1;
    a.high = ANIMAL.flyHigh + a.rng() * 5;
    a.round = 16 + a.rng() * 12;
  }

  function stepFlamingo(a, dt, p, d, fast) {
    const own = a.inWater ? wet : (x, z) => !wet(x, z) && world.free(x, z, 0.4);
    if (a.state === 'fly') {
      // In the air: out and round its place, then home and down. No ground holds it.
      a.t -= dt;
      const home = Math.hypot(a.hx - a.x, a.hz - a.z);
      const landing = a.t <= 0;
      if (landing) a.dir = headingTo(a.x, a.z, a.hx, a.hz);
      else if (home > a.round) a.dir = headingTo(a.x, a.z, a.hx, a.hz) + a.turn * 1.25; // round it, not over it
      a.rot = turn(a.rot, a.dir, dt * 1.6);
      const v = landing ? Math.min(ANIMAL.flySpeed, 2 + home * 0.8) : ANIMAL.flySpeed;
      a.x += Math.sin(a.rot) * v * dt;
      a.z -= Math.cos(a.rot) * v * dt;
      const want = landing ? Math.min(a.high, home * 0.55) : a.high;
      a.alt += Math.max(-dt * 4, Math.min(dt * 3.2, want - a.alt));
      a.gait += dt * 16;
      a.moving = true;
      a.pose = 0;
      if (landing && home < 1.2) {
        a.x = a.hx;
        a.z = a.hz;
        a.alt = 0;
        a.state = 'stand';
        a.t = 4 + a.rng() * 6;
        a.rot = a.hrot;
      }
      return;
    }
    // A car or a boat coming fast: it takes off. Coming slowly: it runs a few steps.
    if (d < ANIMAL.flyAt && Math.abs(p.speed || 0) > ANIMAL.flyFrom) {
      takeOff(a, p.x, p.z);
      return;
    }
    if (d < ANIMAL.fleeAt && fast && a.state !== 'flee') {
      a.state = 'flee';
      a.t = 1.5 + a.rng() * 1.3;
      a.dir = headingTo(p.x, p.z, a.x, a.z) + (a.rng() - 0.5) * 0.9;
    }
    a.t -= dt;
    if (a.state === 'flee') {
      go(a, ANIMAL.flamingoRun, dt, own);
      if (a.t <= 0) {
        a.state = 'stand';
        a.t = 3 + a.rng() * 5;
        a.away = true;
      }
    } else if (a.state === 'walk') {
      const left = Math.hypot(a.tx - a.x, a.tz - a.z);
      if (left < 0.3 || a.t <= 0) {
        a.state = a.rng() < 0.45 ? 'feed' : 'stand';
        a.t = 3 + a.rng() * 8;
      } else {
        a.dir = headingTo(a.x, a.z, a.tx, a.tz);
        go(a, ANIMAL.flamingoWalk, dt, own);
      }
    } else if (a.t <= 0) {
      // A few steps about its place (back to it, if it ran off), or a change between standing and feeding.
      const r = a.rng();
      let walks = false;
      if (r < 0.45 || a.away) {
        for (let tries = 0; tries < 6 && !walks; tries++) {
          const tx = a.hx + (a.rng() - 0.5) * 7;
          const tz = a.hz + (a.rng() - 0.5) * 7;
          if (!own(tx, tz)) continue;
          a.tx = tx;
          a.tz = tz;
          a.state = 'walk';
          a.t = 14;
          a.away = false;
          walks = true;
        }
      }
      if (!walks) {
        a.state = r < 0.75 ? 'feed' : 'stand';
        a.t = 3 + a.rng() * 8;
      }
    }
    a.pose = a.state === 'feed' ? 1 : 0;
    a.moving = a.state === 'walk' || a.state === 'flee';
    if (a.moving) a.gait += dt * (a.state === 'flee' ? 13 : 5);
  }

  function stepGator(a, dt, p, d, fast) {
    a.t -= dt;
    const crawlTo = (tx, tz, v) => {
      a.dir = headingTo(a.x, a.z, tx, tz);
      go(a, v, dt, null);
      return Math.hypot(tx - a.x, tz - a.z) < 0.5;
    };
    if (a.state === 'bask') {
      if (a.to && d < ANIMAL.slideAt && fast) {
        a.state = 'slide';
        a.t = 9;
      } else if (a.cross && a.t <= 0) {
        // Over the road, when he is near enough to see it and far enough not to be in the way already.
        if (d > ANIMAL.crossFrom && d < ANIMAL.crossTo) {
          a.state = 'cross';
          a.t = 60;
        } else a.t = 3 + a.rng() * 6;
      }
    } else if (a.state === 'slide') {
      const there = crawlTo(a.to[0], a.to[1], ANIMAL.gatorCrawl);
      if (there || a.t <= 0) {
        a.state = 'swim';
        a.t = 14 + a.rng() * 18;
        a.dir = a.rot + (a.rng() - 0.5);
      }
    } else if (a.state === 'swim') {
      // A slow turn about its place; out of the way of a boat that comes straight at it.
      if (d < 7 && fast) a.dir = headingTo(p.x, p.z, a.x, a.z);
      else if (Math.hypot(a.x - (a.to ? a.to[0] : a.hx), a.z - (a.to ? a.to[1] : a.hz)) > 5) a.dir = headingTo(a.x, a.z, a.to ? a.to[0] : a.hx, a.to ? a.to[1] : a.hz);
      else a.dir += dt * 0.25;
      go(a, ANIMAL.gatorSwim * (d < 7 && fast ? 1.6 : 0.35), dt, wet);
      if (a.to && a.t <= 0 && d > 28) {
        a.state = 'climb';
        a.t = 12;
      }
    } else if (a.state === 'climb') {
      const there = crawlTo(a.hx, a.hz, ANIMAL.gatorCrawl * 0.8);
      if (there || a.t <= 0) {
        a.x = a.hx;
        a.z = a.hz;
        a.state = 'bask';
        a.t = 20 + a.rng() * 40;
        a.dir = a.hrot;
      }
    } else if (a.state === 'cross') {
      const [tx, tz] = a.side ? [a.hx, a.hz] : a.cross;
      // (It stops for a car that is nearly on it, and goes on when the car has stopped or passed.)
      const waits = d < 7 && fast && !a.hurry;
      const there = waits ? false : crawlTo(tx, tz, ANIMAL.gatorCross * (a.hurry ? 2.6 : 1));
      a.waiting = waits;
      if (there || a.t <= 0) {
        a.x = tx;
        a.z = tz;
        a.side = a.side ? 0 : 1;
        a.state = 'bask';
        a.hurry = false;
        a.t = 25 + a.rng() * 45;
      }
    }
    if (a.state === 'bask') a.rot = turn(a.rot, a.dir, dt * 1.5);
    // Down into the water, and up out of it.
    const sunk = wet(a.x, a.z) ? 1 : 0;
    a.sunk += Math.max(-dt * 1.2, Math.min(dt * 1.2, sunk - a.sunk));
    a.moving = a.state === 'slide' || a.state === 'climb' || (a.state === 'cross' && !a.waiting) || (a.state === 'swim' && d < 7 && fast);
    a.gait += dt * (a.moving ? 6 : a.state === 'swim' ? 1.2 : 0);
  }

  /** A bather: bobs where it is, wades or swims a few metres about its place, gets out of a fast boat's way. */
  function stepBather(a, dt, p, d) {
    const own = (x, z) => wet(x, z) && (!world.inSea || world.inSea(x, z));
    const swims = a.deep >= 0.5;
    a.t -= dt;
    if (d < ANIMAL.dodgeAt && Math.abs(p.speed || 0) > ANIMAL.dodgeFrom && a.state !== 'dodge') {
      // Out of its way: to the side it is on of the boat's course.
      const fx = Math.sin(p.heading || 0);
      const fz = -Math.cos(p.heading || 0);
      const side = (a.x - p.x) * -fz + (a.z - p.z) * fx >= 0 ? 1 : -1;
      a.state = 'dodge';
      a.t = 2.4;
      a.dir = (p.heading || 0) + side * 1.57;
    }
    if (a.state === 'dodge') {
      go(a, ANIMAL.dodge, dt, own);
      if (a.t <= 0) {
        a.state = 'bob';
        a.t = 3 + a.rng() * 5;
        a.away = true;
      }
    } else if (a.state === 'swim') {
      if (Math.hypot(a.tx - a.x, a.tz - a.z) < 0.4 || a.t <= 0) {
        a.state = 'bob';
        a.t = 2 + a.rng() * 7;
        a.dir = a.rng() * 6.283;
      } else {
        a.dir = headingTo(a.x, a.z, a.tx, a.tz);
        go(a, swims ? ANIMAL.swim : ANIMAL.wade, dt, own);
      }
    } else if (a.t <= 0) {
      // A few strokes about its place (back to it, if it was driven off), or a turn where it stands.
      let goes = false;
      if (a.rng() < 0.5 || a.away) {
        for (let tries = 0; tries < 5 && !goes; tries++) {
          const tx = a.hx + (a.rng() - 0.5) * 12;
          const tz = a.hz + (a.rng() - 0.5) * 12;
          if (!own(tx, tz)) continue;
          a.tx = tx;
          a.tz = tz;
          a.state = 'swim';
          a.t = 22;
          a.away = false;
          goes = true;
        }
      }
      if (!goes) {
        a.dir = a.rng() * 6.283;
        a.t = 2 + a.rng() * 6;
        a.wave = a.rng() < 0.2 ? 2.5 : 0; // (now and then one waves)
      }
    } else a.rot = turn(a.rot, a.dir, dt * 1.3);
    if (a.wave > 0) a.wave -= dt;
    a.moving = a.state !== 'bob';
    a.gait += dt * (a.state === 'bob' ? 2.2 : a.state === 'dodge' ? 9 : swims ? 5 : 4);
  }

  /** The pod's own way: about its part of the sea, or beside a boat that goes fast. */
  function stepPod(pod, dt, p) {
    const d = Math.hypot(p.x - pod.x, p.z - pod.z);
    const v = Math.abs(p.speed || 0);
    pod.joy = Math.max(0, pod.joy - dt);
    let want = ANIMAL.podCruise;
    if (p.afloat && v > ANIMAL.podFrom && d < ANIMAL.podJoin) {
      // Before its bow, where he sees them: the first of them straight ahead, the others spread behind it to both
      // sides (as they ride a boat's bow wave).
      const h = p.heading || 0;
      const tx = p.x + Math.sin(h) * ANIMAL.podAhead;
      const tz = p.z - Math.cos(h) * ANIMAL.podAhead;
      const gap = Math.hypot(tx - pod.x, tz - pod.z);
      pod.dir = gap > 4 ? headingTo(pod.x, pod.z, tx, tz) : h;
      want = Math.min(ANIMAL.podMax, gap > 4 ? v + 6 : v);
      pod.joy = 3;
      pod.t = 3;
    } else {
      pod.t -= dt;
      if (Math.hypot(pod.hx - pod.x, pod.hz - pod.z) > pod.roam) pod.dir = headingTo(pod.x, pod.z, pod.hx, pod.hz);
      else if (pod.t <= 0) {
        pod.dir += (pod.rng() - 0.5) * 1.6;
        pod.t = 4 + pod.rng() * 9;
      }
    }
    pod.v += Math.max(-dt * 4, Math.min(dt * 5, want - pod.v));
    // The open sea only: a turn away from the land, and from the map's edge, well before it.
    const look = 14 + pod.v * 1.6;
    if (!open(pod.x + Math.sin(pod.dir) * look, pod.z - Math.cos(pod.dir) * look)) pod.dir += pod.turn * dt * 2.4;
    pod.rot = turn(pod.rot, pod.dir, dt * (pod.joy > 0 ? 2.6 : 1.1));
    const nx = pod.x + Math.sin(pod.rot) * pod.v * dt;
    const nz = pod.z - Math.cos(pod.rot) * pod.v * dt;
    if (open(nx, nz)) {
      pod.x = nx;
      pod.z = nz;
    } else pod.v = Math.max(0.5, pod.v - dt * 8);
  }

  /** A dolphin: in its place in the pod, up to breathe in a roll, now and then a leap. */
  function stepDolphin(a, dt, p) {
    const pod = a.podOf;
    if (pod.stamp !== tick) {
      pod.stamp = tick;
      stepPod(pod, dt, p);
    }
    const sn = Math.sin(pod.rot);
    const cs = Math.cos(pod.rot);
    const tx = pod.x + cs * a.ox - sn * a.oz;
    const tz = pod.z + sn * a.ox + cs * a.oz;
    // (The faster the pod, the closer it keeps its place: nobody trails far behind a fast boat.)
    const k = Math.min(1, dt * (2.5 + pod.v * 0.5));
    a.x += (tx - a.x) * k;
    a.z += (tz - a.z) * k;
    a.rot = turn(a.rot, pod.rot, dt * 3);
    if (a.arc > 0) {
      a.arc += dt / (a.leap ? ANIMAL.leap : ANIMAL.roll);
      if (a.arc >= 1) {
        a.arc = 0;
        a.alt = -1;
        a.pitch = 0;
        a.c = pod.joy > 0 ? 0.4 + a.rng() * 1.6 : 2 + a.rng() * 5;
      } else {
        const up = Math.sin(Math.PI * a.arc);
        a.alt = a.leap ? -0.45 + (ANIMAL.leapHigh + 0.45) * up : -0.5 + 0.62 * up;
        a.pitch = (a.leap ? 1.0 : 0.45) * Math.cos(Math.PI * a.arc);
      }
    } else {
      a.c -= dt;
      if (a.c <= 0) {
        // (Not up under a bridge.)
        if (world.onRoad && world.onRoad(a.x, a.z)) a.c = 0.7;
        else {
          a.leap = a.rng() < (pod.joy > 0 ? 0.55 : 0.14);
          a.arc = 1e-3;
        }
      }
    }
    a.moving = true;
    a.gait += dt * 8;
    moved(a);
  }

  /** A shark: round its place with its fin out; down from a boat that comes fast; round a boat that lies still. */
  function stepShark(a, dt, p, d) {
    a.t -= dt;
    const v = Math.abs(p.speed || 0);
    if (a.state === 'dive') {
      if (a.t <= 0 && d > 22) a.state = 'patrol';
    } else if (p.afloat && d < ANIMAL.sharkDive && v > ANIMAL.sharkFrom) {
      a.state = 'dive';
      a.t = 7 + a.rng() * 5;
      a.dir = headingTo(p.x, p.z, a.x, a.z);
      a.near = 0;
    } else if (p.afloat && v < ANIMAL.sharkStill && d < ANIMAL.sharkCome) {
      a.near += dt;
      if (a.near > ANIMAL.sharkWait) a.state = 'circle';
    } else {
      a.near = 0;
      a.state = 'patrol';
    }
    let speed = 2.6;
    if (a.state !== 'dive') {
      // Round its place, or round the boat: toward a point a little ahead of it on the ring.
      const circle = a.state === 'circle';
      const cx = circle ? p.x : a.hx;
      const cz = circle ? p.z : a.hz;
      const R = circle ? ANIMAL.sharkRing : a.round || 20;
      const ang = Math.atan2(a.x - cx, a.z - cz) + a.turn * 0.55;
      a.dir = headingTo(a.x, a.z, cx + Math.sin(ang) * R, cz + Math.cos(ang) * R);
      speed = circle ? ANIMAL.sharkCircle : ANIMAL.sharkCruise;
    }
    a.rot = turn(a.rot, a.dir, dt * 1.4);
    const nx = a.x + Math.sin(a.rot) * speed * dt;
    const nz = a.z - Math.cos(a.rot) * speed * dt;
    if (open(nx, nz)) {
      a.x = nx;
      a.z = nz;
    } else a.rot += a.turn * dt * 1.2;
    const want = a.state === 'dive' ? 1 : 0;
    a.depth += Math.max(-dt * 0.5, Math.min(dt * 0.9, want - a.depth));
    a.moving = true;
    a.gait += dt * (2.5 + speed);
    moved(a);
  }

  const scratch = [];
  const heard = [];
  let lastHit = null;
  return {
    list,
    near,
    /**
     * The horn at (x, z): the flamingos that hear it take off, an alligator crossing the road hurries over, one
     * on a bank by the water slides in. Returns how many animals minded.
     */
    honk(x, z) {
      let n = 0;
      for (const a of near(x, z, ANIMAL.honk, heard)) {
        if (a.k === 'bather') {
          // (A bather waves back.)
          if (Math.hypot(a.x - x, a.z - z) < 40) a.wave = 2.5;
        } else if (a.k === 'flamingo') {
          if (a.state === 'fly') continue;
          takeOff(a, x, z);
          n++;
        } else if (a.state === 'cross') {
          a.hurry = true;
          n++;
        } else if (a.state === 'bask' && a.to && Math.hypot(a.x - x, a.z - z) < 25) {
          a.state = 'slide';
          a.t = 9;
          n++;
        }
      }
      return n;
    },
    /** The alligator a car last ran into, once (it turns its jaws to the car): or null. */
    takeHit() {
      const a = lastHit;
      lastHit = null;
      return a;
    },
    /** A step of `dt` seconds: the animals within `ANIMAL.wake` of the player { x, z, speed } live it. */
    step(dt, p) {
      if (!list.length || !p) return;
      const fast = Math.abs(p.speed || 0) > 0.8;
      tick++;
      for (const a of near(p.x, p.z, ANIMAL.wake, scratch)) {
        const d = Math.hypot(a.x - p.x, a.z - p.z);
        if (a.k === 'flamingo') stepFlamingo(a, dt, p, d, fast);
        else if (a.k === 'gator') stepGator(a, dt, p, d, fast);
        else if (a.k === 'bather') stepBather(a, dt, p, d);
        else if (a.k === 'dolphin') stepDolphin(a, dt, p);
        else stepShark(a, dt, p, d);
      }
    },
    /** The alligators out on a road now, as the traffic knows a person on it: [{ x, z }]. */
    onRoad() {
      const out = [];
      for (const a of scratch) if (a.state === 'cross') out.push({ x: a.x, z: a.z });
      return out;
    },
    /**
     * (x, z) moved out of any animal or table within `r` of it: { x, z, hit, nx, nz, animal }. An alligator is
     * three rounds along its body, a flamingo one small one (and it runs), a bather one, a table, a camp or a
     * tower one. The dolphins and the sharks are in nobody's way: they go under.
     */
    pushOut(x, z, r) {
      let res = { x, z, hit: false, nx: 0, nz: 0 };
      const push = (px, pz, pr, animal) => {
        const dx = res.x - px;
        const dz = res.z - pz;
        const d = Math.hypot(dx, dz);
        const min = r + pr;
        if (d >= min) return;
        const nx = d > 1e-6 ? dx / d : 1;
        const nz = d > 1e-6 ? dz / d : 0;
        res = { x: px + nx * min, z: pz + nz * min, hit: true, nx, nz, animal };
      };
      for (const cell of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const key = `${Math.floor(x / CELL) + cell[0]},${Math.floor(z / CELL) + cell[1]}`;
        const still = solidGrid.get(key);
        if (still) for (const s of still) if (Math.abs(s.x - x) < 8 && Math.abs(s.z - z) < 8) push(s.x, s.z, s.r, null);
        const list2 = grid.get(key);
        if (!list2) continue;
        for (const a of list2) {
          if (Math.abs(a.x - x) > 7 || Math.abs(a.z - z) > 7) continue;
          if (a.k === 'flamingo') {
            if (a.alt > 1.5) continue; // (over the car's roof)
            const before = res.hit;
            push(a.x, a.z, 0.3, a);
            if (res.hit && !before && a.state !== 'flee') {
              a.state = 'flee';
              a.t = 1.8;
              a.dir = headingTo(x, z, a.x, a.z);
            }
          } else if (a.k === 'bather') {
            push(a.x, a.z, 0.4, a);
          } else if (a.k === 'gator' && a.sunk < 0.5) {
            const before = res.hit;
            for (const e of [-1.3, 0, 1.3]) push(a.x + Math.sin(a.rot) * e * a.s, a.z - Math.cos(a.rot) * e * a.s, 0.45 * a.s, a);
            if (res.hit && !before && res.animal === a) {
              lastHit = a;
              if (a.state === 'bask') a.dir = headingTo(a.x, a.z, x, z); // its jaws to what hit it
            }
          }
        }
      }
      return res;
    },
  };
}

/** A world in which the animals and the domino tables are in the way (as sim/meets.js does a meet's cars). */
export function withAnimals(world, animals) {
  if (!animals) return world;
  return {
    ...world,
    collide(x, z, r) {
      const a = world.collide(x, z, r);
      const b = animals.pushOut(a.x, a.z, r);
      if (!b.hit) return a;
      return { x: b.x, z: b.z, hit: true, nx: b.nx, nz: b.nz };
    },
  };
}
