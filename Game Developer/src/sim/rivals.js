// The other cars of a street race (Robin, 2026-11-20: "Three race types: against the clock, against one car,
// against five"). Each follows the course's line at the speed its bends allow, in a lane of its own, and is given a
// time to drive the course in (a share of the course's par), so how hard a race is can be read and set. A rival
// moves over for the player's car ahead of it, slows when it cannot, is shoved when run into, and the pack holds
// back a little when far ahead of the player and pushes on when far behind. Pure and seeded: no clock but the
// steps' own time.
import { mulberry32 } from './rand.js';

const LAT = 6; // m/s² sideways in a bend, before the rival's own pace
const BRAKE = 8;
const ACCEL = 5;
const TOP = 34; // m/s on a straight
const STEP = 4; // metres between the samples of the course
const LANE = 1.7;
const MODELS = ['golf', 'saab900', 'v70', 'polestar2', 'v240', 'p911'];
const MASS = { golf: 1.0, saab900: 1.1, v70: 1.25, polestar2: 1.3, v240: 1.2, p911: 1.0 };
/** The share of the course's par each rival drives it in: a duel's one car; a pack's five, slowest first. Mine. */
export const PACE = { duel: [0.97], pack: [1.12, 1.05, 0.99, 0.94, 0.9] };

