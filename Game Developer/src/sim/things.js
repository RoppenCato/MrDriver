// The street's furniture as things a car knocks over (Robin, 2026-11-20: "street details you can knock down", and
// "physics on a hit": what happens depends on what is hit and how fast). A cone flies off and costs nothing, a bin
// tumbles away, a sign folds, a lamp post comes down and takes a good part of the speed. Under its own least speed
// a thing stands firm and stops the car, like a tree. The state is here (which are down, where they lie); the world's
// list of them never changes. Pure: no clock, no randomness but the thing's own number.
import { Grid } from './geom.js';
import { unit } from './rand.js';
import { THINGS, moneyIn } from './furniture.js';
import { bodyOf } from './car.js';

const LYING = 70; // the fallen things remembered where they lie; an older one is cleared away

export function createThings(props = []) {
  const grid = new Grid(24);
  for (const p of props) grid.insertBox(p.x - 0.4, p.z - 0.4, p.x + 0.4, p.z + 0.4, p);
  const down = new Map(); // id → { p, x, z, vx, vz, tilt, fx, fz, spin, rest }
  const order = []; // the fallen, oldest first
  const scratch = [];
  let version = 0; // grows whenever a thing falls or is cleared away (the view redraws its list)

  function knock(p, vx, vz) {
    const T = THINGS[p.k];
    const v = Math.hypot(vx, vz) || 1;
    // A light thing flies ahead of the car and a little to the side it was hit on; a post falls where it stands.
    const side = (unit(`th${p.id}`) - 0.5) * 0.9;
    const k = T.falls ? 0 : 1.1 + unit(`tv${p.id}`) * 0.3;
    const f = { p, x: p.x, z: p.z, vx: (vx - vz * side) * k, vz: (vz + vx * side) * k, tilt: 0, fx: vx / v, fz: vz / v, spin: 0, turn: (unit(`ts${p.id}`) - 0.5) * 14, rest: false };
    down.set(p.id, f);
    order.push(p.id);
    while (order.length > LYING) down.get(order.shift()).gone = true;
    version++;
    return f;
  }

  return {
    props,
    down,
    get version() {
      return version;
    },
    /** True when the thing no longer stands (it lies somewhere, or was cleared away). */
    isDown: (id) => down.has(id),
    /** The standing things within r metres of (x, z). */
    near(x, z, r, out = []) {
      out.length = 0;
      for (const p of grid.query(x, z, r, scratch)) if (!down.has(p.id) && Math.hypot(p.x - x, p.z - z) <= r) out.push(p);
      return out;
    },
    /** The fallen things that still lie about. */
    fallen() {
      const out = [];
      for (const id of order) {
        const f = down.get(id);
        if (!f.gone) out.push(f);
      }
      return out;
    },
    /**
     * The car against the things, after its step: returns { car, hits: [{ k, x, z, speed, stood }] }. `P` the car's
     * physics (its size and its `mass`, 1 an ordinary car).
     */
    hit(car, P) {
      const hits = [];
      const { r, off } = bodyOf(P);
      const mass = P.mass || 1;
      let { x, z, speed, crash } = car;
      const hx = Math.sin(car.heading);
      const hz = -Math.cos(car.heading);
      const travel = car.heading - (car.drift || 0) * Math.sign(speed || 1);
      for (const end of [1, -1]) {
        const cx = x + hx * off * end;
        const cz = z + hz * off * end;
        for (const p of grid.query(cx, cz, r + 0.5, scratch)) {
          if (down.has(p.id)) continue;
          const T = THINGS[p.k];
          const dx = cx - p.x;
          const dz = cz - p.z;
          const d = Math.hypot(dx, dz);
          if (d >= r + T.r) continue;
          const v = Math.abs(speed);
          if (v >= T.min) {
            // Down it goes; the car loses speed by how heavy the thing is against it.
            const loss = Math.min(0.6, (T.mass / (mass + T.mass)) * 2.2);
            knock(p, Math.sin(travel) * speed, -Math.cos(travel) * speed);
            hits.push({ id: p.id, k: p.k, x: p.x, z: p.z, speed: v, stood: false, money: moneyIn(p) });
            speed *= 1 - loss;
            crash = Math.max(crash, Math.min(0.7, loss * 2.5 * Math.min(1, v / 14)));
          } else {
            // It stands: the car is put back out of it and loses its way.
            const ux = d > 1e-4 ? dx / d : -hx * end;
            const uz = d > 1e-4 ? dz / d : -hz * end;
            const push = r + T.r - d;
            x += ux * push;
            z += uz * push;
            if (v > 0.4) hits.push({ id: p.id, k: p.k, x: p.x, z: p.z, speed: v, stood: true });
            speed *= 0.3;
          }
        }
      }
      if (!hits.length && x === car.x && z === car.z) return { car, hits };
      return { car: { ...car, x, z, speed, crash }, hits };
    },
    /** The fallen things slide, tumble and come to rest. `collide(x, z, r)` the world's, so a bin stops at a wall. */
    step(dt, collide = null) {
      let moving = false;
      for (const id of order) {
        const f = down.get(id);
        if (f.rest || f.gone) continue;
        moving = true;
        const T = THINGS[f.p.k];
        f.tilt = Math.min(Math.PI / 2, f.tilt + dt * (T.falls ? 3.2 + f.tilt * 6 : 9));
        if (!T.falls) {
          f.x += f.vx * dt;
          f.z += f.vz * dt;
          if (collide) {
            const c = collide(f.x, f.z, 0.25);
            if (c.hit) {
              // Off the wall, with half its speed.
              const into = f.vx * c.nx + f.vz * c.nz;
              if (into < 0) {
                f.vx -= 1.5 * into * c.nx;
                f.vz -= 1.5 * into * c.nz;
              }
              f.x = c.x;
              f.z = c.z;
            }
          }
          const v = Math.hypot(f.vx, f.vz);
          const nv = Math.max(0, v - (THINGS[f.p.k].mass < 0.01 ? 6 : 9) * dt);
          f.vx *= v > 0 ? nv / v : 0;
          f.vz *= v > 0 ? nv / v : 0;
          f.spin += f.turn * dt * Math.min(1, nv / 4);
          if (nv <= 0.05 && f.tilt >= Math.PI / 2) f.rest = true;
        } else if (f.tilt >= Math.PI / 2) f.rest = true;
      }
      return moving;
    },
    /** Everything stands again (a new start in the town). */
    reset() {
      down.clear();
      order.length = 0;
      version++;
    },
  };
}
