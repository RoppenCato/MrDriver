// MrDriver: the page's boot. The map select screen, then a town: its world (src/sim) stepped at 60 Hz from the
// controls, its meshes (src/view) drawn each frame. Query flags: ?town=<id> skips the menu, ?mute=1 keeps the sound
// off, ?lite=1 or ?q=low|medium|high sets the quality, ?fps=1 shows the frame log, ?drive=1 stops the clock so a test
// steps the game with window.dev.step(n, input) (lesson 41: never drive a test page with held keys).
import { createScene } from './view/scene.js';
import { buildTownGroup, disposeGroup, updateTiles, setTownNight, hideParked } from './view/town/index.js';
import { getLook, LOOKS } from './view/look.js';
import { QUALITY, createAutoQuality, lower } from './view/quality.js';
import { createPlayerCar } from './view/playerCar.js';
import { CAR_BY_ID, physicsOf, defaultLook } from './data/cars.js';
import { createChase } from './view/chase.js';
import { createControls } from './ui/controls.js';
import { createHud } from './ui/hud.js';
import { createMenu } from './ui/menu.js';
import { createLogPanel } from './ui/logPanel.js';
import { loadIndex, loadTown, loadMapFrom } from './towns.js';
import { startMap } from './sim/mapfile.js';
import { loadSettings, saveSettings } from './game/settings.js';
import { createSession } from './game/session.js';
import { createStatus } from './ui/status.js';
import { buildWorld } from './sim/world.js';
import { bodyOf, newCar, stepCar, CAR } from './sim/car.js';
import { buildRoadGraph, liftSpot, route, routeProgress, routeTurns, snapToRoad } from './sim/roads.js';
import { createGps } from './view/gps.js';
import { createNav } from './ui/nav.js';
import { bakeTownMap, createMinimap, createMapScreen } from './ui/map.js';
import { placesOf, placeAt } from './sim/places.js';
import { createRings } from './view/rings.js';
import { createPlacePanel } from './ui/placePanel.js';
import { rowsFor, JOB_OF_DOOR } from './game/services.js';
import { homesOf, raceCourses } from './sim/jobs.js';
import { createJobs } from './game/jobs.js';
import { createJobUi } from './ui/jobs.js';
import { createGhost } from './view/ghost.js';
import { createShop } from './ui/shop.js';
import { createPauseMenu, createSettings } from './ui/menus.js';
import { createHowTo } from './ui/howto.js';
import { housesFor, ownedPlace } from './sim/houses.js';
import { createTraffic } from './sim/traffic.js';
import { createPeople } from './sim/people.js';
import { createStreetLife, PAINT_HEX } from './view/traffic.js';
import { createStreet } from './game/street.js';
import { blendPose } from './sim/blend.js';
import { createFigures } from './view/figures.js';
import { createStore, nearestGoal } from './ui/store.js';
import { createCashView } from './view/cash.js';
import { HAPPEN } from './sim/happenings.js';
import { HERO_LOOK } from './data/looks.js';
import { ALIENS, FIGHT, INVASION } from './data/aliens.js';
import { hash } from './sim/rand.js';
import { createSound } from './audio/sound.js';
import { createFx } from './view/fx.js';
import { drive as driveRoute, newDriver } from './sim/autopilot.js';
import { CAR_CLASSES } from './data/cars.js';
import { createHouseList } from './ui/houses.js';

const q = new URLSearchParams(location.search);
const flags = { mute: q.has('mute'), drive: q.has('drive'), lite: q.has('lite'), fps: q.has('fps'), town: q.get('town'), q: q.get('q'), hour: q.get('hour'), look: q.get('look'), map: q.get('map'), fig: q.get('fig') };
const DT = 1 / 60;

const errors = [];
window.addEventListener('error', (e) => errors.push(`${new Date().toISOString().slice(11, 19)} ${e.message}`));
window.addEventListener('unhandledrejection', (e) => errors.push(`${new Date().toISOString().slice(11, 19)} ${e.reason}`));

const settings = loadSettings();
// The level: a flag wins, then the setting, then what auto mode found last time, then high.
const forced = flags.lite ? 'low' : QUALITY[flags.q] ? flags.q : settings.quality !== 'auto' ? settings.quality : null;
let level = forced || settings.detected || 'high';
const auto = createAutoQuality();
// The sound (step 14): made in the browser until the Sound Director's files land; silent with ?mute=1.
const sound = createSound({ volume: settings.volume, muted: flags.mute });
window.addEventListener(
  'pointerdown',
  () => {
    const first = !sound.ready;
    sound.unlock();
    if (first && !document.getElementById('menu').hidden) sound.music(true);
  },
  { capture: true },
);
document.addEventListener('click', (e) => e.target.closest && e.target.closest('button') && sound.ui('tap'), true);

const gameEl = document.getElementById('game');
// The look: the default, or a studio's look.json from public/looks/ (`?look=<name>`), loaded before the scene.
let look = getLook('varm');
const view = createScene(document.getElementById('view'), { quality: QUALITY[level], look });
const controls = createControls(gameEl);
const hud = createHud(document.getElementById('hud'), { onMenu: openPause });
const menu = createMenu(document.getElementById('menu'), {
  onPick: pickTown,
  onLog: () => logPanel.show(),
  onContinue: continueGame,
  onCars: () => openShop('cars'),
  onSettings: () => settingsUi.show(),
});
const logPanel = createLogPanel(document.body, { report });
const chase = createChase(view.camera);
const carMesh = createPlayerCar(view.envMap);
view.scene.add(carMesh.group);
// The game being played (step 5): the rules' state on the phone, and what shows it.
const session = createSession({ fresh: q.has('fresh') });
const status = createStatus(document.getElementById('hud'));
// The GPS (step 5): the line on the road, the turn on screen, the minimap, the map.
const gps = createGps(view.scene);
const navUi = createNav(document.getElementById('hud'));
const minimap = createMinimap(document.getElementById('hud'), { onTap: openMap });
const mapScreen = createMapScreen(document.body, {
  onPick: (t) => {
    resumeFromMap();
    navigateTo(t);
  },
  onClose: resumeFromMap,
  nearestRoad: (x, z, r) => {
    const s = state.graph && snapToRoad(state.graph, x, z, r);
    return s ? { x: s.x, z: s.z, name: state.graph.edges[s.e].road.n || null } : null;
  },
});
// The places (step 7): the rings at their entrances, the panel that opens when the car stops in one. `doors` are the
// bigger screens and jobs a place can open (each step adds its own); `doorHandlers` open them.
const rings = createRings(view.scene);
const doors = new Set();
const doorHandlers = {};
const placePanel = createPlacePanel(document.body, { onAction: placeAction, onClose: closePlace });
// Stuck (wedged between a wall and a fence, or lost in a park): a button lifts the car back onto the nearest road.
const rescueBtn = document.createElement('button');
rescueBtn.id = 'rescue';
rescueBtn.type = 'button';
rescueBtn.dataset.ui = '';
rescueBtn.hidden = true;
rescueBtn.textContent = '🛟 Till vägen';
rescueBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
rescueBtn.addEventListener('click', () => rescue());
document.getElementById('hud').appendChild(rescueBtn);

// The horn (step 14): a tap honks, and the people near jump.
const hornBtn = document.createElement('button');
hornBtn.id = 'hornBtn';
hornBtn.type = 'button';
hornBtn.dataset.ui = '';
hornBtn.setAttribute('aria-label', 'Tuta');
hornBtn.textContent = '📯';
hornBtn.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  sound.unlock();
  sound.horn();
  if (state.people && state.car) state.people.honk(state.car.x, state.car.z);
});
document.getElementById('hud').appendChild(hornBtn);

// The jobs (step 8): the button and the board, the job that runs, the ghost of a race.
const ghost = createGhost(view.scene);
const jobUi = createJobUi(document.getElementById('hud'), {
  onOpenBoard: openBoard,
  onTake: (j) => {
    resume();
    jobs.begin(j);
  },
  onRace: (r) => {
    resume();
    jobs.startRace(r);
  },
  onCancel: () => (driving.test ? endTestDrive() : jobs.cancel()),
  onCloseBoard: resume,
  onDoneClose: resume,
  onMore: openBoard,
});
const jobs = createJobs({
  session,
  status,
  ui: jobUi,
  ghost,
  town: () => ({ graph: state.graph, places: state.places, homes: state.homes }),
  car: () => state.car,
  carY: () => heightAt(state.car.x, state.car.z),
  time: () => state.time,
  navigate: (t, o) => navigateTo(t, o),
  showRoute,
  clearNav,
  pause: (on) => {
    state.running = !on;
    controls.clear();
  },
  borrow: (id) => {
    setDriving(CAR_BY_ID[id], defaultLook(CAR_BY_ID[id]), {});
    carMesh.setWear(0, 1);
    driving.P = driving.base;
  },
  giveBack: () => {
    syncCar();
    effectivePhysics();
  },
  modelId: () => driving.entry.id,
  sound,
});
for (const key of Object.keys(JOB_OF_DOOR)) {
  doors.add(key);
  doorHandlers[key] = (p) => jobs.startHere(JOB_OF_DOOR[key], p);
}

// The shops (step 9): the dealer, the garage, your cars, over the showroom's turntable. The game waits meanwhile.
const shop = createShop({ view, session, onClose: shopClosed, onTestDrive: testDrive });
doors.add('shop');
doors.add('dealer');
doorHandlers.shop = () => openShop('garage');
doorHandlers.dealer = (p) => {
  state.dealerPlace = p;
  openShop('dealer');
};

// Life in the streets (step 13): the traffic and the people, drawn instanced.
const streetLife = createStreetLife(view.scene);
// The juice (step 15): tyre marks, smoke, sparks.
const fx = createFx(view.scene);

// The houses (step 11): the estate agent's list.
const houseList = createHouseList({
  onRoute: (h) => {
    resume();
    navigateTo({ x: h.sx, z: h.sz, name: h.name });
  },
  onBuy: (h) => {
    buyHouse(h);
    resume();
  },
  onClose: resume,
});
doors.add('houses');
doorHandlers.houses = () => openHouses();

