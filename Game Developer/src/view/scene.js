// The Three.js scene: the renderer, the camera, the sky, the fog and the sun. The sun follows the car so its
// shadow map (260 m wide) always covers what is on screen. `lite` turns the shadows and antialias off.
import * as THREE from 'three';

export const SKY = 0xbfe0f7;

export function createScene(canvas, { lite = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1 : 2));
  renderer.shadowMap.enabled = !lite;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 220, 760);

  const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 1600);

  const hemi = new THREE.HemisphereLight(0xdcefff, 0x89a35e, 0.9);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff3dd, 1.7);
  sun.position.set(-70, 120, 50);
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
  scene.add(sun);
  scene.add(sun.target);

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // A phone held upright sees less to the sides, so the lens opens a little.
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
    render: () => renderer.render(scene, camera),
    followLight(x, z) {
      sun.position.set(x - 70, 120, z + 50);
      sun.target.position.set(x, 0, z);
      sun.target.updateMatrixWorld();
    },
  };
}
