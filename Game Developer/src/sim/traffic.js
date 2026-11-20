// The traffic (step 13 of the plan): cars driving the real streets on the right-hand side, along the road graph's
// stretches, turning at the junctions (never against a one-way street), keeping their distance from the car ahead,
// giving way at a junction to a car already nearer it, stopping for the player and for people on a crossing.
// A car that hits the player waits a moment. The cars live near the player: one far away comes back on a street
// nearer. Pure and seeded (its own random stream, no clock): the view draws `cars`, the player's car bumps into them through
// `pushOut`.

import { mulberry32 } from './rand.js';
import { PARKED_MODELS } from './parked.js';

const SPEED = { major: 13.9, street: 11.1, service: 6.5 }; // m/s: 50, 40 and 23 km/h
const KEEP = 7.5; // metres from the car ahead's middle at a standstill
const NEAR = 380; // a car lives within this of the player
const FAR = 480; // and comes back nearer beyond this

/** A point `s` metres along an edge in its travel direction, with the direction: [x, z, dx, dz]. */
export function pointOn(e, s, fwd) {
  const at = fwd ? s : e.len - s;
  const cum = e.cum;
  const p = e.pts;
  let i = 0;
  while (i < cum.length - 2 && cum[i + 1] < at) i++;
  const l = cum[i + 1] - cum[i] || 1;
  const t = Math.max(0, Math.min(1, (at - cum[i]) / l));
  let dx = (p[i * 2 + 2] - p[i * 2]) / l;
  let dz = (p[i * 2 + 3] - p[i * 2 + 1]) / l;
  if (!fwd) {
    dx = -dx;
    dz = -dz;
  }
  return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * t, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * t, dx, dz];
}

/** The world (sim/world.js) with the traffic in it: the player's car bumps into the cars as into the walls. */
export function withTraffic(world, traffic) {
  return {
    ...world,
    collide(x, z, r) {
      const a = world.collide(x, z, r);
      const b = traffic.pushOut(a.x, a.z, r);
      if (!b.hit) return a;
      // The walls have the last word: a car never shoves the player into a building (and out again next step,
      // which held the player's car between the two).
      const c = world.collide(b.x, b.z, r);
      const dx = c.x - x;
      const dz = c.z - z;
      const l = Math.hypot(dx, dz);
      if (l > 1e-3) return { x: c.x, z: c.z, hit: true, nx: dx / l, nz: dz / l };
      return { x: c.x, z: c.z, hit: true, nx: b.nx, nz: b.nz };
    },
  };
}

/**
 * The town's traffic on a road graph (sim/roads.js). `count` cars, `seed` for every choice. `step(dt, player, people)`
 * moves them: `player` { x, z, heading, speed }, `people` the pedestrians on the road ([{ x, z }]).
 */