// The menus (step 10): the pause menu behind ☰, the settings.
const pauseMenu = createPauseMenu({
  resume,
  rescue: () => {
    rescue();
    resume();
  },
  map: openMap,
  store: openStore,
  jobs: openBoard,
  cars: () => openShop('cars'),
  settings: () => settingsUi.show(),
  start: openMenu,
});
const settingsUi = createSettings({
  get: () => settings,
  set: applySetting,
  session,
  onLog: () => logPanel.show(),
  onClose: () => {
    if (state.car && document.getElementById('menu').hidden) resume();
  },
  onTilt: () => controls.requestTilt(),
});
controls.setTilt(settings.steering === 'tilt');
controls.setStickSide(settings.stickSide);
controls.setMode(settings.controls);
controls.onStickRow(() => sound.ui('tick'));

// "Så spelar du" (step 17): once at the first start, and from the start screen.
const howto = createHowTo({
  controls: () => settings.controls,
  onClose: () => {
    if (!settings.howtoSeen) {
      settings.howtoSeen = true;
      saveSettings(settings);
    }
    if (state.car && document.getElementById('menu').hidden) resume();
  },
});
document.getElementById('howtoBtn').addEventListener('click', () => howto.show());
session.on((events, s) => {
  status.events(events);
  for (const e of events) {
    if (e.t === 'earned' && e.amount > 0) sound.ui('cash');
    else if (e.t === 'paid' && e.amount > 0) sound.ui('buy');
    else if (e.t === 'levelUp') {
      setTimeout(() => sound.ui('level'), 350);
      status.celebrate(`Nivå ${e.level}!`, 'Nya bilar och bättre jobb väntar');
    }
    else if (e.t === 'refused') sound.ui('error');
  }
  if (events.some((e) => ['boughtCar', 'selected', 'partFitted', 'upgraded', 'loaded', 'sold', 'washed', 'repaired'].includes(e.t))) syncCar();
  // A save read in (a backup code, a fresh start): the houses it owns.
  if (events.some((e) => e.t === 'loaded') && state.town) refreshPlaces();
  status.show(s, session.car);
});

// The car being driven: its catalog entry, its look, and the simulation's numbers for it with its upgrades.
const driving = { entry: CAR_BY_ID.up, look: defaultLook(CAR_BY_ID.up), perf: {}, P: null, base: null, key: '' };
function setDriving(entry, look = defaultLook(entry), perf = {}) {
  driving.entry = entry;
  driving.look = look;
  driving.perf = perf;
  driving.base = physicsOf(entry, perf, CAR);
  driving.P = driving.base;
  driving.key = JSON.stringify([entry.id, look, perf]);
  carMesh.setCar(entry, look);
  sound.setEngine(CAR_CLASSES[entry.cls].engine);
}
// "På gatan": the car being driven is the player's own (the rules' active car) or one he took ('stolen').
let rideKind = 'own';
/** The street's word on what he drives now: his own car as the rules have it, or a car that is not his. */
function setRide(ride) {
  rideKind = ride.kind;
  if (ride.kind === 'own') {
    driving.key = '';
    syncCar();
  } else {
    const entry = CAR_BY_ID[ride.model];
    setDriving(entry, { ...defaultLook(entry), paint: ride.paint, plate: 'ABC 123' }, {});
    carMesh.setWear(0.15, ride.condition);
  }
  effectivePhysics();
}
/** The car the rules say is active, on the road (rebuilt only when it or its look or parts changed). */
function syncCar() {
  // A car that is not his keeps its own looks whatever the garage does meanwhile.
  if (rideKind !== 'own') return;
  const c = session.car;
  const entry = CAR_BY_ID[c.model];
  if (JSON.stringify([entry.id, c.look, c.perf]) !== driving.key) setDriving(entry, c.look, c.perf);
  carMesh.setWear(c.dirt, c.condition);
}
/** The simulation's numbers with the car's state: a battered car is slower, an empty tank crawls, a snack boosts. */
function effectivePhysics() {
  // A customer's car (a car delivery, a test drive) drives as it left the dealer: none of the player's wear or snacks.
  if (borrowed()) {
    driving.P = driving.base;
    // A car he took drives as its knocks have left it.
    if (rideKind === 'stolen' && street.ride.condition < 0.5) driving.P = { ...driving.base, maxSpeed: driving.base.maxSpeed * (0.6 + 0.8 * street.ride.condition) };
    return;
  }
  const c = session.car;
  const P = { ...driving.base };
  if (settings.fuelWear) {
    if (c.condition < 0.5) P.maxSpeed *= 0.6 + 0.8 * c.condition;
    if (c.fuel <= 0) {
      P.maxSpeed = Math.min(P.maxSpeed, 20 / 3.6);
      P.accel *= 0.4;
    }
  }
  if (session.state.boostUntil > Date.now()) {
    P.accel *= 1.2;
    P.maxSpeed *= 1.05;
  }
  driving.P = P;
}
syncCar();
effectivePhysics();
hud.showFps(flags.fps);
controls.onNotch((n) => hud.showNotch(n));

const state = { index: null, town: null, world: null, car: null, group: null, kit: null, tiles: [], running: false, acc: 0, last: 0, shown: 0, hour: flags.hour !== null && !Number.isNaN(Number(flags.hour)) ? Number(flags.hour) : LOOKS.varm.startHour, time: 0, metres: 0, tick: 0, lastCrash: 0, graph: null, frameNo: 0, places: [], inPlace: null, placeHold: 0, leftPlace: null, homes: [], races: [] };
// Where the GPS is taking the car: the target { x, z, name }, its route, the turns on it, the car's progress.
const nav = { target: null, route: null, turns: [], along: 0, left: 0, hint: 0, offFor: 0, routedAt: -10, arrivedAt: null, onArrive: null };
const frameLog = { times: new Float32Array(240), at: 0, n: 0 };
// The ground under the car, or the deck of the bridge it drove onto (never a bridge it passes under).
const heightAt = (x, z) => (state.world ? state.world.heightAt(x, z, state.car ? state.car.deck : null) : 0);
// The open roof over a point (a canopy), for the camera to keep under.
const ceilingAt = (x, z) => (state.world ? state.world.ceilingAt(x, z) : null);
// The top of a building at a point, for the camera to keep out of it.
const solidAt = (x, z) => (state.world ? state.world.solidAt(x, z) : null);

// "På gatan" (Robin, 2026-11-20): the player on foot, the cars he takes, the police (game/street.js).
// Everybody on foot: the hero, the people, the aliens (view/figures.js).
// Its look is a setting (`?fig=toy|comic|facet` for a picture); the dark line is left out at the lowest quality.
const figures = createFigures(view.scene, { style: flags.fig || settings.figures, outline: level !== 'low' });
const footHeight = (x, z) => (state.world ? state.world.heightAt(x, z, street.foot ? street.foot.deck : null) : 0);
const actBtn = document.createElement('button');
actBtn.id = 'actBtn';
actBtn.type = 'button';
actBtn.dataset.ui = '';
actBtn.hidden = true;
actBtn.innerHTML = '<span class="i"></span><b></b>';
actBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
actBtn.addEventListener('click', () => {
  if (state.running) street.action();
});
document.getElementById('hud').appendChild(actBtn);
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Space' || e.code === 'KeyJ') && state.running && !e.repeat && street.onFoot) street.attack();
  if (e.code === 'KeyB' && state.running && !e.repeat) openStore();
  if ((e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Enter') && state.running && !e.repeat) street.action();
});
const wantedEl = document.createElement('div');
wantedEl.id = 'wanted';
wantedEl.hidden = true;
wantedEl.innerHTML = '<span class="stars"></span><i><em></em></i>';
document.getElementById('hud').appendChild(wantedEl);
const street = createStreet({
  state,
  session,
  rng: Math.random,
  entry: () => driving.entry,
  paint: () => driving.look.paint,
  setRide,
  mode: setFootMode,
  locked: () => !!driving.test || jobs.borrowed || jobs.holdCar,
  hideParked: (x, z) => (state.group ? hideParked(state.group, x, z) : null),
  paintOf: (i) => PAINT_HEX[i % PAINT_HEX.length],
  say: (text, kind, ms) => status.toast(text, kind, ms),
  sound: (name) => {
    if (name === 'door') sound.ui('door');
    else if (name === 'steal') sound.ui('tick');
    else if (name === 'alarm') sound.alarm();
    else if (name === 'busted') sound.ui('error');
    else if (name === 'escaped') sound.ui('jobDone');
    else sound.ui(name); // the fight's own: whoosh, punch, hurt, reveal, growl, swipe, thud, down, wave, sorry
  },
  // What the fight looks and feels like: a shake, a buzz, a red edge, green sparks.
  fx: (kind, e) => {
    const buzz = (ms) => navigator.vibrate && navigator.vibrate(ms);
    if (kind === 'hurt') {
      chase.shake(0.14);
      buzz(40);
      hurtEl.style.opacity = '1';
    } else if (kind === 'hit' || kind === 'down') {
      chase.shake(kind === 'down' ? 0.08 : 0.04);
      buzz(kind === 'down' ? 30 : 12);
      const p = e.p;
      if (p) fx.sparks(p.x, state.world.groundAt(p.x, p.z) + 1.2, p.z, 0, 0, kind === 'down' ? 0.9 : 0.4);
    } else if (kind === 'rammed') {
      chase.shake(0.2);
      buzz(30);
    } else if (kind === 'carStruck') {
      chase.shake(0.16);
      buzz(30);
      if (!borrowed()) session.act({ t: 'hit', strength: 0.35, fuelWear: settings.fuelWear });
    }
  },
  restart: toStart,
});

