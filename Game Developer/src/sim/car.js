// The car: arcade physics, a pure step. `stepCar(car, input, dt, world)` returns the next car; it never touches the
// screen or the clock. Heading 0 points north (-z) and grows clockwise seen from above, like a compass bearing.
// All numbers here are mine until Robin has felt them (docs/lessons.md keeps the felt ones).

// The size is a 2012 Volkswagen Up's (Robin, 2026-11-04: "a white volkswagen up 2012").
export const CAR = {
  length: 3.54,
  width: 1.64,
  wheelbase: 2.42,
  maxSpeed: 27, // m/s, about 97 km/h
  maxReverse: 7,
  accel: 8, // m/s² with the gas down
  brake: 14, // m/s² with the brake down while rolling forward
  reverseAccel: 4,
  drag: 0.18, // a share of the speed lost each second (gas alone would reach 44 m/s; the top speed caps it first)
  rolling: 0.5, // m/s² lost when coasting (low, so a hill can roll the car)
  offRoadFactor: 0.35, // the top speed off the road, as a share (Robin, 2026-11-04: "slow down on grass")
  offRoadDrag: 2, // m/s² extra lost off the road (under the reverse's pull, so a car on the grass can always back off it)
  // Sand (Robin, 2026-11-30: "Buggys etc should probably be moer convinent and easy on beaches than cars"): a road
  // car's wheels dig in, slower than on grass; data/cars.js gives a buggy, a quad, a jeep the whole beach.
  sandFactor: 0.19,
  sandDrag: 3.4,
  slopeGravity: 9.81, // m/s² down a vertical drop: real gravity, so a hill rolls the car and holds it back
  cruiseUphill: 2.5, // a climb of 10% takes a quarter off the notch (Robin, 2026-11-04: "hills feel too mild")
  cruiseDownhill: 1.5, // a descent of 10% adds 15% to the notch
  cruiseBrake: 0.45, // the most of the brake the cruise uses to come down a notch: gentle, not a stop
  steerMax: 0.55, // the wheels' angle at a standstill, radians (about 31°)
  steerMin: 0.16, // the wheels' angle at top speed
  steerRate: 6, // how fast the wheel turns, full lock per 1/6 s
  bounce: 0.25, // the share of the speed into a wall that comes back
  scrape: 0.3, // the speed along a wall lost to its friction, as a share of the speed into it
  pivot: 0.7, // the share of a sideways push on the nose or the tail that turns the car (the rest moves it)
  blockAt: 0.8, // a hit this square on (the cosine; 0.8 is about 53° off the wall) stops the car, a shallower one glances
  glance: 0.5, // the share of the angle to the wall the car turns each step it touches, glancing
  driftGain: 0.55, // how much of a fast turn becomes a slide of the tail
  grip: 4, // how fast the slide is pulled back, per second
  driftMax: 0.35, // radians, the most the tail hangs out (20°)
};

/** A car at rest at the spawn point. */
export function newCar(spawn = { x: 0, z: 0, heading: 0 }) {
  return {
    x: spawn.x,
    z: spawn.z,
    heading: spawn.heading,
    speed: 0,
    steer: 0,
    onRoad: true,
    crash: 0, // 0..1, how hard the last hit was; fades out
    odometer: 0,
    deck: null, // the bridge road the car is on, or null on the ground (so it drives under bridges, not over)
    drift: 0, // radians the tail hangs out in a corner
    blocked: 0, // 1 when something ahead stopped the car this step, -1 behind it (backing up), else 0
    push: 0, // 0..1 through a kick of the foot on a board or a kick-scooter; 0 or less when not kicking
  };
}

/** The car's body for the walls: two circles along it, front and back, its width across. */
export function bodyOf(P = CAR) {
  const r = (P.width || CAR.width) / 2;
  return { r, off: Math.max(0, (P.length || CAR.length) / 2 - r) };
}

/**
 * The input the car reads: steer -1..1 (left..right); then either the pedals held (gas 0..1, brake 0..1) or a
 * cruise speed in m/s to hold (`cruise`, negative to back up; Robin, 2026-11-04: taps set the speed so both thumbs
 * can steer) with `stop` true while the brake is held down.
 */
export function normalizeInput(input = {}) {
  const out = {
    steer: clamp(Number(input.steer) || 0, -1, 1),
    gas: clamp(Number(input.gas) || 0, 0, 1),
    brake: clamp(Number(input.brake) || 0, 0, 1),
    cruise: null,
    stop: !!input.stop,
    handbrake: !!input.handbrake,
  };
  if (input.cruise !== undefined && input.cruise !== null && Number.isFinite(Number(input.cruise))) out.cruise = Number(input.cruise);
  return out;
}

