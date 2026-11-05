// The test driver (step 16 of the plan): follows a route the way a careful player would, for the bot that plays
// jobs headless (tools/bot.mjs, test/bot.test.js) and for the autopilot of the dev tools in the browser pane. It looks a few
// metres ahead along the route and steers for that point, slows for corners and near the end, stops at the end,
// and when it is stuck or the way on is right behind it, backs up with the wheel the other way and turns. Pure.

import { routeProgress } from './roads.js';

/** A driver's memory between steps: how long it has been stuck, until when it backs up, the last progress. */
export function newDriver() {
  return { stuck: 0, backUntil: -1, forwardUntil: -1, t: 0, hint: 0, best: 0, bestAt: 0 };
}

/**
 * The input for one step of `dt` along route `r` (sim/roads.js `route`, with `turns` from `routeTurns`), at `kmh`.
 * Returns { input, along, left, off, stuck } with `stuck` the seconds it has been stuck (a caller may lift the car
 * back onto the road after a while).
 */
export function drive(d, car, r, turns, dt, kmh = 40) {
  d.t += dt;
  const p = routeProgress(r, car.x, car.z, d.hint);
  d.hint = p.i;
  // Aim a little ahead, further the faster (a pure pursuit).
  const look = 6 + Math.max(0, car.speed) * 0.6;
  const s = Math.min(r.length, p.along + look);
  const cum = r.cum;
  let j = 0;
  while (j < cum.length - 2 && cum[j + 1] < s) j++;
  const t = (s - cum[j]) / (cum[j + 1] - cum[j] || 1);
  // The middle of the street, where the GPS line runs (keeping right brought it among the parked cars).
  const tx = r.points[j * 2] + (r.points[j * 2 + 2] - r.points[j * 2]) * t;
  const tz = r.points[j * 2 + 1] + (r.points[j * 2 + 3] - r.points[j * 2 + 1]) * t;
  const want = Math.atan2(tx - car.x, -(tz - car.z));
  let diff = want - car.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  // The speed the curve allows: the circle through the aim point (radius look / 2 sin diff), 3.5 m/s² sideways; and
  // slower before a sharp turn, near the end.
  const radius = look / (2 * Math.max(0.02, Math.abs(Math.sin(diff))));
  const turnSoon = turns.some((tt) => tt.at > p.along && tt.at - p.along < 25 && Math.abs(tt.angle) > 60);
  let v = Math.min(kmh, Math.max(10, Math.sqrt(3.5 * radius) * 3.6));
  if (turnSoon) v = Math.min(v, 20);
  if (p.left < 40) v = Math.min(v, 15);
  const atEnd = p.left < 1.5;
  d.stuck = !atEnd && Math.abs(car.speed) < 0.3 ? d.stuck + dt : 0;
  if (p.along > d.best + 2) {
    d.best = p.along;
    d.bestAt = d.t;
  }
  const lost = !atEnd && d.t - d.bestAt > 6;
  // Stuck, going round in circles, or the way on behind: back up with the wheel the other way, then forward at full
  // lock (a three-point turn).
  if (d.t > d.forwardUntil && (d.stuck > 0.8 || lost || (Math.abs(diff) > 1.6 && car.speed < 3))) {
    if (lost) d.bestAt = d.t;
    d.backUntil = d.t + 1.3;
    d.forwardUntil = d.t + 3.3;
    d.stuck = 0;
  }
  let input;
  if (d.t < d.backUntil) input = { steer: diff > 0 ? -1 : 1, cruise: -10 / 3.6, stop: false };
  else if (d.t < d.forwardUntil && Math.abs(diff) > 0.5) input = { steer: diff > 0 ? 1 : -1, cruise: 12 / 3.6, stop: false };
  else input = { steer: Math.max(-1, Math.min(1, diff * 2.2)), cruise: v / 3.6, stop: atEnd };
  return { input, along: p.along, left: p.left, off: p.off, stuck: d.stuck };
}
