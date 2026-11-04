// MrDriver: the page's boot. The map select screen, then a town: its world (src/sim) stepped at 60 Hz from the
// controls, its meshes (src/view) drawn each frame. Query flags: ?town=<id> skips the menu, ?mute=1 keeps the sound
// off, ?lite=1 or ?q=low|medium|high sets the quality, ?fps=1 shows the frame log, ?drive=1 stops the clock so a test
// steps the game with window.dev.step(n, input) (lesson 41: never drive a test page with held keys).
import { createScene } from './view/scene.js';
import { buildTownGroup, disposeGroup, updateTiles, setTownNight } from './view/town/index.js';
import { getLook, LOOKS } from './view/look.js';
import { QUALITY, createAutoQuality, lower } from './view/quality.js';
import { createPlayerCar } from './view/playerCar.js';
import { CAR_BY_ID, physicsOf, defaultLook } from './data/cars.js';
import { createChase } from './view/chase.js';
import { createControls } from './ui/controls.js';
import { createHud } from './ui/hud.js';
import { createMenu } from './ui/menu.js';
import { createLogPanel } from './ui/logPanel.js';
import { loadIndex, loadTown } from './towns.js';
import { loadSettings, saveSettings } from './game/settings.js';
import { buildWorld } from './sim/world.js';
import { newCar, stepCar, CAR } from './sim/car.js';

const q = new URLSearchParams(location.search);
const flags = { mute: q.has('mute'), drive: q.has('drive'), lite: q.has('lite'), fps: q.has('fps'), town: q.get('town'), q: q.get('q'), hour: q.get('hour'), look: q.get('look') };
const DT = 1 / 60;

const errors = [];
window.addEventListener('error', (e) => errors.push(`${new Date().toISOString().slice(11, 19)} ${e.message}`));
window.addEventListener('unhandledrejection', (e) => errors.push(`${new Date().toISOString().slice(11, 19)} ${e.reason}`));

const settings = loadSettings();
// The level: a flag wins, then the setting, then what auto mode found last time, then high.
const forced = flags.lite ? 'low' : QUALITY[flags.q] ? flags.q : settings.quality !== 'auto' ? settings.quality : null;
let level = forced || settings.detected || 'high';
const auto = createAutoQuality();

const gameEl = document.getElementById('game');
// The look: the default, or a studio's look.json from public/looks/ (`?look=<name>`), loaded before the scene.
let look = getLook('varm');
const view = createScene(document.getElementById('view'), { quality: QUALITY[level], look });
const controls = createControls(gameEl);
const hud = createHud(document.getElementById('hud'), { onMenu: openMenu });
const menu = createMenu(document.getElementById('menu'), { onPick: startTown, onLog: () => logPanel.show() });
const logPanel = createLogPanel(document.body, { report });
const chase = createChase(view.camera);
const carMesh = createPlayerCar(view.envMap);
view.scene.add(carMesh.group);
// The car being driven: its catalog entry, its look, and the simulation's numbers for it with its upgrades.
const driving = { entry: CAR_BY_ID.up, look: defaultLook(CAR_BY_ID.up), perf: {}, P: null };
function setDriving(entry, look = defaultLook(entry), perf = {}) {
  driving.entry = entry;
  driving.look = look;
  driving.perf = perf;
  driving.P = physicsOf(entry, perf, CAR);
  carMesh.setCar(entry, look);
}
setDriving(CAR_BY_ID.up);
hud.showFps(flags.fps);
controls.onNotch((n) => hud.showNotch(n));

const state = { index: null, town: null, world: null, car: null, group: null, kit: null, tiles: [], running: false, acc: 0, last: 0, shown: 0, hour: flags.hour !== null && !Number.isNaN(Number(flags.hour)) ? Number(flags.hour) : LOOKS.varm.startHour, time: 0 };
const frameLog = { times: new Float32Array(240), at: 0, n: 0 };
// The ground under the car, or the deck of the bridge it drove onto (never a bridge it passes under).
const heightAt = (x, z) => (state.world ? state.world.heightAt(x, z, state.car ? state.car.deck : null) : 0);

async function boot() {
  if (flags.look && /^[a-z0-9-]+$/.test(flags.look)) {
    try {
      const res = await fetch(new URL(`looks/${flags.look}.json`, document.baseURI));
      if (res.ok) look = getLook('varm', await res.json());
    } catch (err) {
      errors.push(`looken ${flags.look}: ${err.message}`);
    }
  }
  try {
    state.index = await loadIndex();
    menu.setTowns(state.index.towns);
    if (flags.town) await startTown(flags.town);
  } catch (err) {
    menu.say(`Kunde inte ladda städerna: ${err.message}`);
    errors.push(String(err));
  }
  if (!flags.drive) requestAnimationFrame(frame);
}

/** Builds (or rebuilds, after a quality change) the town's meshes. */
function buildMeshes() {
  if (state.group) {
    view.scene.remove(state.group);
    disposeGroup(state.group);
  }
  const t0 = performance.now();
  const built = buildTownGroup(state.town, { quality: QUALITY[level], heightAt: state.world.groundAt, look });
  state.group = built.group;
  state.kit = built.kit;
  state.tiles = built.tiles;
  view.scene.add(state.group);
  state.buildMs = Math.round(performance.now() - t0);
}