/**
 * One step of dt seconds. `world` may be null (open ground); otherwise it gives onRoad(x, z), heightAt(x, z) and
 * collide(x, z, radius) → { x, z, hit, nx, nz }.
 */
export function stepCar(car, rawInput, dt, world = null, P = CAR) {
  const input = normalizeInput(rawInput);
  let { x, z, heading, speed, steer, crash, odometer } = car;
  let deck = car.deck || null;
  let drift = car.drift || 0;
  let push = car.push || 0;

  // The wheel turns toward the input at a fixed rate, so a tap steers a little and a hold steers fully.
  const dSteer = clamp(input.steer - steer, -P.steerRate * dt, P.steerRate * dt);
  steer += dSteer;

  const onRoad = world ? world.onRoad(x, z) : true;
  const sand = !onRoad && !!world && !!world.sandAt && world.sandAt(x, z);
  const maxForward = onRoad ? P.maxSpeed : P.maxSpeed * (sand ? P.sandFactor ?? P.offRoadFactor : P.offRoadFactor);

  // The hill under the car: the ground's rise over 8 m along its heading, as a slope (0.1 is 10%, up).
  let slope = 0;
  if (world && (world.riseAt || world.heightAt)) {
    const fx0 = Math.sin(heading);
    const fz0 = -Math.cos(heading);
    // On a bridge the rise follows the deck itself, so a curve's edge never reads as a cliff.
    const rise = world.riseAt ? world.riseAt(x, z, fx0, fz0, deck) : world.heightAt(x + fx0 * 4, z + fz0 * 4, deck) - world.heightAt(x - fx0 * 4, z - fz0 * 4, deck);
    slope = rise / Math.hypot(8, rise);
  }

  // Cruise: the pedals are worked by the car itself to reach and hold the set speed. A climb lowers the speed it
  // holds, a descent raises it, so a hill is felt even with the notch set.
  let { gas, brake } = input;
  let holding = false;
  if (input.stop) {
    gas = 0;
    brake = speed > 0 ? 1 : 0;
    if (speed < 0) speed = Math.min(0, speed + P.brake * dt);
  } else if (input.cruise !== null) {
    const hill = slope > 0 ? Math.max(0.35, 1 - slope * P.cruiseUphill) : 1 + Math.min(0.6, -slope * P.cruiseDownhill);
    const target = Math.max(-P.maxReverse, Math.min(maxForward, input.cruise * (input.cruise > 0 ? hill : 1)));
    const gap = target - speed;
    if (target >= 0) {
      if (gap > 0.3) {
        gas = speed >= 0 ? 1 : 0;
        brake = speed < 0 ? 1 : 0; // backing up: the brake brings it to a stop, then the gas takes over
        if (speed < 0) {
          brake = 0;
          gas = 1; // gas while reversing brakes first (below)
        }
      } else if (gap < -0.5) {
        gas = 0;
        brake = clamp(-gap / 16, 0.12, P.cruiseBrake);
      } else {
        gas = 0;
        brake = 0;
        holding = true;
      }
    } else if (gap < -0.3) {
      gas = 0;
      brake = 1; // the brake backs the car up to the target
    } else if (gap > 0.3) {
      gas = 1; // too fast in reverse: the gas slows it
      brake = 0;
    } else {
      gas = 0;
      brake = 0;
      holding = true;
    }
    if (holding) speed = toward(speed, target, 3 * dt);
  }

  // Gas and brake. The brake stops the car, then backs it up slowly; the gas while rolling back stops it, then
  // drives it forward. What is left of the step after the stop drives the other way, so the car turns from one way
  // to the other within the step: stopping at nothing let a slope roll it back a hair each step, and a car facing
  // downhill never backed up (out of a wall, say), nor one facing uphill drove off.
  const noReverse = input.stop || (input.cruise !== null && input.cruise >= 0); // stopping, or down to a lower notch
  // Pushed along with a foot (a skateboard, a kick-scooter; Robin, 2026-11-21: the board "feels bad"): the pull
  // comes in kicks, `P.push` seconds each, all of it in the first 45% of a kick and none in the rest, so the speed
  // surges and glides. `push` is how far through a kick he is (0 when he is not pushing); the rider shows it.
  // Holding a set speed he kicks now and then to keep it: one kick, then 1.8 s of gliding (`push` under 0 counts
  // the glide).
  if (P.push) {
    if (gas > 0 && speed >= 0) {
      push = (Math.max(0, push) + dt / P.push) % 1 || 1e-6;
      gas *= push < 0.45 ? 1 / 0.45 : 0;
    } else if (holding && speed > 1) {
      if (push > 0) {
        push += dt / P.push;
        if (push >= 1) push = -1.8;
      } else {
        push += dt;
        if (push >= 0) push = 1e-6;
      }
    } else push = 0;
  }
  if (gas > 0 && speed >= 0) speed += P.accel * gas * dt;
  else if (gas > 0 && speed < 0) {
    speed += P.brake * gas * dt;
    if (speed > 0) speed *= P.accel / P.brake;
  }
  if (brake > 0) {
    if (speed > 0) {
      speed -= P.brake * brake * dt;
      if (speed < 0) speed = noReverse ? 0 : speed * (P.reverseAccel / P.brake);
    } else speed -= P.reverseAccel * brake * dt;
  }
  // Coasting: drag with the speed, and a rolling loss that brings the car to a stop (not while cruising holds it).
  if (!holding) {
    speed -= speed * P.drag * dt;
    if (gas === 0 && brake === 0) speed = toward(speed, 0, P.rolling * dt);
  }
  if (!onRoad) speed = toward(speed, 0, (sand ? P.sandDrag ?? P.offRoadDrag : P.offRoadDrag) * dt);
  // A hill: downhill pulls, uphill holds back, whether the pedals or the cruise drive.
  if (!holding) speed -= P.slopeGravity * slope * dt;
  // The top speed is a hard cap; the lower off-road cap is eased into when the road ends under the car.
  if (speed > P.maxSpeed) speed = P.maxSpeed;
  if (speed > maxForward) speed = Math.max(maxForward, speed - (speed - maxForward) * 3 * dt - 2 * dt);
  if (speed < -P.maxReverse) speed = -P.maxReverse;

  // Turning: a bicycle model. The wheels' angle shrinks with speed so the car does not spin at 90 km/h.
  const angle = steer * lerp(P.steerMax, P.steerMin, Math.min(1, Math.abs(speed) / P.maxSpeed));
  // The handbrake (step 15, a double tap on BRAKE): the rear wheels lock, the tail comes round, the car turns
  // tighter and slides, and loses speed while it does.
  const hb = input.handbrake && Math.abs(speed) > 3;
  const yawRate = (speed / P.wheelbase) * Math.tan(angle) * (hb ? 1.6 : 1);
  // (Held with a second finger it is a long slide, so it takes speed gently: Robin, 2026-11-20, "press a second
  // finger down to drift".)
  if (hb) speed = toward(speed, 0, (1.5 + Math.abs(speed) * 0.2) * dt);
  heading += yawRate * dt;
  if (heading > Math.PI) heading -= 2 * Math.PI;
  if (heading < -Math.PI) heading += 2 * Math.PI;
  // The tail slides a little in a fast corner: the car points further round than it travels, and the grip pulls
  // the two together again (Robin, 2026-11-04: "make it feel nicer and more interesting").
  const fast = Math.min(1, Math.abs(speed) / P.maxSpeed);
  drift += yawRate * dt * (hb ? 1.4 : P.driftGain * fast * fast);
  drift = toward(drift, 0, (hb ? P.grip * 0.12 : P.grip) * dt * Math.abs(drift) + 0.02 * dt);
  drift = clamp(drift, -(hb ? 0.9 : P.driftMax), hb ? 0.9 : P.driftMax);

  const fx = Math.sin(heading);
  const fz = -Math.cos(heading);
  const travel = heading - drift * Math.sign(speed || 1);
  x += Math.sin(travel) * speed * dt;
  z += -Math.cos(travel) * speed * dt;
  odometer += Math.abs(speed) * dt;

  // What it hits (Robin, 2026-11-05: "When you hit cars/walls etc you get stuck very easily and its hard to move").
  // The body is two circles, nose and tail (one circle in the middle stuck out at the sides and let the nose into
  // walls). An end pushed out sideways turns the car, so a glancing hit lines it up along the wall and it drives on.
  // The speed into the wall is lost and a quarter of it comes back; the scrape's friction takes from the speed
  // along it in proportion to the speed into it, once, not a share every frame (that stopped a car scraping a
  // wall within half a second).
  let blocked = 0;
  if (world) {
    const { r, off } = bodyOf(P);
    const vx = Math.sin(travel) * speed;
    const vz = -Math.cos(travel) * speed;
    let pnx = 0;
    let pnz = 0;
    let hit = false;
    let other = null; // a car of the traffic in the way, and nothing harder
    let hard = false;
    for (let pass = 0; pass < 2; pass++) {
      let moved = false;
      for (const end of [1, -1]) {
        const ax = Math.sin(heading);
        const az = -Math.cos(heading);
        const cx = x + ax * off * end;
        const cz = z + az * off * end;
        const c = world.collide(cx, cz, r);
        if (!c.hit) continue;
        hit = true;
        if (c.car) other = c.car;
        else hard = true;
        const dx = c.x - cx;
        const dz = c.z - cz;
        const d = Math.hypot(dx, dz);
        if (d < 1e-6) {
          pnx += c.nx * 1e-3;
          pnz += c.nz * 1e-3;
          continue;
        }
        moved = true;
        pnx += dx;
        pnz += dz;
        // Along the car the push moves all of it; across, a share turns it about its other end.
        const along = dx * ax + dz * az;
        const across = dx * -az + dz * ax; // to the car's right
        const turn = off > 0 ? clamp((end * P.pivot * across) / (2 * off), -0.12, 0.12) : 0;
        const turned = end * turn * 2 * off; // how far sideways the turn carries this end
        const ox = x - ax * off * end + along * ax + (across - turned) * -az;
        const oz = z - az * off * end + along * az + (across - turned) * ax;
        heading += turn;
        x = ox + Math.sin(heading) * off * end;
        z = oz - Math.cos(heading) * off * end;
      }
      if (!moved) break;
    }
    const l = Math.hypot(pnx, pnz);
    if (hit && l > 1e-9) {
      const nx = pnx / l;
      const nz = pnz / l;
      const into = vx * nx + vz * nz; // negative when moving into what was hit
      if (into < 0) {
        const hx = Math.sin(heading);
        const hz = -Math.cos(heading);
        const facing = nx * hx + nz * hz; // -1 straight ahead of the nose, 1 straight behind the tail
        const tx = vx - into * nx; // the velocity along what was hit
        const tz = vz - into * nz;
        const kept = Math.max(0, Math.hypot(tx, tz) + P.scrape * into);
        drift = 0;
        if (other && !hard && world.shove && -into > 1.5) {
          // Another car, and fast enough to move it (Robin, 2026-11-20: "physics on a hit", by what hits what and
          // how fast): it is sent off by the blow and the player's car keeps the share of its speed its weight
          // earns it. A heavy car goes through a small one; a small one all but stops against a van.
          const after = world.shove(other, nx, nz, into, P.mass || 1);
          crash = Math.max(crash, Math.min(1, (after - into) / 12));
          const ax2 = tx + after * nx;
          const az2 = tz + after * nz;
          speed = ax2 * hx + az2 * hz;
        } else if (Math.abs(facing) > P.blockAt) {
          crash = Math.max(crash, Math.min(1, -into / 12));
          // Nose or tail first: stopped, a quarter of the speed back; the controls take the set speed off.
          speed = -into * P.bounce * facing;
          blocked = facing < 0 ? 1 : -1;
        } else {
          crash = Math.max(crash, Math.min(1, -into / 12));
          // A glancing hit: the car turns along what it hit, a share of the angle each step it touches, and slides
          // on (it moves only the way it points, so pointed into the wall it lost most of its speed each step).
          const dir = speed >= 0 ? 1 : -1;
          let diff = Math.atan2(tx * dir, -tz * dir) - heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          heading += diff * P.glance;
          speed = dir * kept * Math.cos(diff * (1 - P.glance));
        }
      }
    }
    if (heading > Math.PI) heading -= 2 * Math.PI;
    if (heading < -Math.PI) heading += 2 * Math.PI;
  }
  crash = Math.max(0, crash - dt * 2);

  // Bridges: the car is on one only when it drives onto it along its direction, and stays on it until it leaves
  // its footprint; crossing under one at an angle keeps it on the ground.
  if (world && world.bridgeAt) {
    const br = world.bridgeAt(x, z);
    if (deck) {
      if (!br || br.seg.road !== deck) deck = null;
    } else if (br && Math.abs(fx * br.dx + fz * br.dz) > 0.7) {
      deck = br.seg.road;
    }
  }

  return { x, z, heading, speed, steer, onRoad, sand, crash, odometer, deck, drift, blocked, push };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function toward(v, target, step) {
  if (v > target) return Math.max(target, v - step);
  if (v < target) return Math.min(target, v + step);
  return v;
}

/**
 * The car to draw `a` (0..1) of the way from its step before (`p`) to its last (`c`), for a screen that shows more
 * pictures than the game takes steps (Robin, 2026-12-01: "very laggy on pc"); `c` itself after a jump, a reset or
 * a change of deck.
 */
export function carBetween(p, c, a) {
  if (!p || !c || p === c || !(a > 0) || Math.hypot(c.x - p.x, c.z - p.z) > 8 || !!p.deck !== !!c.deck) return c;
  let dh = c.heading - p.heading;
  while (dh > Math.PI) dh -= 2 * Math.PI;
  while (dh < -Math.PI) dh += 2 * Math.PI;
  const t = Math.min(1, a);
  return { ...c, x: p.x + (c.x - p.x) * t, z: p.z + (c.z - p.z) * t, heading: c.heading - dh * (1 - t) };
}
