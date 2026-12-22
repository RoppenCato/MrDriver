// The player's car in the town: the model of the car being driven (`car/build.js`), set on the ground and tilted
// with it, its wheels rolling and steering, its headlights throwing light at night. `setCar` swaps the model (a new
// car, a new look from the garage).
import * as THREE from 'three';
import { createCarModel } from './car/build.js';
import { createRideModel } from './car/ride.js';

export function createPlayerCar(env) {
  const group = new THREE.Group();
  let model = null;
  let air = null; // the body's height and its vertical speed, for jumps over crests
  let night = 0;
  let full = false;
  let len = 3.5;
  let botched = false; // he landed in the middle of a trick
  const motion = { speed: null, accel: 0, brake: 0 };
  let entryRide = false;
  // Headlights at night: one spot light ahead of the car (no shadow, cheap).
  const beam = new THREE.SpotLight(0xfff1cf, 0, 60, 0.55, 0.6, 1.2);
  const target = new THREE.Object3D();
  group.add(beam, target);

  const api = {
    group,
    get model() {
      return model;
    },
    /** Puts a car on the road: its catalog entry and its look. */
    setCar(entry, look) {
      if (model) {
        group.remove(model.group);
        model.dispose();
      }
      model = entry.ride ? createRideModel(entry, look) : createCarModel(entry, look, { env });
      group.add(model.group);
      const L = entry.shape.L;
      entryRide = !!entry.ride;
      motion.speed = null;
      len = L;
      beam.target = target;
      api.setBeam(full);
      model.setNight(night);
      return model;
    },
    setNight(n) {
      night = n;
      api.setBeam(full);
      if (model) model.setNight(n);
    },
    /** Half beam (near, wide, low) or full beam (far and strong). Mine until Robin has driven a night with them. */
    setBeam(on) {
      full = !!on;
      // From above the roof, so the road itself is lit (a lamp at bumper height only grazes it).
      beam.position.set(0, 2.6, -len / 2 + 0.4);
      beam.intensity = night * (full ? 420 : 150);
      beam.distance = full ? 130 : 40;
      beam.angle = full ? 0.5 : 0.78;
      target.position.z = -(len / 2) - (full ? 26 : 8);
      target.position.y = 0;
    },
    /** The rider of a small vehicle is off (a hard hit), or up again. */
    fall(on) {
      if (model && model.fall) model.fall(on);
    },
    setWear(dirt, condition) {
      if (!model) return;
      model.setDirt(dirt);
      model.setCondition(condition);
    },
    /**
     * Moves the car to its place; `heightAt(x, z)` gives the ground so it sits and tilts on hills. Over a crest at
     * speed it leaves the ground and lands with a bounce (step 15); returns how hard it landed (m/s), or 0.
     */
    update(car, dt, heightAt = () => 0, stick = false) {
      if (!model) return 0;
      const sh = model.model.shape;
      const fx = Math.sin(car.heading);
      const fz = -Math.cos(car.heading);
      const rx = Math.cos(car.heading);
      const rz = Math.sin(car.heading);
      const half = sh.wb / 2;
      const side = sh.W / 2 - 0.1;
      const y = heightAt(car.x, car.z);
      const ahead = heightAt(car.x + fx * half, car.z + fz * half);
      const behind = heightAt(car.x - fx * half, car.z - fz * half);
      const right = heightAt(car.x + rx * side, car.z + rz * side);
      const left = heightAt(car.x - rx * side, car.z - rz * side);
      const ground = Math.max(y, (ahead + behind) / 2);
      // The body's own height: it follows the ground up, but the ground falling away faster than gravity lets the car
      // fall is a jump. A long step (a test's leap, a pause) just puts it down.
      let landed = 0;
      // (In the air a long step is taken as a short one: a stutter of the phone must not end a jump, or a trick
      // in the middle of it would be a fall he did not earn.)
      if (air && air.flying && dt > 0.05) dt = 0.05;
      if (!air || dt > 0.08 || dt <= 0 || Math.abs(air.y - ground) > 6) {
        air = { y: ground, vy: 0, flying: false, pitch: 0 };
      } else {
        const g = 9.81 * 1.25;
        const vy = air.vy - g * dt;
        const ny = air.y + vy * dt;
        if (ny <= ground) {
          if (air.flying && -vy > 2.2) {
            landed = -vy;
            air.vy = -vy * 0.18; // a little bounce
            air.y = ground + 0.001;
            air.flying = air.vy > 0.3;
            air.squash = Math.min(0.14, landed * 0.025);
          } else {
            // (The ground can rise under it only as fast as it drives up a steep ramp: driving onto a ramp from
            // its side is a step up, not a leap into the sky.)
            // (No more than its own speed up a steep ramp gives: a step up never throws it into the air. Robin,
            // 2026-12-22: "its like the character just jumps automatically when touching a ramp".)
            // And a step (the ground higher at once, more than any slope under the wheels could lift it) is
            // stepped onto: it gives no speed upward at all.
            const rise = Math.max(0, (ground - air.y) / dt);
            air.vy = rise > Math.abs(car.speed) * 1.3 + 0.5 ? 0 : Math.min(Math.abs(car.speed) * 1.1, rise);
            air.y = ground;
            air.flying = false;
          }
        } else if (stick && vy <= 0 && ny < ground + 1.2) {
          // (Rolling down a quarter pipe he came down into: he stays on its curve, as a skater does, and does
          // not sail off it to the flat.)
          air.vy = Math.max(vy, -6);
          air.y = ground;
          air.flying = false;
        } else {
          air.vy = vy;
          air.y = ny;
          air.flying = ny > ground + 0.05;
        }
      }
      air.squash = Math.max(0, (air.squash || 0) - dt * 0.6);
      group.position.set(car.x, air.y - air.squash, car.z);
      let pitch = Math.atan2(ahead - behind, sh.wb);
      // A jump (Robin, 2026-12-22: "When you jump, the car kinda tilts down quickly. I think it should tilt up in
      // the direction its driving up the ramp and then slowly tilt forward to go down with a natural jump"): the
      // nose points the way the car is moving. Up the ramp that is the ramp's slope; past the lip, where the
      // ground under the front wheels is gone but the car still rises, it stays up; in the air it comes level at
      // the top and tips forward on the way down, a little behind the fall (how much is mine).
      const way = Math.atan2(air.vy, Math.max(4, Math.abs(car.speed))) * (car.speed < 0 ? -1 : 1);
      if (air.flying) {
        const want = Math.max(-0.45, Math.min(0.6, way > 0 ? way : way * 0.75));
        air.pitch += (want - air.pitch) * Math.min(1, dt * 4);
        pitch = air.pitch;
      } else {
        // (Leaving the lip: still rising, so the nose does not drop with the ground ahead.)
        if (air.vy > 1 && Math.abs(car.speed) > 3 && pitch * Math.sign(car.speed) < way * Math.sign(car.speed)) pitch = Math.abs(way) < Math.abs(air.pitch) ? air.pitch : way;
        air.pitch = pitch;
      }
      const roll = Math.atan2(right - left, side * 2);
      // What the car is doing, read off its speed (the view's own, so the rules know nothing of lamps): slowing
      // hard lights the brake lamps and dips the nose, pulling away sits the tail down, backing lights the white
      // lamps (Robin, 2026-12-13: "things that makes driving feel more alive"; how much is mine).
      if (dt > 0 && dt < 0.08) {
        const a = (car.speed - (motion.speed ?? car.speed)) / dt;
        motion.accel += (Math.max(-14, Math.min(14, a)) - motion.accel) * Math.min(1, dt * 7);
        const slowing = Math.abs(car.speed) > 0.5 && motion.accel * Math.sign(car.speed) < -2.6;
        motion.brake += ((slowing || (car.handbrake && Math.abs(car.speed) > 1) ? 1 : 0) - motion.brake) * Math.min(1, dt * 14);
      }
      motion.speed = car.speed;
      if (model.setBrake) {
        model.setBrake(motion.brake);
        model.setReverse(car.speed < -0.3);
      }
      if (!air.flying && !entryRide) pitch += Math.max(-0.028, Math.min(0.022, motion.accel * 0.0021));
      // The body leans a little out of a fast corner and shivers on a hit.
      const lean = (car.drift || 0) * 0.25 + car.steer * Math.min(1, Math.abs(car.speed) / 25) * 0.035;
      group.rotation.set(pitch, -car.heading, roll + lean, 'YXZ');
      // Down on the ground with a trick half done: that is a fall.
      if (!air.flying && model.tricking) {
        if (!model.cancelTrick()) botched = true;
      }
      model.roll(car.speed, car.steer, dt, { push: Math.max(0, car.push || 0), flying: air.flying });
      // A car shivers on a hit; a bicycle leans into its turn, and lies down when its rider is off.
      model.group.children[0].rotation.z = model.lean !== undefined ? model.lean : car.crash * 0.06 * Math.sin(performance.now() * 0.05);
      return landed;
    },
    /** A jump off the ground (a board's ollie): up at `v` m/s; nothing happens in the air. */
    hop(v = 2.9) {
      if (!air || air.flying) return false;
      air.vy = v;
      air.y += 0.06;
      air.flying = true;
      return true;
    },
    /** A trick in the air, for a model that has any; its name, or null. */
    trick() {
      return model && model.trick && air && air.flying ? model.trick() : null;
    },
    /** The trick just done (its name, once), and whether he came down in the middle of one (once). */
    takeTrick() {
      const name = model && model.landed;
      if (name) model.landed = null;
      return name || null;
    },
    takeBotch() {
      const b = botched;
      botched = false;
      return b;
    },
    /** The body's height now and its speed upward (for landing on a rail). */
    get height() {
      return air ? air.y : 0;
    },
    get vy() {
      return air ? air.vy : 0;
    },
    /** How fast the speed changes (m/s², smoothed; under 0 slowing when going forward) and the brake lamps (0..1). */
    get accel() {
      return motion.accel;
    },
    get braking() {
      return motion.brake;
    },
    /** The nose's angle now, radians (over 0: up). */
    get pitch() {
      return group.rotation.x;
    },
    /** True while the car is in the air. */
    get flying() {
      return !!(air && air.flying);
    },
  };
  return api;
}
