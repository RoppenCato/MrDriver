// The car: arcade physics, a pure step. `stepCar(car, input, dt, world)` returns the next car; it never touches the
// screen or the clock. Heading 0 points north (-z) and grows clockwise seen from above, like a compass bearing.
// All numbers here are mine until Robin has felt them (docs/lessons.md keeps the felt ones).

export const CAR = {
  length: 4.2,
  width: 1.9,
  wheelbase: 2.6,
  radius: 1.25, // the circle the car collides with, in metres
  maxSpeed: 27, // m/s, about 97 km/h
  maxReverse: 7,
  accel: 8, // m/s² with the gas down
  brake: 14, // m/s² with the brake down while rolling forward
  reverseAccel: 4,
  drag: 0.18, // a share of the speed lost each second (gas alone would reach 44 m/s; the top speed caps it first)
  rolling: 1.4, // m/s² lost when coasting
  offRoadFactor: 0.45, // the top speed off the road, as a share
  offRoadDrag: 3.5, // m/s² extra lost off the road
  steerMax: 0.55, // the wheels' angle at a standstill, radians (about 31°)
  steerMin: 0.16, // the wheels' angle at top speed
  steerRate: 6, // how fast the wheel turns, full lock per 1/6 s
  bounce: 0.25, // the share of the speed into a wall that comes back
  slide: 0.9, // the share of the speed along a wall that is kept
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
  };
}

/** The input the car reads: steer -1..1 (left..right), gas 0..1, brake 0..1. */
export function normalizeInput(input = {}) {
  return {
    steer: clamp(Number(input.steer) || 0, -1, 1),
    gas: clamp(Number(input.gas) || 0, 0, 1),
    brake: clamp(Number(input.brake) || 0, 0, 1),
  };
}

/**
 * One step of dt seconds. `world` may be null (open ground); otherwise it gives onRoad(x, z) and
 * collide(x, z, radius) → { x, z, hit, nx, nz }.
 */
export function stepCar(car, rawInput, dt, world = null, P = CAR) {
  const input = normalizeInput(rawInput);
  let { x, z, heading, speed, steer, crash, odometer } = car;

  // The wheel turns toward the input at a fixed rate, so a tap steers a little and a hold steers fully.
  const dSteer = clamp(input.steer - steer, -P.steerRate * dt, P.steerRate * dt);
  steer += dSteer;

  const onRoad = world ? world.onRoad(x, z) : true;
  const maxForward = onRoad ? P.maxSpeed : P.maxSpeed * P.offRoadFactor;

  // Gas and brake. The brake stops the car, then backs it up slowly.
  if (input.gas > 0 && speed >= 0) speed += P.accel * input.gas * dt;
  else if (input.gas > 0 && speed < 0) speed = Math.min(0, speed + P.brake * input.gas * dt);
  if (input.brake > 0) {
    if (speed > 0) speed = Math.max(0, speed - P.brake * input.brake * dt);
    else speed -= P.reverseAccel * input.brake * dt;
  }
  // Coasting: drag with the speed, and a rolling loss that brings the car to a stop.
  speed -= speed * P.drag * dt;
  if (input.gas === 0 && input.brake === 0) speed = toward(speed, 0, P.rolling * dt);
  if (!onRoad) speed = toward(speed, 0, P.offRoadDrag * dt);
  // The top speed is a hard cap; the lower off-road cap is eased into when the road ends under the car.
  if (speed > P.maxSpeed) speed = P.maxSpeed;
  if (speed > maxForward) speed = Math.max(maxForward, speed - (speed - maxForward) * 3 * dt - 2 * dt);
  if (speed < -P.maxReverse) speed = -P.maxReverse;

  // Turning: a bicycle model. The wheels' angle shrinks with speed so the car does not spin at 90 km/h.
  const angle = steer * lerp(P.steerMax, P.steerMin, Math.min(1, Math.abs(speed) / P.maxSpeed));
  const yawRate = (speed / P.wheelbase) * Math.tan(angle);
  heading += yawRate * dt;
  if (heading > Math.PI) heading -= 2 * Math.PI;
  if (heading < -Math.PI) heading += 2 * Math.PI;

  const fx = Math.sin(heading);
  const fz = -Math.cos(heading);
  x += fx * speed * dt;
  z += fz * speed * dt;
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
      }
    }
  }
  crash = Math.max(0, crash - dt * 2);

  return { x, z, heading, speed, steer, onRoad, crash, odometer };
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
