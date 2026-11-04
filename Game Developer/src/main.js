// MrDriver: the page's boot. The map select screen, then a town: its world (src/sim) stepped at 60 Hz from the
// controls, its meshes (src/view) drawn each frame. Query flags: ?town=<id> skips the menu, ?mute=1 keeps the sound
// off (there is none yet), ?lite=1 turns shadows off, ?fps=1 shows the frame log, ?drive=1 stops the clock so a
// test steps the game with window.dev.step(n, input) (lesson 41: never drive a test page with held keys).
import { createScene } from './view/scene.js';
import { buildTownGroup, disposeGroup } from './view/townMesh.js';
import { createCarMesh } from './view/carMesh.js';
import { createChase } from './view/chase.js';
import { createControls } from './ui/controls.js';
import { createHud } from './ui/hud.js';
import { createMenu } from './ui/menu.js';
import { loadIndex, loadTown } from './towns.js';
import { buildWorld } from './sim/world.js';
import { newCar, stepCar, CAR } from './sim/car.js';

const q = new URLSearchParams(location.search);
const flags = { mute: q.has('mute'), drive: q.has('drive'), lite: q.has('lite'), fps: q.has('fps'), town: q.get('town') };
const DT = 1 / 60;

const errors = [];
window.addEventListener('error', (e) => errors.push(String(e.message)));
window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));

const gameEl = document.getElementById('game');
const view = createScene(document.getElementById('view'), { lite: flags.lite });
const controls = createControls(gameEl);
const hud = createHud(document.getElementById('hud'), { onMenu: openMenu });
const menu = createMenu(document.getElementById('menu'), { onPick: startTown });
const chase = createChase(view.camera);
const carMesh = createCarMesh();
view.scene.add(carMesh.group);
hud.showFps(flags.fps);
controls.onNotch((n) => hud.showNotch(n));

const state = { index: null, town: null, world: null, car: null, group: null, running: false, acc: 0, last: 0 };
const frameLog = { times: new Float32Array(240), at: 0, n: 0 };
// The ground under the car, or the deck of the bridge it drove onto (never a bridge it passes under).
const heightAt = (x, z) => (state.world ? state.world.heightAt(x, z, state.car ? state.car.deck : null) : 0);

async function boot() {
  try {
    state.index = await loadIndex();
    menu.setTowns(state.index.towns);
    if (flags.town) await startTown(flags.town);
  } catch (err) {
    menu.say(`Could not load the towns: ${err.message}`);
    errors.push(String(err));
  }
  if (!flags.drive) requestAnimationFrame(frame);
}

async function startTown(id) {
  const entry = state.index && state.index.towns.find((t) => t.id === id);
  menu.say(`Loading ${entry ? entry.name : id}…`);
  let town;
  try {
    town = await loadTown(id);
  } catch (err) {
    menu.say(`Could not load ${id}: ${err.message}`);
    errors.push(String(err));
    return;
  }
  if (state.group) {
    view.scene.remove(state.group);
    disposeGroup(state.group);
  }
  const t0 = performance.now();
  state.world = buildWorld(town);
  // The meshes take the world's heights (the ground, and the bridges' decks) so the car and the road agree.
  state.group = buildTownGroup(town, { lite: flags.lite, heightAt: state.world.groundAt });
  view.scene.add(state.group);
  state.car = newCar(town.spawn);
  state.town = town;
  chase.reset(state.car, view.portrait(), heightAt);
  view.followLight(state.car.x, state.car.z);
  carMesh.update(state.car, 0, heightAt);
  hud.setTown(town.name);
  menu.say('');
  menu.hide();
  hud.show();
  controls.clear();
  controls.setVisible(true);
  hud.showNotch(0);
  hud.hint('Tap GAS to go faster, BRAKE to slow down, hold BRAKE to stop. Touch the left or right side to steer.');
  state.running = true;
  state.acc = 0;
  state.buildMs = Math.round(performance.now() - t0);
  view.render();
}

function openMenu() {
  state.running = false;
  controls.clear();
  menu.say('');
  menu.show();
}

function step(input) {
  state.car = stepCar(state.car, input, DT, state.world);
}

function update(dt) {
  carMesh.update(state.car, dt, heightAt);
  chase.update(state.car, dt, view.portrait(), heightAt);
  view.followLight(state.car.x, state.car.z);
  hud.update(state.car, state.world, frames(), controls.notch());
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, state.last ? (now - state.last) / 1000 : 0);
  state.last = now;
  if (!state.running) return;
  frameLog.times[frameLog.at] = dt * 1000;
  frameLog.at = (frameLog.at + 1) % frameLog.times.length;
  frameLog.n = Math.min(frameLog.n + 1, frameLog.times.length);
  const input = controls.read();
  state.acc += dt;
  let steps = 0;
  while (state.acc >= DT && steps < 4) {
    step(input);
    state.acc -= DT;
    steps++;
  }
  if (steps === 4) state.acc = 0;
  update(dt);
  view.render();
}

/** The frame log: the average and the worst of the last 240 frames. */
function frames() {
  if (!frameLog.n) return null;
  let sum = 0;
  let worst = 0;
  for (let i = 0; i < frameLog.n; i++) {
    sum += frameLog.times[i];
    if (frameLog.times[i] > worst) worst = frameLog.times[i];
  }
  const avg = sum / frameLog.n;
  return { fps: Math.round(1000 / avg), avgMs: Math.round(avg * 10) / 10, worstMs: Math.round(worst * 10) / 10 };
}

// The page's handle for the browser pane and for a curious player: step the game, read the car, load a town.
window.dev = {
  flags,
  errors,
  CAR,
  car: () => state.car,
  town: () => state.town,
  world: () => state.world,
  stats: () => (state.group ? { ...state.group.userData.stats, buildMs: state.buildMs, ...state.world.counts } : null),
  frames,
  load: startTown,
  menu: openMenu,
  pressed: () => controls.pressed(),
  notch: (n) => (n === undefined ? controls.notch() : controls.setNotch(n)),
  /** n steps of 1/60 s with the given input (or the controls' own when none), then one frame drawn. */
  step(n = 1, input) {
    if (!state.car) throw new Error('no town loaded');
    const inp = input === undefined ? controls.read() : input;
    for (let i = 0; i < n; i++) step(inp);
    update(n * DT);
    view.render();
    return { ...state.car };
  },
  /** Puts the car down at rest at (x, z) facing `heading`, for a test or a picture. */
  place(x, z, heading = 0) {
    if (!state.car) throw new Error('no town loaded');
    state.car = { ...state.car, x, z, heading, speed: 0, steer: 0, deck: null };
    controls.setNotch(0);
    chase.reset(state.car, view.portrait(), heightAt);
    update(0);
    view.render();
    return { ...state.car };
  },
};

boot();