async function startTown(id) {
  const entry = state.index && state.index.towns.find((t) => t.id === id);
  menu.say(`Laddar ${entry ? entry.name : id}…`);
  let town;
  try {
    town = await loadTown(id);
  } catch (err) {
    menu.say(`Kunde inte ladda ${id}: ${err.message}`);
    errors.push(String(err));
    return;
  }
  state.town = town;
  state.world = buildWorld(town);
  buildMeshes();
  state.car = newCar(town.spawn);
  chase.reset(state.car, view.portrait(), heightAt);
  view.followLight(state.car.x, state.car.z);
  carMesh.update(state.car, 0, heightAt);
  state.shown = updateTiles(state.tiles, state.car.x, state.car.z, view.drawDistance());
  hud.setTown(town.name);
  menu.say('');
  menu.hide();
  hud.show();
  controls.clear();
  controls.setVisible(true);
  hud.showNotch(0);
  hud.hint('Tryck GAS för att öka farten, BROMS för att sakta ner, håll BROMS för att stanna. Styr med vänster och höger sida.');
  state.running = true;
  state.acc = 0;
  auto.reset();
  view.render();
}

function openMenu() {
  state.running = false;
  controls.clear();
  menu.say('');
  menu.show();
}

/** Steps the quality down one level (auto mode), keeps it for next time, and rebuilds the props' density. */
function stepDown() {
  const next = lower(level);
  if (next === level) return;
  level = next;
  view.setQuality(QUALITY[level]);
  settings.detected = level;
  saveSettings(settings);
  if (state.town) buildMeshes();
  errors.push(`kvalitet sänkt till ${QUALITY[level].name}`);
}

function step(input) {
  state.car = stepCar(state.car, input, DT, state.world, driving.P);
}

/** The time of day: one game hour every two real minutes; the sky, the light, the windows and lamps, the headlights. */
function updateDay(dt) {
  state.hour = (state.hour + dt / 120) % 24;
  state.time += dt;
  const light = view.setDay(state.hour, dt);
  setTownNight(state.kit, light.night, state.time);
  carMesh.setNight(light.night);
}

function update(dt) {
  updateDay(dt);
  carMesh.update(state.car, dt, heightAt);
  chase.update(state.car, dt, view.portrait(), heightAt);
  view.followLight(state.car.x, state.car.z);
  state.shown = updateTiles(state.tiles, view.camera.position.x, view.camera.position.z, view.drawDistance());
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
  if (!forced && auto.frame(dt * 1000) === 'down') stepDown();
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

/** The text of the log panel: what Robin can copy and send. */
function report() {
  const f = frames();
  const info = view.renderer.info.render;
  const s = state.group ? state.group.userData.stats : null;
  const lines = [
    `MrDriver ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
    `Skärm: ${innerWidth} × ${innerHeight}, pixeltäthet ${devicePixelRatio}`,
    `Kvalitet: ${QUALITY[level].name}${forced ? ' (vald)' : ' (automatisk)'}`,
    f ? `Bilder/s: ${f.fps} (medel ${f.avgMs} ms, sämsta ${f.worstMs} ms)` : 'Bilder/s: ingen körning än',
    `Ritat: ${info.calls} anrop, ${info.triangles} trianglar`,
    s ? `Stad: ${state.town.name}, ${s.tiles} rutor (${state.shown} synliga), ${s.meshes} delar, ${s.triangles} trianglar, byggd på ${state.buildMs} ms` : 'Stad: ingen laddad',
    `Fel: ${errors.length ? '' : 'inga'}`,
    ...errors.slice(-20).map((e) => `  ${e}`),
  ];
  return lines.join('\n');
}

// The page's handle for the browser pane and for a curious player: step the game, read the car, load a town.
window.dev = {
  flags,
  errors,
  CAR,
  car: () => state.car,
  town: () => state.town,
  world: () => state.world,
  stats: () => (state.group ? { ...state.group.userData.stats, shown: state.shown, buildMs: state.buildMs, level, ...state.world.counts } : null),
  frames,
  report,
  quality: (l) => {
    if (l && QUALITY[l]) {
      level = l;
      view.setQuality(QUALITY[l]);
      if (state.town) buildMeshes();
    }
    return level;
  },
  load: startTown,
  /** Drives another car of the line-up (an id), with a look. */
  drive: (id, look) => setDriving(CAR_BY_ID[id], { ...defaultLook(CAR_BY_ID[id]), ...(look || {}) }),
  /** Reads or sets the hour of the day (0..24). */
  hour: (h) => {
    if (h !== undefined) {
      state.hour = h;
      updateDay(0);
      view.render();
    }
    return state.hour;
  },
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

if (q.get('page') === 'cars') import('./pages/carsPage.js').then((m) => m.startCarsPage(view));
else boot();