export function createTraffic(graph, { seed = 1, count = 20 } = {}) {
  const rng = mulberry32(seed);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  // Where a car may be: the streets and the big roads, long enough to hold one.
  const roads = graph.edges.filter((e) => e.len > 25 && (e.road.k === 'street' || e.road.k === 'major'));
  const modelPool = PARKED_MODELS.flatMap(([id, w]) => Array(w).fill(id));
  const cars = [];

  function place(car, e, fwd, s) {
    car.e = e.id;
    car.fwd = fwd;
    car.s = s;
    car.next = chooseNext(e, fwd);
    pose(car);
  }

  /** Puts the car's x, z, heading from its edge and distance, offset to the right-hand lane. */
  function pose(car) {
    const e = graph.edges[car.e];
    const [x, z, dx, dz] = pointOn(e, Math.min(car.s, e.len), car.fwd);
    const lane = e.oneway ? 0 : Math.max(1.2, e.road.w / 4);
    car.x = x - dz * lane;
    car.z = z + dx * lane;
    car.heading = Math.atan2(dx, -dz);
    car.dx = dx;
    car.dz = dz;
  }

  /** The stretch to take at the end of this one: any way the node allows but back, unless it is a dead end. */
  function chooseNext(e, fwd) {
    const node = graph.nodes[fwd ? e.b : e.a];
    const outs = node.out.filter((o) => o.e !== e.id && graph.edges[o.e].road.k !== 'service');
    const all = outs.length ? outs : node.out;
    if (!all.length) return null;
    const o = pick(all);
    return { e: o.e, fwd: o.fwd };
  }

  // The stretches near the player, found again when he has moved a block: in a big town a stretch picked from all
  // of them is hardly ever near him.
  let nearBy = { x: Infinity, z: Infinity, list: roads };
  function nearRoads(player) {
    if (Math.hypot(player.x - nearBy.x, player.z - nearBy.z) > 120) {
      const list = roads.filter((e) => Math.hypot((e.pts[0] + e.pts[e.pts.length - 2]) / 2 - player.x, (e.pts[1] + e.pts[e.pts.length - 1]) / 2 - player.z) < NEAR + e.len / 2);
      nearBy = { x: player.x, z: player.z, list: list.length ? list : roads };
    }
    return nearBy.list;
  }

  function spawn(car, player, first) {
    const from = nearRoads(player);
    for (let tries = 0; tries < 40; tries++) {
      const e = pick(from);
      const fwd = e.oneway ? true : rng() < 0.5;
      const s = rng() * e.len;
      const [x, z] = pointOn(e, s, fwd);
      const d = Math.hypot(x - player.x, z - player.z);
      // At the start anywhere near; later out of the player's sight, a street or two away.
      if (first ? d < NEAR && d > 25 : d < NEAR && d > 160) {
        place(car, e, fwd, s);
        car.v = SPEED[e.road.k] * 0.8;
        return true;
      }
    }
    return false;
  }

  function init(player, n) {
    cars.length = 0;
    for (let i = 0; i < n; i++) {
      const car = { id: i, model: pick(modelPool), color: Math.floor(rng() * 12), v: 0, wait: 0, x: 0, z: 0, heading: 0, e: 0, fwd: true, s: 0 };
      if (spawn(car, player, true)) cars.push(car);
    }
  }

  function step(dt, player, people = []) {
    if (!cars.length) init(player, count);
    const pfx = Math.sin(player.heading);
    const pfz = -Math.cos(player.heading);
    for (const car of cars) {
      if (car.fresh) {
        car.fresh = false;
        spawn(car, player, true);
        continue;
      }
      if (Math.hypot(car.x - player.x, car.z - player.z) > FAR) {
        spawn(car, player, false);
        continue;
      }
      // Touched by the player since the last step (`pushOut`): a bump only starts a wait when the touch is new.
      car.touched = !!car.touch;
      car.touch = false;
      const e = graph.edges[car.e];
      let want = SPEED[e.road.k] || 9;
      // The gap to whatever is ahead in the lane: another car, the player, a person on the road.
      let gap = Infinity;
      for (const o of cars) {
        if (o === car) continue;
        const rx = o.x - car.x;
        const rz = o.z - car.z;
        const ahead = rx * car.dx + rz * car.dz;
        if (ahead <= 0 || ahead > 40) continue;
        const side = Math.abs(rx * -car.dz + rz * car.dx);
        if (side < 2.2 && o.dx * car.dx + o.dz * car.dz > 0.3) gap = Math.min(gap, ahead);
      }
      {
        // The player in this car's lane (a car's width either side of its middle), not one passing the other way
        // down the middle of the street.
        const rx = player.x - car.x;
        const rz = player.z - car.z;
        const ahead = rx * car.dx + rz * car.dz;
        const side = Math.abs(rx * -car.dz + rz * car.dx);
        if (ahead > 0 && ahead < 25 && side < 1.3) gap = Math.min(gap, ahead);
        // Touching the player with its front: it holds still rather than shove the player along.
        if (car.touched && ahead > 1.5) gap = 0;
      }
      for (const p of people) {
        const rx = p.x - car.x;
        const rz = p.z - car.z;
        const ahead = rx * car.dx + rz * car.dz;
        const side = Math.abs(rx * -car.dz + rz * car.dx);
        if (ahead > 0 && ahead < 16 && side < 3.5) gap = Math.min(gap, ahead + 2);
      }
      if (gap < Infinity) want = Math.min(want, Math.max(0, (gap - KEEP) * 0.9));
      // Giving way at a junction: another car nearer the same node, coming in from another stretch.
      const left = e.len - car.s;
      if (left < 14 && car.next) {
        const nodeId = car.fwd ? e.b : e.a;
        const node = graph.nodes[nodeId];
        if (node.degree >= 3) {
          for (const o of cars) {
            if (o === car || o.e === car.e) continue;
            const oe = graph.edges[o.e];
            if ((o.fwd ? oe.b : oe.a) !== nodeId) continue;
            const oLeft = oe.len - o.s;
            if (oLeft < left - 0.5 && oLeft < 14 && o.v > 0.3) {
              want = Math.min(want, Math.max(0, (left - 6) * 0.8));
              break;
            }
          }
        }
      }
      if (car.wait > 0) {
        car.wait -= dt;
        want = 0;
      }
      // Up to speed gently, down firmly.
      car.v = want > car.v ? Math.min(want, car.v + 2.6 * dt) : Math.max(want, car.v - 7 * dt);
      car.s += car.v * dt;
      if (car.s >= e.len) {
        const nx = car.next;
        if (!nx) {
          // A dead end: turn round.
          place(car, e, !car.fwd, 0);
        } else {
          place(car, graph.edges[nx.e], nx.fwd, car.s - e.len);
        }
      } else pose(car);
    }
    return cars;
  }

  /**
   * Pushes a circle (one end of the player's car: x, z, r) out of the traffic: { x, z, hit, nx, nz, car } like the
   * world's `collide`. A car bumped stops for two seconds from the first touch, not for as long as the two touch
   * (a car the player leant on never drove off again), and then only waits while the player is at its front.
   */
  function pushOut(x, z, r) {
    // Each car rounded: 4.2 m by 1.8, a line 2.4 m long with 0.9 m all round it, so a glancing bump slides off it
    // (a box's square corners caught the player's car).
    let px = x;
    let pz = z;
    let hit = false;
    let nx = 0;
    let nz = 0;
    let who = null;
    for (const car of cars) {
      const rx = px - car.x;
      const rz = pz - car.z;
      if (Math.abs(rx) > 6 || Math.abs(rz) > 6) continue;
      const a = Math.max(-1.2, Math.min(1.2, rx * car.dx + rz * car.dz)); // the nearest point of its line
      const qx = rx - car.dx * a;
      const qz = rz - car.dz * a;
      const d = Math.hypot(qx, qz);
      const want = 0.9 + r;
      if (d >= want) continue;
      // Exactly on its line: out to the side the circle came from.
      const ux = d > 1e-4 ? qx / d : -car.dz;
      const uz = d > 1e-4 ? qz / d : car.dx;
      const push = want - d;
      px += ux * push;
      pz += uz * push;
      nx += ux;
      nz += uz;
      hit = true;
      who = car;
      if (!car.touched) {
        car.wait = Math.max(car.wait, 2);
        car.v = 0;
      }
      car.touch = true;
    }
    const l = Math.hypot(nx, nz) || 1;
    return { x: px, z: pz, hit, nx: nx / l, nz: nz / l, car: who };
  }

  return {
    cars,
    step,
    pushOut,
    /** A new number of cars (the quality changed): the next step fills or trims. */
    setCount(n) {
      if (n < cars.length) cars.length = n;
      else if (n > cars.length && cars.length) {
        for (let i = cars.length; i < n; i++) {
          cars.push({ id: i, model: pick(modelPool), color: Math.floor(rng() * 12), v: 0, wait: 0, x: 0, z: 0, heading: 0, e: 0, fwd: true, s: 0, dx: 0, dz: -1, fresh: true });
        }
      }
      count = n;
    },
    reset() {
      cars.length = 0;
    },
  };
}
