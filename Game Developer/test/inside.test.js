// Robin, 2026-11-21: "Try a first person driving also, from inside the car".
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createChase } from '../src/view/chase.js';

describe('the view from inside', () => {
  const car = { x: 100, z: 50, heading: Math.PI / 2, speed: 10, steer: 0, drift: 0 }; // facing east (+x)
  const flat = () => 0;

  it('puts the eye in the car, looking where it points, and goes back behind it when asked', () => {
    const camera = new THREE.PerspectiveCamera(60, 0.45, 0.1, 1000);
    const chase = createChase(camera);
    chase.reset(car, true, flat);
    // From behind: well back of the car and above it.
    expect(camera.position.x).toBeLessThan(car.x - 5);
    expect(camera.position.y).toBeGreaterThan(3);
    chase.setInside({ fwd: 0.9, up: 1.2 });
    expect(chase.inside).toBe(true);
    chase.update(car, 1 / 60, true, flat);
    expect(camera.position.x).toBeCloseTo(car.x + 0.9, 3);
    expect(camera.position.z).toBeCloseTo(car.z, 3);
    expect(camera.position.y).toBeCloseTo(1.2, 3);
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    expect(dir.x).toBeGreaterThan(0.95); // east, the way the car points
    // A turn of the car is a turn of the view at once: no easing behind it.
    chase.update({ ...car, heading: 0 }, 1 / 60, true, flat);
    camera.getWorldDirection(dir);
    expect(dir.z).toBeLessThan(-0.95); // north
    chase.setInside(null);
    chase.reset(car, true, flat);
    expect(chase.inside).toBe(false);
    expect(camera.position.x).toBeLessThan(car.x - 5);
  });

  it('goes up with the car in a jump and tips with the hill', () => {
    const camera = new THREE.PerspectiveCamera(60, 0.45, 0.1, 1000);
    const chase = createChase(camera);
    chase.setInside({ fwd: 0.9, up: 1.2 });
    chase.setBodyY(1.5); // the model is a metre and a half off the ground
    chase.update(car, 1 / 60, true, flat);
    expect(camera.position.y).toBeCloseTo(2.7, 3);
    chase.setBodyY(0);
    const dir = new THREE.Vector3();
    chase.update(car, 1 / 60, true, flat);
    camera.getWorldDirection(dir);
    const level = dir.y;
    chase.update(car, 1 / 60, true, (x) => (x - car.x) * 0.2); // a climb of one in five to the east
    camera.getWorldDirection(dir);
    expect(dir.y).toBeGreaterThan(level + 0.1);
  });
});
