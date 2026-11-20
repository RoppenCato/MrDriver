// The cars the player left standing ("På gatan"): the car he got out of, and the ones before it, each where it was
// left. They stop the player's car and the player on foot as a traffic car does (a rounded body), and the player can
// get back into any of them. A handful at most: the oldest goes when a new one comes. Pure.

export const STANDING_MAX = 5;

export function createStanding() {
  const cars = [];
  return {
    cars,
    /** Leaves a car standing: { x, z, heading, model, paint, length, ride }. Returns the one dropped for room, if any. */
    add(car) {
      const c = { ...car, dx: Math.sin(car.heading), dz: -Math.cos(car.heading), half: Math.max(0.6, (car.length || 4.2) / 2 - 0.9) };
      cars.push(c);
      // Never the player's own car: it stays until he takes it again.
      if (cars.length > STANDING_MAX) {
        const i = cars.findIndex((o) => !o.ride || o.ride.kind !== 'own');
        if (i >= 0) return cars.splice(i, 1)[0];
      }
      return null;
    },
    remove(car) {
      const i = cars.indexOf(car);
      if (i >= 0) cars.splice(i, 1);
    },
    /** The nearest standing car within r metres of (x, z): { car, d } or null. */
    near(x, z, r) {
      let best = null;
      for (const car of cars) {
        const rx = x - car.x;
        const rz = z - car.z;
        if (Math.abs(rx) > r + 4 || Math.abs(rz) > r + 4) continue;
        const a = Math.max(-car.half, Math.min(car.half, rx * car.dx + rz * car.dz));
        const d = Math.hypot(rx - car.dx * a, rz - car.dz * a);
        if (d <= r && (!best || d < best.d)) best = { car, d };
      }
      return best;
    },
    /** Pushes a circle out of the standing cars, as the traffic does. */
    pushOut(x, z, r) {
      let px = x;
      let pz = z;
      let hit = false;
      let nx = 0;
      let nz = 0;
      let who = null;
      for (const car of cars) {
        const rx = px - car.x;
        const rz = pz - car.z;
        if (Math.abs(rx) > 7 || Math.abs(rz) > 7) continue;
        const a = Math.max(-car.half, Math.min(car.half, rx * car.dx + rz * car.dz));
        const qx = rx - car.dx * a;
        const qz = rz - car.dz * a;
        const d = Math.hypot(qx, qz);
        const want = 0.9 + r;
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
    },
    clear() {
      cars.length = 0;
    },
  };
}
