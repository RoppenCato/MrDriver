// The car: arcade physics, a pure step. `stepCar(car, input, dt, world)` returns the next car; it never touches the
// screen or the clock. Heading 0 points north (-z) and grows clockwise seen from above, like a compass bearing.
// All numbers here are mine until Robin has felt them (docs/lessons.md keeps the felt ones).

// The size is a 2012 Volkswagen Up's (Robin, 2026-11-04: "a white volkswagen up 2012").
export const CAR = {
  length: 3.54,
  width: 1.64,
  wheelbase: 2.42,
  radius: 1.1, // the circle the car collides with, in metres
  maxSpeed: 27, // m/s, about 97 km/h
  maxReverse: 7,
  accel: 8, // m/s² with the gas down
  brake: 14, // m/s² with the brake down while rolling forward
  reverseAccel: 4,
  drag: 0.18, // a share of the speed lost each second (gas alone would reach 44 m/s; the top speed caps it first)
  rolling: 0.5, // m/s² lost when coasting (low, so a hill can roll the car)
  offRoadFactor: 0.35, // the top speed off the road, as a share (Robin, 2026-11-04: "slow down on grass")
  offRoadDrag: 2, // m/s² extra lost off the road (under the reverse's pull, so a car on the grass can always back off it)
  slopeGravity: 9.81, // m/s² down a vertical drop: real gravity, so a hill rolls the car and holds it back
  cruiseUphill: 2.5, // a climb of 10% takes a quarter off the notch (Robin, 2026-11-04: "hills feel too mild")
  cruiseDownhill: 1.5, // a descent of 10% adds 15% to the notch
  cruiseBrake: 0.45, // the most of the brake the cruise uses to come down a notch: gentle, not a stop
  steerMax: 0.55, // the wheels' angle at a standstill, radians (about 31°)
  steerMin: 0.16, // the wheels' angle at top speed
  steerRate: 6, // how fast the wheel turns, full lock per 1/6 s
  bounce: 0.25, // the share of the speed into a wall that comes back
  slide: 0.9, // the share of the speed along a wall that is kept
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
  };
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

  // The wheel turns toward the input at a fixed rate, so a tap steers a little and a hold steers fully.
  const dSteer = clamp(input.steer - steer, -P.steerRate * dt, P.steerRate * dt);
  steer += dSteer;

  const onRoad = world ? world.onRoad(x, z) : true;
  const maxForward = onRoad ? P.maxSpeed : P.maxSpeed * P.offRoadFactor;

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

  // Gas and brake. The brake stops the car, then backs it up slowly.
  if (gas > 0 && speed >= 0) speed += P.accel * gas * dt;
  else if (gas > 0 && speed < 0) speed = Math.min(0, speed + P.brake * gas * dt);
  if (brake > 0) {
    if (speed > 0) speed = Math.max(0, speed - P.brake * brake * dt);
    else speed -= P.reverseAccel * brake * dt;
  }
  // Coasting: drag with the speed, and a rolling loss that brings the car to a stop (not while cruising holds it).
  if (!holding) {
    speed -= speed * P.drag * dt;
    if (gas === 0 && brake === 0) speed = toward(speed, 0, P.rolling * dt);
  }
  if (!onRoad) speed = toward(speed, 0, P.offRoadDrag * dt);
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
  if (hb) speed = toward(speed, 0, (2 + Math.abs(speed) * 0.35) * dt);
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

  // Walls: pushed out of any building, the speed into the wall mostly lost, the speed along it mostly kept.
  if (world) {
    const r = world.collide(x, z, P.radius);
    if (r.hit) {
      x = r.x;
      z = r.z;
      const vx = fx * speed;
      const vz = fz * speed;
      const into = vx * r.nx + vz * r.nz; // negative when moving into the wall
      if (into < 0) {
        const sx = (vx - into * r.nx) * P.slide - into * r.nx * P.bounce;
        const sz = (vz - into * r.nz) * P.slide - into * r.nz * P.bounce;
        speed = sx * fx + sz * fz;
        crash = Math.max(crash, Math.min(1, -into / 12));
        drift = 0;
      }
    }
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

  return { x, z, heading, speed, steer, onRoad, crash, odometer, deck, drift };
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