// The hit button ("Slå"), on foot: big, low on the right; the car button moves above it.
const hitBtn = document.createElement('button');
hitBtn.id = 'hitBtn';
hitBtn.type = 'button';
hitBtn.dataset.ui = '';
hitBtn.hidden = true;
hitBtn.innerHTML = '<span class="i">👊</span><b>Slå</b>';
hitBtn.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  e.preventDefault();
  if (state.running) street.attack();
});
document.getElementById('hud').appendChild(hitBtn);
// His health, and the finder ("Pejlen") with the wave's count.
const vitals = document.createElement('div');
vitals.id = 'vitals';
vitals.innerHTML = '<div id="health"><span>❤</span><i><em></em></i></div><div id="scan"><span>👽</span><span class="bars"><b></b><b></b><b></b><b></b></span><span class="n"></span></div><div id="goal"><span>🎯</span><span class="t"></span></div><div id="event" hidden><span class="i"></span><span class="t"></span></div>';
document.getElementById('hud').appendChild(vitals);
const healthEl = vitals.querySelector('#health');
const scanEl = vitals.querySelector('#scan');
const goalEl = vitals.querySelector('#goal .t');
let goalShown = '';
// What is on in the street (a wanted alien, somebody in trouble, a parcel): one line, and a dot on the minimap.
const eventEl = vitals.querySelector('#event');
let eventShown = '';

// "Butik": the shop that is always there, and the tasks that pay (Robin, 2026-11-20). Opened from the money top
// right, from ☰ and with B, on foot or in any car.
const store = createStore({ onPick: (kind) => (kind === 'jobs' ? openBoard() : openShop(kind)), onClose: () => resume() });
// The hidden bundles of notes, seen from near.
const cashView = createCashView(view.scene);
function openStore() {
  if (!state.car || !state.town) return;
  state.running = false;
  controls.clear();
  const own = CAR_BY_ID[session.car.model];
  store.show(session.state, own ? own.name : '', street.onFoot || rideKind !== 'own' ? 'En bil du köper eller byter till ställs bredvid dig.' : '');
}
const walletEl = document.querySelector('#wallet .money');
walletEl.dataset.ui = '';
walletEl.addEventListener('pointerdown', (e) => e.stopPropagation());
walletEl.addEventListener('click', () => {
  if (state.running) openStore();
});

// The screen's layout (Robin, 2026-11-20: "make sure that nothing on the screen overlaps with others, ive seen some
// of that happening"). Things that come and go were each placed by their own distance from the top, and met: the
// level's bar over the health, "+250 kr" over the money, a job's card over the finder, a message over the minimap.
// Now there are two flows, and what is in a flow cannot lie over its neighbour: the right column under the money
// (the level, the stars, the health, the finder, the task, the gauges, the "+250 kr"), and the middle stack under
// the minimap's row (the turn sign, the metres left, a job's card, messages, the hint, a race's countdown).
{
  const column = document.querySelector('#wallet .wallet');
  const pops = document.createElement('div');
  pops.className = 'pops';
  column.append(wantedEl, vitals, document.querySelector('#wallet .gauges'), pops);
  const stack = document.createElement('div');
  stack.id = 'stack';
  document.getElementById('hud').appendChild(stack);
  for (const sel of ['#nav', '#navLeft', '#jobCard', '#wallet .toasts', '#hint', '#countdown']) {
    const part = document.querySelector(sel);
    if (part) stack.appendChild(part);
  }
}
const hurtEl = document.createElement('div');
hurtEl.id = 'hurt';
document.body.appendChild(hurtEl);
let scanTick = 0;
let scanShown = '';

/** On foot or in a car: the controls, the figure, the buttons that belong to one or the other. */
function setFootMode(foot) {
  controls.setFoot(foot);
  rescueBtn.hidden = true;
  // A ring he gets in or out in does not open by that: only when he comes back to it.
  if (state.places && state.places.length) {
    const who = street.me();
    state.leftPlace = placeAt(state.places, who.x, who.z, 6) || state.leftPlace;
    state.placeHold = 0;
  }
  hitBtn.hidden = !foot;
}

/** Back at the start (the police caught him): his own car at his home or the town's start, and he beside it. */
function toStart() {
  const home = session.state.houses.find((h) => h.id === session.state.home && h.town === state.town.id);
  jobs.cancel(true);
  clearNav();
  rideKind = 'own';
  state.car = newCar(home ? { x: home.x, z: home.z, heading: home.heading } : state.town.spawn);
  street.start();
  state.worldT = street.carWorld;
  state.leftPlace = placeAt(state.places, state.car.x, state.car.z, 6);
  chase.reset(street.me(), view.portrait(), footHeight, ceilingAt, solidAt, true);
}

/** The action button and the wanted stars, each frame. */
let actShown = '';
function updateStreetHud() {
  // His health: shown on foot, and in a car while it is not full.
  const h = street.health;
  healthEl.hidden = !street.onFoot && h.hp >= h.max;
  healthEl.classList.toggle('low', h.hp < h.max * 0.35);
  healthEl.lastElementChild.firstElementChild.style.width = `${Math.round((h.hp / h.max) * 100)}%`;
  if (hurtEl.style.opacity !== '0') hurtEl.style.opacity = String(Math.max(0, h.hurt));
  // The finder: more bars the nearer a hidden one is; red and blinking when one is watching him.
  const sc = street.scan();
  const bars = sc.d < 9 ? 4 : sc.d < 18 ? 3 : sc.d < 30 ? 2 : sc.d < sc.reach ? 1 : 0;
  const text = sc.calm ? `Våg ${sc.wave - 1} slagen` : `Våg ${sc.wave} · ${sc.down}/${sc.size}`;
  const shown = `${bars}${sc.watching ? 'w' : ''}${text}`;
  if (shown !== scanShown) {
    scanShown = shown;
    const list = scanEl.querySelectorAll('.bars b');
    for (let i = 0; i < 4; i++) list[i].classList.toggle('on', i < bars);
    scanEl.classList.toggle('watch', sc.watching);
    scanEl.lastElementChild.textContent = text;
  }
  // The task nearest done, one line: what to do, how far it has come, what it pays.
  const g = nearestGoal(session.state.goals);
  const goalText = g ? `${g.text} ${g.done}/${g.n} · ${g.reward.toLocaleString('sv-SE')} kr` : '';
  if (goalText !== goalShown) {
    goalShown = goalText;
    goalEl.textContent = goalText;
  }
  const ev = street.event();
  const eventText = ev ? `${ev.icon}|${ev.text}` : '';
  if (eventText !== eventShown) {
    eventShown = eventText;
    eventEl.hidden = !ev;
    if (ev) {
      eventEl.firstElementChild.textContent = ev.icon;
      eventEl.lastElementChild.textContent = ev.text;
      eventEl.style.color = ev.color;
    }
  }
  // It ticks faster the nearer one is (on foot, from two bars).
  scanTick -= 1 / 60;
  if (street.onFoot && bars >= 2 && scanTick <= 0) {
    scanTick = [0, 0, 1.3, 0.7, 0.32][bars];
    sound.ui('scan');
  }
  const b = street.button();
  actBtn.hidden = !b;
  if (b) {
    const key = `${b.icon}|${b.label}`;
    if (key !== actShown) {
      actBtn.firstElementChild.textContent = b.icon;
      actBtn.lastElementChild.textContent = b.label;
      actShown = key;
    }
    actBtn.style.setProperty('--p', String(Math.round(b.progress * 100)));
  }
  const stars = street.wanted.stars;
  wantedEl.hidden = !stars;
  if (stars) {
    const text = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    if (wantedEl.firstElementChild.textContent !== text) wantedEl.firstElementChild.textContent = text;
    wantedEl.classList.toggle('fading', street.fading > 0);
    wantedEl.classList.toggle('bust', street.bust > 0.15);
    wantedEl.lastElementChild.firstElementChild.style.width = `${Math.round((street.bust > 0.15 ? street.bust : street.fading) * 100)}%`;
  }
}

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
    // A map from anywhere, by its link (?map=https://…/my-town.json): read, checked, and listed for this visit.
    if (flags.map) {
      try {
        const extra = await loadMapFrom(flags.map);
        state.index.towns = [...state.index.towns.filter((t) => t.id !== extra.id), { id: extra.id, name: extra.name, radius: extra.radius, stats: extra.stats, kind: extra.kind, linked: true }];
        flags.town = flags.town || extra.id;
      } catch (err) {
        errors.push(`kartan ${flags.map}: ${err.message}`);
      }
    }
    // The save names a map; a new game (or a map that is gone) starts in the one the index marks as the start.
    if (!state.index.towns.some((t) => t.id === session.state.town)) session.act({ t: 'travel', town: startMap(state.index), free: true });
    menu.setTowns(state.index.towns);
    menu.setContinue(`Kör i ${townName(session.state.town)}`);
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

