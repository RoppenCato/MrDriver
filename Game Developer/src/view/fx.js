// The juice (step 15 of the plan): black tyre marks left on the road in a slide, puffs of tyre smoke from the rear
// wheels, a spray of sparks on a hard bump. Each a fixed pool (a ring of marks, a few dozen puffs and sparks), so a
// long slide costs the same as a short one.
import * as THREE from 'three';

const HAS_DOM = typeof document !== 'undefined';
const MARKS = 700; // quads in the ring
const PUFFS = 96;
const SPARKS = 64;
// What makes driving feel alive (Robin, 2026-12-13: "lines after the car, wind, things that makes driving feel more
// alive"; which and how much are mine): wind streaks past the car at speed, a soft trail off each rear corner (the
// tail lamps' red at night), leaves and dust whirled up behind it. Fixed pools, like the rest.
const STREAKS = 40;
const TRAIL = 20; // points a trail
const LEAVES = 90;
const LEAF_COLOURS = [[0.36, 0.5, 0.2], [0.5, 0.56, 0.22], [0.72, 0.62, 0.2], [0.62, 0.42, 0.18], [0.45, 0.33, 0.2]];
const DUST = [0.68, 0.62, 0.52];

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

  // Wind streaks: thin quads lying along the way the car goes, standing still in the world while it passes them,
  // each turned to face the camera.
  const stPos = new Float32Array(STREAKS * 4 * 3);
  const stCol = new Float32Array(STREAKS * 4 * 4);
  const stIdx = [];
  for (let i = 0; i < STREAKS; i++) stIdx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
  const stGeo = new THREE.BufferGeometry();
  stGeo.setAttribute('position', new THREE.BufferAttribute(stPos, 3).setUsage(THREE.DynamicDrawUsage));
  stGeo.setAttribute('color', new THREE.BufferAttribute(stCol, 4).setUsage(THREE.DynamicDrawUsage));
  stGeo.setIndex(stIdx);
  const streaks = new THREE.Mesh(stGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  streaks.frustumCulled = false;
  streaks.visible = false;
  scene.add(streaks);
  const stData = Array.from({ length: STREAKS }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, dx: 0, dz: 0, len: 4, a: 0 }));
  let stNext = 0;
  let stAt = 0;

  // The trails: a ribbon behind each rear corner, its newest point at the car.
  const trails = [0, 1].map(() => {
    const pos2 = new Float32Array(TRAIL * 2 * 3);
    const col = new Float32Array(TRAIL * 2 * 4);
    const idx2 = [];
    for (let i = 0; i < TRAIL - 1; i++) idx2.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos2, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(idx2);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    m.frustumCulled = false;
    m.visible = false;
    m.renderOrder = 3;
    scene.add(m);
    return { m, g, pos: pos2, col, pts: [], at: 0 };
  });

  // Leaves and dust: points thrown up behind the car, fluttering down.
  const lfPos = new Float32Array(LEAVES * 3).fill(-1000);
  const lfCol = new Float32Array(LEAVES * 3);
  const lfVel = new Float32Array(LEAVES * 3);
  const lfLife = new Float32Array(LEAVES);
  const lfGeo = new THREE.BufferGeometry();
  lfGeo.setAttribute('position', new THREE.BufferAttribute(lfPos, 3).setUsage(THREE.DynamicDrawUsage));
  lfGeo.setAttribute('color', new THREE.BufferAttribute(lfCol, 3).setUsage(THREE.DynamicDrawUsage));
  const leaves = new THREE.Points(lfGeo, new THREE.PointsMaterial({ size: 0.11, vertexColors: true, map: tex, alphaTest: 0.25, transparent: true, depthWrite: false }));
  leaves.frustumCulled = false;
  leaves.visible = false;
  scene.add(leaves);
  let lfNext = 0;
  let lfAt = 0;
  let dustAt = 0;
  let pipeAt = 0;
  const camV = new THREE.Vector3();

  function puff(x, y, z, k, rise, tiny, colour, max) {
    const p = puffs[puffNext];
    puffNext = (puffNext + 1) % PUFFS;
    p.life = 0;
    p.max = max;
    p.s.position.set(x, y, z);
    p.s.visible = true;
    p.k = k;
    p.rise = rise;
    p.tiny = tiny;
    p.s.material.color.setHex(colour);
  }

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
    /**
     * The life of a drive, each frame. `d`: the car's place on the ground (x, y, z), its heading, speed (m/s) and
     * size (W, L, lampY: the tail lamps' height), `night` 0..1, `offRoad`, `flying`, `accel` (m/s², smoothed),
     * `pipe` (it has an exhaust), `green` (0..1: how leafy the ground is here), and the camera.
     */
    drive(dt, d) {
      const v = Math.abs(d.speed);
      const fx = Math.sin(d.heading) * Math.sign(d.speed || 1);
      const fz = -Math.cos(d.heading) * Math.sign(d.speed || 1);
      const rx = -fz;
      const rz = fx;
      // Wind: from 70 km/h, thick by 170.
      const wind = Math.max(0, Math.min(1, (v - 19) / 28));
      stAt += dt * wind * 46;
      while (stAt > 1) {
        stAt -= 1;
        const st = stData[stNext];
        stNext = (stNext + 1) % STREAKS;
        const ahead = 14 + Math.random() * 36;
        const off = (1.8 + Math.random() * 7.5) * (Math.random() < 0.5 ? -1 : 1);
        st.x = d.x + fx * ahead + rx * off;
        st.z = d.z + fz * ahead + rz * off;
        st.y = d.y + 0.35 + Math.random() * 4.6;
        st.dx = fx;
        st.dz = fz;
        st.len = 3 + v * 0.12 + Math.random() * 3;
        // (It lives until it is behind the camera: a streak is seen as it goes by the side of the picture; far
        // ahead it is a dot.)
        st.max = (ahead + 18) / Math.max(8, v);
        st.life = st.max;
        st.a = (0.3 + Math.random() * 0.3) * (0.55 + wind * 0.45) * (1 - d.night * 0.5);
      }
      let anySt = false;
      for (let i = 0; i < STREAKS; i++) {
        const st = stData[i];
        const o = i * 12;
        if (st.life <= 0) {
          for (let k = 0; k < 4; k++) stCol[i * 16 + k * 4 + 3] = 0;
          continue;
        }
        st.life -= dt;
        anySt = true;
        const t = 1 - st.life / st.max;
        const a = st.a * Math.min(1, t * 3.5) * Math.min(1, (1 - t) * 8);
        // Across the streak, toward neither the camera nor along it.
        camV.set(d.camera.position.x - st.x, d.camera.position.y - st.y, d.camera.position.z - st.z);
        let wx = -st.dz * camV.y;
        let wy = st.dz * camV.x - st.dx * camV.z;
        let wz = st.dx * camV.y;
        const wl = Math.hypot(wx, wy, wz) || 1;
        const hw = 0.016 + camV.length() * 0.0016;
        wx = (wx / wl) * hw;
        wy = (wy / wl) * hw;
        wz = (wz / wl) * hw;
        const ex = st.x + st.dx * st.len;
        const ez = st.z + st.dz * st.len;
        stPos.set([st.x + wx, st.y + wy, st.z + wz, st.x - wx, st.y - wy, st.z - wz, ex + wx, st.y + wy, ez + wz, ex - wx, st.y - wy, ez - wz], o);
        for (let k = 0; k < 4; k++) stCol.set([1, 1, 1, k < 2 ? a * 0.2 : a], i * 16 + k * 4);
      }
      streaks.visible = anySt;
      if (anySt) {
        stGeo.attributes.position.needsUpdate = true;
        stGeo.attributes.color.needsUpdate = true;
      }

      // The trails: from 60 km/h, white by day and the lamps' red by night; none in the air or backing.
      const trail = d.flying || d.speed < 0 ? 0 : Math.max(0, Math.min(1, (v - 16) / 20));
      const tr = 1;
      const tg = 1 - d.night * 0.72;
      const tb = 1 - d.night * 0.78;
      trails.forEach((T, i) => {
        const s = i ? 1 : -1;
        T.at += dt;
        const px = d.x - fx * d.L * 0.5 + rx * s * d.W * 0.4;
        const pz = d.z - fz * d.L * 0.5 + rz * s * d.W * 0.4;
        const py = d.y + d.lampY;
        if (T.at > 0.028) {
          T.at = 0;
          T.pts.unshift({ x: px, y: py, z: pz, rx, rz, k: trail });
          if (T.pts.length > TRAIL) T.pts.length = TRAIL;
        }
        let any = false;
        for (let k = 0; k < TRAIL; k++) {
          const q = k === 0 ? { x: px, y: py, z: pz, rx, rz, k: trail } : T.pts[k - 1] || T.pts[T.pts.length - 1] || { x: px, y: py, z: pz, rx, rz, k: 0 };
          const f = 1 - k / (TRAIL - 1);
          const w = 0.02 + 0.06 * f;
          T.pos.set([q.x + q.rx * w, q.y, q.z + q.rz * w, q.x - q.rx * w, q.y, q.z - q.rz * w], k * 6);
          const a = q.k * f * f * (0.34 + d.night * 0.3);
          if (a > 0.004) any = true;
          T.col.set([tr, tg, tb, a, tr, tg, tb, a], k * 8);
        }
        T.m.visible = any;
        if (any) {
          T.g.attributes.position.needsUpdate = true;
          T.g.attributes.color.needsUpdate = true;
        }
      });

      // Leaves and grit whirled up behind the car: more where it is green, most off the road.
      const whirl = d.flying ? 0 : Math.max(0, Math.min(1, (v - 9) / 22)) * (d.offRoad ? 1 : 0.25 + (d.green || 0) * 0.5);
      lfAt += dt * whirl * 34;
      while (lfAt > 1) {
        lfAt -= 1;
        const i = lfNext;
        lfNext = (lfNext + 1) % LEAVES;
        const side = (Math.random() - 0.5) * d.W * 1.3;
        lfPos[i * 3] = d.x - fx * d.L * 0.45 + rx * side;
        lfPos[i * 3 + 1] = d.y + 0.08 + Math.random() * 0.25;
        lfPos[i * 3 + 2] = d.z - fz * d.L * 0.45 + rz * side;
        const drag = v * (0.18 + Math.random() * 0.2);
        lfVel[i * 3] = fx * drag + rx * (Math.random() - 0.5) * 4;
        lfVel[i * 3 + 1] = 1.2 + Math.random() * 2.6;
        lfVel[i * 3 + 2] = fz * drag + rz * (Math.random() - 0.5) * 4;
        lfLife[i] = 1.1 + Math.random() * 1.1;
        const c = d.offRoad || Math.random() < 0.3 + (d.green || 0) * 0.5 ? LEAF_COLOURS[Math.floor(Math.random() * LEAF_COLOURS.length)] : DUST;
        const lit = 1 - d.night * 0.8;
        lfCol.set([c[0] * lit, c[1] * lit, c[2] * lit], i * 3);
      }
      let anyLf = false;
      for (let i = 0; i < LEAVES; i++) {
        if (lfLife[i] <= 0) continue;
        lfLife[i] -= dt;
        if (lfLife[i] <= 0) {
          lfPos[i * 3 + 1] = -1000;
          continue;
        }
        anyLf = true;
        const k = Math.exp(-dt * 1.6);
        lfVel[i * 3] = lfVel[i * 3] * k + Math.sin(lfLife[i] * 9 + i) * dt * 5;
        lfVel[i * 3 + 2] = lfVel[i * 3 + 2] * k + Math.cos(lfLife[i] * 7 + i) * dt * 5;
        lfVel[i * 3 + 1] -= 3.4 * dt;
        lfPos[i * 3] += lfVel[i * 3] * dt;
        lfPos[i * 3 + 1] = Math.max(d.y + 0.03, lfPos[i * 3 + 1] + lfVel[i * 3 + 1] * dt);
        lfPos[i * 3 + 2] += lfVel[i * 3 + 2] * dt;
      }
      leaves.visible = anyLf;
      if (anyLf) {
        lfGeo.attributes.position.needsUpdate = true;
        lfGeo.attributes.color.needsUpdate = true;
      }

      // Dust rolling off the rear wheels on grass and gravel; a grey puff from the pipe pulling away.
      if (d.offRoad && !d.flying && v > 5) {
        dustAt += dt;
        if (dustAt > 0.11) {
          dustAt = 0;
          for (const s of [-1, 1]) puff(d.x - fx * d.L * 0.4 + rx * s * d.W * 0.4, d.y + 0.25, d.z - fz * d.L * 0.4 + rz * s * d.W * 0.4, Math.min(1.5, 0.4 + v / 25), 0.5, 1, 0xcdb48a, 0.8 + Math.random() * 0.4);
        }
      }
      if (d.pipe && d.speed >= 0 && d.accel > 2.4 && v < 14) {
        pipeAt += dt;
        if (pipeAt > 0.07) {
          pipeAt = 0;
          puff(d.x - fx * (d.L * 0.5 + 0.1) + rx * d.W * 0.25, d.y + 0.28, d.z - fz * (d.L * 0.5 + 0.1) + rz * d.W * 0.25, 0.8, 0.5, 0.34, 0x8d9096, 0.7 + Math.random() * 0.3);
        }
      }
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
      for (const st of stData) st.life = 0;
      for (const T of trails) {
        T.pts.length = 0;
        T.m.visible = false;
      }
      lfLife.fill(0);
      lfPos.fill(-1000);
      streaks.visible = false;
      leaves.visible = false;
      pos.fill(0);
      markGeo.attributes.position.needsUpdate = true;
      last[0] = null;
      last[1] = null;
    },
  };
}
