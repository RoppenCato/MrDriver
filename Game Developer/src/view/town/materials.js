// The town's materials, shared by every tile, and the uniforms the time of day moves (step 3 of the plan):
// - the walls read a mask texture (frames, glass, a glint) and paint white frames and dark glass over the wall's own
//   colour; at night a window here and there lights up, picked by the building and the window's cell;
// - the water ripples and glints;
// - the lamps' heads and glows brighten at night.
import * as THREE from 'three';
import { HAS_DOM } from './kit.js';

export const dayUniforms = {
  uNight: { value: 0 },
  uTime: { value: 0 },
};

let maskTex = null;
/** The window mask: black wall, red frame (with the mullion and transom), green glass, a blue glint. 3 m a tile. */
export function windowMask() {
  if (maskTex || !HAS_DOM) return maskTex;
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgb(0,0,0)';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = 'rgb(255,0,0)';
  ctx.fillRect(33, 22, 62, 78); // the frame
  ctx.fillRect(28, 96, 72, 7); // the sill
  ctx.fillStyle = 'rgb(0,255,0)';
  ctx.fillRect(38, 27, 52, 68); // the glass
  ctx.fillStyle = 'rgb(255,0,0)';
  ctx.fillRect(62, 27, 4, 68); // the mullion
  ctx.fillRect(38, 54, 52, 3); // the transom
  ctx.fillStyle = 'rgb(0,255,255)';
  ctx.fillRect(41, 30, 16, 20); // a glint on the glass
  maskTex = new THREE.CanvasTexture(c);
  maskTex.wrapS = THREE.RepeatWrapping;
  maskTex.wrapT = THREE.RepeatWrapping;
  maskTex.colorSpace = THREE.NoColorSpace;
  maskTex.anisotropy = 8;
  return maskTex;
}

function wallMaterial(look) {
  const map = windowMask();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map });
  if (!map) return mat; // Node: a plain coloured wall
  const trim = look.trim.clone();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = dayUniforms.uNight;
    shader.uniforms.uTrim = { value: trim };
    shader.uniforms.uGlass = { value: new THREE.Color(0x2b3a4d) };
    shader.uniforms.uLit = { value: new THREE.Color(0xffc773).multiplyScalar(1.4) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float seed;\nvarying float vSeed;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSeed = seed;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uNight; uniform vec3 uTrim; uniform vec3 uGlass; uniform vec3 uLit; varying float vSeed;
        float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`,
      )
      .replace(
        '#include <map_fragment>',
        `vec4 mk = texture2D(map, vMapUv);
        float glass = mk.g;
        float frame = mk.r * (1.0 - mk.g);
        float lit = step(0.6, hash21(floor(vMapUv) + vec2(vSeed * 1.37, vSeed * 0.71)));
        vec3 glassC = uGlass + mk.b * 0.22;
        diffuseColor.rgb = mix(mix(vColor.rgb, uTrim, frame), glassC, glass);
        float windowLight = glass * lit * uNight;`,
      )
      .replace('#include <color_fragment>', '')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uLit * windowLight;');
  };
  return mat;
}

let grassTex = null;
/**
 * The ground's grain (Robin, 2026-11-21: "some grass and textures on the grass parts? It looks too bland"): red is
 * short blades, light and dark, six metres a tile; green is soft blotches, read forty metres wide for the patches
 * of a lawn. It wraps on every side. Mine (Arthur, GD) until Walter, AD draws one.
 */
export function grassTexture() {
  if (grassTex || !HAS_DOM) return grassTex;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgb(128,0,0)';
  ctx.fillRect(0, 0, S, S);
  let seed = 7;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  ctx.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const len = 4 + rnd() * 9;
    const lean = (rnd() - 0.5) * 5;
    const v = rnd() < 0.5 ? 40 + rnd() * 60 : 160 + rnd() * 95;
    ctx.strokeStyle = `rgba(${v | 0},0,0,${0.35 + rnd() * 0.45})`;
    ctx.lineWidth = 1 + rnd() * 1.6;
    // Drawn nine times round the edges, so the tile wraps.
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        if (x + ox < -16 || x + ox > S + 16 || y + oy < -16 || y + oy > S + 16) continue;
        ctx.beginPath();
        ctx.moveTo(x + ox, y + oy);
        ctx.lineTo(x + ox + lean, y + oy - len);
        ctx.stroke();
      }
    }
  }
  // The blotches: smooth noise on a lattice of eight, wrapping, into the green channel.
  const img = ctx.getImageData(0, 0, S, S);
  const N = 8;
  const lat = [];
  for (let i = 0; i < N * N; i++) lat.push(rnd());
  const L = (i, j) => lat[(((j % N) + N) % N) * N + (((i % N) + N) % N)];
  const ease = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const fx = (x / S) * N;
      const fy = (y / S) * N;
      const i = Math.floor(fx);
      const j = Math.floor(fy);
      const tx = ease(fx - i);
      const ty = ease(fy - j);
      const v = (L(i, j) * (1 - tx) + L(i + 1, j) * tx) * (1 - ty) + (L(i, j + 1) * (1 - tx) + L(i + 1, j + 1) * tx) * ty;
      img.data[(y * S + x) * 4 + 1] = Math.round(v * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  grassTex = new THREE.CanvasTexture(c);
  grassTex.wrapS = THREE.RepeatWrapping;
  grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.colorSpace = THREE.NoColorSpace;
  grassTex.anisotropy = 4;
  return grassTex;
}

/**
 * The ground's material: its own colours with the grain over them. Where the colour is green the grain is grass
 * (blades, patches, a dry spot here and there); elsewhere (a car park, a square, a field) only a faint grain.
 */
export function groundMaterial(opts = {}) {
  const mat = new THREE.MeshLambertMaterial(opts);
  const tex = grassTexture();
  if (!tex) return mat; // Node: plain
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrass = { value: tex };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGroundAt;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvGroundAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uGrass; varying vec3 vGroundAt;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float gBlade = texture2D(uGrass, vGroundAt.xz * 0.16).r;
        float gFine = texture2D(uGrass, vGroundAt.zx * 0.53 + 0.31).r;
        float gPatch = texture2D(uGrass, vGroundAt.xz * 0.023 + 0.37).g;
        float gWide = texture2D(uGrass, vGroundAt.zx * 0.0061 + 0.11).g;
        float gGreen = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 8.0, 0.0, 1.0);
        float gClump = texture2D(uGrass, vGroundAt.xz * 0.115 + 0.63).g;
        float gMul = (0.74 + 0.34 * gBlade + 0.18 * gFine) * (0.84 + 0.32 * gPatch) * (0.92 + 0.16 * gWide) * (0.80 + 0.40 * smoothstep(0.25, 0.75, gClump));
        vec3 gDry = vec3(diffuseColor.g * 1.05, diffuseColor.g * 0.98, diffuseColor.b * 0.8);
        vec3 gCol = mix(diffuseColor.rgb, gDry, smoothstep(0.62, 0.9, gPatch) * 0.35) * gMul;
        diffuseColor.rgb = mix(diffuseColor.rgb * (0.94 + 0.12 * gBlade), gCol, gGreen);
        // Sand (light and warm: a beach): the wind's ripples across it, near; lighter and darker in wide patches.
        float gSand = clamp((diffuseColor.r - diffuseColor.b - 0.3) * 12.0, 0.0, 1.0) * smoothstep(0.76, 0.84, diffuseColor.r) * (1.0 - gGreen);
        float gRipAt = vGroundAt.x * 2.3 + sin(vGroundAt.z * 0.41) * 1.7 + gPatch * 5.0;
        float gRip = sin(gRipAt) * (1.0 - smoothstep(0.5, 2.0, fwidth(gRipAt)));
        diffuseColor.rgb *= mix(1.0, (0.9 + 0.17 * gPatch) * (0.97 + 0.035 * gRip) * (0.96 + 0.07 * gFine), gSand);`,
      );
  };
  return mat;
}