/** The course as a line to follow: its length, a point and a direction at any distance, a speed for every 4 m. */
export function courseLine(race) {
  const p = race.route.points;
  const cum = [0];
  for (let i = 2; i < p.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
  const L = cum[cum.length - 1];
  let hint = 0;
  const at = (s) => {
    s = Math.max(0, Math.min(L, s));
    if (cum[hint] > s) hint = 0;
    while (hint < cum.length - 2 && cum[hint + 1] < s) hint++;
    const l = cum[hint + 1] - cum[hint] || 1;
    const t = (s - cum[hint]) / l;
    return [p[hint * 2] + (p[hint * 2 + 2] - p[hint * 2]) * t, p[hint * 2 + 1] + (p[hint * 2 + 3] - p[hint * 2 + 1]) * t];
  };
  const dir = (s, w = 4) => {
    const a = at(s - w);
    const b = at(s + w);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  // The speed each stretch allows: by how much the line turns over 12 m, then no faster than the brakes can bring
  // it down for what comes, and no faster than the engine has brought it up.
  const n = Math.max(2, Math.ceil(L / STEP) + 1);
  const v = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const s = k * STEP;
    const a = dir(s - 6, 3);
    const b = dir(s + 6, 3);
    const turn = Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));
    v[k] = Math.min(TOP, Math.sqrt(LAT / Math.max(turn / 12, 1e-4)));
  }
  for (let k = n - 2; k >= 0; k--) v[k] = Math.min(v[k], Math.sqrt(v[k + 1] ** 2 + 2 * BRAKE * STEP));
  v[0] = Math.min(v[0], 3);
  for (let k = 1; k < n; k++) v[k] = Math.min(v[k], Math.sqrt(v[k - 1] ** 2 + 2 * ACCEL * STEP));
  let time = 0;
  for (let k = 1; k < n; k++) time += STEP / Math.max(1, (v[k] + v[k - 1]) / 2);
  const speed = (s) => {
    const f = Math.max(0, Math.min(n - 1.001, s / STEP));
    const k = Math.floor(f);
    return v[k] + (v[k + 1] - v[k]) * (f - k);
  };
  /** How far along the course (x, z) is, searched near `from`. */
  const along = (x, z, from = 0, reach = 90) => {
    let best = from;
    let bestD = Infinity;
    for (let s = Math.max(0, from - 20); s <= Math.min(L, from + reach); s += 2) {
      const q = at(s);
      const d = (q[0] - x) ** 2 + (q[1] - z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  };
  /** The street's width at a distance along (the parked cars stand a metre in from its edge). */
  const roads = race.route.roads || [];
  const width = (s) => {
    at(s);
    const road = roads[hint + 1] || roads[hint];
    return road && road.w ? road.w : 7;
  };
  return { L, at, dir, speed, time, along, width };
}

/**
 * The rivals of a race: `mode` 'duel' (one) or 'pack' (five), `level` the driver's (the first levels meet a gentler
 * field). Returns { cars, step(dt, player), pushOut(x, z, r), shove(car, nx, nz, into, m), place(), line }.
 */
export function createRivals(race, { mode = 'duel', seed = 1, level = 6 } = {}) {
  const rng = mulberry32(seed);
  const line = courseLine(race);
  const ease = Math.max(0, 6 - level) * 0.02;
  const cars = PACE[mode === 'pack' ? 'pack' : 'duel'].map((share, i) => {
    const model = MODELS[Math.floor(rng() * MODELS.length)];
    // The profile's own time, scaled to the time this rival is to take.
    const pace = Math.max(0.5, Math.min(1.7, line.time / (race.par * (share + ease))));
    return { id: `r${i}`, rival: true, model, color: Math.floor(rng() * 12), pace, s: 6 + i * 5.5, lane: i % 2 ? LANE : -LANE, want: i % 2 ? LANE : -LANE, v: 0, x: 0, z: 0, heading: 0, dx: 0, dz: -1, done: false, time: null };
  });
  let t = 0;
  let playerAt = 0; // how far along the player is
  let playerLat = 0;
  let playerDone = false;
  let playerPlace = 0;

  function pose(c) {
    const [x, z] = line.at(c.s);
    const [dx, dz] = line.dir(c.s);
    // In a narrow street the two lanes close up (clear of the parked cars), so the cars go one behind the other.
    const room = Math.max(0.2, Math.min(1, (line.width(c.s) / 2 - 2.4) / LANE));
    c.k = c.k === undefined ? room : c.k + Math.max(-0.02, Math.min(0.02, room - c.k));
    c.side = c.lane * c.k;
    c.x = x - dz * c.side;
    c.z = z + dx * c.side;
    c.dx = dx;
    c.dz = dz;
    c.heading = Math.atan2(dx, -dz);
  }
  for (const c of cars) pose(c);

  function step(dt, player) {
    t += dt;
    // (No player: the rivals drive their own race, as a test times them.)
    const alone = !player;
    if (!alone) {
      playerAt = Math.max(playerAt, line.along(player.x, player.z, playerAt));
      const q = line.at(playerAt);
      const d = line.dir(playerAt);
      playerLat = (player.x - q[0]) * -d[1] + (player.z - q[1]) * d[0];
    }
    for (const c of cars) {
      if (c.done) {
        // Over the line: it rolls on and stops.
        c.v = Math.max(0, c.v - 6 * dt);
        c.s = Math.min(line.L, c.s);
        continue;
      }
      // The pack waits a little for a player far behind, and chases one far ahead.
      const gap = c.s - playerAt;
      const band = playerDone || alone ? 1 : gap > 80 ? 0.9 : gap < -80 ? 1.08 : 1;
      let want = line.speed(c.s) * c.pace * band;
      // The player just ahead in its lane: over to the other side, and no faster than him until it is clear.
      const ahead = playerAt - c.s;
      if (!alone && ahead > 0 && ahead < 40 && Math.abs(playerLat - c.side) < 2) {
        const other = (playerLat > 0 ? -LANE : LANE) * (c.k || 1);
        // Room to pass on the other side: over it goes. None (a narrow street): it stays behind him.
        if (Math.abs(playerLat - other) >= 1.95 && ahead < 25) c.want = playerLat > 0 ? -LANE : LANE;
        // Until it is clear of him it comes no nearer than a car's length: the speed its brakes can still lose.
        if (Math.abs(playerLat - c.side) < 1.95) want = Math.min(want, Math.max(0, player.speed) + Math.sqrt(2 * BRAKE * Math.max(0, ahead - 5.5)));
      }
      // Another rival just ahead in its lane: the same.
      for (const o of cars) {
        if (o === c) continue;
        const a2 = o.s - c.s;
        if (a2 > 0 && a2 < 7 && Math.abs(o.side - c.side) < 1.9) {
          c.want = o.lane > 0 ? -LANE : LANE;
          want = Math.min(want, o.v);
        }
      }
      c.v = want > c.v ? Math.min(want, c.v + ACCEL * 1.2 * dt) : Math.max(want, c.v - BRAKE * 1.2 * dt);
      c.lane += Math.max(-2.2 * dt, Math.min(2.2 * dt, c.want - c.lane));
      c.s += c.v * dt;
      if (c.s >= line.L) {
        c.done = true;
        c.time = t;
      }
      pose(c);
    }
    return cars;
  }

  /** Pushes a circle (an end of the player's car) out of the rivals: as the traffic's `pushOut`. */
  function pushOut(x, z, r) {
    let px = x;
    let pz = z;
    let hit = false;
    let nx = 0;
    let nz = 0;
    let who = null;
    for (const c of cars) {
      const rx = px - c.x;
      const rz = pz - c.z;
      if (Math.abs(rx) > 6 || Math.abs(rz) > 6) continue;
      const a = Math.max(-1.2, Math.min(1.2, rx * c.dx + rz * c.dz));
      const qx = rx - c.dx * a;
      const qz = rz - c.dz * a;
      const d = Math.hypot(qx, qz);
      const want = 0.9 + r;
      if (d >= want) continue;
      const ux = d > 1e-4 ? qx / d : -c.dz;
      const uz = d > 1e-4 ? qz / d : c.dx;
      px += ux * (want - d);
      pz += uz * (want - d);
      nx += ux;
      nz += uz;
      hit = true;
      who = c;
    }
    const l = Math.hypot(nx, nz) || 1;
    return { x: px, z: pz, hit, nx: nx / l, nz: nz / l, car: who };
  }

  /**
   * Run into by the player (mass m) at `into` m/s along the normal from the rival to the player: it is knocked on
   * or held back along the course, and aside in its lane; returns the player's speed along the normal afterwards.
   */
  function shove(c, nx, nz, into, m = 1) {
    const mc = MASS[c.model] || 1.2;
    const e = 0.3;
    // The rival's own speed along the normal counts: two cars side by side at speed barely touch.
    const closing = -into + c.v * (c.dx * nx + c.dz * nz);
    if (closing < 0.3) return into;
    const give = ((1 + e) * m) / (m + mc);
    c.v = Math.max(0, c.v - (c.dx * nx + c.dz * nz) * closing * give);
    const side = -(nx * -c.dz + nz * c.dx);
    c.lane += Math.max(-1.2, Math.min(1.2, side * closing * give * 0.12));
    c.want = c.lane > 0 ? LANE : -LANE;
    return into + (((1 + e) * mc) / (m + mc)) * closing;
  }

  return {
    cars,
    line,
    step,
    pushOut,
    shove,
    /** The player's place now (1 is first): one more than the rivals over the line or further along. */
    place() {
      return playerDone ? playerPlace : 1 + cars.filter((c) => c.done || c.s > playerAt).length;
    },
    /** The player crossed the line: his place stands. */
    finish() {
      playerPlace = 1 + cars.filter((c) => c.done).length;
      playerDone = true;
      return playerPlace;
    },
    get playerAlong() {
      return playerAt;
    },
  };
}

/** The world with the rivals in it: the player's car bumps into them and shoves them, as it does the traffic. */
export function withRivals(world, rivals) {
  return {
    ...world,
    shove: (car, nx, nz, into, m) => (car.rival ? rivals.shove(car, nx, nz, into, m) : world.shove ? world.shove(car, nx, nz, into, m) : into),
    collide(x, z, r) {
      const a = world.collide(x, z, r);
      const b = rivals.pushOut(a.x, a.z, r);
      if (!b.hit) return a;
      if (!a.hit) return { x: b.x, z: b.z, hit: true, nx: b.nx, nz: b.nz, car: b.car };
      const c = world.collide(b.x, b.z, r);
      const dx = c.x - x;
      const dz = c.z - z;
      const l = Math.hypot(dx, dz);
      if (l > 1e-3) return { x: c.x, z: c.z, hit: true, nx: dx / l, nz: dz / l };
      return { x: c.x, z: c.z, hit: true, nx: b.nx, nz: b.nz };
    },
  };
}
