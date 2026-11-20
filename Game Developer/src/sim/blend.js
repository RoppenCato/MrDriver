// What is drawn between two steps of the game. The game moves in steps of 1/60 s; a phone draws 60, 90 or 120
// pictures a second, so a picture falls between two steps, and a figure drawn only where the last step left it
// stands still one picture and jumps the next (Robin, 2026-11-20: "The walking is a bit shaky with the camera").
// `blendPose(a, b, t)` is the pose a share t (0..1) of the way from the step before (a) to the last step (b).

/** The shortest way round from angle a to angle b, a share t of it. */
export function blendAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

/**
 * The pose between `a` (the step before) and `b` (the last step): x, z and heading blended, everything else b's.
 * A jump (a lift back to the road, a new start: more than `jump` metres in one step) is not blended.
 */
export function blendPose(a, b, t, jump = 2) {
  if (!a || !b || a === b || t >= 1) return b;
  if (Math.hypot(b.x - a.x, b.z - a.z) > jump) return b;
  const k = Math.max(0, t);
  return { ...b, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, heading: blendAngle(a.heading, b.heading, k) };
}
