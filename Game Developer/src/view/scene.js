// The Three.js scene: the renderer, the camera, the sky dome, the fog and the sun. The sun follows the car so its
// shadow map always covers what is on screen. The quality level (`quality.js`) sets the pixel ratio, the shadows and
// the draw distance, live; antialias only at creation.
import * as THREE from 'three';

export const HORIZON = 0xe3edf4; // the fog and the sky at the horizon
export const ZENITH = 0x6cb0e6; // the sky straight up

export function createScene(canvas, { quality }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.antialias, powerPreference: 'high-performance' });
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HORIZON);
  scene.fog = new THREE.Fog(HORIZON, 200, 820);

  const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 1800);

  // The sky: a dome that follows the camera, pale at the horizon (the fog's colour) and blue overhead.
  const skyGeom = new THREE.SphereGeometry(1, 24, 12);
  const pos = skyGeom.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const horizon = new THREE.Color(HORIZON);
  const zenith = new THREE.Color(ZENITH);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.max(0, Math.min(1, pos.getY(i)));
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

  const sun = new THREE.DirectionalLight(0xfff1d6, 2.1);
  sun.position.set(-90, 110, 60);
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

  let current = null;
  let drawDistance = 760;

  /** Applies a quality level: pixel ratio, shadows on or off and their size, the draw distance, the fog. */
  function setQuality(q) {
    const shadowChange = !current || current.shadows !== q.shadows;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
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
    scene.fog.near = drawDistance * 0.3;
    scene.fog.far = drawDistance;
    camera.far = drawDistance + 300;
    sky.scale.setScalar(drawDistance + 200);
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
    scene,
    camera,
    sun,
    resize,
    setQuality,
    drawDistance: () => drawDistance,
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
