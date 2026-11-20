// The police cars ("På gatan"): as many as the wanted stars ask for, coming from a street or two away, finding
// their way to the player along the road graph (a new route every second or so), and from close by driving straight
// at the player to box the car in. They never pass through a house: the world pushes them out as it does the
// player's car. Pure and seeded: the view draws `cars`, the player's car bumps into them through `pushOut`.
// All numbers are mine until Robin has felt them.

import { route } from './roads.js';
import { mulberry32 } from './rand.js';

export const POLICE = {
  model: 'v70', // the car they drive (a Volvo estate, as in Sweden)
  speed: [0, 16.5, 20.5, 25], // m/s by stars: 59, 74 and 90 km/h
  accel: 7,
  brake: 13,
  replan: 0.9, // seconds between routes
  spawnMin: 110, // metres from the player a car comes in at
  spawnMax: 180,
  direct: 28, // metres: nearer than this it leaves the route and drives straight at the player
  stop: 5.4, // metres from the player's middle it stops (so the car is boxed in, not run over)
  turn: 2.0, // radians a second it can turn in the direct chase
  corner: 9, // m/s through a sharp corner of its route
  sight: 20, // metres: nearer than this it sees the player whatever stands between
};

/** True when nothing built stands between (ax, az) and (bx, bz): the police car sees the player. */
export function sees(world, ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az);
  if (d < POLICE.sight || !world || !world.solidAt) return true;
  const n = Math.min(40, Math.ceil(d / 4));
  for (let k = 1; k < n; k++) {
    const t = k / n;
    if (world.solidAt(ax + (bx - ax) * t, az + (bz - az) * t) !== null) return false;
  }
  return true;
}

