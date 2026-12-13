// The Three.js scene: the renderer, the camera, the sky (`sky.js`), the fog and the sun. The time of day sets the
// sun's direction and colour, the sky light and the fog (step 3 of the plan); the sun follows the car so its shadow
// map always covers what is on screen. The quality level (`quality.js`) sets the pixel ratio, the shadows and the draw
// distance, live; antialias only at creation.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createSky } from './sky.js';

export function createScene(canvas, { quality, look }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.antialias, powerPreference: 'high-performance' });
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  // The cars' reflections: a soft room, made once.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe3edf4);
  scene.fog = new THREE.Fog(0xe3edf4, 200, 820);

  const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 1800);
  const sky = createSky(scene, look);

  const hemi = new THREE.HemisphereLight(0xd6e8ff, 0x9db36a, 0.75);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d6, 2.1);
  const sc = sun.shadow.camera;
  sc.left = -130;
  sc.right = 130;
  sc.top = 130;
  sc.bottom = -130;
  sc.near = 10;
  sc.far = 520;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.6;
  sun.shadow.radius = 3;
  scene.add(sun);
  scene.add(sun.target);

  let current = null;
  let scale = 1; // the picture's size against the screen's own pixels (quality.js, SCALES)
  let drawDistance = 760;
  let light = null;
  const lightDir = new THREE.Vector3(-0.6, 0.7, 0.4);

  /** Applies a quality level: pixel ratio, shadows on or off and their size, the draw distance, the fog. */
  function setQuality(q) {
    const shadowChange = !current || current.shadows !== q.shadows;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio) * scale);
    renderer.shadowMap.enabled = q.shadows;
    sun.castShadow = q.shadows;
    if (sun.shadow.mapSize.x !== q.shadowSize) {
      sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
    }
    drawDistance = q.drawDistance;
    scene.fog.near = drawDistance * 0.2; // a haze that starts nearer: the far streets fade into the sky
    scene.fog.far = drawDistance;
    camera.far = drawDistance + 300;
    camera.updateProjectionMatrix();
    if (shadowChange) scene.traverse((o) => o.material && (o.material.needsUpdate = true));
    current = q;
    resize();
  }

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = h > w ? 68 : 58;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  setQuality(quality);

  return {
    renderer,
    envMap,
    scene,
    camera,
    sun,
    resize,
    setQuality,
    /** The picture's size: 1 the screen's own pixels (up to the level's limit), less for a computer that cannot keep up. */
    setScale(k) {
      scale = k;
      if (!current) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, current.pixelRatio) * scale);
      resize();
    },
    scale: () => scale,
    drawDistance: () => drawDistance,
    portrait: () => camera.aspect < 1,
    light: () => light,
    /** The shower on the sky (0..1). */
    setRain: (k) => sky.setRain(k),
    /** The hour (0..24) on the sky, the sun, the sky light and the fog. Returns the light of the hour. */
    setDay(hour, dt = 0) {
      light = sky.update(hour, camera, dt, drawDistance + 200);
      // The sun by day; by night the moon, opposite it and high, pale and blue.
      // A low sun throws long shadows (never lower than seventeen degrees, or they would cross the whole town). As it
      // goes under, its light fades out, and the moon's fades in from the other side: no jump of the shadows.
      let fade = 1;
      if (light.dir.y >= 0) {
        lightDir.set(light.dir.x, Math.max(0.3, light.dir.y), light.dir.z).normalize();
        fade = Math.min(1, light.dir.y / 0.07);
      } else {
        lightDir.set(-light.dir.x * 0.6, Math.max(0.35, -light.dir.y), -light.dir.z * 0.6).normalize();
        fade = Math.min(1, -light.dir.y / 0.07);
      }
      sun.color.copy(light.sun);
      sun.intensity = light.sunI * (0.25 + 0.75 * fade);
      hemi.color.copy(light.hemiSky);
      hemi.groundColor.copy(light.hemiGround);
      hemi.intensity = light.hemiI;
      scene.fog.color.copy(light.horizon);
      scene.background.copy(light.horizon);
      renderer.toneMappingExposure = 1.05 + light.night * 0.25;
      return light;
    },
    render(other = null) {
      if (other) renderer.render(other.scene, other.camera);
      else renderer.render(scene, camera);
    },
    followLight(x, z) {
      sun.position.set(x + lightDir.x * 260, lightDir.y * 260, z + lightDir.z * 260);
      sun.target.position.set(x, 0, z);
      sun.target.updateMatrixWorld();
    },
  };
}