async function startTown(id, { at = null } = {}) {
  sound.music(false);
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
  // The start screen's choice of town is free; the save follows the town being driven.
  if (session.state.town !== id) session.act({ t: 'travel', town: id, free: true });
  if (driving.test) driving.test = null;
  state.graph = buildRoadGraph(town.roads);
  state.world = buildWorld(town);
  state.basePlaces = placesOf(town, state.graph, (x, z) => !state.world.collide(x, z, 2).hit);
  state.places = state.basePlaces;
  // A made-up place gets its sign and its name on the map like a real one (once per loaded town).
  if (!town.madeUpAdded) {
    town.madeUpAdded = true;
    for (const p of state.basePlaces) {
      if (!p.madeUp) continue;
      town.landmarks.push({ n: p.name, t: p.kind, x: p.x, z: p.z, b: p.b });
      if (p.b >= 0) Object.assign(town.buildings[p.b], { n: p.name, t: p.kind });
      if (town.places) town.places.push({ n: p.name, t: p.kind, x: p.x, z: p.z });
    }
  }
  buildMeshes();
  const free = (x, z) => !state.world.collide(x, z, 2).hit;
  state.homes = homesOf(town, state.graph, free);
  state.races = raceCourses(town, state.graph);
  state.townHouses = housesFor(town, state.homes);
  // The traffic and the people, as many as the quality allows; the player's car bumps into the cars too.
  state.traffic = createTraffic(state.graph, { seed: hash(`traffic:${id}`), count: QUALITY[level].traffic });
  state.people = createPeople(state.graph, town.spots || [], { seed: hash(`people:${id}`), count: QUALITY[level].people });
  streetLife.clear();
  figures.clear();
  cashView.clear();
  fx.clear();
  jobs.cancel(true);
  state.leftPlace = null;
  state.inPlace = null;
  clearNav();
  state.baked = bakeTownMap(town);
  refreshPlaces();
  // The player's home, if it stands in this town; else the town's own start.
  const home = session.state.houses.find((h) => h.id === session.state.home && h.town === id);
  const station = at === 'station' ? state.places.find((p) => p.kind === 'station') : null;
  state.car = newCar(station ? { x: station.sx, z: station.sz, heading: station.heading } : home ? { x: home.x, z: home.z, heading: home.heading } : town.spawn);
  // A ring the car starts in does not open until the car has left it.
  state.leftPlace = station || placeAt(state.places, state.car.x, state.car.z, 6);
  session.checkDay();
  // "På gatan": he starts on foot beside his own car.
  street.start();
  state.worldT = street.carWorld;
  status.show(session.state, session.car);
  chase.reset(street.me(), view.portrait(), footHeight, ceilingAt, solidAt, true);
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
  // The driving hint at the first three starts, then no more (a tidy screen).
  if ((settings.startHints || 0) < 3) {
    settings.startHints = (settings.startHints || 0) + 1;
    saveSettings(settings);
    hud.hint('Dra med tummen för att gå. Röd knapp slår. Några på gatan är inte människor: titta på pejlen uppe till höger.');
  }
  // The guided first fare for a new player, after the controls' hint.
  // (The driving game gave a new player a first taxi fare here; on foot he finds his own way: the jobs are on the
  // Jobb button once he sits in a car.)
  state.running = true;
  state.acc = 0;
  auto.reset();
  view.render();
  // A first start: how to play, before anything else (the game waits until it is closed).
  if (!settings.howtoSeen) {
    state.running = false;
    howto.show();
  }
}

function openMenu() {
  state.running = false;
  controls.clear();
  sound.music(true);
  menu.say('');
  menu.setContinue(state.town ? 'Fortsätt köra' : `Kör i ${townName(session.state.town)}`);
  menu.show();
}

const townName = (id) => (state.index && (state.index.towns.find((t) => t.id === id) || {}).name) || id;

/** The start screen's big button: drive on in the town the save is in (or the one already loaded). */
function continueGame() {
  if (state.town && state.town.id === session.state.town) {
    sound.music(false);
    menu.hide();
    hud.show();
    resume();
    return;
  }
  startTown(session.state.town);
}

/** A town picked on the start screen: free to change there (the train costs a ticket, on the road). */
function pickTown(id) {
  if (state.town && state.town.id === id) {
    continueGame();
    return;
  }
  startTown(id);
}

function openPause() {
  if (!state.car) return;
  state.running = false;
  controls.clear();
  pauseMenu.show();
}

let shopFromMenu = false;
let shopActive = null; // the car that was the active one when the shop opened
function openShop(kind) {
  state.running = false;
  controls.clear();
  shopActive = session.state.active;
  // From the start screen: it steps aside for the turntable and comes back after.
  shopFromMenu = !document.getElementById('menu').hidden;
  if (shopFromMenu) menu.hide();
  hud.hide();
  controls.setVisible(false);
  if (kind === 'dealer') shop.openDealer();
  else if (kind === 'garage') shop.openGarage();
  else shop.openCars();
}

function shopClosed() {
  // Back to where the shop was opened from: the start screen, or the road.
  if (shopFromMenu || !state.car) {
    shopFromMenu = false;
    menu.show();
    return;
  }
  syncCar();
  effectivePhysics();
  // Another car is his own now (bought, or chosen among his cars): it is brought to where he is, unless he sits in it.
  if (state.town && session.state.active !== shopActive) {
    const c = session.car;
    const entry = CAR_BY_ID[c.model];
    const who = street.me();
    const room = (x, z, h) =>
      Math.hypot(x - who.x, z - who.z) > 2.6 &&
      !state.world.collide(x + Math.sin(h) * 1.2, z - Math.cos(h) * 1.2, 1).hit &&
      !state.world.collide(x - Math.sin(h) * 1.2, z + Math.cos(h) * 1.2, 1).hit &&
      !(state.traffic?.cars || []).some((o) => Math.hypot(o.x - x, o.z - z) < 5);
    const spot = (x, z, h) => liftSpot(state.graph, x, z, h, room);
    if (street.deliver(spot, { model: entry.id, paint: c.look.paint, length: entry.shape.L })) status.toast(`Din ${entry.name} står här bredvid.`, 'level', 3500);
  }
  hud.show();
  controls.setVisible(true);
  resume();
}

/** A test drive (step 9): a minute in a car from the dealer, then back to the dealer with it on the turntable. */
function testDrive(model) {
  // A test drive starts from his own car's seat: on foot or in a car that is not his there is none.
  if (street.onFoot || rideKind !== 'own') {
    shopClosed();
    status.toast('Sätt dig i din egen bil för att provköra.', 'info', 3500);
    return;
  }
  driving.test = { model, until: state.time + 60 };
  setDriving(CAR_BY_ID[model], defaultLook(CAR_BY_ID[model]), {});
  carMesh.setWear(0, 1);
  driving.P = driving.base;
  status.toast(`Provkör ${CAR_BY_ID[model].name} en minut!`, 'level', 2600);
  hud.show();
  controls.setVisible(true);
  resume();
}

function endTestDrive() {
  const t = driving.test;
  if (!t) return;
  driving.test = null;
  jobUi.hideCard();
  syncCar();
  effectivePhysics();
  // Back at the dealer, the car still on the turntable.
  const p = state.dealerPlace;
  if (p) {
    state.car = { ...state.car, x: p.sx, z: p.sz, heading: p.heading, speed: 0, steer: 0, deck: null };
    state.leftPlace = p;
    chase.reset(state.car, view.portrait(), heightAt, ceilingAt, solidAt);
  }
  controls.setNotch(0);
  openShop('dealer');
  shop.openDealer(t.model);
}

/** A changed setting: kept on the phone, and put to work at once. */
function applySetting(patch) {
  Object.assign(settings, patch);
  saveSettings(settings);
  if ('steering' in patch) controls.setTilt(settings.steering === 'tilt');
  if ('controls' in patch) controls.setMode(settings.controls);
  if ('navMode' in patch) setNavMode(settings.navMode);
  if ('figures' in patch) figures.setStyle(settings.figures);
  if ('stickSide' in patch) controls.setStickSide(settings.stickSide);
  if ('quality' in patch) {
    const want = settings.quality === 'auto' ? settings.detected || 'high' : settings.quality;
    if (QUALITY[want] && want !== level) {
      level = want;
      view.setQuality(QUALITY[level]);
      if (state.town) buildMeshes();
      if (state.traffic) state.traffic.setCount(QUALITY[level].traffic);
      if (state.people) state.people.setCount(QUALITY[level].people);
      figures.setStyle(figures.style, level !== 'low');
    }
  }
  if ('fuelWear' in patch) effectivePhysics();
  if ('volume' in patch) sound.setVolumes(settings.volume);
}

/** A borrowed car (a car delivery, a test drive) gets none of the player's fuel use or wear. */
function borrowed() {
  return jobs.borrowed || !!driving.test || rideKind === 'stolen';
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
  if (state.traffic) state.traffic.setCount(QUALITY[level].traffic);
  if (state.people) state.people.setCount(QUALITY[level].people);
  figures.setStyle(figures.style, level !== 'low');
  errors.push(`kvalitet sänkt till ${QUALITY[level].name}`);
}

/** The height of a road's surface at (x, z): a bridge's deck for a bridge, else the ground. */
function roadHeight(x, z, road) {
  if (road && road.b && road.deck) return state.world.heightAt(x, z, road);
  return state.world.groundAt(x, z);
}

/** Sets the GPS to a target { x, z, name }: the route from the car, the line, the turns. False when no way there. */
function navigateTo(target, { quiet = false, onArrive = null } = {}) {
  const car = street.me();
  const r = route(state.graph, { x: car.x, z: car.z, heading: car.heading }, target);
  if (!r) {
    if (!quiet) status.toast('Hittar ingen väg dit.', 'warn');
    return false;
  }
  nav.target = target;
  nav.route = r;
  nav.turns = routeTurns(r);
  nav.along = 0;
  nav.left = r.length;
  nav.hint = 0;
  nav.offFor = 0;
  nav.routedAt = state.time;
  nav.arrivedAt = null;
  if (onArrive) nav.onArrive = onArrive;
  gps.set(r, roadHeight);
  return true;
}

function clearNav() {
  nav.target = null;
  nav.route = null;
  nav.turns = [];
  nav.onArrive = null;
  gps.clear();
  navUi.hide();
  navBtn.hidden = true;
}

// The navigation switch (Robin, 2026-11-10: "some navigation switch on the screen so that you can turn in
// off/on/simplify"): a small button at the minimap's corner while a route is on, and in the settings. Full: the
// line on the road and the turn sign; simple: the sign near a turn; off: neither (the target's light stays).
const NAV_MODES = { full: ['🧭', 'Navigering: hel'], simple: ['↱', 'Navigering: enkel, bara skylten vid sväng'], off: ['✕', 'Navigering: av'] };
const navBtn = document.getElementById('navBtn');
function setNavMode(m, say = false) {
  const mode = NAV_MODES[m] ? m : 'full';
  settings.navMode = mode;
  gps.setLine(mode === 'full');
  navUi.setMode(mode);
  navBtn.textContent = NAV_MODES[mode][0];
  navBtn.classList.toggle('off', mode === 'off');
  if (say) status.toast(NAV_MODES[mode][1], 'info', 2200);
}
navBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
navBtn.addEventListener('click', () => {
  const order = ['full', 'simple', 'off'];
  setNavMode(order[(order.indexOf(settings.navMode) + 1) % 3], true);
  saveSettings(settings);
});
setNavMode(settings.navMode);

