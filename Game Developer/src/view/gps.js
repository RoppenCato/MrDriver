// The GPS on the road (step 5 of the plan): the route drawn as a soft blue band with white arrows flowing the way to
// go, from the car to the target, and a column of light standing on the target so it shows over the roofs. The band
// is rebuilt every few metres driven (the part behind the car dropped); between rebuilds only the arrows move.
import * as THREE from 'three';

const HAS_DOM = typeof document !== 'undefined';
const STEP = 2.5; // metres between the band's cross-sections
const HALF = 0.85; // half the band's width
const LIFT = 0.26; // over the road's surface (roads sit 0.17 over the ground)
const ARROW = 3.2; // metres per arrow

function arrowTexture() {
  if (!HAS_DOM) return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(56, 160, 255, 0.55)';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255, 255, 255, 0.95)';
  g.beginPath();
  // An arrowhead pointing to the image's top (+v, the way along the route).
  g.moveTo(32, 10);
  g.lineTo(56, 38);
  g.lineTo(44, 38);
  g.lineTo(32, 24);
  g.lineTo(20, 38);
  g.lineTo(8, 38);
  g.closePath();
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function beamTexture() {
  if (!HAS_DOM) return null;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0.9)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createGps(scene) {
  const map = arrowTexture();
  const band = new THREE.Mesh(
    new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({ map, color: 0xffffff, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, toneMapped: false }),
  );
  band.frustumCulled = false;
  band.renderOrder = 3;
  band.visible = false;
  scene.add(band);

  // The target: a column of light and a ring on the ground.
  const marker = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({ map: beamTexture(), color: 0x7fd0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 36, 28, 1, true), beamMat);
  beam.position.y = 18;
  marker.add(beam);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x9fe0ff, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.7, 3.3, 40), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = LIFT + 0.02;
  marker.add(ring);
  marker.visible = false;
  scene.add(marker);

  let route = null;
  let heightOf = null;
  let line = true; // the band on the road (the navigation switch: off in "simple" and "off")
  let builtFrom = -1;
  let time = 0;
  let flow = 0; // how far the arrows have flowed, in arrows

  /** The band from `from` metres along the route to its end, as cross-sections every STEP metres. */
  function build(from) {
    const p = route.points;
    const cum = route.cum;
    const pos = [];
    const uv = [];
    const idx = [];
    // The sample distances: every STEP metres, and every corner point, from `from` to the end.
    const ss = [];
    for (let s = from; s < route.length; s += STEP) ss.push(s);
    for (let i = 1; i < cum.length - 1; i++) if (cum[i] > from) ss.push(cum[i]);
    ss.push(route.length);
    ss.sort((a, b) => a - b);
    let seg = 0;
    let lastS = -1;
    for (const s of ss) {
      if (s - lastS < 0.3) continue;
      lastS = s;
      while (seg < cum.length - 2 && cum[seg + 1] < s) seg++;
      const l = cum[seg + 1] - cum[seg] || 1;
      const t = Math.min(1, Math.max(0, (s - cum[seg]) / l));
      const x = p[seg * 2] + (p[seg * 2 + 2] - p[seg * 2]) * t;
      const z = p[seg * 2 + 1] + (p[seg * 2 + 3] - p[seg * 2 + 1]) * t;
      // The direction: smoothed over a metre each way so a corner bends the band instead of pinching it.
      const [ax, az] = at(s - 1.2);
      const [bx, bz] = at(s + 1.2);
      let dx = bx - ax;
      let dz = bz - az;
      const dl = Math.hypot(dx, dz) || 1;
      dx /= dl;
      dz /= dl;
      const nx = -dz;
      const nz = dx;
      const road = route.roads ? route.roads[Math.min(seg, route.roads.length - 1)] : null;
      const y = heightOf(x, z, road) + LIFT;
      const v = (s - from) / ARROW;
      pos.push(x + nx * HALF, y, z + nz * HALF, x - nx * HALF, y, z - nz * HALF);
      uv.push(0, v, 1, v);
    }
    const n = pos.length / 6;
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    band.geometry.dispose();
    band.geometry = g;
    builtFrom = from;
  }

  function at(s) {
    const p = route.points;
    const cum = route.cum;
    s = Math.max(0, Math.min(route.length, s));
    let i = 0;
    while (i < cum.length - 2 && cum[i + 1] < s) i++;
    const l = cum[i + 1] - cum[i] || 1;
    const t = (s - cum[i]) / l;
    return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * t, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * t];
  }

  return {
    /** Shows a route (from sim/roads.js `route`, with `cum` from `routeProgress`); `heightOf(x, z, road)` is the road's height there. */
    set(r, hOf) {
      route = r;
      heightOf = hOf;
      if (!r.cum) {
        r.cum = [0];
        for (let i = 2; i < r.points.length; i += 2) r.cum.push(r.cum[r.cum.length - 1] + Math.hypot(r.points[i] - r.points[i - 2], r.points[i + 1] - r.points[i - 1]));
      }
      build(0);
      band.visible = line;
      const [tx, tz] = [r.points[r.points.length - 2], r.points[r.points.length - 1]];
      marker.position.set(tx, hOf(tx, tz, r.roads ? r.roads[r.roads.length - 1] : null), tz);
      marker.visible = true;
    },
    /** A target with no route (off the roads): the light alone. */
    setMarker(x, y, z) {
      marker.position.set(x, y, z);
      marker.visible = true;
    },
    /** The car's progress along the route (metres): drops the band behind it now and then; the arrows flow. */
    update(along, dt) {
      time += dt;
      if (!route) return;
      if (along - builtFrom > 8) build(Math.max(0, along - 3));
      // The arrows flow forward, and keep their place on the road when the band is cut shorter.
      flow += dt * 0.9;
      if (map) map.offset.y = (((builtFrom / ARROW - flow) % 1) + 1) % 1;
      beam.rotation.y += dt * 0.6;
      const pulse = 0.75 + 0.25 * Math.sin(time * 4);
      ring.scale.setScalar(0.9 + 0.12 * pulse);
      ringMat.opacity = 0.55 + 0.35 * pulse;
    },
    /** The band on the road shown or not (the target's light stays). */
    setLine(v) {
      line = !!v;
      band.visible = !!route && line;
    },
    clear() {
      route = null;
      band.visible = false;
      marker.visible = false;
    },
    get active() {
      return !!route;
    },
  };
}
