// A car in few triangles, for the many: parked cars now, traffic later (step 4 of the plan). The same shape as the
// player's car (`build.js`), with fewer sections, no arches, wheels as short cylinders and the lights painted on, in
// one geometry with vertex colours and a `paintMask` attribute: the instance's colour paints the body and roof only,
// not the glass, the tyres or the lights (`lowCarMaterial`).
import * as THREE from 'three';
import { shellGeometries } from './build.js';
import { wheelPlaces, lineAt } from './shape.js';
import { MeshBuilder } from '../town/kit.js';

const cache = new Map();
const GLASS = new THREE.Color(0x1d2733);
const TRIM = new THREE.Color(0x17191c);
const WHITE = new THREE.Color(0xffffff);

/** Copies a geometry's groups into a builder as colours (paint white with mask 1; glass and trim dark). */
function addShell(mb, geom, mask) {
  const pos = geom.attributes.position.array;
  const idx = geom.index.array;
  for (const g of geom.groups) {
    const color = g.materialIndex === 0 ? WHITE : g.materialIndex === 1 ? GLASS : TRIM;
    const m = g.materialIndex === 0 ? 1 : 0;
    for (let i = g.start; i < g.start + g.count; i += 3) {
      const v = (k) => [pos[idx[k] * 3], pos[idx[k] * 3 + 1], pos[idx[k] * 3 + 2]];
      const a = v(i);
      const b = v(i + 1);
      const c = v(i + 2);
      const ux = b[0] - a[0];
      const uy = b[1] - a[1];
      const uz = b[2] - a[2];
      const vx = c[0] - a[0];
      const vy = c[1] - a[1];
      const vz = c[2] - a[2];
      const ny = uz * vx - ux * vz;
      const len = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx) || 1;
      if (ny / len < -0.5) continue; // the underside is never seen
      mb.tri(a, b, c, [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], color);
      mask.push(m, m, m);
    }
  }
}

/** The low geometry of a model, made once and shared. */
export function lowCarGeometry(model) {
  if (cache.has(model.id)) return cache.get(model.id);
  const sh = model.shape;
  const { bodyGeom, glassGeom, lines } = shellGeometries(sh, { M: 8, sections: 7, arches: false, pillars: false });
  const mb = new MeshBuilder();
  const mask = [];
  addShell(mb, bodyGeom, mask);
  addShell(mb, glassGeom, mask);
  const n0 = mb.count;
  // The wheels: short six-sided cylinders, dark.
  const { zf, zr } = wheelPlaces(sh);
  for (const z of [zf, zr]) {
    for (const s of [-1, 1]) {
      const x = s * (sh.W / 2 - 0.12 + (sh.out || 0));
      const r = sh.wr;
      const seg = 6;
      for (let k = 0; k < seg; k++) {
        const a0 = (k / seg) * Math.PI * 2;
        const a1 = ((k + 1) / seg) * Math.PI * 2;
        const p = (a, dx) => [x + dx, r + Math.sin(a) * r, z + Math.cos(a) * r];
        mb.quad(p(a0, -0.1), p(a1, -0.1), p(a1, 0.1), p(a0, 0.1), TRIM, [0, Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2)]);
        mb.tri([x + s * 0.1, r, z], p(a0, s * 0.1), p(a1, s * 0.1), [s, 0, 0], new THREE.Color(0x9aa0a8));
      }
    }
  }
  // The lights, painted on as small quads at the nose and the tail.
  const L2 = sh.L / 2;
  const front = new THREE.Color(0xfff4d6);
  const rear = new THREE.Color(0xc0281e);
  for (const s of [-1, 1]) {
    const y = sh.nose - 0.1;
    const x = s * sh.W * 0.3;
    mb.quad([x - 0.15, y - 0.05, -L2 - 0.01], [x + 0.15, y - 0.05, -L2 - 0.01], [x + 0.15, y + 0.05, -L2 - 0.01], [x - 0.15, y + 0.05, -L2 - 0.01], front, [0, 0, -1]);
    const yr = lineAt(lines.top, 0.01) - 0.1;
    mb.quad([x - 0.15, yr - 0.05, L2 + 0.01], [x + 0.15, yr - 0.05, L2 + 0.01], [x + 0.15, yr + 0.05, L2 + 0.01], [x - 0.15, yr + 0.05, L2 + 0.01], rear, [0, 0, 1]);
  }
  for (let i = n0; i < mb.count; i++) mask.push(0, 0, 0);
  const geom = mb.build();
  geom.setAttribute('paintMask', new THREE.Float32BufferAttribute(mask, 1));
  cache.set(model.id, geom);
  return geom;
}

/** The material of the many cars: the instance's colour on the paint only. */
export function lowCarMaterial() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float paintMask;')
      .replace(
        '#include <color_vertex>',
        `#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
          vColor = vec4(1.0);
        #endif
        #ifdef USE_COLOR
          vColor.rgb *= color.rgb;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, paintMask);
        #endif`,
      );
  };
  return mat;
}