/** The GPS each frame: the car's progress, the next turn on screen, a new route when the car left this one. */
function updateNav(dt) {
  if (!nav.route) return;
  const car = street.me();
  const p = routeProgress(nav.route, car.x, car.z, nav.hint);
  nav.hint = p.i;
  nav.along = p.along;
  nav.left = p.left;
  gps.update(p.along, dt);
  let next = nav.turns.find((t) => t.at > p.along - 4) || null;
  // The route runs the other way from where the car faces: turn round first.
  const pts = nav.route.points;
  const i = Math.min(p.i, pts.length / 2 - 2);
  const sx = pts[i * 2 + 2] - pts[i * 2];
  const sz = pts[i * 2 + 3] - pts[i * 2 + 1];
  const sl = Math.hypot(sx, sz) || 1;
  if ((sx * Math.sin(car.heading) - sz * Math.cos(car.heading)) / sl < -0.4 && car.speed > -1) next = { dir: 'uturn', at: p.along };
  // While a job runs its card stands where the distance left would: the card says where to.
  navUi.show(next, p.along, p.left, nav.target.name, !jobs.active);
  navBtn.hidden = false;
  if (p.left < 14 && p.off < 12) {
    if (nav.arrivedAt === null) {
      nav.arrivedAt = state.time;
      const done = nav.onArrive;
      if (done) done(nav.target);
      else status.toast(`Framme${nav.target.name ? ' vid ' + nav.target.name : ''}!`, 'level', 2600);
    }
    // A plain trip ends here; a job's line stays until the job moves on (the car may still be metres from its ring).
    if (!nav.onArrive && state.time - nav.arrivedAt > 2.5) clearNav();
    return;
  }
  // Off the route for a second (a wrong turn): a new route from here, at most every 2.5 s.
  nav.offFor = p.off > 22 ? nav.offFor + dt : 0;
  if (nav.offFor > 1 && state.time - nav.routedAt > 2.5) {
    const t = nav.target;
    const arrive = nav.onArrive;
    if (!navigateTo(t, { quiet: true, onArrive: arrive })) nav.routedAt = state.time;
  }
}

/** The places each frame: the rings round the car; a car stopped in a ring for a moment opens the place. */
function updatePlaces(dt) {
  const car = street.me();
  if (state.leftPlace && Math.hypot(state.leftPlace.sx - car.x, state.leftPlace.sz - car.z) > 9) state.leftPlace = null;
  const p = placeAt(state.places, car.x, car.z, 4.2);
  state.inPlace = p;
  rings.update(dt, car.x, car.z, roadHeight, jobs.spots(), p);
  if (!state.running || !p || p === state.leftPlace || Math.abs(car.speed) > 1.4) {
    state.placeHold = 0;
    return;
  }
  state.placeHold += dt;
  if (state.placeHold > 0.35) openPlace(p);
}

/** A place's rows: its own services, cut down and added to for the player on foot or in a car that is not his. */
function placeRows(p) {
  const ctx = placeCtx();
  return street.rows(p, rowsFor(p, session.state, doors, ctx));
}

function placeCtx() {
  // The train goes to every other map there is.
  const others = state.index ? state.index.towns.filter((t) => t.id !== state.town.id).map((t) => ({ id: t.id, name: t.name })) : [];
  return { now: Date.now(), others };
}

function openPlace(p) {
  state.placeHold = 0;
  // A job that picks up or drops off here has the first word (step 8): no panel.
  if (jobs.claims(p)) {
    state.leftPlace = p;
    return;
  }
  state.running = false;
  controls.clear();
  controls.setNotch(0);
  if (!street.onFoot) state.car = { ...state.car, speed: 0 };
  document.querySelector('#placePanel .close').textContent = street.onFoot ? 'Gå vidare' : 'Kör vidare';
  placePanel.show(p, placeRows(p));
  sound.ui('door');
}

function placeAction(key, p) {
  // The scrapyard, the respray, his own car brought to him ("På gatan").
  const done = street.placeAction(key, p);
  if (done === 'close') {
    // A parcel taken: off he goes.
    placePanel.hide();
    closePlace(p);
    return;
  }
  if (done) {
    status.show(session.state, session.car);
    placePanel.update(placeRows(p));
    return;
  }
  if (['refuel', 'wash', 'snack', 'repair', 'hotel'].includes(key)) {
    const r = session.act({ t: key });
    const ok = !r.events.some((e) => e.t === 'refused');
    if (ok && key === 'hotel') {
      state.hour = 7;
      updateDay(0);
      status.toast('God morgon! Klockan är sju.', 'level', 3000);
    }
    if (ok && key === 'snack') {
      street.heal(FIGHT.snack);
      status.toast(street.onFoot ? 'Mums! Du känner dig piggare.' : 'Mums! Bilen känns piggare en minut.', 'level', 2600);
    }
    if (ok) effectivePhysics();
    placePanel.update(placeRows(p));
    return;
  }
  if (key === 'buyHouse') {
    if (buyHouse(p)) {
      const np = state.places.find((x) => x.id === p.id);
      placePanel.show(np, placeRows(np));
    }
    return;
  }
  if (key === 'setHome') {
    session.act({ t: 'setHome', id: p.id });
    refreshPlaces();
    const np = state.places.find((x) => x.id === p.id);
    status.toast('Här startar du nästa gång.', 'level', 2600);
    placePanel.show(np, placeRows(np));
    return;
  }
  if (key === 'cars') {
    placePanel.hide();
    closePlace(p);
    openShop('cars');
    return;
  }
  if (key.startsWith('train:')) {
    const to = key.slice(6);
    const r = session.act({ t: 'travel', town: to });
    if (r.events.some((e) => e.t === 'refused')) return;
    placePanel.hide();
    startTown(to, { at: 'station' });
    return;
  }
  if (doorHandlers[key]) {
    placePanel.hide();
    closePlace(p);
    doorHandlers[key](p);
  }
}

/** The job board: the jobs near the car, the races, the day's challenges. The game waits while it is open. */
function openBoard() {
  if (!state.car) return;
  // The jobs are driven: on foot there is none to take.
  if (street.onFoot) {
    status.toast('Sätt dig i en bil först, så finns jobben här.', 'info', 3000);
    resume();
    return;
  }
  state.running = false;
  controls.clear();
  jobs.refreshBoard();
  jobUi.showBoard({ jobs: jobs.board, races: state.races, best: session.state.stats.races, daily: session.state.daily, level: session.state.level });
}

function resume() {
  controls.clear();
  state.running = true;
}

/** Shows a route made elsewhere (a race's loop) on the GPS, with its target. */
function showRoute(r, target) {
  nav.target = target;
  nav.route = r;
  nav.turns = routeTurns(r);
  nav.along = 0;
  nav.left = r.length;
  nav.hint = 0;
  nav.offFor = 0;
  nav.routedAt = state.time + 1e9; // a race's line is never rerouted
  nav.arrivedAt = null;
  nav.onArrive = () => {};
  gps.set(r, roadHeight);
}

function closePlace(p) {
  state.leftPlace = p;
  controls.clear();
  state.running = true;
}

/** The car lifted onto the nearest road with room for it, facing along it the way it was facing, at rest. */
function rescue() {
  if (street.onFoot) {
    const f = street.foot;
    const at = liftSpot(state.graph, f.x, f.z, f.heading, (x, z) => !state.world.collide(x, z, 0.6).hit);
    if (at) street.place(at.x, at.z);
    return !!at;
  }
  const car = state.car;
  // Room for the car's body there (its two circles and a hand's width), and no passing car on it.
  const { r, off } = bodyOf(driving.P);
  const free = (x, z, h) =>
    !state.world.collide(x + Math.sin(h) * off, z - Math.cos(h) * off, r + 0.15).hit &&
    !state.world.collide(x - Math.sin(h) * off, z + Math.cos(h) * off, r + 0.15).hit &&
    !(state.traffic?.cars || []).some((o) => Math.hypot(o.x - x, o.z - z) < 4.5);
  const s = liftSpot(state.graph, car.x, car.z, car.heading, free);
  if (!s) return false;
  const road = state.graph.edges[s.e].road;
  state.car = { ...car, x: s.x, z: s.z, heading: s.heading, speed: 0, steer: 0, deck: road.b ? road : null, drift: 0, crash: 0, blocked: 0 };
  state.stuckFor = 0;
  state.offFor = 0;
  state.slowFor = 0;
  state.touchedAt = -99;
  controls.setNotch(0);
  chase.reset(state.car, view.portrait(), heightAt, ceilingAt, solidAt);
  rescueBtn.hidden = true;
  return true;
}

/**
 * The town's places with its houses (step 11): those for sale with a "till salu" ring, the player's own with a green
 * one; into the rings, the minimap and the map.
 */
function refreshPlaces() {
  const id = state.town.id;
  const owned = new Map(session.state.houses.filter((h) => h.town === id).map((h) => [h.id, h]));
  const houses = state.townHouses.map((h) => {
    if (!owned.has(h.id)) return { ...h, kindName: `${h.flat ? 'Lägenhet' : 'Hus'} till salu · ${h.area} m²` };
    const isHome = session.state.home === h.id;
    return { ...ownedPlace(h, owned.get(h.id), isHome), kindName: isHome ? 'Ditt hem' : `Din ${h.flat ? 'lägenhet' : 'villa'}` };
  });
  state.places = [...state.basePlaces, ...houses];
  rings.setPlaces(state.places);
  const mapPlaces = [...(state.town.places || state.town.landmarks), ...houses.map((h) => ({ n: h.name, t: h.kind, x: h.x, z: h.z }))];
  minimap.setTown(state.baked, mapPlaces);
  mapScreen.setTown(state.baked, mapPlaces);
}

