// The player on foot ("På gatan", Robin, 2026-11-20: "Walking around with a character, stealing cars etc."): a pure
// step, like the car's. `stepWalker(w, input, dt, world)` returns the next walker. The handling is Drok's (Robin, same
// day: "look at my new Drok game for some handling ideas to control character"): no run-up and a dead stop when the
// thumb lifts; the push's size is the pace. Heading 0 points north (-z) and grows clockwise, as the car's does.
// All numbers are mine until Robin has felt them.

export const WALK = {
  radius: 0.35, // the circle he bumps with, metres
  walk: 2.3, // m/s at a gentle push
  run: 6.2, // m/s at a full push
  runAt: 0.7, // the share of a full push where the walk becomes a run
  dead: 0.12, // a push smaller than this is no push
  turn: 16, // how fast he turns to face the way he goes, radians a second
};

/** A walker standing at a spot, facing `heading`. */
export function newWalker(at = { x: 0, z: 0, heading: 0 }) {
  return { x: at.x, z: at.z, heading: at.heading || 0, speed: 0, deck: null, onRoad: true, blocked: false };
}

/** The pace for a push of size 0..1: nothing, a walk that quickens, then a run. */
export function paceOf(push) {
  if (push < WALK.dead) return 0;
  if (push < WALK.runAt) return WALK.walk * (0.6 + (0.4 * (push - WALK.dead)) / (WALK.runAt - WALK.dead));
  // The run starts a little over a walk and is at full pace just before the stick's edge.
  const t = Math.min(1, (push - WALK.runAt) / (0.95 - WALK.runAt));
  return WALK.walk * 1.6 + (WALK.run - WALK.walk * 1.6) * t;
}

/**
 * One step of dt seconds. `input` is the push in the world: { mx, mz } with a length of 0..1 (x east, z south).
 * `world` gives collide(x, z, r), onRoad(x, z) and bridgeAt(x, z); it may be null (open ground).
 */
export function stepWalker(w, input = {}, dt, world = null) {
  const mx = Number(input.mx) || 0;
  const mz = Number(input.mz) || 0;
  const push = Math.min(1, Math.hypot(mx, mz));
  const speed = paceOf(push);
  let { x, z, heading } = w;
  let deck = w.deck || null;
  let blocked = false;
  if (speed > 0) {
    const dx = mx / (push || 1);
    const dz = mz / (push || 1);
    // He turns to face the way he goes, fast, and goes that way at once (no run-up).
    const want = Math.atan2(dx, -dz);
    let d = want - heading;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const turn = WALK.turn * dt;
    heading += Math.abs(d) <= turn ? d : Math.sign(d) * turn;
    if (heading > Math.PI) heading -= Math.PI * 2;
    if (heading < -Math.PI) heading += Math.PI * 2;
    const nx = x + dx * speed * dt;
    const nz = z + dz * speed * dt;
    if (world) {
      const c = world.collide(nx, nz, WALK.radius);
      // Pushed back most of the way he meant to go: he is against something.
      if (c.hit && Math.hypot(c.x - x, c.z - z) < speed * dt * 0.35) blocked = true;
      x = c.x;
      z = c.z;
    } else {
      x = nx;
      z = nz;
    }
    // A bridge: he is on it when he walks onto it along its way, and until he leaves it (as the car is).
    if (world && world.bridgeAt) {
      const br = world.bridgeAt(x, z);
      if (deck) {
        if (!br || br.seg.road !== deck) deck = null;
      } else if (br && Math.abs(dx * br.dx + dz * br.dz) > 0.7) deck = br.seg.road;
    }
  }
  const onRoad = world ? world.onRoad(x, z) : true;
  return { x, z, heading, speed, deck, onRoad, blocked };
}
