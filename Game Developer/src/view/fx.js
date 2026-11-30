// The juice (step 15 of the plan): black tyre marks left on the road in a slide, puffs of tyre smoke from the rear
// wheels, a spray of sparks on a hard bump. Each a fixed pool (a ring of marks, a few dozen puffs and sparks), so a
// long slide costs the same as a short one.
import * as THREE from 'three';

const HAS_DOM = typeof document !== 'undefined';
const MARKS = 700; // quads in the ring
const PUFFS = 96;
const SPARKS = 64;

function puffTexture() {
  if (!HAS_DOM) return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.5, 'rgba(240,240,240,0.35)');
  grad.addColorStop(1, 'rgba(240,240,240,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createFx(scene) {
  // Tyre marks: a ring of quads in one geometry, the oldest overwritten.
  const pos = new Float32Array(MARKS * 4 * 3);
  const idx = [];
  for (let i = 0; i < MARKS; i++) idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
  const markGeo = new THREE.BufferGeometry();
  markGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  markGeo.setIndex(idx);
  const marks = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ color: 0x141414, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  marks.frustumCulled = false;
  marks.renderOrder = 2;
  scene.add(marks);
  let next = 0;
  const last = [null, null]; // the last point of each rear wheel's mark

  // Smoke: sprites rising and fading.
  const tex = puffTexture();
  const puffs = [];
  for (let i = 0; i < PUFFS; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xe8e8e8, transparent: true, opacity: 0, depthWrite: false }));
    s.visible = false;
    scene.add(s);
    puffs.push({ s, life: 0, max: 1 });
  }
  let puffAt = 0;
  let puffNext = 0;

  // Sparks: points flying out and falling.
  const sparkPos = new Float32Array(SPARKS * 3);
  const sparkVel = new Float32Array(SPARKS * 3);
  const sparkLife = new Float32Array(SPARKS);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3).setUsage(THREE.DynamicDrawUsage));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffc04d, size: 0.16, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  sparks.frustumCulled = false;
  scene.add(sparks);
  let sparkNext = 0;

  function addMark(i, x, y, z) {
    const p = last[i];
    last[i] = [x, y, z];
    if (!p) return;
    const dx = x - p[0];
    const dz = z - p[2];
    const l = Math.hypot(dx, dz);
    if (l < 0.05 || l > 3) return;
    const nx = (-dz / l) * 0.11;
    const nz = (dx / l) * 0.11;
    const o = next * 12;
    pos.set([p[0] + nx, p[1], p[2] + nz, p[0] - nx, p[1], p[2] - nz, x + nx, y, z + nz, x - nx, y, z - nz], o);
    next = (next + 1) % MARKS;
    markGeo.attributes.position.needsUpdate = true;
  }

  return {
    /**
     * Each frame: the rear wheels' points on the road ([[x, y, z], [x, y, z]]) and how hard the car slides (0..1).
     * A slide lays marks and puffs smoke; no slide lifts the pen.
     */
    update(dt, wheels, slide, power = slide, dusty = false) {
      if (slide > 0.15) {
        wheels.forEach((w, i) => addMark(i, w[0], w[1] + 0.2, w[2]));
        puffAt += dt;
        // More dust the harder the slide: puffs more often, bigger and thicker (`power`, up to about 2).
        if (puffAt > 0.06 / Math.max(0.6, power)) {
          puffAt = 0;
          for (const w of wheels) {
            const p = puffs[puffNext];
            puffNext = (puffNext + 1) % PUFFS;
            p.life = 0;
            p.max = 0.9 + Math.random() * 0.5;
            p.s.position.set(w[0], w[1] + 0.35, w[2]);
            p.s.visible = true;
            p.k = Math.min(2.2, power);
            p.rise = 0.7;
            p.s.material.color.setHex(dusty ? 0xcdb48a : 0xe8e8e8);
          }
        }
      } else {
        last[0] = null;
        last[1] = null;
      }
      for (const p of puffs) {
        if (!p.s.visible) continue;
        p.life += dt;
        const t = p.life / p.max;
        if (t >= 1) {
          p.s.visible = false;
          continue;
        }
        p.s.position.y += dt * (p.rise ?? 0.7);
        const size = (0.8 + t * 2.4) * (0.75 + p.k * 0.45) * (p.tiny || 1);
        p.s.scale.set(size, size, 1);
        p.s.material.opacity = (1 - t) * Math.min(0.8, 0.3 + 0.3 * p.k);
      }
      let live = false;
      for (let i = 0; i < SPARKS; i++) {
        if (sparkLife[i] <= 0) {
          sparkPos[i * 3 + 1] = -1000;
          continue;
        }
        live = true;
        sparkLife[i] -= dt;
        sparkVel[i * 3 + 1] -= 9.8 * dt;
        sparkPos[i * 3] += sparkVel[i * 3] * dt;
        sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
        sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * dt;
      }
      sparks.visible = live;
      if (live) sparkGeo.attributes.position.needsUpdate = true;
    },
    /** A puff of white water at (x, y, z): `k` its size (to about 2), `rise` how fast it lifts (foam lies, spray flies). */
    spray(x, y, z, k = 1, rise = 0.1) {
      const p = puffs[puffNext];
      puffNext = (puffNext + 1) % PUFFS;
      p.life = 0;
      p.max = 0.8 + Math.random() * 0.5;
      p.s.position.set(x, y, z);
      p.s.visible = true;
      p.k = Math.min(2.4, k);
      p.rise = rise;
      p.tiny = 1;
      p.s.material.color.setHex(0xffffff);
    },
    /** A wisp of cigar smoke at (x, y, z): small, slow, drifting up. */
    smoke(x, y, z) {
      const p = puffs[puffNext];
      puffNext = (puffNext + 1) % PUFFS;
      p.life = 0;
      p.max = 1.8 + Math.random() * 0.6;
      p.s.position.set(x, y, z);
      p.s.visible = true;
      p.k = 0.9;
      p.rise = 0.4;
      p.tiny = 0.2;
      p.s.material.color.setHex(0xe9ecef);
    },
    /** A bump at (x, y, z) with the wall's normal (nx, nz) and its strength 0..1: sparks fly back off it. */
    sparks(x, y, z, nx, nz, strength) {
      const n = Math.round(8 + strength * 24);
      for (let k = 0; k < n; k++) {
        const i = sparkNext;
        sparkNext = (sparkNext + 1) % SPARKS;
        sparkPos[i * 3] = x;
        sparkPos[i * 3 + 1] = y;
        sparkPos[i * 3 + 2] = z;
        const sp = 2 + Math.random() * 5 * (0.5 + strength);
        sparkVel[i * 3] = (nx + (Math.random() - 0.5) * 1.4) * sp;
        sparkVel[i * 3 + 1] = 1 + Math.random() * 3.5;
        sparkVel[i * 3 + 2] = (nz + (Math.random() - 0.5) * 1.4) * sp;
        sparkLife[i] = 0.3 + Math.random() * 0.4;
      }
    },
    clear() {
      pos.fill(0);
      markGeo.attributes.position.needsUpdate = true;
      last[0] = null;
      last[1] = null;
    },
  };
}