/** Buys a house or a flat for sale (a place of kind 'house'); true when it is the player's now. */
function buyHouse(h) {
  const r = session.act({ t: 'buyHouse', house: { id: h.id, town: state.town.id, name: h.name, price: h.price, x: h.sx, z: h.sz, heading: h.heading } });
  if (r.events.some((e) => e.t === 'refused')) return false;
  status.toast(`Grattis! ${h.name} är ditt.${session.state.home === h.id ? ' Här startar du nästa gång.' : ''}`, 'level', 4000);
  refreshPlaces();
  return true;
}

function openHouses() {
  state.running = false;
  controls.clear();
  const forSale = state.places.filter((p) => p.kind === 'house');
  houseList.show(forSale, session.state.money, street.me(), session.state.houses.length);
}

/** The traffic and the people moved (in steps of at most 1/30 s) and drawn. */
function updateStreetLife(dt) {
  if (!state.traffic) return;
  const car = street.me();
  const blocks = street.blocks();
  const inRoad = street.inRoad();
  let rem = Math.min(dt, 1);
  while (rem > 1e-6) {
    const h = Math.min(rem, 1 / 30);
    state.people.step(h, car);
    state.traffic.step(h, car, inRoad.length ? [...state.people.onRoad(), ...inRoad] : state.people.onRoad(), blocks);
    rem -= h;
  }
  // The traffic, the cars left standing and the police cars; a car with no stretch of its own stands on the
  // ground, or on the bridge it is on.
  const extra = street.drawn();
  streetLife.cars(extra.length ? [...state.traffic.cars, ...extra] : state.traffic.cars, (c) => {
    if (c.e !== undefined) return roadHeight(c.x, c.z, state.graph.edges[c.e].road);
    const br = state.world.bridgeAt(c.x, c.z);
    return state.world.heightAt(c.x, c.z, br ? br.seg.road : null);
  }, dt);
}

/** An alien as the figure shows it: its kind, how far its disguise has fallen, what it does, how far it has fallen. */
function alienPose(a) {
  const K = ALIENS[a.kind];
  const out = { kind: a.kind, morph: a.morph, flash: a.flash };
  // A wanted one is bigger and purple; one standing its ground keeps its arms up.
  if (a.wanted) Object.assign(out, { big: HAPPEN.wanted.big, tone: HAPPEN.wanted.tone });
  if (a.state === 'menace') Object.assign(out, { act: 'windup', actT: 0.6 + 0.25 * Math.sin(a.t * 4) });
  if (a.state === 'windup') Object.assign(out, { act: 'windup', actT: a.t / K.windup });
  else if (a.state === 'strike') Object.assign(out, { act: 'strike', actT: a.t / 0.24 });
  else if (a.state === 'stun') Object.assign(out, { act: 'hurt', actT: 1 - a.t / Math.max(0.05, K.stun) });
  else if (a.state === 'dead') Object.assign(out, { down: Math.min(1, a.t / 0.4), melt: Math.max(0, (a.t - 0.8) / (INVASION.downFor - 0.8)) });
  return out;
}

/** Everybody on foot, drawn: the hero between his last two steps, the people, the aliens, the drivers running off. */
const figureList = [];
function drawFigures(dt, alpha) {
  figureList.length = 0;
  if (street.onFoot) {
    const f = street.shownFoot(alpha);
    figureList.push({ id: 'hero', x: f.x, z: f.z, heading: f.heading, speed: f.speed, look: HERO_LOOK, lift: f.onRoad ? 0.02 : 0.14, ground: footHeight(f.x, f.z), ...street.pose() });
  }
  if (state.people) {
    for (const p of state.people.people) {
      const item = { id: p.id, x: p.x, z: p.z, heading: p.heading, speed: p.speed ?? p.v, look: p.look, lift: p.free ? 0.03 : 0.15, hop: p.hop || 0, headTo: p.headTo, phase: p.phase, panic: p.flee > 0 || !!p.cower };
      if (p.al && p.al.state !== 'hidden') Object.assign(item, alienPose(p.al));
      else if (p.al) {
        // The tells of one that hides: its arms hang still as it walks, and its eyes light green in blinks while it
        // watches him.
        item.stiff = true;
        if (p.al.watching) item.glint = Math.sin(state.time * 7 + p.id) > 0.1 ? 1 : 0;
      }
      figureList.push(item);
    }
  }
  for (const v of street.victims) figureList.push({ id: v.id, x: v.x, z: v.z, heading: v.heading, speed: v.speed || 0, look: v.look, lift: 0.05, hop: v.hop || 0, panic: true });
  figures.draw(figureList, dt, state.world.groundAt, view.camera.position);
  // The hidden cash within sight of him.
  if (street.cash) {
    const who = street.me();
    cashView.draw(street.cash.lying, who.x, who.z, dt, state.world.groundAt);
  }
}

function openMap() {
  if (!state.car) return;
  state.running = false;
  controls.clear();
  mapScreen.show(street.me(), nav.route, nav.target);
}

function resumeFromMap() {
  mapScreen.hide();
  controls.clear();
  state.running = true;
}

function step(input) {
  if (street.onFoot) {
    street.stepFoot(DT, input);
    return;
  }
  const before = state.car;
  state.prevCar = before;
  // The race's countdown: the car stands at the start.
  if (jobs.holdCar) input = { ...input, cruise: 0, stop: true };
  state.cruise = input.cruise;
  state.car = stepCar(before, input, DT, state.worldT || state.world, driving.P);
  // Hit nose first (or tail first, backing up): the speed asked for that way comes off, so the car does not ram on,
  // and the control that gets it out flashes: one tap on BRAKE backs up, or the thumb down to BACKA on the stick
  // (Robin, 2026-11-05: "you get stuck very easily and its hard to move").
  if (state.car.blocked) {
    const say = controls.blocked(state.car.blocked);
    if (say) {
      state.blockHints = (state.blockHints || 0) + 1;
      if (state.blockHints <= 2) hud.hint(say, 4000);
    }
  }
  // Stuck: the pedals ask for speed and the car does not move; or a long while off the roads, slowly.
  const asks = Math.abs(input.cruise || 0) > 0.5 && !input.stop;
  state.stuckFor = asks && Math.abs(state.car.speed) < 0.3 ? (state.stuckFor || 0) + DT : 0;
  state.offFor = !state.car.onRoad && Math.abs(state.car.speed) < 3 ? (state.offFor || 0) + DT : 0;
  state.metres += Math.hypot(state.car.x - before.x, state.car.z - before.z);
  // A hit: the crash meter jumps (a scrape along a wall keeps it level and costs nothing more).
  if (state.car.crash > before.crash + 0.12 && state.time - state.lastCrash > 0.6) {
    state.lastCrash = state.time;
    sound.crash(state.car.crash);
    // Sparks off the front (or the back, reversing), and the camera shakes with the bump.
    const c = state.car;
    const dir = c.speed >= 0 && before.speed >= 0 ? 1 : -1;
    const fx0 = Math.sin(c.heading) * dir;
    const fz0 = -Math.cos(c.heading) * dir;
    const half = driving.entry.shape.L / 2;
    fx.sparks(c.x + fx0 * half, heightAt(c.x, c.z) + 0.5, c.z + fz0 * half, -fx0, -fz0, c.crash);
    chase.shake(Math.min(0.3, 0.05 + c.crash * 0.3));
    jobs.hit();
    if (!borrowed()) session.act({ t: 'hit', strength: state.car.crash, fuelWear: settings.fuelWear });
    // A car that is not his loses value; and ramming a police car is one more star.
    street.hit(state.car.crash);
    if (street.wanted.stars > 0 && street.policeNear(c.x, c.z) < 4.8) street.crime('hitPolice');
  }
}

/** Once a second: the distance driven to the rules (fuel, dirt, km), the car's state into its physics and its paint. */
function everySecond() {
  if (state.metres > 0.5) {
    if (!borrowed()) session.act({ t: 'drove', m: state.metres, fuelWear: settings.fuelWear });
    state.metres = 0;
  }
  effectivePhysics();
  const c = session.car;
  if (!borrowed()) carMesh.setWear(c.dirt, c.condition);
  status.show(session.state, c);
}

/** The time of day: one game hour every two real minutes; the sky, the light, the windows and lamps, the headlights. */
function updateDay(dt) {
  state.hour = (state.hour + dt / 120) % 24;
  state.time += dt;
  const light = view.setDay(state.hour, dt);
  setTownNight(state.kit, light.night, state.time);
  carMesh.setNight(light.night);
  sound.setDay(light.night < 0.5);
}

/** The juice each frame: marks and smoke in a slide, a thump and a shake on a hard landing. */
function updateFx(dt, landed) {
  const car = state.car;
  const sh = driving.entry.shape;
  const fx0 = Math.sin(car.heading);
  const fz0 = -Math.cos(car.heading);
  const rx = Math.cos(car.heading);
  const rz = Math.sin(car.heading);
  const back = sh.wb / 2;
  const side = sh.W / 2 - 0.2;
  const wheels = [-1, 1].map((s) => {
    const x = car.x - fx0 * back + rx * side * s;
    const z = car.z - fz0 * back + rz * side * s;
    return [x, heightAt(x, z), z];
  });
  const slide = carMesh.flying || Math.abs(car.speed) < 5 ? 0 : Math.max(0, Math.min(1, (Math.abs(car.drift || 0) - 0.08) * 4));
  fx.update(dt, wheels, slide);
  if (landed > 3) {
    chase.shake(Math.min(0.25, landed * 0.04));
    sound.crash(Math.min(0.45, landed * 0.07));
  }
}

/**
 * Once a picture. `alpha` is how far the picture falls between the last two steps of the game (0..1): the car, the
 * walker and the camera are drawn there, so they move evenly at any number of pictures a second.
 */
