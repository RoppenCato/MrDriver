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
    uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
    uRain: { value: 0 },
    uTime: { value: 0 },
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
        uniform vec3 uMoonDir; uniform float uRain; uniform float uTime;
        varying vec3 vDir;
        float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main() {
          vec3 d = normalize(vDir);
          float t = max(d.y, 0.0);
          vec3 col = mix(uHorizon, uZenith, pow(t, 0.55));
          if (d.y < 0.0) col = uHorizon * (1.0 + d.y * 0.4);
          float s = max(dot(d, normalize(uSunDir)), 0.0);
          // (My idea 8 of the eight, Robin, 2026-12-13: a low sun spreads its colour along the horizon; a moon with
          // a halo; stars that twinkle; a grey sky in a shower.)
          vec3 sunN = normalize(uSunDir);
          float low = (1.0 - smoothstep(0.0, 0.4, sunN.y)) * step(-0.12, sunN.y);
          float along = max(dot(normalize(vec2(d.x, d.z) + 1e-5), normalize(vec2(sunN.x, sunN.z) + 1e-5)), 0.0);
          col += uSunColor * low * pow(along, 3.0) * pow(1.0 - t, 5.0) * 0.38;
          float dry = 1.0 - uRain * 0.9;
          col += uSunColor * (smoothstep(0.9993, 0.9997, s) * 1.6 + pow(s, 48.0) * 0.35 + pow(s, 6.0) * 0.08) * (1.0 - uNight * 0.85) * dry;
          // The stars: a few big, many small, each twinkling in its own time.
          vec3 cell = floor(d * 220.0);
          float h = hash(cell);
          float star = step(0.9965, h) * smoothstep(0.05, 0.3, d.y);
          float small = step(0.988, hash(floor(d * 340.0) + 7.0)) * smoothstep(0.1, 0.4, d.y) * 0.35;
          col += vec3(star * (0.7 + 0.3 * sin(uTime * 2.6 + h * 900.0)) + small) * uNight * 0.9 * dry;
          // The moon: a pale disc with two grey seas and a soft halo.
          vec3 mN = normalize(uMoonDir);
          float m = dot(d, mN);
          vec3 mx = normalize(cross(mN, vec3(0.0, 1.0, 0.0)));
          vec3 my = cross(mx, mN);
          vec2 mp = vec2(dot(d, mx), dot(d, my)) / 0.035;
          float seas = smoothstep(0.42, 0.2, length(mp - vec2(-0.25, 0.3))) * 0.22 + smoothstep(0.3, 0.12, length(mp - vec2(0.3, -0.25))) * 0.18;
          float disc = smoothstep(0.99938, 0.99946, m);
          col = mix(col, vec3(0.93, 0.94, 0.9) * (1.0 - seas), disc * uNight * dry);
          col += vec3(0.55, 0.62, 0.8) * (pow(max(m, 0.0), 900.0) * 0.22 + pow(max(m, 0.0), 90.0) * 0.04) * uNight * dry * (1.0 - disc);
          // A shower: the sky goes grey.
          float luma = dot(col, vec3(0.3, 0.6, 0.1));
          col = mix(col, vec3(luma) * vec3(0.66, 0.69, 0.74), uRain * 0.85);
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

  // High thin clouds: long and pale, far up, drifting at a third of the speed.
  const highMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: 0.34 });
  const high = [];
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Sprite(highMat);
    const w = 420 + ((i * 97) % 260);
    s.scale.set(w, w * 0.16, 1);
    s.userData.off = new THREE.Vector3(((i * 523) % (2 * R)) - R, 360 + ((i * 41) % 60), ((i * 811) % (2 * R)) - R);
    s.renderOrder = -1;
    scene.add(s);
    high.push(s);
  }

  const dir = new THREE.Vector3();
  const white = new THREE.Color(0xffffff);
  const grey = new THREE.Color(0x70757d);
  let drift = 0;
  let rain = 0;
  return {
    uniforms,
    /** How much of a shower the sky shows, 0..1: grey over the blue, darker clouds, no sun or stars through it. */
    setRain(k) {
      rain = k;
    },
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
      cloudMat.color.copy(light.horizon).lerp(white, 0.65 - light.night * 0.5).multiplyScalar(1 - light.night * 0.55).lerp(grey, rain * 0.7 * (1 - light.night * 0.6));
      cloudMat.opacity = 0.92;
      highMat.color.copy(light.sun).lerp(white, 0.55).multiplyScalar(1 - light.night * 0.7);
      highMat.opacity = 0.34 * (1 - rain * 0.8);
      uniforms.uRain.value = rain;
      uniforms.uTime.value += dt;
      // The moon stands where the night's light comes from (scene.js): opposite the sun, never low.
      uniforms.uMoonDir.value.set(-dir.x * 0.6, Math.max(0.35, -dir.y), -dir.z * 0.6).normalize();
      for (const [list, speed] of [[clouds, 1], [high, 0.33]]) {
        for (const c of list) {
          const o = c.userData.off;
          let x = o.x + drift * speed;
          x = ((((x + R) % (2 * R)) + 2 * R) % (2 * R)) - R;
          c.position.set(camera.position.x + (x / R) * cr, o.y, camera.position.z + (o.z / R) * cr);
        }
      }
      return { ...light, dir: dir.clone() };
    },
  };
}
