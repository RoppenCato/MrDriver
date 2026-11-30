// The traffic (step 13 of the plan): cars driving the real streets on the right-hand side, along the road graph's
// stretches, turning at the junctions (never against a one-way street), keeping their distance from the car ahead,
// giving way at a junction to a car already nearer it, stopping for the player and for people on a crossing.
// A car turns through a junction on a curve, slowing for a sharp one (Robin, 2026-11-20: "Traffic needs to turn more
// smoothly in corners"), waits at a red light (sim/signals.js), and is shoved aside when the player's car runs into
// it, by how heavy the two are and how fast ("physics on a hit"). A car that hits the player waits a moment. The cars live near the player: one far away comes back on a street
// nearer. Pure and seeded (its own random stream, no clock): the view draws `cars`, the player's car bumps into them through
// `pushOut`.

import { mulberry32 } from './rand.js';
import { PARKED_MODELS } from './parked.js';
import { STOP_LINE } from './signals.js';

const SPEED = { major: 13.9, street: 11.1, service: 6.5 }; // m/s: 50, 40 and 23 km/h
const KEEP = 7.5; // metres from the car ahead's middle at a standstill
const NEAR = 380; // a car lives within this of the player
const FAR = 480; // and comes back nearer beyond this
const LEAD = 6; // metres before a stretch's end a car leaves its lane for the curve, and into the next it joins it
const MASS = { up: 0.9, golf: 1.1, v70: 1.4, v240: 1.25, xc90: 1.9, polestar2: 1.8, saab900: 1.15, transporter: 1.8 };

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

/**
 * The same, with the direction read over `win` metres either side, so a kink in the street's line is a bend to
 * what follows it (a car's nose, a walker's pavement) and not a snap: [x, z, dx, dz].
 */
export function smoothOn(e, s, fwd, win = 2.5) {
  const at = pointOn(e, s, fwd);
  const a = pointOn(e, Math.max(0, s - win), fwd);
  const b = pointOn(e, Math.min(e.len, s + win), fwd);
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l = Math.hypot(dx, dz);
  if (l < 0.05) return at;
  return [at[0], at[1], dx / l, dz / l];
}

