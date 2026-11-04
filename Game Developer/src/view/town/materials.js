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

/** The materials of the tiled meshes, one per kind, shared by every tile. */
export function townMaterials(look) {
  const vc = (extra = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...extra });
  return {
    ground: vc(),
    areas: vc(),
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
