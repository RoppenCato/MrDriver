// The Three.js scene: the renderer, the camera, the sky dome, the fog and the sun. The sun follows the car so its
// shadow map (260 m wide) always covers what is on screen. `lite` turns the shadows and antialias off.
// The look here is mine (2026-11-04) until the Art Director's direction replaces it.
import * as THREE from 'three';

export const HORIZON = 0xe3edf4; // the fog and the sky at the horizon
export const ZENITH = 0x6cb0e6; // the sky straight up

export function createScene(canvas, { lite = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1 : 2));
  renderer.shadowMap.enabled = !lite;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Filmic tone mapping keeps the bright roofs and the sky from washing out.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HORIZON);
  scene.fog = new THREE.Fog(HORIZON, 200, 820);

  const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 1800);

  // The sky: a dome that follows the camera, pale at the horizon (the fog's colour) and blue overhead.
  const skyGeom = new THREE.SphereGeometry(1400, 24, 12);
  const pos = skyGeom.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const horizon = new THREE.Color(HORIZON);
  const zenith = new THREE.Color(ZENITH);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.max(0, Math.min(1, pos.getY(i) / 1400));
    c.copy(horizon).lerp(zenith, Math.pow(t, 0.55));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  skyGeom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const sky = new THREE.Mesh(skyGeom, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }));
  sky.renderOrder = -1;
  scene.add(sky);

  const hemi = new THREE.HemisphereLight(0xd6e8ff, 0x9db36a, 0.75);
  scene.add(hemi);

  // A warm sun from the north-west, fairly low, for long soft shadows.
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.1);
  sun.position.set(-90, 110, 60);
  sun.castShadow = !lite;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -130;
  sc.right = 130;
  sc.top = 130;
  sc.bottom = -130;
  sc.near = 10;
  sc.far = 420;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.6;
  sun.shadow.radius = 3;
  scene.add(sun);
  scene.add(sun.target);

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // A phone held upright sees less to the sides, so the lens opens a little (the chase camera widens it with speed).
    camera.fov = h > w ? 68 : 58;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    renderer,
    scene,
    camera,
    sun,
    resize,
    portrait: () => camera.aspect < 1,
    render() {
      sky.position.copy(camera.position);
      renderer.render(scene, camera);
    },
    followLight(x, z) {
      sun.position.set(x - 90, 110, z + 60);
      sun.target.position.set(x, 0, z);
      sun.target.updateMatrixWorld();
    },
  };
}