/** The world (sim/world.js) with the traffic in it: the player's car bumps into the cars as into the walls. */
export function withTraffic(world, traffic) {
  return {
    ...world,
    /** The car hit gives way (sim/car.js asks when a `collide` named one). */
    shove: (car, nx, nz, into, m) => traffic.shove(car, nx, nz, into, m),
    collide(x, z, r) {
      const a = world.collide(x, z, r);
      const b = traffic.pushOut(a.x, a.z, r);
      if (!b.hit) return a;
      // Only a car in the way: named, so the player's car shoves it instead of stopping dead.
      if (!a.hit) return { x: b.x, z: b.z, hit: true, nx: b.nx, nz: b.nz, car: b.car };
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
export function createTraffic(graph, { seed = 1, count = 20, signals = null, models = PARKED_MODELS } = {}) {
  let time = 0;
  const rng = mulberry32(seed);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  // Where a car may be: the streets and the big roads, long enough to hold one.
  const roads = graph.edges.filter((e) => e.len > 25 && (e.road.k === 'street' || e.road.k === 'major'));
  const modelPool = models.flatMap(([id, w]) => Array(w).fill(id));
  const cars = [];

  function place(car, e, fwd, s) {
    car.e = e.id;
    car.fwd = fwd;
    car.s = s;
    car.turn = null;
    car.next = chooseNext(e, fwd);
    pose(car);
  }

  /** A point in the right-hand lane `s` metres along an edge: [x, z, dx, dz]. */
  function lanePoint(e, s, fwd) {
    const [x, z, dx, dz] = smoothOn(e, Math.max(0, Math.min(s, e.len)), fwd);
    const lane = e.oneway ? 0 : Math.max(1.2, e.road.w / 4);
    return [x - dz * lane, z + dx * lane, dx, dz];
  }

  /** Puts the car's x, z, heading from its edge and distance (or from its curve through a junction). */
  function pose(car) {
    let x;
    let z;
    let dx;
    let dz;
    if (car.turn) [x, z, dx, dz] = curvePoint(car.turn, car.turn.u);
    else [x, z, dx, dz] = lanePoint(graph.edges[car.e], car.s, car.fwd);
    // Shoved by the player's car: off its line by (ox, oz), turned by `yaw`; both ease back as it drives on.
    car.x = x + (car.ox || 0);
    car.z = z + (car.oz || 0);
    car.heading = Math.atan2(dx, -dz) + (car.yaw || 0);
    car.dx = dx;
    car.dz = dz;
  }

  /** A point on a car's curve through a junction (a Hermite curve between the two lanes), u 0..1: [x, z, dx, dz]. */
  function curvePoint(c, u) {
    if (c.pivot) {
      // A turn right round (a dead end, a hairpin): across to the other lane while the nose comes round.
      const h = c.h0 + c.dh * u;
      return [c.x0 + (c.x1 - c.x0) * u, c.z0 + (c.z1 - c.z0) * u, Math.sin(h), -Math.cos(h)];
    }
    const u2 = u * u;
    const u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = u3 - 2 * u2 + u;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = u3 - u2;
    const x = h00 * c.x0 + h10 * c.T * c.dx0 + h01 * c.x1 + h11 * c.T * c.dx1;
    const z = h00 * c.z0 + h10 * c.T * c.dz0 + h01 * c.z1 + h11 * c.T * c.dz1;
    const g00 = 6 * u2 - 6 * u;
    const g10 = 3 * u2 - 4 * u + 1;
    const g01 = -g00;
    const g11 = 3 * u2 - 2 * u;
    let dx = g00 * c.x0 + g10 * c.T * c.dx0 + g01 * c.x1 + g11 * c.T * c.dx1;
    let dz = g00 * c.z0 + g10 * c.T * c.dz0 + g01 * c.z1 + g11 * c.T * c.dz1;
    const l = Math.hypot(dx, dz);
    if (l < 1e-6) return [x, z, u < 0.5 ? c.dx0 : c.dx1, u < 0.5 ? c.dz0 : c.dz1];
    dx /= l;
    dz /= l;
    return [x, z, dx, dz];
  }

  /** The car leaves its lane for the curve into the next stretch (or round, at a dead end). */
  function startTurn(car) {
    const e = graph.edges[car.e];
    const nx = car.next || { e: e.id, fwd: !car.fwd };
    const e2 = graph.edges[nx.e];
    const s2 = Math.min(LEAD, e2.len / 3);
    const [x0, z0, dx0, dz0] = lanePoint(e, car.s, car.fwd);
    const [x1, z1, dx1, dz1] = lanePoint(e2, s2, nx.fwd);
    const d = Math.hypot(x1 - x0, z1 - z0);
    // Round at a dead end the curve swings out ahead; else its handles are as long as the way across.
    const c = { x0, z0, dx0, dz0, x1, z1, dx1, dz1, T: d, u: 0, e2: nx.e, fwd2: nx.fwd, s2, len: 0 };
    if (!car.next || car.next.sharp > 2) {
      // Right round: no curve fits between two lanes side by side, so the car turns as it crosses, slowly (the
      // length is what its nose sweeps), to the left as a car does on the right-hand side.
      c.pivot = true;
      c.h0 = Math.atan2(dx0, -dz0);
      let dh = Math.atan2(dx1, -dz1) - c.h0;
      while (dh > Math.PI - 0.05) dh -= 2 * Math.PI;
      while (dh < -Math.PI - 0.05) dh += 2 * Math.PI;
      c.dh = dh;
      c.len = Math.max(d, Math.abs(dh) * 3.2);
      car.turn = c;
      return;
    }
    let px = x0;
    let pz = z0;
    for (let i = 1; i <= 8; i++) {
      const [qx, qz] = curvePoint(c, i / 8);
      c.len += Math.hypot(qx - px, qz - pz);
      px = qx;
      pz = qz;
    }
    c.len = Math.max(c.len, 0.5);
    car.turn = c;
  }

  /** The stretch to take at the end of this one: any way the node allows but back, unless it is a dead end. */
  function chooseNext(e, fwd) {
    const node = graph.nodes[fwd ? e.b : e.a];
    const outs = node.out.filter((o) => o.e !== e.id && graph.edges[o.e].road.k !== 'service');
    const all = outs.length ? outs : node.out;
    if (!all.length) return null;
    const o = pick(all);
    // How sharp the turn into it is (radians), for the speed through it.
    const [, , dx, dz] = pointOn(e, e.len, fwd);
    const [, , ex, ez] = pointOn(graph.edges[o.e], 0, o.fwd);
    return { e: o.e, fwd: o.fwd, sharp: Math.abs(Math.atan2(dx * ez - dz * ex, dx * ex + dz * ez)) };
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
    time += dt;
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
      const nodeId = car.fwd ? e.b : e.a;
      // A sharp turn ahead (or under way): slowly through it.
      const sharp = car.next ? car.next.sharp : 3;
      if ((car.turn || left < 24) && sharp > 0.35) want = Math.min(want, sharp > 2 ? 3 : sharp > 1 ? 4.5 : 7.5);
      // A red light (or an amber one with room to stop): to the stop line; a car that comes on it too late to
      // stop there (out of a junction just behind) stops as soon as it can, before the junction.
      const lit = signals && !car.turn ? signals.stateOf(nodeId, e.id, time) : null;
      const stopAt = Math.min(STOP_LINE, e.len * 0.45) + 2.5; // the car's middle, its nose at the line
      // (On amber it stops when it has the room to, at an easy 6 m/s²; else it is across before the red.)
      if (lit && left < 60 && (lit === 'r' || (lit === 'a' && left - stopAt > (car.v * car.v) / 12))) want = Math.min(want, Math.max(0, (left - stopAt) * 0.9));
      if (left < 14 && car.next && lit !== 'g') {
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
      // Shoved by the player: it slides where it was sent, losing speed to its tyres, and stands a moment.
      if (car.pvx || car.pvz) {
        const pv = Math.hypot(car.pvx, car.pvz);
        const nv = Math.max(0, pv - 9 * dt);
        car.ox = (car.ox || 0) + car.pvx * dt;
        car.oz = (car.oz || 0) + car.pvz * dt;
        car.yaw = (car.yaw || 0) + (car.spin || 0) * dt * (pv > 0 ? nv / pv : 0);
        car.pvx *= pv > 0 ? nv / pv : 0;
        car.pvz *= pv > 0 ? nv / pv : 0;
        if (nv <= 0) {
          car.pvx = 0;
          car.pvz = 0;
          car.spin = 0;
        }
        want = 0;
      } else if (car.ox || car.oz || car.yaw) {
        // Back into its lane as it drives on: a metre and a half a second, a quarter turn a second.
        const k = Math.min(1, car.v / 3);
        const ol = Math.hypot(car.ox || 0, car.oz || 0);
        const keep = ol > 0.02 ? Math.max(0, ol - 1.5 * k * dt) / ol : 0;
        car.ox = (car.ox || 0) * keep;
        car.oz = (car.oz || 0) * keep;
        const y = car.yaw || 0;
        car.yaw = Math.abs(y) < 0.01 ? 0 : y - Math.sign(y) * Math.min(Math.abs(y), 1.6 * k * dt);
        want = Math.min(want, 4);
      }
      // Up to speed gently, down firmly.
      car.v = want > car.v ? Math.min(want, car.v + 2.6 * dt) : Math.max(want, car.v - 7 * dt);
      if (car.turn) {
        // Through the junction on its curve, then into the next stretch's lane.
        car.turn.u += (car.v * dt) / car.turn.len;
        if (car.turn.u >= 1) {
          const c = car.turn;
          place(car, graph.edges[c.e2], c.fwd2, c.s2 + (c.u - 1) * c.len);
        } else pose(car);
      } else {
        car.s += car.v * dt;
        if (car.s >= e.len - Math.min(LEAD, e.len / 3)) startTurn(car);
        pose(car);
      }
    }
    return cars;
  }

  /**
   * The player's car (mass `m`, 1 an ordinary car) ran into `car` at `into` m/s (negative: into it) along the
   * normal (nx, nz) pointing from the car to the player. The car is sent off by the blow and turned by it; returns
   * the player's speed along the normal afterwards (negative: still going on, pushing through).
   */
  function shove(car, nx, nz, into, m = 1) {
    const mc = MASS[car.model] || 1.2;
    const e = 0.25;
    // How fast the two close on each other: the car may already be on its way from the last blow.
    const closing = -into + ((car.pvx || 0) * nx + (car.pvz || 0) * nz);
    if (closing < 0.3) return into;
    const give = ((1 + e) * m) / (m + mc); // the share of the closing speed the car is sent off with
    car.pvx = (car.pvx || 0) - nx * closing * give;
    car.pvz = (car.pvz || 0) - nz * closing * give;
    // Hit off its middle it turns: by where the player is along it.
    const along = (playerAt.x - car.x) * car.dx + (playerAt.z - car.z) * car.dz;
    const across = nx * -car.dz + nz * car.dx;
    car.spin = Math.max(-2.5, Math.min(2.5, (car.spin || 0) + along * across * closing * give * 0.12));
    car.wait = Math.max(car.wait, 1.5 + Math.min(2, closing / 8));
    car.v = 0;
    return into + (((1 + e) * mc) / (m + mc)) * closing;
  }

  /**
   * Pushes a circle (one end of the player's car: x, z, r) out of the traffic: { x, z, hit, nx, nz, car } like the
   * world's `collide`. A car bumped stops for two seconds from the first touch, not for as long as the two touch
   * (a car the player leant on never drove off again), and then only waits while the player is at its front.
   */
  const playerAt = { x: 0, z: 0 };
  function pushOut(x, z, r) {
    playerAt.x = x;
    playerAt.z = z;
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
      // Along the way it points (which a shove may have turned off its lane's line).
      const cdx = Math.sin(car.heading);
      const cdz = -Math.cos(car.heading);
      const a = Math.max(-1.2, Math.min(1.2, rx * cdx + rz * cdz)); // the nearest point of its line
      const qx = rx - cdx * a;
      const qz = rz - cdz * a;
      const d = Math.hypot(qx, qz);
      const want = 0.9 + r;
      if (d >= want) continue;
      // Exactly on its line: out to the side the circle came from.
      const ux = d > 1e-4 ? qx / d : -cdz;
      const uz = d > 1e-4 ? qz / d : cdx;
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
    shove,
    /** The traffic's own clock (the lights run on it). */
    get time() {
      return time;
    },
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
