// The showroom: a car on a turntable under soft studio light, in its own little scene drawn with the game's renderer.
// The car dealer, the garage and the customizing shop show their cars here (steps 9 and 10 of the plan); the test page
// `?page=cars` too. A finger dragged sideways turns the car; left alone it turns slowly by itself.
import * as THREE from 'three';
import { createCarModel } from './car/build.js';
import { createRideModel } from './car/ride.js';

export function createShowroom(renderer, envMap) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1d2330);
  scene.fog = new THREE.Fog(0x1d2330, 14, 30);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2f38, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(4, 7, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  const sc = key.shadow.camera;
  sc.left = -4;
  sc.right = 4;
  sc.top = 4;
  sc.bottom = -4;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9fc4ff, 1.0);
  rim.position.set(-5, 3, -4);
  scene.add(rim);

  // The turntable: a disc with a light ring, on a dark floor.
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x252b36 }));
  floor.receiveShadow = true;
  scene.add(floor);
  const table = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.4, 0.08, 64), new THREE.MeshStandardMaterial({ color: 0x3a4250, roughness: 0.4, metalness: 0.3, envMap }));
  table.position.y = 0.04;
  table.receiveShadow = true;
  scene.add(table);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.03, 8, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7fb3ff }));
  ring.position.y = 0.08;
  scene.add(ring);

  const holder = new THREE.Group();
  holder.position.y = 0.08;
  scene.add(holder);
  let car = null;
  let angle = 0.7;
  let drag = null;
  let idle = 0;
  let view = { dist: 9.5, height: 2.6, lookY: 0.7 };

  const api = {
    scene,
    camera,
    get car() {
      return car;
    },
    /** Shows a car (its catalog entry and its look). */
    show(entry, look) {
      if (car) {
        holder.remove(car.group);
        car.dispose();
      }
      car = entry.ride ? createRideModel(entry, look) : createCarModel(entry, look, { env: envMap });
      car.group.traverse((o) => {
        if (o.isMesh) o.castShadow = true;
      });
      holder.add(car.group);
      const size = Math.max(entry.shape.L, entry.shape.H * 2.4);
      view = { dist: 5.8 + size * 1.0 + Math.max(0, entry.shape.L - 6) * 1.6, height: 1.6 + entry.shape.H * 0.8, lookY: entry.shape.H * 0.45 };
      // A bicycle or a board with its rider is a quarter of a car: shown from nearer, or it is a dot.
      if (entry.ride) view = { dist: 2.6 + entry.shape.L * 0.6 + Math.max(0, entry.shape.H - 1.6) * 2, height: 0.9, lookY: 0.95 };
      return car;
    },
    /**
     * Sizes the camera to the canvas; `up` (0..0.5) moves the car up the screen by that share of its height, so a
     * panel can cover the lower part (the shops).
     */
    resize(w, h, up = 0) {
      camera.aspect = w / h;
      camera.fov = h > w ? 44 : 30;
      if (up > 0) camera.setViewOffset(w, h, 0, h * up, w, h);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    },
    /** Turns the car: by the finger while dragged, slowly by itself otherwise. */
    update(dt) {
      if (!drag) {
        idle += dt;
        if (idle > 1.2) angle += dt * 0.35;
      }
      holder.rotation.y = angle;
      const portrait = camera.aspect < 1;
      const dist = view.dist * (portrait ? 1.5 : 1);
      camera.position.set(0, view.height + (portrait ? 1.2 : 0), dist);
      camera.lookAt(0, view.lookY + (portrait ? -0.25 : 0), 0);
    },
    pointerDown(x) {
      drag = { x, angle };
    },
    pointerMove(x) {
      if (!drag) return;
      angle = drag.angle + (x - drag.x) * 0.012;
      idle = 0;
    },
    pointerUp() {
      drag = null;
      idle = 0;
    },
  };
  return api;
}