function update(dt, alpha = 1) {
  updateDay(dt);
  state.tick += dt;
  if (state.tick >= 1) {
    state.tick = 0;
    everySecond();
  }
  state.frameNo++;
  updateStreetLife(dt);
  const c = state.car;
  const onFoot = street.onFoot;
  const me = street.me();
  street.update(dt);
  if (onFoot) sound.drive({ speed: 0, top: 1, pull: 0, drift: 0, offRoad: false, running: false });
  else sound.drive({ speed: c.speed, top: driving.P.maxSpeed, pull: Math.max(0, Math.min(1, ((state.cruise || 0) - c.speed) / 4)), drift: c.drift || 0, offRoad: !c.onRoad, running: true });
  // The siren: as loud as the nearest police car is near.
  sound.siren(street.wanted.stars > 0 ? Math.max(0.12, 1 - street.policeNear(me.x, me.z) / 160) : 0);
  // "🛟 Till vägen" (Robin, 2026-11-05: "a button to get you back on the road, if you have hit a wall and feel
  // stuck"): after a hit while the car stands or crawls (8 s after it, from half a second slow); the pedals asking
  // for speed and nothing moving; a long while slow off the roads. Always in the pause menu too.
  if (c.blocked || c.crash > 0.02) state.touchedAt = state.time;
  state.slowFor = Math.abs(c.speed) < 2 ? (state.slowFor || 0) + dt : 0;
  const afterHit = state.time - (state.touchedAt ?? -99) < 8 && state.slowFor > 0.5;
  rescueBtn.hidden = onFoot || jobs.holdCar || !(afterHit || state.stuckFor > 2.5 || state.offFor > 10);
  if (driving.test) {
    const left = driving.test.until - state.time;
    jobUi.card('🔑', `Provkör ${CAR_BY_ID[driving.test.model].name}`, 'Tillbaka till bilhallen när tiden är slut', left, left < 10);
    if (left <= 0) endTestDrive();
  }
  updateNav(dt);
  jobs.update(dt);
  updatePlaces(dt);
  // The player may be on foot by now, or in another car (the street's update gets him in and out).
  const who = street.me();
  if (state.frameNo % 2 === 0) {
    const dots = street.policeCars().map((pc) => ({ x: pc.x, z: pc.z, color: state.frameNo % 40 < 20 ? '#3d7bff' : '#e11d48' }));
    // The aliens that have shown themselves: green dots.
    for (const p of street.scan().up) dots.push({ x: p.x, z: p.z, color: '#9dff5a', r: 4 });
    // What is on in the street: a bigger dot that blinks, at the minimap's edge when it is far off.
    const on = street.event();
    if (on) dots.push({ x: on.x, z: on.z, color: state.frameNo % 40 < 26 ? on.color : '#ffffff', r: 6.5 });
    if (street.onFoot && Math.hypot(state.car.x - who.x, state.car.z - who.z) > 12) dots.push({ x: state.car.x, z: state.car.z, color: '#22c55e', r: 5 });
    minimap.draw(who, nav.route, nav.along, nav.target, 260, dots);
  }
  const shownCar = blendPose(state.prevCar, state.car, alpha);
  const landed = carMesh.update(shownCar, dt, heightAt);
  updateFx(dt, landed);
  drawFigures(dt, alpha);
  chase.update(street.onFoot ? street.shown(alpha) : shownCar, dt, view.portrait(), street.onFoot ? footHeight : heightAt, ceilingAt, solidAt, street.onFoot);
  view.followLight(who.x, who.z);
  state.shown = updateTiles(state.tiles, view.camera.position.x, view.camera.position.z, view.drawDistance());
  hud.update(who, state.world, frames(), controls.notch());
  updateStreetHud();
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, state.last ? (now - state.last) / 1000 : 0);
  state.last = now;
  if (!state.running) {
    // Paused (a menu, a shop, a panel): the car hushes.
    sound.drive({ speed: 0, top: 1, pull: 0, drift: 0, offRoad: false, running: false });
    return;
  }
  frameLog.times[frameLog.at] = dt * 1000;
  frameLog.at = (frameLog.at + 1) % frameLog.times.length;
  frameLog.n = Math.min(frameLog.n + 1, frameLog.times.length);
  if (!forced && auto.frame(dt * 1000) === 'down') stepDown();
  const input = controls.read();
  // The steering's sensitivity (a setting): more turns the wheel further for the same finger or lean.
  input.steer = Math.max(-1, Math.min(1, input.steer * (settings.sensitivity || 1)));
  state.acc += dt;
  let steps = 0;
  while (state.acc >= DT && steps < 4) {
    step(input);
    state.acc -= DT;
    steps++;
  }
  if (steps === 4) state.acc = 0;
  update(dt, state.acc / DT);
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
  street,
  traffic: () => state.traffic,
  camera: () => ({ p: view.camera.position.toArray().map((v) => Math.round(v * 10) / 10), fov: Math.round(view.camera.fov), figures: figures.parts.torso.mesh.count }),
  figures,
  people: () => state.people,
  /** A setting changed as the settings screen does it (the controls, the pad's side, the figures' look …). */
  set: applySetting,
  /**
   * The overlap check played through: on foot and in a car, with everything that comes and goes showing at once
   * (the hint, "+250 kr", the level, the gauges, the turn sign, a job's card, the rescue button, a countdown),
   * for the stick on each side and for the pedals. Returns, for each state, what lies over what (empty lists when
   * the screen is clean). Run it in the pane at each phone size (docs/tests.md); it spends the pane's own save.
   */
  audit() {
    const d = window.dev;
    const out = { size: [innerWidth, innerHeight] };
    const ov = () => {
      const r = d.overlaps();
      return r.overlaps.map((o) => `${o.a} x ${o.b} ${o.px}`).concat(r.off.map((o) => `OFF ${o}`));
    };
    const show = (id, text) => {
      const el = document.getElementById(id);
      el.hidden = false;
      if (text !== undefined) el.textContent = text;
    };
    d.walk(0, 0, 3);
    out.footIdle = ov();
    street.place(state.car.x + 1.6, state.car.z + 0.3);
    d.walk(0, 0, 12);
    const hintEl = document.getElementById('hint');
    hintEl.textContent = 'Dra med tummen för att gå. Röd knapp slår. Några på gatan är inte människor: titta på pejlen uppe till höger.';
    hintEl.classList.add('on');
    session.act({ t: 'alienDown', kind: 'sneak' });
    session.act({ t: 'alienDown', kind: 'brute' });
    status.toast('Uppdrag klart: Slå 3 utomjordingar. +700 kr', 'level', 60000);
    d.walk(0, 0, 2);
    const popsEl = document.querySelector('#wallet .pops');
    for (const text of ['+250 kr', '+1 300 kr']) {
      const p = document.createElement('div');
      p.className = 'pop';
      p.textContent = text;
      popsEl.appendChild(p);
    }
    document.querySelector('#wallet .lvl').classList.add('show');
    // Something on in the street: its line under the task's.
    street.happen.now('wanted');
    d.walk(0, 0, 2);
    out.footBusy = ov();
    hintEl.classList.remove('on');
    street.action();
    d.walk(0, 0, 3);
    d.step(20, { cruise: 8, steer: 0 });
    d.navigateKind('fuel');
    d.walk(0, 0, 2);
    d.step(4, { cruise: 8, steer: 0 });
    jobUi.card('🚕', 'Taxi till Centralstationen', '1,2 km kvar · 640 kr', 42, false);
    show('rescue');
    document.querySelectorAll('#wallet .g').forEach((g) => g.classList.add('need', 'low'));
    d.walk(0, 0, 1);
    show('rescue');
    out.carStickRight = ov();
    for (const side of ['left', 'middle']) {
      applySetting({ stickSide: side });
      d.walk(0, 0, 1);
      show('rescue');
      out[`carStick${side[0].toUpperCase()}${side.slice(1)}`] = ov();
    }
    applySetting({ controls: 'pedals' });
    d.walk(0, 0, 1);
    show('rescue');
    out.carPedals = ov();
    applySetting({ controls: 'stick', stickSide: 'right' });
    document.getElementById('rescue').hidden = true;
    show('countdown', '3');
    out.carCountdown = ov();
    document.getElementById('countdown').hidden = true;
    return out;
  },
  /**
   * What lies over what on the screen now (Robin, 2026-11-20: "make sure that nothing on the screen overlaps with
   * others, ive seen some of that happening"): every part of the screen while playing that shows, as boxes, and
   * each pair of them that shares more than a few pixels: [{ a, b, px }]. Run at every phone size, on foot and in
   * a car, with a hint, a toast and a job's card up (docs/tests.md).
   */
  overlaps() {
    const names = ['#menuBtn', '#townName', '#street', '#place', '#speed > b', '#speed > span', '#notch', '#hint', '#navBtn', '#fps', '#minimap', '#nav', '#navLeft', '#jobBtn', '#jobCard', '#countdown', '#rescue', '#hornBtn', '#actBtn', '#hitBtn', '#wanted', '#health', '#scan', '#goal', '#event', '#wallet .money', '#wallet .lvl', '#wallet .g', '#wallet .pop', '#stack .toasts > *', '#touch .zone.stick .rows', '#touch .zone.brake > span', '#touch .zone.gas > span'];
    // The navigation's button sits on the minimap's corner on purpose.
    const meant = new Set(['#navBtn|#minimap', '#minimap|#navBtn']);
    const boxes = [];
    for (const sel of names) {
      document.querySelectorAll(sel).forEach((el, i) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        if (el.closest('[hidden]') || cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05 || r.width < 2 || r.height < 2) return;
        if (!el.textContent.trim() && !el.querySelector('canvas, i, em, b, span') && el.tagName !== 'CANVAS' && el.tagName !== 'BUTTON') return;
        if (r.width > innerWidth * 0.95 && r.height > innerHeight * 0.5) return;
        const box = { name: sel + (i ? `[${i}]` : ''), l: r.left, t: r.top, r: r.right, b: r.bottom };
        // Inside the middle stack only what the stack shows counts: what does not fit there is cut off.
        const cut = el.closest('#stack');
        if (cut) {
          const c = cut.getBoundingClientRect();
          box.l = Math.max(box.l, c.left);
          box.t = Math.max(box.t, c.top);
          box.r = Math.min(box.r, c.right);
          box.b = Math.min(box.b, c.bottom);
          if (box.r - box.l < 2 || box.b - box.t < 2) return;
        }
        boxes.push(box);
      });
    }
    const out = [];
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const A = boxes[i];
        const B = boxes[j];
        const w = Math.min(A.r, B.r) - Math.max(A.l, B.l);
        const h = Math.min(A.b, B.b) - Math.max(A.t, B.t);
        if (w > 2 && h > 2 && !meant.has(`${A.name}|${B.name}`)) out.push({ a: A.name, b: B.name, px: Math.round(w * h) });
      }
    }
    // A panel or a sheet that is open lies over the game on purpose; a button of the game must not show on top of it.
    for (const modal of document.querySelectorAll('#placePanel, .sheet, #houseList, #mapScreen')) {
      if (modal.hidden || getComputedStyle(modal).display === 'none') continue;
      const m = modal.getBoundingClientRect();
      for (const sel of ['#hitBtn', '#actBtn', '#hornBtn', '#jobBtn', '#rescue', '#navBtn']) {
        const el = document.querySelector(sel);
        if (!el || el.hidden || getComputedStyle(el).display === 'none') continue;
        const r = el.getBoundingClientRect();
        const x = r.left + r.width / 2;
        const y = r.top + r.height / 2;
        if (x < m.left || x > m.right || y < m.top || y > m.bottom) continue;
        const top = document.elementFromPoint(x, y);
        if (top === el || el.contains(top)) out.push({ a: `#${modal.id || 'sheet'}`, b: sel, px: Math.round(r.width * r.height) });
      }
    }
    return { overlaps: out, boxes: boxes.map((x) => `${x.name} ${Math.round(x.l)},${Math.round(x.t)} ${Math.round(x.r - x.l)}x${Math.round(x.b - x.t)}`), off: boxes.filter((x) => x.l < -1 || x.t < -1 || x.r > innerWidth + 1 || x.b > innerHeight + 1).map((x) => x.name) };
  },
  resume,
  /** A still for a picture: the camera `dist` metres from (x, z) on the bearing `from`, `up` metres over the ground. */
  photo(x, z, from = 0, dist = 5, up = 2) {
    state.running = false; // the game stands still for the picture (dev.resume() goes on)
    const y = state.world.groundAt(x, z);
    view.camera.position.set(x - Math.sin(from) * dist, y + up, z + Math.cos(from) * dist);
    view.camera.up.set(0, 1, 0);
    view.camera.lookAt(x, y + 1, z);
    view.render();
  },
  walk: (mx, my, n = 60) => {
    for (let i = 0; i < n; i++) step({ foot: true, mx, my });
    update(n * DT);
    view.render();
    return street.foot ? { ...street.foot } : null;
  },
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
  /** The game being played: its state, an action through the rules, a fresh start. */
  session,
  act: (a) => session.act(a),
  /** The GPS: a route to (x, z), or to the nearest place of a kind ('fuel', 'dealer' …); the state of it. */
  navigate: (x, z, name = null) => navigateTo({ x, z, name }),
  navigateKind(kind) {
    const c = state.car;
    const list = (state.town.places || state.town.landmarks).filter((p) => p.t === kind).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z));
    return list.length ? navigateTo({ x: list[0].x, z: list[0].z, name: list[0].n }) : false;
  },
  nav: () => ({ target: nav.target, length: nav.route && nav.route.length, along: nav.along, left: nav.left, turns: nav.turns, wrongWay: nav.route && nav.route.wrongWay }),
  map: openMap,
  rescue,
  /** The shops (step 9): open one, draw a frame of it (a hidden pane does not run its loop). */
  shop: (kind = 'dealer') => openShop(kind),
  shopFrame: () => shop.frame(),
  shopApi: shop,
  /** The car being driven: its catalog entry, its look, its upgrades, the simulation's numbers now. */
  driving: () => driving,
  /** The jobs (step 8): the board, the job running, taking one, a race. */
  jobs,
  board: openBoard,
  take: (i = 0) => {
    jobs.refreshBoard();
    const j = jobs.board[i];
    if (j) jobs.begin(j);
    return j;
  },
  race: (i = 0) => jobs.startRace(state.races[i]),
  /** The places (step 7): the list, the one the car is in, and putting the car in a place's ring. */
  places: () => state.places,
  placeIn: () => state.inPlace,
  goTo(kind, i = 0) {
    const p = state.places.filter((pl) => pl.kind === kind)[i];
    if (!p) return null;
    window.dev.place(p.sx, p.sz, p.heading);
    return p;
  },
  /**
   * A test driver for the GPS: follows the route for up to `seconds` of game time at `kmh`, slowing for corners,
   * the screen drawn once at the end. Returns where it got: arrived, metres left, hits, times off the route.
   */
  autopilot(seconds = 30, kmh = 40) {
    if (!nav.route && !jobs.active) return { error: 'no route' };
    let hits = 0;
    let rerouted = 0;
    let lastRoute = nav.route;
    let d = newDriver();
    const n = Math.round(seconds / DT);
    for (let k = 0; k < n; k++) {
      const r = nav.route;
      // No line for now (a passenger getting in): stand still and let the time pass.
      if (!r) {
        if (!jobs.active || !state.running) break;
        step({ steer: 0, cruise: 0, stop: true });
        if (k % 6 === 5) update(DT * 6);
        continue;
      }
      if (r !== lastRoute) {
        rerouted++;
        lastRoute = r;
        d = newDriver();
      }
      if (!r.cum) routeProgress(r, state.car.x, state.car.z);
      // Wedged for good: the button a player would press.
      if (state.stuckFor > 4) rescue();
      const out = driveRoute(d, state.car, r, nav.turns, DT, kmh);
      const before = state.car.crash;
      step(out.input);
      if (state.car.crash > before + 0.12) hits++;
      if (k % 6 === 5) update(DT * 6);
    }
    update(0);
    view.render();
    return { arrived: !nav.route || nav.arrivedAt !== null, left: nav.route ? Math.round(nav.left) : 0, hits, rerouted, car: { x: Math.round(state.car.x), z: Math.round(state.car.z) } };
  },
  /** The places (step 7): the list, the one the car is in, and putting the car in a place's ring. */
  places: () => state.places,
  placeIn: () => state.inPlace,
  goTo(kind, i = 0) {
    const p = state.places.filter((pl) => pl.kind === kind)[i];
    if (!p) return null;
    window.dev.place(p.sx, p.sz, p.heading);
    return p;
  },
  /**
   * A test driver for the GPS: follows the route for up to `seconds` of game time at `kmh`, slowing for corners,
   * the screen drawn once at the end. Returns where it got: arrived, metres left, hits, times off the route.
   */
  autopilot(seconds = 30, kmh = 40) {
    if (!nav.route && !jobs.active) return { error: 'no route' };
    let hits = 0;
    let rerouted = 0;
    let lastRoute = nav.route;
    const n = Math.round(seconds / DT);
    let stuck = 0;
    let backUntil = -1;
    for (let k = 0; k < n; k++) {
      const car = state.car;
      const r = nav.route;
      // No line for now (a passenger getting in): stand still and let the time pass.
      if (!r) {
        if (!jobs.active || !state.running) break;
        step({ steer: 0, cruise: 0, stop: true });
        if (k % 6 === 5) update(DT * 6);
        continue;
      }
      if (r !== lastRoute) {
        rerouted++;
        lastRoute = r;
      }
      const look = 5 + Math.max(0, car.speed) * 0.7;
      const s = Math.min(r.length, nav.along + look);
      let j = 0;
      while (j < r.cum.length - 2 && r.cum[j + 1] < s) j++;
      const t = (s - r.cum[j]) / (r.cum[j + 1] - r.cum[j] || 1);
      const tx = r.points[j * 2] + (r.points[j * 2 + 2] - r.points[j * 2]) * t;
      const tz = r.points[j * 2 + 1] + (r.points[j * 2 + 3] - r.points[j * 2 + 1]) * t;
      const want = Math.atan2(tx - car.x, -(tz - car.z));
      let diff = want - car.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const turnSoon = nav.turns.some((tt) => tt.at > nav.along && tt.at - nav.along < 30);
      let v = Math.abs(diff) > 0.6 ? 12 : turnSoon ? Math.min(kmh, 25) : kmh;
      if (nav.left < 40) v = Math.min(v, 15);
      const before = car.crash;
      // Stuck against something, or the way on is right behind: back up with the wheel the other way, then go on.
      const atEnd = nav.left < 1.5;
      stuck = !atEnd && Math.abs(car.speed) < 0.3 ? stuck + DT : 0;
      // (A back-up is followed by at least two seconds forward at full lock: a three-point turn.)
      if (k > backUntil + 120 && (stuck > 0.8 || (Math.abs(diff) > 2.3 && car.speed < 2))) {
        backUntil = k + 80;
        stuck = 0;
      }
      // Wedged for good: the button a player would press.
      if (state.stuckFor > 4) {
        rescue();
        backUntil = -1;
      }
      if (k < backUntil) step({ steer: diff > 0 ? -1 : 1, cruise: -10 / 3.6, stop: false });
      else if (k < backUntil + 120) step({ steer: diff > 0 ? 1 : -1, cruise: 12 / 3.6, stop: false });
      // At the end of the route it stops, so a job's ring takes it.
      else step({ steer: Math.max(-1, Math.min(1, diff * 2.2)), cruise: v / 3.6, stop: atEnd });
      if (state.car.crash > before + 0.12) hits++;
      if (k % 6 === 5) update(DT * 6);
    }
    update(0);
    view.render();
    return { arrived: !nav.route || nav.arrivedAt !== null, left: nav.route ? Math.round(nav.left) : 0, hits, rerouted, car: { x: Math.round(state.car.x), z: Math.round(state.car.z) } };
  },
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
    chase.reset(state.car, view.portrait(), heightAt, ceilingAt, solidAt);
    update(0);
    view.render();
    return { ...state.car };
  },
};

if (q.get('page') === 'cars') import('./pages/carsPage.js').then((m) => m.startCarsPage(view));
else boot();
