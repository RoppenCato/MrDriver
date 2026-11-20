// The camera on foot (Robin, 2026-11-20: "The walking is a bit shaky with the camera. Not sure why."). Two causes,
// each kept away by a test here: the game steps 60 times a second while a phone draws 60, 90 or 120 pictures, so a
// walker drawn only at the last step stood still one picture and jumped the next; and a house between the camera
// and the walker pulled the camera in by whole steps of 0.9 m.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createChase } from '../src/view/chase.js';
import { blendPose, blendAngle } from '../src/sim/blend.js';
import { newWalker, stepWalker } from '../src/sim/walker.js';

const DT = 1 / 60;

/** Walks north at a run for `seconds`, drawn `hz` times a second; returns each picture's metres from camera to walker. */
function walk(hz, seconds, blend) {
  const camera = new THREE.PerspectiveCamera(64, 0.45, 0.1, 1000);
  const chase = createChase(camera);
  let prev = null;
  let w = newWalker({ x: 0, z: 0, heading: 0 });
  chase.reset({ ...w, heading: 0 }, true, () => 0, null, null, true);
  let acc = 0;
  const gaps = [];
  const frame = 1 / hz;
  for (let t = 0; t < seconds; t += frame) {
    acc += frame;
    while (acc >= DT) {
      prev = w;
      w = stepWalker(w, { mx: 0, mz: -1 }, DT, null);
      acc -= DT;
    }
    const shown = blend ? blendPose(prev, w, acc / DT) : w;
    chase.update({ ...shown, heading: 0, steer: 0 }, frame, true, () => 0, null, null, true);
    gaps.push(Math.hypot(camera.position.x - shown.x, camera.position.z - shown.z));
  }
  return gaps;
}

/** The biggest change of the gap from one picture to the next, over the last second (the camera has settled). */
function jitter(gaps, hz) {
  let worst = 0;
  for (let i = gaps.length - hz; i < gaps.length; i++) worst = Math.max(worst, Math.abs(gaps[i] - gaps[i - 1]));
  return worst;
}

describe('the picture between two steps', () => {
  it('blends the place and the heading, the short way round', () => {
    const a = { x: 0, z: 0, heading: 3.1, speed: 1 };
    const b = { x: 1, z: -1.5, heading: -3.1, speed: 2 };
    const m = blendPose(a, b, 0.5);
    expect(m.x).toBeCloseTo(0.5);
    expect(m.z).toBeCloseTo(-0.75);
    expect(m.speed).toBe(2);
    // From 3.1 to -3.1 is a short turn through south, not a spin through north.
    expect(Math.abs(Math.abs(m.heading) - Math.PI)).toBeLessThan(0.05);
    expect(blendAngle(0, 1, 0.25)).toBeCloseTo(0.25);
  });

  it('does not blend a jump (a lift back to the road, a new start)', () => {
    const a = { x: 0, z: 0, heading: 0 };
    const b = { x: 50, z: 0, heading: 0 };
    expect(blendPose(a, b, 0.5)).toBe(b);
    expect(blendPose(null, b, 0.5)).toBe(b);
  });
});

describe('the camera behind a walker at a run', () => {
  for (const hz of [50, 60, 90, 120, 144]) {
    it(`keeps an even distance at ${hz} pictures a second`, () => {
      // Drawn between the steps the gap from camera to walker hardly changes from picture to picture.
      expect(jitter(walk(hz, 4, true), hz)).toBeLessThan(0.004);
    });
  }

  it('jumped by centimetres each picture before, at 90 and 120 pictures a second', () => {
    // The same loop drawn at the last step only: this is what Robin saw.
    expect(jitter(walk(120, 4, false), 120)).toBeGreaterThan(0.03);
    expect(jitter(walk(90, 4, false), 90)).toBeGreaterThan(0.03);
  });
});

describe('the camera beside a house', () => {
  // A long house east of the walker, 10 m high, from x = 2.5 to 14.
  const solidAt = (x, z) => (x > 2.5 && x < 14 && z > -60 && z < 60 ? 10 : null);

  /** The walker stands still while the camera's bearing swings into the house and out again. */
  function swing() {
    const camera = new THREE.PerspectiveCamera(64, 0.45, 0.1, 1000);
    const chase = createChase(camera);
    const who = (yaw) => ({ x: 0, z: 0, heading: yaw, speed: 0, steer: 0 });
    chase.reset(who(0), true, () => 0, null, solidAt, true);
    const places = [];
    for (let i = 0; i < 360; i++) {
      // Three seconds out to a bearing of -1.4 (the camera to the east, in the house), three back.
      const yaw = -1.4 * (i < 180 ? i / 180 : (360 - i) / 180);
      chase.update(who(yaw), DT, true, () => 0, null, solidAt, true);
      places.push(camera.position.clone());
    }
    return places;
  }

  it('is never inside the house', () => {
    const places = swing();
    // After the first quarter second of closing in, the camera stays on the walker's side of the wall.
    for (let i = 20; i < places.length; i++) expect(solidAt(places[i].x, places[i].z) === null || places[i].y > 10).toBe(true);
  });

  it('moves evenly: no picture jumps', () => {
    const places = swing();
    let worstStep = 0;
    let worstChange = 0;
    for (let i = 2; i < places.length; i++) {
      const a = places[i].distanceTo(places[i - 1]);
      const b = places[i - 1].distanceTo(places[i - 2]);
      worstStep = Math.max(worstStep, a);
      worstChange = Math.max(worstChange, Math.abs(a - b));
    }
    // Under 12 cm a picture (7 m/s), and the pace never changes by more than 2.5 cm from one picture to the next.
    // In whole steps of 0.9 m the old camera changed pace by 10 cm and more.
    expect(worstStep).toBeLessThan(0.12);
    expect(worstChange).toBeLessThan(0.025);
  });
});