function waterMaterial() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = dayUniforms.uTime;
    shader.uniforms.uNight = dayUniforms.uNight;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uNight; varying vec3 vWorld;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float w = sin(vWorld.x * 0.21 + uTime * 0.9) * sin(vWorld.z * 0.17 - uTime * 0.7) + sin((vWorld.x + vWorld.z) * 0.09 + uTime * 0.4) * 0.6;
        diffuseColor.rgb *= 0.92 + 0.1 * w;
        float glint = smoothstep(1.25, 1.55, w + sin(vWorld.x * 0.7 - uTime * 1.3) * 0.35);
        diffuseColor.rgb += vec3(glint) * 0.35 * (1.0 - uNight * 0.8);`,
      );
  };
  return mat;
}

/**
 * The surf along a beach (view/town/ground.js `surfMesh`): lit as the sand is (so the wet sand is darker than
 * the dry at every hour) and see-through by its vertices' alpha. Its
 * `aSlide` says how a vertex moves: (the way up the beach in x and z, which band). Band 0 lies still (the wet
 * sand); band 1 is the foam that runs up the sand and back; band 2 (and 2.5, half a turn later) a wave coming in
 * from eleven metres out, rising and dying as it comes.
 */
export function surfMaterial() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = dayUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSlide;\nuniform float uTime;\nvarying float vFade;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vFade = 1.0;
        float ph = position.x * 0.045 + position.z * 0.037;
        if (aSlide.z > 1.5) {
          float u = fract(uTime * 0.1 + ph * 0.12 + fract(aSlide.z));
          transformed.xz += aSlide.xy * (u * 9.0);
          vFade = sin(u * 3.14159);
        } else if (aSlide.z > 0.5) {
          transformed.xz += aSlide.xy * ((sin(uTime * 0.7 + ph) * 0.5 + 0.5) * 2.4);
        }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vFade;');
  };
  return mat;
}

/** The materials of the tiled meshes, one per kind, shared by every tile. */
export function townMaterials(look) {
  const vc = (extra = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...extra });
  return {
    ground: groundMaterial({ vertexColors: true }),
    areas: groundMaterial({ vertexColors: true }),
    water: waterMaterial(),
    // The pavements a little behind in depth, so where a pavement and a road overlap the road always wins.
    paves: vc({ polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 }),
    roads: vc(),
    walls: wallMaterial(look),
    roofs: vc({ side: THREE.DoubleSide }), // roofs overhang: their undersides are seen from the street
    // Soft shade on the ground at the foot of buildings: black with the vertex's alpha.
    ao: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
  };
}

let glowTex = null;
/** A soft round glow for lamps at night. */
export function glowTexture() {
  if (glowTex || !HAS_DOM) return glowTex;
  const S = 64;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,236,190,1)');
  g.addColorStop(0.25, 'rgba(255,214,140,0.55)');
  g.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

let blobTex = null;
/** A soft dark disc for the shade under trees when the shadow map is off. */
export function blobTexture() {
  if (blobTex || !HAS_DOM) return blobTex;
  const S = 64;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.45)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  blobTex = new THREE.CanvasTexture(c);
  return blobTex;
}