export function createPolice(graph, { seed = 5 } = {}) {
  const rng = mulberry32(seed);
  const roads = graph.edges.filter((e) => e.main !== false && e.len > 20 && (e.road.k === 'street' || e.road.k === 'major'));
  const cars = [];
  let nextId = 1;

  /** A car on a street 130 to 220 m from the target (nearer or further when the town leaves no such street). */
  function spawn(target) {
    let best = null;
    for (let tries = 0; tries < 80; tries++) {
      const e = roads[Math.floor(rng() * roads.length)];
      if (!e) break;
      const i = Math.floor(rng() * (e.pts.length / 2 - 1));
      const t = rng();
      const x = e.pts[i * 2] + (e.pts[i * 2 + 2] - e.pts[i * 2]) * t;
      const z = e.pts[i * 2 + 1] + (e.pts[i * 2 + 3] - e.pts[i * 2 + 1]) * t;
      const d = Math.hypot(x - target.x, z - target.z);
      const miss = d < POLICE.spawnMin ? POLICE.spawnMin - d : d > POLICE.spawnMax ? d - POLICE.spawnMax : 0;
      if (!best || miss < best.miss) best = { x, z, miss, heading: Math.atan2(target.x - x, -(target.z - z)) };
      if (miss === 0) break;
    }
    if (!best) return null;
    const car = { id: nextId++, model: POLICE.model, x: best.x, z: best.z, heading: best.heading, dx: Math.sin(best.heading), dz: -Math.cos(best.heading), v: 8, route: null, i: 0, replanIn: 0, stuck: 0, leaving: 0, sees: false };
    cars.push(car);
    return car;
  }

  function plan(car, target) {
    const r = route(graph, { x: car.x, z: car.z, heading: car.heading }, { x: target.x, z: target.z }, { reach: 300 });
    car.route = r ? r.points : null;
    car.i = 1;
    car.replanIn = POLICE.replan;
  }

  function face(car, dx, dz, dt, rate = 6) {
    const want = Math.atan2(dx, -dz);
    let d = want - car.heading;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const turn = rate * dt;
    car.heading += Math.abs(d) <= turn ? d : Math.sign(d) * turn;
    car.dx = Math.sin(car.heading);
    car.dz = -Math.cos(car.heading);
    return d;
  }

  /**
   * Moves the cars: `target` is the player { x, z }, `count` how many cars the stars ask for (0 sends them off),
   * `stars` their hurry, `world` the town (collide, solidAt). Returns `cars`.
   */
  function step(dt, target, count, stars = 1, world = null) {
    // Called off: they slow, and are gone once the player cannot see them (or after a while).
    if (count <= 0) {
      for (let k = cars.length - 1; k >= 0; k--) {
        const car = cars[k];
        car.leaving += dt;
        car.v = Math.max(0, car.v - POLICE.brake * 0.5 * dt);
        car.x += car.dx * car.v * dt;
        car.z += car.dz * car.v * dt;
        if (car.leaving > 6 || Math.hypot(car.x - target.x, car.z - target.z) > 110) cars.splice(k, 1);
      }
      return cars;
    }
    while (cars.length < count) if (!spawn(target)) break;
    if (cars.length > count) cars.length = count;
    const top = POLICE.speed[Math.max(1, Math.min(POLICE.speed.length - 1, stars))];
    for (let k = cars.length - 1; k >= 0; k--) {
      const car = cars[k];
      car.leaving = 0;
      const bx = car.x;
      const bz = car.z;
      const tx = target.x - car.x;
      const tz = target.z - car.z;
      const d = Math.hypot(tx, tz);
      car.sees = sees(world, car.x, car.z, target.x, target.z);
      let want = top;
      if (d < POLICE.direct && car.sees) {
        // Straight at the player, slowing to stop beside the car.
        const off = face(car, tx, tz, dt, POLICE.turn);
        want = d < POLICE.stop ? 0 : Math.min(top, (d - POLICE.stop) * 1.6 + 1.5);
        if (Math.abs(off) > 1.2) want = Math.min(want, 4);
        car.route = null;
      } else {
        car.replanIn -= dt;
        if (!car.route || car.replanIn <= 0) plan(car, target);
        const p = car.route;
        if (p && car.i < p.length / 2) {
          const vx = p[car.i * 2] - car.x;
          const vz = p[car.i * 2 + 1] - car.z;
          const vd = Math.hypot(vx, vz);
          // A sharp corner coming: slower into it.
          if (car.i + 1 < p.length / 2 && vd < 14) {
            const wx = p[car.i * 2 + 2] - p[car.i * 2];
            const wz = p[car.i * 2 + 3] - p[car.i * 2 + 1];
            const wl = Math.hypot(wx, wz) || 1;
            if ((vx * wx + vz * wz) / ((vd || 1) * wl) < 0.6) want = Math.min(want, POLICE.corner);
          }
          if (vd < 0.01) car.i++;
          else face(car, vx, vz, dt, 5);
        } else {
          // The road ends short of the player (a park, a yard): it waits where the road ends.
          want = 0;
        }
      }
      // Never up another police car's back.
      for (const o of cars) {
        if (o === car) continue;
        const ox = o.x - car.x;
        const oz = o.z - car.z;
        const ahead = ox * car.dx + oz * car.dz;
        if (ahead > 0 && ahead < 8 && Math.abs(ox * -car.dz + oz * car.dx) < 2.2) want = Math.min(want, Math.max(0, (ahead - 5.5) * 2));
      }
      car.v = want > car.v ? Math.min(want, car.v + POLICE.accel * dt) : Math.max(want, car.v - POLICE.brake * dt);
      // Along the route from point to point, or along its nose in the direct chase.
      let go = car.v * dt;
      if (car.route) {
        const p = car.route;
        while (go > 0 && car.i < p.length / 2) {
          const vx = p[car.i * 2] - car.x;
          const vz = p[car.i * 2 + 1] - car.z;
          const vd = Math.hypot(vx, vz);
          if (vd <= go) {
            car.x = p[car.i * 2];
            car.z = p[car.i * 2 + 1];
            go -= vd;
            car.i++;
          } else {
            car.x += (vx / vd) * go;
            car.z += (vz / vd) * go;
            go = 0;
          }
        }
      } else {
        car.x += car.dx * go;
        car.z += car.dz * go;
      }
      if (world) {
        const c = world.collide(car.x, car.z, 0.95);
        car.x = c.x;
        car.z = c.z;
      }
      // Wedged somewhere (it asked for speed and went nowhere): another car comes instead.
      const moved = Math.hypot(car.x - bx, car.z - bz);
      car.stuck = want > 3 && moved < want * dt * 0.2 ? car.stuck + dt : 0;
      if (car.stuck > 4) cars.splice(k, 1);
    }
    return cars;
  }

  /** Pushes a circle (one end of the player's car, or the player on foot) out of the police cars, as the traffic does. */
  function pushOut(x, z, r) {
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
      const a = Math.max(-1.3, Math.min(1.3, rx * car.dx + rz * car.dz));
      const qx = rx - car.dx * a;
      const qz = rz - car.dz * a;
      const d = Math.hypot(qx, qz);
      const want = 0.93 + r;
      if (d >= want) continue;
      const ux = d > 1e-4 ? qx / d : -car.dz;
      const uz = d > 1e-4 ? qz / d : car.dx;
      px += ux * (want - d);
      pz += uz * (want - d);
      nx += ux;
      nz += uz;
      hit = true;
      who = car;
    }
    const l = Math.hypot(nx, nz) || 1;
    return { x: px, z: pz, hit, nx: nx / l, nz: nz / l, car: who };
  }

  return {
    cars,
    step,
    pushOut,
    /** The metres to the nearest police car, and to the nearest one that sees the player (Infinity when none). */
    nearest(x, z) {
      let near = Infinity;
      let sight = Infinity;
      for (const car of cars) {
        if (car.leaving) continue;
        const d = Math.hypot(car.x - x, car.z - z);
        if (d < near) near = d;
        if (car.sees && d < sight) sight = d;
      }
      return { near, sight };
    },
    clear() {
      cars.length = 0;
    },
  };
}
