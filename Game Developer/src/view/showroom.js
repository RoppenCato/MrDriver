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
  scene.add(key.target);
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
  // The garage (Robin, 2026-11-21: "A real garage to walk through. All his vehicles standing side by side in his
  // own garage, to look at and pick from, instead of a list"): a hall with a bay a vehicle, lamps over them, and
  // a camera that walks along the row with his finger and stops at a vehicle. Mine: the hall's look.
  const BAY = 4.4;
  const hall = new THREE.Group();
  hall.visible = false;
  scene.add(hall);
  let row = null; // { key, models, index, x (the camera's place along the row), bays }
  let onIndex = null;
  function buildHall(n) {
    while (hall.children.length) {
      const c = hall.children.pop();
      if (c.geometry) c.geometry.dispose();
    }
    const len = Math.max(3, n) * BAY + 8;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 12), new THREE.MeshLambertMaterial({ color: 0x4a5261 }));
    slab.position.set(((n - 1) * BAY) / 2, 0.05, 1);
    slab.receiveShadow = true;
    hall.add(slab);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 4.2, 0.3), new THREE.MeshLambertMaterial({ color: 0x6a7485 }));
    wall.position.set(((n - 1) * BAY) / 2, 2.1, -4.6);
    hall.add(wall);
    const band = new THREE.Mesh(new THREE.BoxGeometry(len, 0.5, 0.05), new THREE.MeshLambertMaterial({ color: 0xf2b705 }));
    band.position.set(((n - 1) * BAY) / 2, 1.2, -4.42);
    hall.add(band);
    for (let i = 0; i < n; i++) {
      // The bay's lines on the floor, its number's plate on the wall, a lamp over it.
      for (const s of [-1, 1]) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 7), new THREE.MeshBasicMaterial({ color: 0xdfe5ee }));
        line.position.set(i * BAY + s * BAY * 0.5, 0.09, -0.6);
        hall.add(line);
      }
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.5), new THREE.MeshBasicMaterial({ color: 0xfff6dc }));
      lamp.position.set(i * BAY, 3.9, -1);
      hall.add(lamp);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.2, 0.25), new THREE.MeshLambertMaterial({ color: 0x2b313c }));
      post.position.set(i * BAY + BAY * 0.5, 2.1, -4.3);
      hall.add(post);
    }
  }
  function clearRow() {
    if (!row) return;
    for (const m of row.models) {
      scene.remove(m.group);
      m.dispose();
    }
    row = null;
    hall.visible = false;
    table.visible = true;
    ring.visible = true;
    holder.visible = true;
  }

  const api = {
    scene,
    camera,
    get car() {
      return row ? row.models[row.index] : car;
    },
    /**
     * The garage: every vehicle of `list` ([{ key, entry, look, dirt, condition }]) in its bay, the camera at
     * number `index`. Built again only when the vehicles or their looks changed. `onIndex(i)`: he walked to another.
     */
    showRow(list, index, cb = null) {
      onIndex = cb;
      const key = JSON.stringify(list.map((v) => [v.key, v.entry.id, v.look]));
      if (!row || row.key !== key) {
        const at = row ? row.x : index * BAY;
        clearRow();
        if (car) {
          holder.remove(car.group);
          car.dispose();
          car = null;
        }
        buildHall(list.length);
        const models = list.map((v, i) => {
          const m = v.entry.ride ? createRideModel(v.entry, v.look) : createCarModel(v.entry, v.look, { env: envMap });
          m.group.traverse((o) => {
            if (o.isMesh) o.castShadow = true;
          });
          // Nose out of its bay, turned a little to the side he comes from.
          m.group.position.set(i * BAY, 0.08, v.entry.ride ? -0.4 : -0.8);
          m.group.rotation.y = Math.PI - 0.5;
          scene.add(m.group);
          return m;
        });
        row = { key, models, index, x: at };
      }
      list.forEach((v, i) => {
        row.models[i].setDirt(v.dirt || 0);
        row.models[i].setCondition(v.condition ?? 1);
      });
      row.index = Math.max(0, Math.min(list.length - 1, index));
      hall.visible = true;
      table.visible = false;
      ring.visible = false;
      holder.visible = false;
      return row.models[row.index];
    },
    /** Shows a car (its catalog entry and its look). */
    show(entry, look) {
      clearRow();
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
      // (A wide one, a quad or a buggy, from a little further off, or its wheels are cut off.)
      if (entry.ride) view = { dist: 2.6 + entry.shape.L * 0.6 + Math.max(0, entry.shape.H - 1.6) * 2 + Math.max(0, entry.shape.W - 1.0) * 2.2, height: 0.9, lookY: 0.95 };
      // A boat: all of it in the picture, a yacht from well back and higher up.
      // (A long one stands on the turntable as a model of itself, nine metres long: the hall's lamps reach no further.)
      if (entry.water) {
        const k = Math.min(1, 9 / entry.shape.L);
        car.group.scale.setScalar(k);
        view = { dist: 3.4 + entry.shape.L * k * 0.95 + entry.shape.H * k * 0.9, height: 1.3 + entry.shape.H * k * 0.5, lookY: Math.max(0.6, entry.shape.H * k * 0.36) };
      }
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
      if (row) {
        // The camera walks to the vehicle he is at (or follows his finger), and looks at it from the aisle.
        if (!drag) row.x += (row.index * BAY - row.x) * Math.min(1, dt * 7);
        const portrait = camera.aspect < 1;
        const tall = row.models[row.index] && row.models[row.index].model.shape.H > 2.2;
        // (Far enough back that the vehicles in the bays beside it are seen too: it is a garage, not a turntable.)
        // On a phone held upright the view is narrow: he stands beside the vehicle and looks down the row, so the
        // next ones are seen behind it. On a wide screen he stands back and sees three bays at once.
        if (portrait) {
          camera.position.set(row.x - 6, 3.2 + (tall ? 1 : 0), 7 + (tall ? 3 : 0));
          camera.lookAt(row.x + 1, tall ? 1.2 : 0.5, -0.8);
        } else {
          camera.position.set(row.x + 2.2, 2.4 + (tall ? 0.8 : 0), 11 + (tall ? 3 : 0));
          camera.lookAt(row.x, tall ? 1.3 : 0.7, -0.8);
        }
        key.target.position.set(row.x, 0, 0);
        key.target.updateMatrixWorld();
        key.position.set(row.x + 4, 7, 5);
        return;
      }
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
    /** For a picture: the turntable held at an angle (0 shows the tail, π the nose), the camera `near` times as close and `up` metres higher. */
    pose(a, near = 1, up = 0) {
      angle = a;
      idle = -1e9;
      if (!view.base) view.base = { dist: view.dist, height: view.height };
      view.dist = view.base.dist * near;
      view.height = view.base.height + up;
    },
    pointerDown(x) {
      drag = { x, angle, at: row ? row.x : 0 };
    },
    pointerMove(x) {
      if (!drag) return;
      if (row) {
        row.x = Math.max(-BAY * 0.4, Math.min((row.models.length - 1) * BAY + BAY * 0.4, drag.at - (x - drag.x) * 0.03));
        return;
      }
      angle = drag.angle + (x - drag.x) * 0.012;
      idle = 0;
    },
    pointerUp() {
      if (row && drag) {
        // He let go: the nearest vehicle is the one he is at.
        const i = Math.max(0, Math.min(row.models.length - 1, Math.round(row.x / BAY)));
        const moved = i !== row.index;
        row.index = i;
        drag = null;
        if (moved && onIndex) onIndex(i);
        return;
      }
      drag = null;
      idle = 0;
    },
  };
  return api;
}
