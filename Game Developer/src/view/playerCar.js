// The player's car in the town: the model of the car being driven (`car/build.js`), set on the ground and tilted
// with it, its wheels rolling and steering, its headlights throwing light at night. `setCar` swaps the model (a new
// car, a new look from the garage).
import * as THREE from 'three';
import { createCarModel } from './car/build.js';

export function createPlayerCar(env) {
  const group = new THREE.Group();
  let model = null;
  let night = 0;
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
      model = createCarModel(entry, look, { env });
      group.add(model.group);
      const L = entry.shape.L;
      beam.position.set(0, 0.8, -L / 2);
      target.position.set(0, 0, -L / 2 - 16);
      beam.target = target;
      model.setNight(night);
      return model;
    },
    setNight(n) {
      night = n;
      beam.intensity = n * 60;
      if (model) model.setNight(n);
    },
    setWear(dirt, condition) {
      if (!model) return;
      model.setDirt(dirt);
      model.setCondition(condition);
    },
    /** Moves the car to its place; `heightAt(x, z)` gives the ground so it sits and tilts on hills. */
    update(car, dt, heightAt = () => 0) {
      if (!model) return;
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
      group.position.set(car.x, Math.max(y, (ahead + behind) / 2), car.z);
      const pitch = Math.atan2(ahead - behind, sh.wb);
      const roll = Math.atan2(right - left, side * 2);
      // The body leans a little out of a fast corner and shivers on a hit.
      const lean = (car.drift || 0) * 0.25 + car.steer * Math.min(1, Math.abs(car.speed) / 25) * 0.035;
      group.rotation.set(pitch, -car.heading, roll + lean, 'YXZ');
      model.roll(car.speed, car.steer, dt);
      model.group.children[0].rotation.z = car.crash * 0.06 * Math.sin(performance.now() * 0.05);
    },
  };
  return api;
}
