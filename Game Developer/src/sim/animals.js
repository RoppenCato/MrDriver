// The animals that live (Robin, 2026-11-30: "Nothing moves: a flamingo does not walk, a gator does not slide into
// the water or cross the road. You drive straight through the animals. They are not in the way."). The flamingos
// and alligators of a warm town (sim/florida.js says where they are at home) are awake when he is near:
//
//   a flamingo stands on one leg, feeds, takes a few slow steps about its place, and runs off from a car or a
//   boat that comes close, keeping to the water or to the land as it was;
//   an alligator basks. One on a bank slides into the water when he comes close, swims a while and climbs back.
//   One on the verge of the road crosses it now and then, slowly, and the traffic waits for it.
//
// They are in the way: a car is stopped by an alligator, a flamingo, a domino table (`withAnimals`). Each animal
// has its own stream of numbers from the town's seed, so a town's animals do the same things on every phone.
// Pure: no clock but the steps it is given.
import { mulberry32, hash } from './rand.js';

// How near he must be for them to wake, run or slide, and how fast each goes (m/s). Mine.
export const ANIMAL = { wake: 340, fleeAt: 11, slideAt: 10, flamingoWalk: 0.55, flamingoRun: 3.6, gatorCrawl: 1.7, gatorSwim: 1.0, gatorCross: 0.85, crossFrom: 24, crossTo: 170, flyFrom: 5, flyAt: 16, flySpeed: 8.5, flyHigh: 7, honk: 70 };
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
 * sunk (an alligator: 0 on land .. 1 swimming), croc, inWater, hx, hz (its home) }.
 */
export function createAnimals(wild, world, { seed = 1, solids = [] } = {}) {
  const wet = (x, z) => world.waterAt(x, z) !== null;
  const list = [];
  const grid = new Map();
  (wild || []).forEach((w, i) => {
    if (w.k !== 'flamingo' && w.k !== 'gator') return;
    const rng = mulberry32(hash(`animal:${seed}:${i}`));
    const a = { ...w, n: list.length, alt: 0, hx: w.x, hz: w.z, hrot: w.rot, state: w.k === 'gator' ? (w.low ? 'swim' : 'bask') : w.pose ? 'feed' : 'stand', pose: w.pose || 0, t: 1 + rng() * (w.k === 'gator' ? 40 : 7), gait: rng() * 6, sunk: w.low ? 1 : 0, moving: false, dir: w.rot, side: 0, rng };
    list.push(a);
    const key = `${Math.floor(a.hx / CELL)},${Math.floor(a.hz / CELL)}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(a);
  });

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
        if (a.k === 'flamingo') {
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
      for (const a of near(p.x, p.z, ANIMAL.wake, scratch)) {
        const d = Math.hypot(a.x - p.x, a.z - p.z);
        if (a.k === 'flamingo') stepFlamingo(a, dt, p, d, fast);
        else stepGator(a, dt, p, d, fast);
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
     * three rounds along its body, a flamingo one small one (and it runs), a table one.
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
      for (const s of solids) if (Math.abs(s.x - x) < 6 && Math.abs(s.z - z) < 6) push(s.x, s.z, s.r, null);
      for (const cell of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const list2 = grid.get(`${Math.floor(x / CELL) + cell[0]},${Math.floor(z / CELL) + cell[1]}`);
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
          } else if (a.sunk < 0.5) {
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
