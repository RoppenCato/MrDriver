// The ramps and the skatepark on screen (sim/ramps.js says where and how high): each ramp a wedge with its own
// curve, its sides and its back, in plywood at the skatepark and painted steel elsewhere, a yellow edge at the lip;
// a rail on its posts. One mesh for all of a town's. The look is mine (Arthur, GD); Walter, AD may redraw it.
import * as THREE from 'three';
import { profileAt, RAIL_H } from '../sim/ramps.js';

export function createRampsView(scene) {
  let mesh = null;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

  return {
    /** Builds the town's ramps; `groundAt(x, z)` the ground under them. */
    build({ ramps, rails }, groundAt) {
      this.clear();
      const pos = [];
      const col = [];
      const C = (hex) => new THREE.Color(hex);
      const quad = (a, b, c, d, color) => {
        for (const p of [a, b, c, a, c, d]) {
          pos.push(p[0], p[1], p[2]);
          col.push(color.r, color.g, color.b);
        }
      };
      for (const r of ramps) {
        const top = C(r.park ? 0xc9a36a : 0xd7dbe0);
        const side = C(r.park ? 0x7c6a52 : 0x8d949c);
        const lip = C(0xf2b705);
        const N = r.profile === 'kicker' ? 1 : 9;
        const y0 = groundAt(r.x + r.fx * r.len * 0.5, r.z + r.fz * r.len * 0.5) + 0.02;
        const at = (t, v, y) => [r.x + r.fx * r.len * t - r.fz * v, y0 + y, r.z + r.fz * r.len * t + r.fx * v];
        const hw = r.w / 2;
        for (let i = 0; i < N; i++) {
          const t0 = i / N;
          const t1 = (i + 1) / N;
          const h0 = r.h * profileAt(r.profile, t0);
          const h1 = r.h * profileAt(r.profile, t1);
          quad(at(t0, -hw, h0), at(t1, -hw, h1), at(t1, hw, h1), at(t0, hw, h0), top);
          for (const s of [-1, 1]) quad(at(t0, s * hw, 0), at(t1, s * hw, 0), at(t1, s * hw, h1), at(t0, s * hw, h0), side);
        }
        // The back (a box comes down to the ground by itself), and the yellow edge along the lip.
        if (r.profile !== 'box') {
          quad(at(1, -hw, 0), at(1, hw, 0), at(1, hw, r.h), at(1, -hw, r.h), side);
          quad(at(0.94, -hw, r.h * profileAt(r.profile, 0.94) + 0.012), at(1, -hw, r.h + 0.012), at(1, hw, r.h + 0.012), at(0.94, hw, r.h * profileAt(r.profile, 0.94) + 0.012), lip);
        }
      }
      // A rail: a bar on three posts, as high as it says (40 cm when it says nothing).
      for (const r of rails) {
        const steel = C(0xf2b705); // painted yellow, to be seen on the grey of a square (mine)
        const fx = Math.sin(r.heading);
        const fz = -Math.cos(r.heading);
        const y0 = groundAt(r.x, r.z);
        const at = (u, v, y) => [r.x + fx * u - fz * v, y0 + y, r.z + fz * u + fx * v];
        const bar = (u0, u1, v, yb, yt) => {
          quad(at(u0, -v, yt), at(u1, -v, yt), at(u1, v, yt), at(u0, v, yt), steel);
          for (const s of [-1, 1]) quad(at(u0, s * v, yb), at(u1, s * v, yb), at(u1, s * v, yt), at(u0, s * v, yt), steel);
        };
        const top = r.h || RAIL_H;
        bar(-r.len / 2, r.len / 2, 0.05, top - 0.08, top);
        for (const u of [-r.len / 2 + 0.3, 0, r.len / 2 - 0.3]) bar(u - 0.04, u + 0.04, 0.04, 0, top - 0.08);
      }
      if (!pos.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
    },
    clear() {
      if (!mesh) return;
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh = null;
    },
    get mesh() {
      return mesh;
    },
  };
}
