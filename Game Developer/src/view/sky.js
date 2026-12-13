// The sky and the day (step 3 of the plan: "roundness and ambience"): a dome with a gradient from the horizon to the
// zenith, the sun's disk and its glow, stars at night; soft clouds drifting overhead; and the time of day that moves
// the sun and colours the light, the fog and the sky (`look.day` keys, blended by hour). One game hour is one real
// minute by default.
import * as THREE from 'three';
import { HAS_DOM } from './town/kit.js';
import { lightAt } from './look.js';

// The sun is up from 5.4 to 20.4 (a summer day, as the hours' colours in look.js have it: the evening light at
// 18.5 and 20 is a low warm sun, not a sun already set). Mine.
export const SUNRISE = 5.4;
export const SUNSET = 20.4;

/** The direction toward the sun at an hour: east at sunrise, south and highest in the middle of the day, west at sunset; under the ground at night. */
export function sunDirection(hour, out = new THREE.Vector3()) {
  const h = ((hour % 24) + 24) % 24;
  const day = SUNSET - SUNRISE;
  const theta = h >= SUNRISE && h <= SUNSET ? ((h - SUNRISE) / day) * Math.PI : Math.PI + ((((h - SUNSET) % 24) + 24) % 24 / (24 - day)) * Math.PI;
  const elev = Math.sin(theta) * THREE.MathUtils.degToRad(52);
  out.set(Math.cos(theta) * Math.cos(elev), Math.sin(elev), Math.sin(theta) * Math.cos(elev));
  return out.normalize();
}

function cloudTexture() {
  if (!HAS_DOM) return null;
  const W = 256;
  const H = 128;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const blob = (x, y, r, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.6, `rgba(255,255,255,${a * 0.6})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  blob(70, 72, 46, 0.9);
  blob(118, 58, 56, 0.95);
  blob(170, 70, 44, 0.9);
  blob(140, 84, 40, 0.7);
  blob(95, 86, 38, 0.7);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createSky(scene, look) {
  const uniforms = {
    uHorizon: { value: new THREE.Color() },
    uZenith: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color() },
    uNight: { value: 0 },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 16),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uHorizon; uniform vec3 uZenith; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uNight;
        varying vec3 vDir;
        float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main() {
          vec3 d = normalize(vDir);
          float t = max(d.y, 0.0);
          vec3 col = mix(uHorizon, uZenith, pow(t, 0.55));
          if (d.y < 0.0) col = uHorizon * (1.0 + d.y * 0.4);
          float s = max(dot(d, normalize(uSunDir)), 0.0);
          col += uSunColor * (smoothstep(0.9993, 0.9997, s) * 1.6 + pow(s, 48.0) * 0.35 + pow(s, 6.0) * 0.08) * (1.0 - uNight * 0.85);
          // stars at night
          vec3 cell = floor(d * 220.0);
          float star = step(0.9965, hash(cell)) * smoothstep(0.05, 0.3, d.y);
          col += vec3(star) * uNight * 0.9;
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  dome.renderOrder = -2;
  dome.frustumCulled = false;
  scene.add(dome);

  // Clouds: soft sprites in a ring round the camera, drifting east, wrapped round it.
  const tex = cloudTexture();
  const cloudMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: 0.92 });
  const clouds = [];
  const R = 650;
  for (let i = 0; i < 26; i++) {
    const s = new THREE.Sprite(cloudMat);
    const w = 110 + ((i * 53) % 150);
    s.scale.set(w, w * 0.45, 1);
    s.userData.off = new THREE.Vector3(((i * 397) % (2 * R)) - R, 210 + ((i * 31) % 70), ((i * 619) % (2 * R)) - R);
    s.renderOrder = -1;
    scene.add(s);
    clouds.push(s);
  }

  const dir = new THREE.Vector3();
  let drift = 0;
  return {
    uniforms,
    /** Moves the sky to the camera, the clouds along, and colours it for the hour; returns the light of the hour. */
    update(hour, camera, dt, radius) {
      const light = lightAt(look, hour);
      sunDirection(hour, dir);
      uniforms.uHorizon.value.copy(light.horizon);
      uniforms.uZenith.value.copy(light.zenith);
      uniforms.uSunDir.value.copy(dir);
      uniforms.uSunColor.value.copy(light.sun);
      uniforms.uNight.value = light.night;
      dome.position.copy(camera.position);
      dome.scale.setScalar(radius);
      drift += dt * 4;
      const cr = Math.min(R, radius * 0.75);
      cloudMat.color.copy(light.horizon).lerp(new THREE.Color(0xffffff), 0.65 - light.night * 0.5).multiplyScalar(1 - light.night * 0.55);
      for (const c of clouds) {
        const o = c.userData.off;
        let x = o.x + drift;
        x = ((((x + R) % (2 * R)) + 2 * R) % (2 * R)) - R;
        c.position.set(camera.position.x + (x / R) * cr, o.y, camera.position.z + (o.z / R) * cr);
      }
      return { ...light, dir: dir.clone() };
    },
  };
}
