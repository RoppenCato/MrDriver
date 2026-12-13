// The rain that falls (my idea 4 of the eight, Robin, 2026-12-13): thin slanting streaks in a box round the camera,
// one draw, moved on the processor (a few hundred lines). `amount` 0..1 from sim/weather.js.
import * as THREE from 'three';

const DROPS = 520;
const BOX = { x: 44, y: 22, z: 44 };
const LEN = 0.9; // a streak's length, metres
const FALL = 17; // metres a second
const SLANT = 3.2; // the wind carries it sideways, metres a second

export function createRain(scene) {
  const pos = new Float32Array(DROPS * 6);
  const at = new Float32Array(DROPS * 3);
  let seed = 11;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < DROPS; i++) {
    at[3 * i] = (rnd() - 0.5) * BOX.x;
    at[3 * i + 1] = rnd() * BOX.y;
    at[3 * i + 2] = (rnd() - 0.5) * BOX.z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xcfd8e2, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.visible = false;
  lines.renderOrder = 3;
  scene.add(lines);
  const wrap = (v, size) => ((((v + size / 2) % size) + size) % size) - size / 2;
  return {
    /** Moves the rain with the camera and lets `amount` (0..1) of it fall. */
    update(dt, camera, amount) {
      lines.visible = amount > 0.01;
      if (!lines.visible) return;
      const n = Math.max(1, Math.round(DROPS * amount));
      const cx = camera.position.x;
      const cy = camera.position.y;
      const cz = camera.position.z;
      for (let i = 0; i < n; i++) {
        at[3 * i + 1] -= FALL * dt * (0.85 + (i % 7) * 0.05);
        at[3 * i] += SLANT * dt;
        if (at[3 * i + 1] < 0) at[3 * i + 1] += BOX.y;
        // (Kept as a place in the box; the box rides on the camera, wrapped, so the rain is always round it.)
        const x = cx + wrap(at[3 * i] - cx, BOX.x);
        const z = cz + wrap(at[3 * i + 2] - cz, BOX.z);
        const y = cy - 8 + at[3 * i + 1];
        pos[6 * i] = x;
        pos[6 * i + 1] = y;
        pos[6 * i + 2] = z;
        pos[6 * i + 3] = x + (SLANT / FALL) * LEN;
        pos[6 * i + 4] = y + LEN;
        pos[6 * i + 5] = z;
      }
      geo.attributes.position.needsUpdate = true;
      geo.setDrawRange(0, n * 2);
      mat.opacity = 0.42 * Math.min(1, amount * 1.5);
    },
  };
}
