// The drive-in rings (step 7 of the plan): at each place's entrance, on the road, a ring in the place's colour with
// a soft glow inside, a low wall of light round it, and the place's icon floating over it. Stop in the ring and the
// place opens. Only the dozen nearest are drawn (a pool of rings moved to them), so a town of 170 places costs the
// same as a village.
import * as THREE from 'three';
import { PLACE_KINDS } from '../data/places.js';

const HAS_DOM = typeof document !== 'undefined';
const POOL = 12;
const REACH = 170; // metres: a ring further than this is not drawn
const R = 3.2; // the ring's radius

function gradientTexture(stops, w = 4, h = 64) {
  if (!HAS_DOM) return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, h);
  for (const [at, col] of stops) grad.addColorStop(at, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowTexture() {
  if (!HAS_DOM) return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.0)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const iconCache = new Map();
function iconTexture(kind) {
  if (!HAS_DOM) return null;
  if (iconCache.has(kind)) return iconCache.get(kind);
  const info = PLACE_KINDS[kind] || { color: '#ffffff', icon: '?' };
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  if (kind === 'house') {
    // A "till salu" board, as an estate agent puts up in a Swedish garden.
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#1f2937';
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(8, 28, 112, 64, 10);
    g.fill();
    g.stroke();
    g.fillStyle = '#d0352b';
    g.font = 'bold 30px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('TILL', 64, 47);
    g.fillText('SALU', 64, 75);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    iconCache.set(kind, t);
    return t;
  }
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath();
  g.arc(64, 68, 54, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = info.color;
  g.beginPath();
  g.arc(64, 62, 54, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 7;
  g.strokeStyle = '#ffffff';
  g.stroke();
  g.font = '64px system-ui, "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(info.icon, 64, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  iconCache.set(kind, t);
  return t;
}

export function createRings(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const ringGeo = new THREE.RingGeometry(R - 0.45, R, 48);
  ringGeo.rotateX(-Math.PI / 2);
  const glowGeo = new THREE.CircleGeometry(R, 40);
  glowGeo.rotateX(-Math.PI / 2);
  const wallGeo = new THREE.CylinderGeometry(R, R, 1.6, 40, 1, true);
  wallGeo.translate(0, 0.8, 0);
  const wallTex = gradientTexture([[0, 'rgba(255,255,255,0)'], [1, 'rgba(255,255,255,0.75)']]);
  const glowTex = glowTexture();
  const slots = [];
  for (let i = 0; i < POOL; i++) {
    const g = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.04;
    const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.position.y = 0.03;
    const wallMat = new THREE.MeshBasicMaterial({ map: wallTex, color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    const wall = new THREE.Mesh(wallGeo, wallMat);
    const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: null, transparent: true, depthWrite: false, toneMapped: false }));
    icon.scale.set(1.9, 1.9, 1);
    icon.position.y = 3.6;
    g.add(glow, ring, wall, icon);
    g.visible = false;
    group.add(g);
    slots.push({ g, ring, glow, wall, icon, ringMat, glowMat, wallMat, place: null, phase: i * 0.7 });
  }
  let places = [];
  let time = 0;
  let pickT = 0;
  let lastExtra = '';

  /** The nearest places to (x, z) that should show a ring, into the pool; a job's own spots always. */
  function assign(x, z, extra, heightOf) {
    const near = [];
    for (const p of places) {
      if (!p.always) continue;
      const d = Math.hypot(p.sx - x, p.sz - z);
      if (d < REACH) near.push([d, p]);
    }
    near.sort((a, b) => a[0] - b[0]);
    const wanted = (extra || []).map((p) => [0, p]).concat(near);
    const keep = new Set(wanted.slice(0, POOL).map((n) => n[1]));
    // A slot that holds a place still wanted keeps it (no flicker); the free slots take the new ones.
    for (const s of slots) if (s.place && !keep.has(s.place)) s.place = null;
    const held = new Set(slots.filter((s) => s.place).map((s) => s.place));
    for (const p of keep) {
      if (held.has(p)) continue;
      const s = slots.find((sl) => !sl.place);
      if (!s) break;
      s.place = p;
      const col = new THREE.Color(PLACE_KINDS[p.kind] ? PLACE_KINDS[p.kind].color : '#ffffff');
      s.ringMat.color.copy(col);
      s.glowMat.color.copy(col);
      s.wallMat.color.copy(col);
      s.icon.material.map = iconTexture(p.kind);
      s.icon.material.needsUpdate = true;
      s.g.position.set(p.sx, heightOf(p.sx, p.sz, p.road) + 0.2, p.sz);
      s.g.scale.setScalar(p.scale || 1);
    }
    for (const s of slots) s.g.visible = !!s.place;
  }

  return {
    group,
    setPlaces(list) {
      places = list;
      for (const s of slots) {
        s.place = null;
        s.g.visible = false;
      }
      pickT = 0;
    },
    /**
     * Each frame: the rings round the car (re-picked twice a second, or at once when a job's spots change), their
     * pulse; `extra` the spots a job wants shown (place-like: id, kind, sx, sz, road, scale); `inside` the place the
     * car is stopped in (its ring brightens).
     */
    update(dt, x, z, heightOf, extra = null, inside = null) {
      time += dt;
      pickT -= dt;
      const key = extra ? extra.map((p) => p.id).join('|') : '';
      if (key !== lastExtra) {
        lastExtra = key;
        pickT = 0;
      }
      if (pickT <= 0) {
        assign(x, z, extra, heightOf);
        pickT = 0.5;
      }
      for (const s of slots) {
        if (!s.place) continue;
        const pulse = 0.5 + 0.5 * Math.sin(time * 3 + s.phase);
        const on = s.place === inside;
        s.ringMat.opacity = on ? 1 : 0.65 + 0.3 * pulse;
        s.wallMat.opacity = on ? 0.9 : 0.3 + 0.25 * pulse;
        s.wall.scale.y = on ? 1.4 : 1;
        s.icon.position.y = 3.6 + 0.25 * Math.sin(time * 2 + s.phase);
        // The icon says what a ring is from afar; standing in it, it would only fill the view.
        s.icon.visible = Math.hypot(s.place.sx - x, s.place.sz - z) > 9;
      }
    },
  };
}
