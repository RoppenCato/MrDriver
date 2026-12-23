// MrDriver: the page's boot. The map select screen, then a town: its world (src/sim) stepped at 60 Hz from the
// controls, its meshes (src/view) drawn each frame. Query flags: ?town=<id> skips the menu, ?mute=1 keeps the sound
// off, ?lite=1 or ?q=low|medium|high sets the quality, ?fps=1 shows the frame log, ?drive=1 stops the clock so a test
// steps the game with window.dev.step(n, input) (lesson 41: never drive a test page with held keys).
import { createScene } from './view/scene.js';
import { setTownNight, setTownWeather } from './view/town/index.js';
import { createTownChunks } from './view/town/chunks.js';
import { getLook, LOOKS } from './view/look.js';
import { QUALITY, SCALES, createAutoQuality, lower, scriptSpeed, smaller, softwareGraphics } from './view/quality.js';
import { createPlayerCar } from './view/playerCar.js';
import { CAR_BY_ID, CARS, ALL_RIDES, physicsOf, defaultLook, marketOf, SWAMP_BOATS } from './data/cars.js';
import { createChase } from './view/chase.js';
import { createControls, KEY_GEARS } from './ui/controls.js';
import { createHud } from './ui/hud.js';
import { createMenu } from './ui/menu.js';
import { createLogPanel } from './ui/logPanel.js';
import { loadIndex, loadTown } from './towns.js';
import { loadSettings, saveSettings } from './game/settings.js';
import { createSession } from './game/session.js';
import { createStatus, kr } from './ui/status.js';
import { buildWorld } from './sim/world.js';
import { bodyOf, newCar, stepCar, CAR, carBetween } from './sim/car.js';
import { roadIndex } from './sim/geom.js';
import { KERB } from './view/town/roads.js';
import { buildRoadGraph, liftSpot, route, routeProgress, routeTurns, snapToRoad } from './sim/roads.js';
import { createGps } from './view/gps.js';
import { createNav } from './ui/nav.js';
import { bakeTownMap, createMinimap, createMapScreen } from './ui/map.js';
import { placesOf, placeAt } from './sim/places.js';
import { createRings } from './view/rings.js';
import { createPlacePanel } from './ui/placePanel.js';
import { sleepRows, mealRows, rowsFor, JOB_OF_DOOR } from './game/services.js';
import { homesOf, raceCourses } from './sim/jobs.js';
import { createJobs } from './game/jobs.js';
import { createJobUi } from './ui/jobs.js';
import { createGhost } from './view/ghost.js';
import { createShop } from './ui/shop.js';
import { createPauseMenu, createSettings } from './ui/menus.js';
import { createHowTo } from './ui/howto.js';
import { housesFor, ownedPlace, starterHome } from './sim/houses.js';
import { createTraffic, withTraffic } from './sim/traffic.js';
import { createThings } from './sim/things.js';
import { THINGS } from './sim/furniture.js';
import { coinsOf, seaCoinsOf, buoyCourse, createCoins, worth, COIN } from './sim/coins.js';
import { createCoinsView } from './view/coins.js';
import { createRadio, dialFor } from './audio/radio.js';
import { engineOf, hornOf, soundOf, TURBO } from './data/cars.js';
import { withRivals } from './sim/rivals.js';
import { sightsOf, villaOf, hiddenOf } from './sim/sights.js';
import { rampsOf, rampHeight, railCatch, railStep, overRail, RAIL_H, rampLedge, rampSlope, slopePull, lipOf, lipFlight } from './sim/ramps.js';
import { meetSpotsOf, meetSpot, meetCars, withMeet } from './sim/meets.js';
import { MEET_HOURS } from './data/meets.js';
import { RANGE_ID, SKATE_CLASSES, SKATE_ID, rangeLayout, rangeSpawn, rangeTown, rangeRamps, skateRamps, skateTown } from './sim/range.js';
import { createRangeUi } from './ui/range.js';
import { createRampsView } from './view/ramps.js';
import { marinasOf, marinaNear } from './sim/marinas.js';
import { gatesOf } from './sim/gates.js';
import { wildOf, gatorNear, isWarm, BEACH } from './sim/florida.js';
import { createAnimals, withAnimals } from './sim/animals.js';
import { thicketOf } from './sim/thicket.js';
import { createAnimalsView } from './view/animals.js';
import { modelsOf } from './sim/parked.js';
import { createMarinasView } from './view/marinas.js';
import { parksOf } from './sim/jobs.js';
import { ACHIEVEMENT_BY_ID } from './data/achievements.js';
import { createAchievementsUi } from './ui/achievements.js';
import { createCarModel } from './view/car/build.js';
import { createRideModel } from './view/car/ride.js';
import { createTrams, withTrams } from './sim/tram.js';
import { createTramView } from './view/tram.js';
import { lowCarGeometry } from './view/car/low.js';
import * as THREE from 'three';
import { buildSignals } from './sim/signals.js';
import { createThingsView } from './view/things.js';
import { hideLamp } from './view/town/props.js';
import { createPeople } from './sim/people.js';
import { createStreetLife } from './view/traffic.js';
import { hash } from './sim/rand.js';
import { createSound } from './audio/sound.js';
import { SONGS } from './audio/songs.js';
import { createFx } from './view/fx.js';
import { createRain } from './view/rain.js';
import { weatherAt } from './sim/weather.js';
import { drive as driveRoute, newDriver } from './sim/autopilot.js';
import { CAR_CLASSES } from './data/cars.js';
import { createHouseList } from './ui/houses.js';
import { createBlocket } from './ui/blocket.js';
import { gameDay, gameHour, buffNow, RIDE_RENT_SECONDS } from './rules/game.js';
import { MEAL_BY_ID, RENT_WEEK } from './data/economy.js';

const q = new URLSearchParams(location.search);
const flags = { mute: q.has('mute'), drive: q.has('drive'), lite: q.has('lite'), fps: q.has('fps'), town: q.get('town'), q: q.get('q'), hour: q.get('hour'), look: q.get('look') };
const DT = 1 / 60;

const errors = [];
window.addEventListener('error', (e) => errors.push(`${new Date().toISOString().slice(11, 19)} ${e.message}`));
window.addEventListener('unhandledrejection', (e) => errors.push(`${new Date().toISOString().slice(11, 19)} ${e.reason}`));

const settings = loadSettings();
// The level: a flag wins, then the setting, then what auto mode found last time, then high.
const forcedLevel = () => (flags.lite ? 'low' : QUALITY[flags.q] ? flags.q : settings.quality !== 'auto' ? settings.quality : null);
let forced = forcedLevel();
let level = forced || settings.detected || 'high';
// The picture's size (auto mode, under the lowest level): what was found last time. A shrink is judged at the next
// watch (`judgeShrink`): `shrink` is the one waiting, `shrinking` goes false when one made nothing faster.
let scale = forced ? 1 : settings.detectedScale || 1;
let shrink = null;
let shrinking = true;
// How fast the browser runs the script (quality.js, `scriptSpeed`): measured once, just after the start.
let script = null;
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
if (scale !== 1) view.setScale(scale);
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
// In a boat, near a jetty: the way back to the land (2026-11-30).
const ashoreBtn = document.createElement('button');
ashoreBtn.id = 'ashore';
ashoreBtn.type = 'button';
ashoreBtn.dataset.ui = '';
ashoreBtn.hidden = true;
ashoreBtn.textContent = '⚓ Gå iland';
ashoreBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
ashoreBtn.addEventListener('click', () => goAshore());
document.getElementById('hud').appendChild(rescueBtn);
document.getElementById('hud').appendChild(ashoreBtn);

// The jump (Robin, 2026-11-21: "You should also be able to jump when tapping with left thumb on screen when riding
// skateboard/bike/etc that makes sense, and do a trick if tapping again while in air"): a tap jumps a board, a
// bicycle or a kick-scooter; a second tap in the air is a trick. Landing in the middle of one is a fall (mine).
function jumpOrTrick() {
  if (!state.running || !state.car || !driving.P || !driving.P.hops || state.fallUntil) return;
  if (carMesh.flying) {
    if (carMesh.trick()) sound.ui('trick');
  } else if (carMesh.hop(driving.entry.hop || 4.3)) sound.ui('hop');
}
controls.onTap(jumpOrTrick);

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
  // A board has no horn: the button is its jump (an ollie; mine, Arthur, GD). In the air he clears what a car
  // knocks over.
  if (driving.P && driving.P.hops && driving.entry.ride === 'board') {
    jumpOrTrick();
    return;
  }
  sound.horn();
  if (state.people && state.car) state.people.honk(state.car.x, state.car.z);
  // (The animals hear it too: flamingos take off, an alligator on the road hurries over.)
  if (state.animals && state.car) state.animals.honk(state.car.x, state.car.z);
});
document.getElementById('hud').appendChild(hornBtn);
// The headlights (Robin, 2026-11-20: "Car lights needs to work, with half and full lights"): a tap changes between
// half and full beam.
const beamBtn = document.createElement('button');
beamBtn.id = 'beamBtn';
beamBtn.type = 'button';
beamBtn.dataset.ui = '';
let fullBeam = false;
const showBeam = () => {
  beamBtn.innerHTML = `<span>💡</span><small>${fullBeam ? 'HEL' : 'HALV'}</small>`;
  beamBtn.classList.toggle('full', fullBeam);
  beamBtn.setAttribute('aria-label', fullBeam ? 'Helljus, tryck för halvljus' : 'Halvljus, tryck för helljus');
};
showBeam();
beamBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  fullBeam = !fullBeam;
  showBeam();
  carMesh.setBeam(fullBeam);
});
document.getElementById('hud').appendChild(beamBtn);
// The view (Robin, 2026-11-21: "Try a first person driving also, from inside the car"): a tap changes between the
// view from behind and the view from inside; the choice is remembered. Inside a car the eye is at the foot of the
// windscreen, over the bonnet (the car has no inside to draw; mine, Arthur, GD); on a bicycle or a board it is at
// the rider's head, and the rider himself is not drawn.
const camBtn = document.createElement('button');
camBtn.id = 'camBtn';
camBtn.type = 'button';
camBtn.dataset.ui = '';
camBtn.textContent = '🎥';
camBtn.setAttribute('aria-label', 'Byt vy: bakom bilen eller inifrån');
function applyView() {
  const on = settings.view === 'inside';
  camBtn.classList.toggle('on', on);
  const e = driving.entry;
  const sh = e.shape;
  let spec = null;
  if (on) spec = e.ride ? { fwd: e.ride === 'board' || e.ride === 'kick' ? 0.1 : 0.25, up: e.solid ? (e.ride === 'kart' ? 0.95 : sh.H * 0.72) : 1.55 } : { fwd: (sh.wb0 - 0.5) * sh.L + 0.05, up: sh.hood + 0.3 };
  chase.setInside(spec);
  // His own rider would be in the way of his eyes.
  const m = carMesh.model;
  if (m && m.doll) m.doll.group.visible = !on;
}
camBtn.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  applySetting({ view: settings.view === 'inside' ? 'chase' : 'inside' });
  applyView();
  if (state.car) chase.reset(state.car, view.portrait(), heightAt, ceilingAt, solidAt);
});
document.getElementById('hud').appendChild(camBtn);
// The radio (group 11): Sveriges Radio live, the town's own channel and the music channels, off until tapped.
// (One of the game's own stations going on to its next song says which: the song's name and its artist, as the
// songs' licence asks.)
const radio = createRadio({ muted: flags.mute, volume: () => settings.volume.master * settings.volume.music, onTrack: (t, st) => status.toast(`${st.name} ♪ ${t.title} – ${t.artist}`, 'info', 3400) });
const radioBtn = document.createElement('button');
radioBtn.id = 'radioBtn';
radioBtn.type = 'button';
radioBtn.dataset.ui = '';
radioBtn.textContent = '📻';
radioBtn.setAttribute('aria-label', 'Musik och radio');
radioBtn.classList.toggle('on', settings.song !== 'off');
radioBtn.addEventListener('pointerdown', async (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (!state.town) return;
  // One tap steps on (Robin, 2026-11-23: "Let me change song in game"; 2026-12-22: "so we have music channels as
  // well", "add the free songs to the station"): the three songs, then the game's own stations (rock, the
  // eighties, funk), then Sveriges Radio's channels (the town's own first, then the music ones), then silence,
  // then the first song again. The order is mine.
  if (radioBtn.classList.contains('wait')) return;
  const channels = dialFor(state.town.id);
  const order = ['solsken', 'kvall', 'landsvag', ...channels.map((c) => `radio:${c.id}`), 'off'];
  const now = radio.on ? `radio:${radio.channel}` : settings.song || 'solsken';
  let next = order[(order.indexOf(now) + 1) % order.length];
  if (radio.on) radio.off();
  if (next.startsWith('radio:')) {
    radioBtn.classList.add('wait');
    const r = await radio.play(channels.find((c) => `radio:${c.id}` === next));
    radioBtn.classList.remove('wait');
    if (r.on) {
      radioBtn.classList.add('on');
      status.toast(r.own ? `${r.name} · ${r.note}. ♪ ${r.track.title} – ${r.track.artist}` : `Radio: ${r.name} · ${r.note}. Direkt från Sveriges Radio`, 'info', 3400);
      return;
    }
    // No radio just now: say so, and on to silence.
    status.toast(r.error, 'info', 2600);
    next = 'off';
    applySetting({ song: next });
    radioBtn.classList.remove('on');
    return;
  }
  applySetting({ song: next });
  radioBtn.classList.toggle('on', next !== 'off');
  status.toast(next === 'off' ? 'Musiken är av' : `Musik: ${SONGS[next].name}`, 'info', 2200);
});
document.getElementById('hud').appendChild(radioBtn);

// The jobs (step 8): the button and the board, the job that runs, the ghost of a race.
const ghost = createGhost(view.scene);
const jobUi = createJobUi(document.getElementById('hud'), {
  onOpenBoard: openBoard,
  onTake: (j) => {
    resume();
    jobs.begin(j);
  },
  onRace: (r, mode) => {
    resume();
    jobs.startRace(r, mode);
  },
  onCancel: () => (driving.test ? endTestDrive() : jobs.cancel()),
  onCloseBoard: resume,
  onDoneClose: resume,
  onMore: openBoard,
});
const fadeEl = document.createElement('div');
fadeEl.id = 'fade';
document.body.appendChild(fadeEl);
const jobs = createJobs({
  session,
  status,
  ui: jobUi,
  ghost,
  town: () => ({ graph: state.graph, places: state.places, homes: state.homes, parks: state.parks }),
  car: () => state.car,
  carY: () => heightAt(state.car.x, state.car.z),
  time: () => state.time,
  navigate: (t, o) => navigateTo(t, o),
  showRoute,
  clearNav,
  // A race's start: the screen to black and back, and the car put on the line.
  fade: (on) => fadeEl.classList.toggle('on', on),
  place: (at) => {
    state.car = { ...state.car, x: at.x, z: at.z, heading: at.heading, speed: 0, steer: 0, drift: 0, crash: 0, blocked: 0, deck: null };
    controls.setNotch(0);
    chase.reset(state.car, view.portrait(), heightAt, ceilingAt, solidAt);
  },
  pause: (on) => {
    state.running = !on;
    controls.clear();
  },
  // A race against others (group 8): the streets cleared of traffic and people, the rivals in the world.
  clearStreets: (on) => {
    if (state.traffic) state.traffic.setCount(on ? 0 : QUALITY[level].traffic);
    if (state.people) state.people.setCount(on ? 0 : QUALITY[level].people);
  },
  setRivals: (r) => {
    state.rivals = r;
    state.worldR = r ? withRivals(state.worldT || state.world, r) : null;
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
// The boat stations (Robin, 2026-11-30: "stations around the beaches where you can rent (or buy permanent
// vehicle) those to go in the water"): the station's shelf; a boat hired or his own is put in the water there.
doors.add('boats');
// A job of the marsh's own (Robin, 2026-11-30: "There are no jobs ... in the Everglades"): the alligator safari.
doors.add('safari');
doorHandlers.safari = (p) => startSafari(p);
// And on the sea: a race round buoys.
doors.add('buoys');
doorHandlers.buoys = (p) => startSafari(p, 'buoys');
// A beach buggy for five minutes, from a station on a beach (Robin, 2026-11-30: "Buggys etc should probably be moer
// convinent and easy on beaches than cars").
doors.add('buggy');
doorHandlers.buggy = (p) => {
  const r = session.act({ t: 'rentRide', model: 'buggy' });
  if (r.events.some((e) => e.t === 'refused')) return;
  testDrive('buggy', { seconds: RIDE_RENT_SECONDS, from: 'beach', place: p });
};
doorHandlers.boats = (p) => {
  state.boatPlace = p;
  openShop('boats');
};
const marinasView = createMarinasView(view.scene);
const animalsView = createAnimalsView(view.scene, { shadows: QUALITY[level].shadows });

// Life in the streets (step 13): the traffic and the people, drawn instanced.
const streetLife = createStreetLife(view.scene);
// The street's furniture that a car knocks over, and the traffic lights' lit lamps.
const thingsView = createThingsView(view.scene, look);
const coinsView = createCoinsView(view.scene);
// The trams, and the villa's green car on its drive (group 9).
const tramView = createTramView(view.scene);
let villaCar = null;
const hiddenModels = [];
const rampsView = createRampsView(view.scene);
// The juice (step 15): tyre marks, smoke, sparks.
const fx = createFx(view.scene);
const rain = createRain(view.scene);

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
// The evening's car meet (Robin, 2026-11-21: "car meetings are usually at big parkings like ica maxi etc"): from six
// to midnight by the game's clock the day's car park fills with cars and has a ring; outside those hours it is an
// ordinary car park again.
function updateMeet() {
  if (!state.town || !state.meetSpots) return;
  const hour = gameHour(session.state);
  const day = gameDay(session.state);
  const on = hour >= MEET_HOURS[0] && hour < MEET_HOURS[1] && state.meetSpots.length > 0;
  const key = on ? day : -1;
  if ((state.meet ? state.meet.day : -1) === key) return;
  if (state.meet) state.basePlaces = state.basePlaces.filter((p) => p !== state.meet.spot);
  state.meet = null;
  if (on) {
    const spot = meetSpot(state.meetSpots, day);
    state.meet = { day, spot, cars: meetCars(spot, state.town.id, day) };
    state.basePlaces.push(spot);
    status.toast(`${spot.name} i kväll! Den finns på kartan.`, 'level', 6000);
  }
  refreshPlaces();
}
doorHandlers.meetShow = (p) => {
  const r = session.act({ t: 'meet', town: state.town.id });
  const j = r.events.find((e) => e.t === 'meetJudged');
  if (j) {
    const names = ['Snyggast på träffen!', 'Tvåa på träffen', 'Trea på träffen'];
    if (j.place <= 3) status.celebrate(names[j.place - 1], `Plats ${j.place} av ${j.of}: +${kr(j.prize)}`);
    else status.toast(`Plats ${j.place} av ${j.of}. Tack för att du kom: +${kr(j.prize)}. Tvätta bilen och skruva på den till nästa gång!`, 'level', 6000);
  }
  placePanel.show(p, rowsFor(p, session.state, doors, placeCtx()));
};
// A hidden vehicle found: a minute and a half in it, from where he stands.
doorHandlers.hiddenDrive = (p) => testDrive(p.model, { seconds: 90, from: 'villa' });
// The villa's green car: a minute and a half in it, from where he stands.
doorHandlers.villaDrive = () => {
  if (villaCar) villaCar.visible = false;
  testDrive(state.villa.car, { seconds: 90, from: 'villa' });
};
// Blocket, opened at home: back to the home's panel when it shuts.
const blocket = createBlocket({
  session,
  onClose: () => {
    const p = state.blocketPlace;
    state.blocketPlace = null;
    if (p) placePanel.show(p, rowsFor(p, session.state, doors, placeCtx()));
    else resume();
  },
});

// The menus (step 10): the pause menu behind ☰, the settings.
const pauseMenu = createPauseMenu({
  resume,
  rescue: () => {
    rescue();
    resume();
  },
  map: openMap,
  jobs: openBoard,
  cars: () => openShop('cars'),
  achievements: () => achievementsUi.show(),
  range: () => (state.town && state.town.range && !state.town.skate ? openRangePanel() : enterRange()),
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
  // The sky held at an hour (not saved; the rules' clock runs on): see SKY_HOURS.
  sky: () => (state.skyHold === null || state.skyHold === undefined ? 'clock' : String(state.skyHold)),
  onSky: (v) => {
    state.skyHold = v === 'clock' ? null : Number(v);
    state.hour = state.skyHold === null ? gameHour(session.state) : state.skyHold;
    if (state.car) showClock();
  },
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
// The test ground (Robin, 2026-11-21: "a driving range you can go to through the menu, to test your vehicles. Also
// make options with some ramps and stuff to jump or skate"): its own place, entered from the start screen or the
// pause menu. There a vehicle is tried without a clock, petrol or wear, and nothing done counts for the save (it is
// a test drive that does not end). Any vehicle he owns or could buy may be tried; what an achievement still locks
// may not. Its panel picks the layout and the vehicle, and leads back to his town.
const rangeBtn = document.createElement('button');
rangeBtn.id = 'rangeBtn';
rangeBtn.type = 'button';
rangeBtn.dataset.ui = '';
rangeBtn.hidden = true;
rangeBtn.textContent = '🚗';
rangeBtn.setAttribute('aria-label', 'Byt fordon eller bana');
rangeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
rangeBtn.addEventListener('click', () => openRangePanel());
document.getElementById('hud').appendChild(rangeBtn);
/** The vehicle driven on the test ground: a test drive with no end. */
function rangeDrive(model) {
  driving.test = { model, until: Infinity, from: 'range' };
  setDriving(CAR_BY_ID[model], defaultLook(CAR_BY_ID[model]), {});
  carMesh.setWear(0, 1);
  driving.P = driving.base;
  jobUi.hideCard();
}
/** Back on the start line, standing still. */
function rangeRestart() {
  const sp = state.town.spawn;
  state.car = { ...newCar(sp), odometer: state.car ? state.car.odometer : 0 };
  state.fallUntil = 0;
  carMesh.fall(false);
  controls.setNotch(0);
  chase.reset(state.car, view.portrait(), heightAt, ceilingAt, solidAt);
}
/** What may be tried in a place: on the test ground all but boats, in the skate park boards, bicycles, kick-scooters. */
const rangeFits = (c, skate) => (skate ? SKATE_CLASSES.includes(c.cls) : !c.water);
async function enterRange(skate = false) {
  // The vehicle he was in, if it fits the place; else one of his own that does; else the first there is.
  let model = driving.test && driving.test.from === 'range' ? driving.test.model : session.car.model;
  if (!rangeFits(CAR_BY_ID[model], skate)) model = (session.state.cars.find((c) => rangeFits(CAR_BY_ID[c.model], skate)) || { model: [...CARS, ...ALL_RIDES].find((c) => rangeFits(c, skate) && !c.unlock).id }).model;
  await startTown(skate ? SKATE_ID : RANGE_ID);
  if (!state.town || !state.town.range) return;
  rangeBtn.textContent = skate ? '🛹' : '🚗';
  rangeDrive(model);
  status.toast(skate ? 'Skateparken: tryck på den runda lila knappen till vänster för att byta bräda eller cykel.' : 'Testbanan: tryck på den runda lila knappen till vänster för att byta fordon eller bana.', 'level', 5000);
}
function openRangePanel() {
  state.running = false;
  controls.clear();
  const s = session.state;
  const owned = new Set(s.cars.map((c) => c.model));
  // (Everything he owns or could buy; no boats, there is no water here. Mine.)
  const vehicles = [...CARS, ...ALL_RIDES].filter((c) => rangeFits(c, !!state.town.skate) && (owned.has(c.id) || !c.unlock || (s.unlocked || []).includes(c.id))).map((c) => ({ id: c.id, name: c.name, cls: c.cls, owned: owned.has(c.id) }));
  rangeUi.show({ vehicles, skate: !!state.town.skate, layout: rangeLayout(settings.rangeLayout), vehicle: driving.test ? driving.test.model : session.car.model });
}
const rangeUi = createRangeUi({
  onLayout: (l) => {
    applySetting({ rangeLayout: l });
    // (Each layout has its own start, on a road: the circuit's start line, or the yard's road by the ramps.)
    state.town.spawn = rangeSpawn(l);
    state.ramps = rangeRamps(l);
    rampsView.build(state.ramps, state.world.groundAt);
    rangeRestart();
    resume();
  },
  onVehicle: (id) => {
    rangeDrive(id);
    rangeRestart();
    resume();
  },
  onRestart: () => {
    rangeRestart();
    resume();
  },
  onLeave: () => startTown(session.state.town),
  onClose: () => resume(),
});
document.getElementById('rangeStartBtn').addEventListener('click', () => enterRange());
document.getElementById('skateStartBtn').addEventListener('click', () => enterRange(true));
// The achievements: from the pause menu (back to the road when closed) and from the start screen.
const achievementsUi = createAchievementsUi({ session, onClose: () => {
  if (state.car && document.getElementById('menu').hidden) resume();
} });
document.getElementById('achBtn').addEventListener('click', () => achievementsUi.show());
session.on((events, s) => {
  status.events(events);
  for (const e of events) {
    if (e.t === 'earned' && e.amount > 0 && e.why !== 'coins') sound.ui('cash');
    else if (e.t === 'paid' && e.amount > 0) sound.ui('buy');
    else if (e.t === 'levelUp') {
      setTimeout(() => sound.ui('level'), 350);
      status.celebrate(`Nivå ${e.level}!`, 'Nya bilar och bättre jobb väntar');
    }
    else if (e.t === 'refused') sound.ui('error');
    // An achievement done: what it was, and what it gave.
    else if (e.t === 'achievement') {
      const a = ACHIEVEMENT_BY_ID[e.id];
      const car = e.unlock ? CAR_BY_ID[e.unlock] : null;
      setTimeout(() => sound.ui('level'), 500);
      status.celebrate('Utmaning klar!', car ? `${a.name || car.name}: ${car.name} finns nu i bilhallen` : `${a.name}: +${kr(e.money)}`);
    }
    // The clock: a sleep moves the sky; the rent of the week.
    else if (e.t === 'slept') {
      state.hour = e.hour;
      if (state.town) {
        updateDay(0);
        showClock();
      }
    } else if (e.t === 'rentPaid') status.toast(e.late ? `Hyresskulden betald: ${kr(e.amount)}` : `Veckans hyra betald: ${kr(e.amount)}`, 'info', 4000);
    else if (e.t === 'rentDue') status.toast(`Du har inte råd med hyran (${kr(RENT_WEEK)}). Den dras från din nästa lön.`, 'warn', 6000);
    else if (e.t === 'ate') status.toast(`Mums! ${MEAL_BY_ID[e.meal].name}: ${MEAL_BY_ID[e.meal].note.toLowerCase()} i tio minuter.`, 'level', 3600);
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
  driving.base = physicsOf(entry, perf, CAR, look);
  driving.P = driving.base;
  driving.key = JSON.stringify([entry.id, look, perf]);
  carMesh.setCar(entry, look);
  // A small thing is followed from nearer, or it is a dot on the phone; a board's horn button is its jump.
  // (A long boat from further off, so all of it is seen.)
  chase.setNear(entry.shape.L > 8 ? 1 + (entry.shape.L - 8) * 0.11 : entry.ride === 'board' || entry.ride === 'kick' ? 0.6 : entry.ride && entry.shape.L < 3 ? 0.72 : entry.cls === 'monster' ? 1.3 : 1);
  applyView();
  hornBtn.textContent = entry.ride === 'board' ? '⤴' : '📯';
  hornBtn.setAttribute('aria-label', entry.ride === 'board' ? 'Hoppa' : 'Tuta');
  // Each car its own voice within its kind: a heavy one lower, a fast one higher, a quick one brighter.
  const st = entry.stats;
  // (A sport exhaust is deeper and brighter, a race one more so: Robin, 2026-11-21, "Exhausts that change the sound".)
  const exh = look.exhaust === 'race' ? { p: 0.86, b: 1.7 } : look.exhaust === 'sport' ? { p: 0.93, b: 1.3 } : { p: 1, b: 1 };
  sound.setEngine(engineOf(entry), { pitch: Math.max(0.6, Math.min(1.45, (1.3 - st.mass * 0.35 + (st.top - 150) / 600) * exh.p)), bright: Math.max(0.7, Math.min(2.2, (0.6 + st.accel / 20) * exh.b)), horn: hornOf(entry), pops: look.exhaust === 'race' ? 1 : look.exhaust === 'sport' ? 0.6 : engineOf(entry) === 'sporty' ? 0.22 : 0, turbo: TURBO.has(entry.id) }, soundOf(entry, look));
  // (Another vehicle: its engine is started.)
  if (entry.id !== startedId) sound.ignition();
  startedId = entry.id;
}
let startedId = null;
// True while he is out in a boat (`state.afloat` says which): the car waits at the station.
let boating = false;
/** The car the rules say is active, on the road (rebuilt only when it or its look or parts changed). */
function syncCar() {
  if (boating) return;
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
  // A meal for speed (group 6): a little more top speed and pull for its ten minutes.
  const meal = buffNow(session.state, Date.now());
  if (meal && meal.kind === 'speed') {
    P.accel *= 1 + meal.by * 2;
    P.maxSpeed *= 1 + meal.by;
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
// A gear changed on the keyboard: shown under the speed, and heard (Robin, 2026-12-01: "Make the car sound change
// when shifting gear").
let shownGear = 0;
// The traffic's cars that are beside him now, so each is heard going by once.
const passing = new WeakSet();
controls.onGear((g) => {
  hud.showGear(g);
  if (g !== shownGear) sound.shift(g > shownGear);
  shownGear = g;
});

const state = { index: null, town: null, world: null, car: null, group: null, kit: null, tiles: [], running: false, acc: 0, last: 0, shown: 0, hour: flags.hour !== null && !Number.isNaN(Number(flags.hour)) ? Number(flags.hour) : LOOKS.varm.startHour, time: 0, metres: 0, tick: 0, lastCrash: 0, graph: null, frameNo: 0, places: [], inPlace: null, placeHold: 0, leftPlace: null, homes: [], races: [], rainForced: q.has('rain') ? 1 : undefined };
// Where the GPS is taking the car: the target { x, z, name }, its route, the turns on it, the car's progress.
const nav = { target: null, route: null, turns: [], along: 0, left: 0, hint: 0, offFor: 0, routedAt: -10, arrivedAt: null, onArrive: null };
const frameLog = { times: new Float32Array(240), at: 0, n: 0 };
// The ground under the car, or the deck of the bridge it drove onto (never a bridge it passes under).
// (With what a ramp adds, on the ground: what drives up one and off its end is in the air.)
// (And a board on a rail stands on its bar.)
const heightAt = (x, z) => {
  if (!state.world) return 0;
  // In a boat: the water's surface (under a bridge and at a shore's very edge, the level it set out on).
  if (state.afloat) return state.world.waterAt(x, z) ?? state.afloat.level;
  const g = state.grind;
  if (g && overRail(g.rail, x, z)) return state.world.groundAt(g.rail.x, g.rail.z) + (g.rail.h || RAIL_H);
  return state.world.heightAt(x, z, state.car ? state.car.deck : null) + (state.ramps && !(state.car && state.car.deck) ? rampHeight(state.ramps.ramps, x, z) : 0) + (state.car && state.car.deck ? 0 : kerbLift(x, z));
};

/**
 * How high a pavement stands over its road at (x, z): the kerb's 9 cm on the strip beside a street, nothing on the
 * road, in a junction (the kerb is dropped there) or anywhere else. The car is drawn on it, a wheel at a time, so
 * it climbs the kerb with a small bump and no wheel sinks into the stones (my idea 7 of the eight, Robin,
 * 2026-12-13). Drawn only: the driving does not feel the kerb.
 */
function kerbLift(x, z) {
  const idx = state.kerbIndex;
  if (!idx) return 0;
  const n = idx.nearest(x, z, 12);
  if (!n) return 0;
  const r = n.road;
  if (r.b || (r.k !== 'street' && r.k !== 'major')) return 0;
  const half = r.w / 2;
  if (n.d < half || n.d > half + 1.6) return 0;
  if (idx.otherRoadNear(x, z, r, half + 7)) return 0;
  return KERB;
}

// How a ramp is ridden (sim/ramps.js says the rules): its back and sides stop what rolls into them; a slope takes
// a rider's speed going up and gives it back going down; and a rider at a quarter pipe's lip goes straight up,
// turns in the air (time for a trick) and comes down into the same ramp, rolling out the way a ball comes off a
// wall (Robin, 2026-12-22).
function rampRules(before) {
  const ramps = state.ramps && state.ramps.ramps;
  if (!ramps || !ramps.length || state.car.deck) {
    state.vert = null;
    return;
  }
  const rider = !!(driving.P && driving.P.hops);
  let v = state.vert;
  if (v) {
    v.t += DT;
    if (state.fallUntil || !rider) {
      state.vert = null;
      return;
    }
    // In the air over the lip: he drifts along it, turns, and does not go on over the back.
    const p = Math.min(1, v.t / Math.max(0.2, v.seconds));
    const half = v.ramp.w / 2 - 0.4;
    v.across = Math.max(-half, Math.min(half, v.across + v.side * DT));
    const along = v.ramp.len - 0.4;
    const x = v.ramp.x + v.ramp.fx * along + -v.ramp.fz * v.across;
    const z = v.ramp.z + v.ramp.fz * along + v.ramp.fx * v.across;
    const landed = v.t > 0.12 && !carMesh.flying;
    state.car = { ...state.car, x, z, heading: landed ? v.out : v.from + v.turn * (p * p * (3 - 2 * p)), speed: landed ? v.speed * 0.94 : 0.01, steer: 0, drift: 0, crash: before.crash, blocked: 0 };
    if (landed || v.t > v.seconds + 1) {
      state.vert = null;
      state.stickUntil = state.time + 0.9; // down the curve, on it
    }
    return;
  }
  const c = state.car;
  // A ledge: the back or the side of a ramp, met by the body's middle or by its nose (or its tail, backing). In
  // the air and high enough he comes down on top of it.
  const dir = c.speed < 0 ? -1 : 1;
  const reach = (driving.entry ? driving.entry.shape.wb / 2 : 0.5) + 0.15;
  const nx = Math.sin(c.heading) * reach * dir;
  const nz = -Math.cos(c.heading) * reach * dir;
  const ledge = rampLedge(ramps, before.x, before.z, c.x, c.z) || rampLedge(ramps, before.x + nx, before.z + nz, c.x + nx, c.z + nz);
  if (ledge && !(carMesh.flying && carMesh.height > heightAt(c.x + nx, c.z + nz) - 0.15)) {
    state.car = { ...c, x: before.x, z: before.z, speed: -c.speed * 0.15, blocked: c.speed >= 0 ? 1 : -1 };
    return;
  }
  if (!rider || state.fallUntil) return;
  const way = c.heading + (c.speed < 0 ? Math.PI : 0);
  if (Math.abs(c.speed) > 1.2) {
    const lip = lipOf(ramps, c.x, c.z, way);
    if (lip) {
      const f = lipFlight(lip.ramp, way, c.speed);
      if (!carMesh.flying) carMesh.hop(f.up);
      let turn = f.out - c.heading;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      state.vert = { ramp: lip.ramp, across: lip.across, side: f.side * 0.5, from: c.heading, turn, out: f.out, speed: Math.max(2.5, Math.abs(c.speed)), seconds: f.seconds, t: 0 };
      sound.ui('hop');
      return;
    }
  }
  // The slope's pull on a rider on the ground.
  if (!carMesh.flying) {
    const s = rampSlope(ramps, c.x, c.z, c.heading);
    if (Math.abs(s) > 0.03) state.car = { ...c, speed: c.speed + slopePull(s) * DT };
  }
}

// The grind (Robin, 2026-11-21: "there should be rails to grind on with the skateboard"): a board coming down
// over a rail, going more or less its way, lands on the bar and slides along it to its end; a tap jumps off.
// It keeps most of its speed, sparks fly, and the metres are told when it comes off. How it feels is mine.
function grind() {
  const rails = state.ramps && state.ramps.rails;
  if (!rails || !rails.length || !driving.entry || driving.entry.ride !== 'board') {
    state.grind = null;
    return;
  }
  let g = state.grind;
  if (!g) {
    if (!carMesh.flying || carMesh.vy > 0.5 || state.fallUntil || Math.abs(state.car.speed) < 2) return;
    const c = railCatch(rails, state.car.x, state.car.z, state.car.heading + (state.car.speed < 0 ? Math.PI : 0));
    if (!c) return;
    const top = state.world.groundAt(c.rail.x, c.rail.z) + (c.rail.h || RAIL_H);
    if (carMesh.height < top - 0.1) return; // not over the bar: he rides past it
    g = state.grind = { ...c, v: Math.max(3, Math.abs(state.car.speed)), from: c.u, landed: false, spark: 0 };
  }
  // Off it: a jump from the bar, or a fall.
  if ((g.landed && carMesh.flying && carMesh.vy > 1) || state.fallUntil) return endGrind();
  if (!carMesh.flying && !g.landed) {
    g.landed = true;
    sound.crash(0.12);
  }
  const n = railStep(g, DT);
  g.u = n.u;
  g.v = n.v;
  state.car = { ...state.car, x: n.x, z: n.z, heading: n.heading, speed: n.v, steer: 0, drift: 0 };
  if (g.landed) {
    g.spark += DT;
    if (g.spark > 0.09) {
      g.spark = 0;
      fx.sparks(n.x, heightAt(n.x, n.z) + 0.03, n.z, -Math.sin(n.heading), Math.cos(n.heading), 0.02);
    }
  }
  if (!n.on) endGrind();
}
function endGrind() {
  const g = state.grind;
  state.grind = null;
  if (!g || !g.landed) return;
  const m = Math.round(Math.abs(g.u - g.from) * 10) / 10;
  if (m < 1) return;
  status.toast(`Grind ${String(m).replace('.', ',')} m!`, 'level', 1500);
  if (!driving.test) session.act({ t: 'grind', metres: m });
}
// The open roof over a point (a canopy), for the camera to keep under.
const ceilingAt = (x, z) => (state.world ? state.world.ceilingAt(x, z) : null);
// The top of a building at a point, for the camera to keep out of it.
const solidAt = (x, z) => (state.world ? state.world.solidAt(x, z) : null);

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
  if (state.chunks) {
    view.scene.remove(state.group);
    state.chunks.dispose();
  }
  const t0 = performance.now();
  // The town's picture is made a square of 600 m at a time, near the car (view/town/chunks.js).
  state.chunks = createTownChunks(state.town, {
    quality: QUALITY[level],
    heightAt: state.world.groundAt,
    // (A town may have its own colours: Miami's.)
    look: state.town.look && LOOKS[state.town.look] ? getLook(state.town.look) : look,
    openSea: state.world.hasSea ? state.world.openSea : null,
    trees: state.world.trees,
    wild: state.wild,
    thicket: state.thicket,
    inSea: state.world.hasSea ? state.world.inSea : null,
    parked: state.world.parked,
    furniture: state.world.props,
    gone: (id) => !!state.things && state.things.isDown(id),
    signals: state.signals ? state.signals.poles : null,
  });
  state.group = state.chunks.group;
  state.kit = state.chunks.kit;
  view.scene.add(state.group);
  if (state.car) state.shown = state.chunks.ensure(state.car.x, state.car.z, view.drawDistance());
  state.buildMs = Math.round(performance.now() - t0);
}

async function startTown(id, { at = null } = {}) {
  sound.music(false);
  const entry = state.index && state.index.towns.find((t) => t.id === id);
  menu.say(`Laddar ${entry ? entry.name : id}…`);
  let town;
  try {
    town = id === RANGE_ID ? rangeTown(rangeLayout(settings.rangeLayout)) : id === SKATE_ID ? skateTown() : await loadTown(id);
  } catch (err) {
    menu.say(`Kunde inte ladda ${id}: ${err.message}`);
    errors.push(String(err));
    return;
  }
  state.town = town;
  state.afloat = null;
  boating = false;
  ashoreBtn.hidden = true;
  // The start screen's choice of town is free; the save follows the town being driven.
  // (The test ground is no town: the save stays where it was.)
  if (!town.range && session.state.town !== id) session.act({ t: 'travel', town: id, free: true });
  document.body.classList.toggle('range', !!town.range);
  rangeBtn.hidden = !town.range;
  if (driving.test) driving.test = null;
  state.graph = buildRoadGraph(town.roads);
  state.kerbIndex = roadIndex(town);
  state.world = buildWorld(town);
  state.basePlaces = placesOf(town, state.graph, (x, z) => !state.world.collide(x, z, 2).hit);
  // The sights to find and the made-up villa (group 9 of Robin's second list).
  const roomFor = (x, z) => !state.world.collide(x, z, 2).hit;
  state.sights = sightsOf(town, state.graph, roomFor);
  state.villa = villaOf(town, state.graph, roomFor);
  // The boat stations on the town's shores, each with its jetty.
  state.marinas = town.range ? [] : marinasOf(town, state.world, state.graph);
  state.basePlaces.push(...state.marinas);
  marinasView.build(state.marinas, state.world);
  // A warm town's own life: flamingos, alligators, mangroves, domino tables (sim/florida.js).
  state.wild = town.range ? [] : wildOf(town, state.world, state.graph, state.marinas);
  // A swamp's mangrove thickets: the tunnels he boats through (sim/thicket.js).
  state.thicket = town.range ? null : thicketOf(town, state.world, state.marinas);
  state.tables = state.wild.filter((w) => w.k === 'domino');
  state.gatorTotal = state.wild.filter((w) => w.k === 'gator').length;
  // The flamingos and alligators live, and they and the domino tables are in the way (sim/animals.js).
  state.safari = null;
  state.sandTold = false;
  // (So are a beach's camps and its lifeguards' towers, and to a boat the bathers.)
  const still = state.tables.map((t) => ({ x: t.x, z: t.z, r: 1.25 }));
  for (const w of state.wild) if (w.k === 'camp' || w.k === 'tower' || w.k === 'bpalm') still.push({ x: w.x, z: w.z, r: w.k === 'camp' ? BEACH.campR : w.k === 'tower' ? BEACH.towerR : BEACH.palmR });
  state.animals = createAnimals(state.wild, state.world, { seed: hash(`animals:${id}`), solids: still });
  state.seaTold = { dolphin: false, shark: false, circle: false };
  animalsView.clear();
  state.worldB = {
    onRoad: () => true,
    collide: (x, z, r) => {
      const a = state.world.collideBoat(x, z, r);
      let b = state.animals.pushOut(a.x, a.z, r);
      // (And at a thicket's trunk.)
      const t = state.thicket ? state.thicket.pushOut(b.x, b.z, r) : null;
      if (t && t.hit) b = t;
      return b.hit ? { x: b.x, z: b.z, hit: true, nx: b.nx, nz: b.nz } : a;
    },
  };
  state.basePlaces.push(...state.sights);
  if (state.villa) state.basePlaces.push(state.villa);
  // The roads to other towns, each a ring on the road at the map's edge.
  state.gates = town.range ? [] : gatesOf(town, state.graph, Object.fromEntries(((state.index && state.index.towns) || []).map((t) => [t.id, t.name])));
  state.basePlaces.push(...state.gates);
  if (villaCar) {
    view.scene.remove(villaCar);
    villaCar = null;
  }
  if (state.villa) {
    const c = state.villa.carAt;
    villaCar = new THREE.Mesh(lowCarGeometry(CAR_BY_ID[state.villa.car]), new THREE.MeshLambertMaterial({ color: CAR_BY_ID[state.villa.car].paint }));
    villaCar.position.set(c.x, state.world.groundAt(c.x, c.z), c.z);
    villaCar.rotation.y = -c.heading;
    view.scene.add(villaCar);
  }
  // The ramps on the squares and car parks, and the skatepark; the parks, for the ice-cream van and the mower.
  state.ramps = town.skate ? skateRamps() : town.range ? rangeRamps(rangeLayout(settings.rangeLayout)) : rampsOf(town, (x, z) => !state.world.collide(x, z, 1.5).hit);
  rampsView.build(state.ramps, state.world.groundAt);
  state.parks = parksOf(town, state.graph, roomFor);
  if (state.ramps.park && !town.skateparkAdded) {
    town.skateparkAdded = true;
    // (Its sign at the side of it, not in the middle of the ramps.)
    const sp = state.ramps.park;
    const p = { n: 'Skateparken', t: 'skatepark', x: sp.x + Math.cos(sp.heading) * (sp.w / 2 + 2.5), z: sp.z + Math.sin(sp.heading) * (sp.w / 2 + 2.5) };
    town.landmarks.push(p);
    if (town.places) town.places.push(p);
  }
  // The car parks where a meet can be held (the evening's is set by the clock: updateMeet).
  state.meetSpots = town.range ? [] : meetSpotsOf(town, (x, z) => !state.world.collide(x, z, 1.5).hit, state.ramps.ramps);
  state.meet = null;
  // The vehicles hidden far out (the achievements): each stands by its ring, with nobody on it.
  for (const m of hiddenModels) {
    view.scene.remove(m.group);
    m.dispose();
  }
  hiddenModels.length = 0;
  state.hidden = town.range ? [] : hiddenOf(town, state.graph, roomFor);
  state.basePlaces.push(...state.hidden);
  for (const h of state.hidden) {
    const entry = CAR_BY_ID[h.model];
    const m = entry.ride ? createRideModel(entry) : createCarModel(entry, defaultLook(entry), { env: view.envMap });
    if (m.doll) m.doll.group.visible = false;
    m.group.position.set(h.carAt.x, state.world.groundAt(h.carAt.x, h.carAt.z), h.carAt.z);
    m.group.rotation.y = -h.carAt.heading;
    view.scene.add(m.group);
    hiddenModels.push(m);
  }
  state.trams = createTrams(town, { seed: hash(`tram:${id}`), count: 3 });
  tramView.clear();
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
  // The street's furniture as things to knock over, and the junctions with traffic lights.
  state.things = createThings(state.world.props);
  // Money along the roads (Robin, 2026-11-23): rows of coins over the streets.
  const roadCoins = coinsOf(town, (x, z) => !state.world.collide(x, z, 0.6).hit);
  // (And off every boat station, rows of them on the water for a boat to take.)
  state.coins = createCoins(roadCoins.concat(seaCoinsOf(state.marinas, state.world, roadCoins.length)));
  state.purse = { kr: 0, n: 0, at: 0 };
  state.signals = buildSignals(town, state.graph, (x, z) => state.world.free(x, z, 0.3));
  thingsView.clear();
  buildMeshes();
  const free = (x, z) => !state.world.collide(x, z, 2).hit;
  // A big town has more homes to drive to and more houses for sale (the numbers were set for 5 km²).
  const roomy = Math.max(1, ((town.bounds.maxX - town.bounds.minX) * (town.bounds.maxZ - town.bounds.minZ)) / 5e6);
  state.homes = homesOf(town, state.graph, free, Math.round(500 * roomy));
  // The flat he rents from the start (Robin, 2026-11-20: a small flat on Lindövägen, parked on the street).
  state.rental = starterHome(town, state.homes);
  state.races = raceCourses(town, state.graph);
  state.townHouses = housesFor(town, state.homes, Math.round(14 * Math.min(4, roomy)));
  // The traffic and the people, as many as the quality allows; the player's car bumps into the cars too.
  state.traffic = createTraffic(state.graph, { seed: hash(`traffic:${id}`), count: town.range ? 0 : QUALITY[level].traffic, signals: state.signals, models: modelsOf(id) });
  state.people = createPeople(state.graph, town.spots || [], { seed: hash(`people:${id}`), count: town.range ? 0 : town.swamp || town.only === 'road' ? Math.min(6, QUALITY[level].people) : QUALITY[level].people });
  // (The cars of the evening's meet stand in the way too.)
  state.worldT = withAnimals(withTrams(withTraffic(withMeet(state.world, () => (state.meet ? state.meet.cars : [])), state.traffic), state.trams), state.animals);
  state.rivals = null;
  state.worldR = null;
  streetLife.clear();
  streetLife.setWarm(isWarm(town));
  sound.setPlace(town.swamp ? 'marsh' : state.world.hasSea && isWarm(town) ? 'sea' : null);
  fx.clear();
  jobs.cancel(true);
  state.leftPlace = null;
  state.inPlace = null;
  clearNav();
  state.baked = bakeTownMap(town);
  refreshPlaces();
  // The player's home, if it stands in this town; else the town's own start.
  const home = session.state.houses.find((h) => h.id === session.state.home && h.town === id);
  // By train he comes out at the station, by air at the airport (if the town has one), by road on the road in.
  const station = at === 'station' || at === 'airport' ? state.places.find((p) => p.kind === at) : null;
  const gate = at && at.startsWith('road:') ? state.gates.find((g) => g.to === at.slice(5)) : null;
  // (He was out in a boat when the page was last closed: he starts at that boat station.)
  const jetty = !at && settings.afloatAt && settings.afloatAt.town === id ? state.marinas.find((m) => m.id === settings.afloatAt.station) : null;
  if (settings.afloatAt) {
    settings.afloatAt = null;
    saveSettings(settings);
  }
  state.car = newCar(gate ? gate.arrive : jetty ? { x: jetty.sx, z: jetty.sz, heading: jetty.heading } : station ? { x: station.sx, z: station.sz, heading: station.heading } : home ? { x: home.x, z: home.z, heading: home.heading } : state.rental ? { x: state.rental.sx, z: state.rental.sz, heading: state.rental.heading } : town.spawn);
  // A ring the car starts in does not open until the car has left it.
  state.leftPlace = station || placeAt(state.places, state.car.x, state.car.z, 6);
  session.checkDay();
  // The sky follows the game's own clock (unless the link sets an hour, for a picture).
  if (flags.hour === null) state.hour = gameHour(session.state);
  showClock();
  syncCar();
  status.show(session.state, session.car);
  chase.reset(state.car, view.portrait(), heightAt, ceilingAt, solidAt);
  view.followLight(state.car.x, state.car.z);
  carMesh.update(state.car, 0, heightAt);
  state.shown = state.chunks.ensure(state.car.x, state.car.z, view.drawDistance());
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
    hud.hint(controls.mode() === 'stick' ? 'Håll tummen på spaken längst ner: högre upp kör fortare, åt sidan svänger du. Släpp så stannar bilen.' : 'Tryck GAS för att öka farten, BROMS för att sakta ner, håll BROMS för att stanna. Styr med vänster och höger sida.');
  }
  // On the Seven Mile Bridge: what it is, and his fastest over it.
  if (town.id === 'sevenmile') {
    const best = session.state.stats.bridgeTop || 0;
    setTimeout(() => hud.hint(`Sjumilabron: elva kilometer rakt fram över havet. ${best ? `Ditt rekord här: ${best} km/h.` : 'Hur fort vågar du?'}`), 1200);
  }
  state.bridgePeak = 0;
  // In the swamp: what there is to do there.
  if (town.swamp) setTimeout(() => hud.hint('Everglades: stanna i en ring med ⛵, hyr en sumpbåt och kör nära alligatorerna. Varje ny du hittar ger pengar.'), 1200);
  // The guided first fare for a new player, after the controls' hint.
  if (!town.range && !session.state.flags.tutorialDone && !jobs.active) {
    const first = jobs.firstFare();
    if (first) setTimeout(() => hud.hint(`Ditt första uppdrag: ${first.who} väntar på taxi. Följ den blå linjen och stanna i ringen.`), 6500);
  }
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
function openShop(kind) {
  state.running = false;
  controls.clear();
  // From the start screen: it steps aside for the turntable and comes back after.
  shopFromMenu = !document.getElementById('menu').hidden;
  if (shopFromMenu) menu.hide();
  hud.hide();
  controls.setVisible(false);
  if (kind === 'dealer') shop.openDealer(null, { town: state.town ? marketOf(state.town.id) : null });
  else if (kind === 'boats') shop.openBoats({ town: state.town ? marketOf(state.town.id) : null, only: state.town && state.town.swamp ? SWAMP_BOATS : null });
  else if (kind === 'garage') shop.openGarage();
  else if (kind === 'home') shop.openGarage({ home: true });
  else shop.openCars();
}

function shopClosed(drive = null, boat = null) {
  // A boat hired or his own, at a boat station: into the water with it.
  if (boat && boat.launch && state.boatPlace) {
    hud.show();
    controls.setVisible(true);
    launchBoat(boat.launch, state.boatPlace, boat.rented);
    return;
  }
  // Back to where the shop was opened from: the start screen, or the road. A vehicle picked goes straight to the
  // road from either (Robin, 2026-11-21: "you should go to driving that immideitly instead of staying in the menu").
  if (shopFromMenu || !state.car) {
    shopFromMenu = false;
    if (drive) {
      controls.setVisible(true);
      continueGame();
      status.toast(`Du kör nu ${drive}.`, 'level', 2200);
      return;
    }
    menu.show();
    return;
  }
  syncCar();
  effectivePhysics();
  hud.show();
  controls.setVisible(true);
  resume();
  if (drive) status.toast(`Du kör nu ${drive}.`, 'level', 2200);
}

/**
 * Out on the water (Robin, 2026-11-30): the boat lies off the station's jetty, its bow to the open water, and he
 * is in it; his car waits at the station's ring. A hired boat is his until he comes ashore.
 */
function launchBoat(model, station, rented = false) {
  const entry = CAR_BY_ID[model];
  jobs.cancel(true);
  clearNav();
  state.grind = null;
  state.afloat = { model, station, rented, level: state.world.waterAt(station.launch.x, station.launch.z) ?? state.world.seaLevel };
  // (A boat is not saved: if the page is loaded anew he is on land again, but at this station, not across town.)
  settings.afloatAt = { town: state.town.id, station: station.id };
  saveSettings(settings);
  boating = true;
  setDriving(entry, defaultLook(entry), {});
  carMesh.setWear(0, 1);
  driving.P = driving.base;
  state.car = newCar(station.launch);
  state.leftPlace = null;
  state.inPlace = null;
  controls.setNotch(0);
  chase.reset(state.car, view.portrait(), heightAt, ceilingAt, solidAt);
  view.followLight(state.car.x, state.car.z);
  carMesh.update(state.car, 0, heightAt);
  state.shown = state.chunks.ensure(state.car.x, state.car.z, view.drawDistance());
  status.toast(rented ? `Du hyr ${entry.name}. Kör tillbaka till en brygga när du vill gå iland.` : `Din ${entry.name} ligger i vattnet. Ha en fin tur!`, 'level', 4200);
  resume();
}

// ---- The alligator safari: from a swamp's boat station, in its airboat, five alligators to show the tourists
// before the clock runs out. Paid by the alligator, and more for all five (rules: `safari`). Mine.
const SAFARI = { count: 5, seconds: 240, reach: 15, from: 70, within: 1300 };
// The same on the sea: six buoys off a boat station, on its jet ski, two and a half minutes.
const BUOYS = { count: 6, seconds: 150, reach: 9 };

function startSafari(station, kind = 'safari') {
  if (state.safari || !state.animals) return;
  if (kind === 'buoys') {
    const targets = buoyCourse(station, state.world, BUOYS.count);
    if (!targets.length) {
      status.toast('Här finns ingen bana: vattnet är för trångt.', 'warn', 2600);
      return;
    }
    launchBoat('vattenskoter', station, true);
    state.safari = { kind, station, targets, seen: new Set(), left: BUOYS.seconds, total: targets.length, reach: BUOYS.reach };
    status.toast(`Bojlopp! Runda ${targets.length} bojar på ${String(BUOYS.seconds / 60).replace(".", ",")} minuter. Kör till de orange ringarna.`, 'level', 5200);
    return;
  }
  // Five of the marsh's alligators round the station, not the nearest five in a heap: every other one outward.
  const near = state.animals.list
    .filter((a) => a.k === 'gator' && !a.verge)
    .map((a) => ({ a, d: Math.hypot(a.x - station.launch.x, a.z - station.launch.z) }))
    .filter((o) => o.d > SAFARI.from && o.d < SAFARI.within)
    .sort((p, q) => p.d - q.d);
  const targets = near.filter((_, i) => i % 2 === 0).slice(0, SAFARI.count).map((o) => o.a);
  if (targets.length < 3) {
    status.toast('Inga alligatorer att visa här just nu.', 'warn', 2600);
    return;
  }
  launchBoat('sumpbat', station, true);
  state.safari = { kind, station, targets, seen: new Set(), left: SAFARI.seconds, total: targets.length, reach: SAFARI.reach };
  status.toast(`Alligatorsafari! Visa turisterna ${targets.length} alligatorer på ${SAFARI.seconds / 60} minuter. Kör till de gröna ringarna.`, 'level', 5200);
}

/** The rings of the alligators still to show. */
function safariSpots() {
  const sf = state.safari;
  if (!sf) return [];
  return sf.targets.filter((g) => !sf.seen.has(g.n)).map((g) => ({ id: `safari:${g.n}`, kind: sf.kind === 'buoys' ? 'buoy' : 'gatorSpot', sx: g.hx, sz: g.hz, scale: 1.7 }));
}

function updateSafari(dt) {
  const sf = state.safari;
  if (!sf) {
    // (In a boat in the marsh with no safari on: how many of its alligators he has found.)
    if (state.afloat && state.town.swamp && state.gatorTotal) {
      const town = state.town.id;
      if (state.gatorsFound === undefined || state.gatorsFoundOf !== session.state.gators.length) {
        state.gatorsFoundOf = session.state.gators.length;
        state.gatorsFound = session.state.gators.filter((id) => id.startsWith(`${town}:`)).length;
      }
      jobUi.card('🐊', 'Alligatorer', `${state.gatorsFound} av ${state.gatorTotal} hittade i träsket`, null, false);
    }
    return;
  }
  if (!state.afloat) {
    endSafari();
    return;
  }
  sf.left -= dt;
  const car = state.car;
  for (const g of sf.targets) {
    if (sf.seen.has(g.n) || Math.hypot(g.x - car.x, g.z - car.z) > sf.reach) continue;
    sf.seen.add(g.n);
    sound.ui(sf.kind === 'buoys' ? 'checkpoint' : 'coin');
    if (sf.seen.size < sf.total) status.toast(sf.kind === 'buoys' ? `🚩 Boj ${sf.seen.size} av ${sf.total}` : `🐊 Turisterna jublar! ${sf.seen.size} av ${sf.total}`, 'level', 2400);
  }
  if (sf.kind === 'buoys') jobUi.card('🚩', 'Bojlopp', `${sf.seen.size} av ${sf.total} bojar rundade`, Math.max(0, sf.left), sf.left < 30);
  else jobUi.card('🐊', 'Alligatorsafari', `${sf.seen.size} av ${sf.total} alligatorer visade`, Math.max(0, sf.left), sf.left < 30);
  if (sf.seen.size === sf.total || sf.left <= 0) endSafari();
}

function endSafari() {
  const sf = state.safari;
  if (!sf) return;
  state.safari = null;
  jobUi.hideCard();
  const buoys = sf.kind === 'buoys';
  const r = session.act({ t: 'safari', seen: sf.seen.size, total: sf.total, buoys });
  const paid = r.events.find((e) => e.t === 'safariPaid');
  if (!paid) status.toast(buoys ? 'Loppet är slut. Inga bojar den här gången.' : 'Safarin är slut. Inga alligatorer den här gången.', 'warn', 3600);
  else if (sf.seen.size === sf.total) status.celebrate(buoys ? 'Loppet klart!' : 'Safarin klar!', `${buoys ? `Alla ${sf.total} bojar` : `Alla ${sf.total} alligatorer`} · +${kr(paid.amount)}`);
  else status.toast(`${buoys ? 'Loppet' : 'Safarin'} är slut: ${sf.seen.size} av ${sf.total} ${buoys ? 'bojar' : 'alligatorer'}, +${kr(paid.amount)}.`, 'level', 4200);
}

/** Back on land at the jetty he is near (or, with none near, where he set out): in his own car at that station's ring. */
function goAshore() {
  if (!state.afloat) return;
  const at = marinaNear(state.marinas, state.car.x, state.car.z) || state.afloat.station;
  const was = state.afloat;
  state.afloat = null;
  boating = false;
  ashoreBtn.hidden = true;
  jobUi.hideCard();
  if (settings.afloatAt) {
    settings.afloatAt = null;
    saveSettings(settings);
  }
  syncCar();
  effectivePhysics();
  state.car = newCar({ x: at.sx, z: at.sz, heading: at.heading });
  state.leftPlace = at;
  controls.setNotch(0);
  chase.reset(state.car, view.portrait(), heightAt, ceilingAt, solidAt);
  view.followLight(state.car.x, state.car.z);
  carMesh.update(state.car, 0, heightAt);
  state.shown = state.chunks.ensure(state.car.x, state.car.z, view.drawDistance());
  status.toast(was.rented ? `Tack för turen! ${CAR_BY_ID[was.model].name} är tillbaka på ${at.name}.` : `Din båt ligger kvar vid ${at.name}.`, 'level', 3600);
}

/** A test drive (step 9): a minute in a car from the dealer, then back to the dealer with it on the turntable. */
function testDrive(model, { seconds = 60, from = 'dealer', place = null } = {}) {
  driving.test = { model, until: state.time + seconds, from, place };
  setDriving(CAR_BY_ID[model], defaultLook(CAR_BY_ID[model]), {});
  carMesh.setWear(0, 1);
  driving.P = driving.base;
  if (from === 'beach') status.toast(`Strandbuggyn är din i ${Math.round(seconds / 60)} minuter. Ut på sanden!`, 'level', 3600);
  else status.toast(`Provkör ${CAR_BY_ID[model].name} en minut!`, 'level', 2600);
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
  // From the villa: the car goes back to its drive, he is on the road where he stopped.
  if (t.from === 'villa') {
    status.toast('Provkörningen är slut. Lamborghinin finns i bilhallen när du har råd.', 'level', 4500);
    if (villaCar) villaCar.visible = true;
    controls.setNotch(0);
    return;
  }
  // A hired buggy goes back to its station: he is in his own car there.
  if (t.from === 'beach') {
    const st = t.place;
    if (st) {
      state.car = { ...state.car, x: st.sx, z: st.sz, heading: st.heading, speed: 0, steer: 0, deck: null };
      state.leftPlace = st;
      chase.reset(state.car, view.portrait(), heightAt, ceilingAt, solidAt);
    }
    controls.setNotch(0);
    status.toast(`Tack för turen! Buggyn står vid ${st ? st.name : 'stationen'} igen.`, 'level', 3600);
    return;
  }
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
  if ('stickSide' in patch) controls.setStickSide(settings.stickSide);
  if ('quality' in patch) {
    // "Auto" chosen: measured afresh from the top (the way back up after a slow moment took the picture down).
    // A level chosen by hand is drawn at its full size.
    forced = forcedLevel();
    if (settings.quality === 'auto') {
      settings.detected = null;
      auto.reset();
    }
    shrink = null;
    shrinking = true;
    if (scale !== 1 || settings.detectedScale) setScale(1);
    saveSettings(settings);
    const want = settings.quality === 'auto' ? 'high' : settings.quality;
    if (QUALITY[want] && want !== level) {
      level = want;
      view.setQuality(QUALITY[level]);
      if (state.town) buildMeshes();
      if (state.traffic) state.traffic.setCount(QUALITY[level].traffic);
      if (state.people) state.people.setCount(QUALITY[level].people);
    }
  }
  if ('fuelWear' in patch) effectivePhysics();
  if ('volume' in patch) sound.setVolumes(settings.volume);
}

/** A borrowed car (a car delivery, a test drive) gets none of the player's fuel use or wear. */
function borrowed() {
  return jobs.borrowed || !!driving.test || boating;
}

/** The picture's size (quality.js, SCALES); `keep` for next time too. */
function setScale(k, keep = true) {
  scale = k;
  view.setScale(k);
  if (!keep) return;
  settings.detectedScale = k === 1 ? null : k;
  saveSettings(settings);
}

/**
 * A shrink, judged by the first watch after it: one that made the picture no faster (the script is what is slow,
 * not the drawing) is taken back, and there is no more shrinking.
 */
function judgeShrink() {
  const { from, ms, keep } = shrink;
  shrink = null;
  if (auto.last < ms * 0.85) return;
  shrinking = false;
  setScale(from, keep);
  errors.push('en mindre bild gick inte fortare: full storlek igen');
}

/**
 * Makes the picture lighter (auto mode; Robin, 2026-12-11: "Its laggy like crazy on pc"): a level down with the
 * props' density rebuilt; and under the lowest level a smaller picture. `far` is a very slow picture (about twelve
 * a second and worse): the lowest level at once, then the smallest picture at once. `keep` (what the watch found
 * early, about the device itself) is kept for next time; a step for a slow moment later is for this drive only.
 */
function stepDown(far = false, keep = true) {
  if (level === 'low') {
    const next = far ? SCALES[SCALES.length - 1] : smaller(scale);
    if (!shrinking || shrink || next === scale) return;
    shrink = { from: scale, ms: auto.last, at: auto.watches, keep };
    setScale(next, keep);
    errors.push(`bilden förminskad till ${Math.round(scale * 100)} %`);
    return;
  }
  level = far ? 'low' : lower(level);
  view.setQuality(QUALITY[level]);
  if (keep) {
    settings.detected = level;
    saveSettings(settings);
  }
  if (state.town) buildMeshes();
  if (state.traffic) state.traffic.setCount(QUALITY[level].traffic);
  if (state.people) state.people.setCount(QUALITY[level].people);
  errors.push(`kvalitet sänkt till ${QUALITY[level].name}`);
}

/** The height of a road's surface at (x, z): a bridge's deck for a bridge, else the ground. */
function roadHeight(x, z, road) {
  if (road && road.b && road.deck) return state.world.heightAt(x, z, road);
  return state.world.groundAt(x, z);
}

/** Sets the GPS to a target { x, z, name }: the route from the car, the line, the turns. False when no way there. */
function navigateTo(target, { quiet = false, onArrive = null } = {}) {
  const car = state.car;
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
  const car = state.car;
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
  const car = state.car;
  // In a boat no place opens: only the way ashore, when a jetty is near.
  if (state.afloat) {
    state.inPlace = null;
    state.placeHold = 0;
    rings.update(dt, car.x, car.z, roadHeight, safariSpots(), null);
    ashoreBtn.hidden = !marinaNear(state.marinas, car.x, car.z);
    return;
  }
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

/**
 * The record on the Seven Mile Bridge: the fastest he has been on its road. A run's best is kept when he has
 * slowed a little from it (so one run is one record, not a hundred).
 */
function updateBridgeRecord() {
  if (!state.town || state.town.id !== 'sevenmile' || state.afloat || driving.test || !state.car) return;
  const v = state.car.onRoad ? Math.abs(state.car.speed) : 0;
  if (v > state.bridgePeak) {
    state.bridgePeak = v;
    return;
  }
  if (state.bridgePeak < 8 || v > state.bridgePeak - 2.5) return;
  const kmh = Math.round(state.bridgePeak * 3.6);
  state.bridgePeak = v;
  const r = session.act({ t: 'bridgeTop', kmh });
  const rec = r.events.find((e) => e.t === 'bridgeRecord');
  if (rec && rec.before > 0) status.toast(`🌉 Nytt rekord på Sjumilabron: ${rec.kmh} km/h! (Förra: ${rec.before})`, 'level', 3600);
  else if (rec) status.toast(`🌉 Din första fart på Sjumilabron: ${rec.kmh} km/h. Slå den!`, 'level', 3600);
}

/**
 * The alligators (Robin, 2026-11-30: "scout for crocodiles"): one he comes near for the first time is found, for
 * a little money; looked for three times a second.
 */
function updateGators(dt) {
  if (!state.gatorTotal || !state.car || !state.running) return;
  state.gatorAt = (state.gatorAt || 0) + dt;
  if (state.gatorAt < 0.3) return;
  state.gatorAt = 0;
  const town = state.town.id;
  const seen = new Set();
  for (const id of session.state.gators) if (id.startsWith(`${town}:`)) seen.add(Number(id.slice(town.length + 1)));
  const g = gatorNear(state.animals.list, state.car.x, state.car.z, seen);
  if (!g) return;
  const r = session.act({ t: 'gator', id: `${town}:${g.id}`, croc: !!g.croc, total: state.gatorTotal });
  const f = r.events.find((e) => e.t === 'gatorFound');
  if (f) status.toast(`${g.croc ? '🐊 En krokodil! De är sällsynta.' : '🐊 En alligator!'} ${f.found} av ${f.total} i ${state.town.name}`, 'level', 3200);
  if (r.events.some((e) => e.t === 'gatorsAll')) status.celebrate('Alla alligatorer!', `Du har hittat varenda en i ${state.town.name}`);
}

function placeCtx() {
  const here = state.index ? state.index.towns.find((t) => t.id === state.town.id) : null;
  // (By air to another country, and to or from a town with no railway: Key West.)
  const rails = (t) => !t.stats || t.stats.rails > 0;
  const towns = state.index && here ? state.index.towns.filter((t) => t.id !== here.id && t.only !== 'road').map((t) => ({ id: t.id, name: t.name, far: t.country !== here.country || !rails(t) || !rails(here) })) : [];
  return { now: Date.now(), towns, airport: !!(state.places && state.places.some((p) => p.kind === 'airport')), sights: state.sights ? state.sights.length : 0, meetCars: state.meet ? state.meet.cars.length : 0 };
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
  state.car = { ...state.car, speed: 0 };
  // A sight stopped at for the first time is found: a reward, and one more of the town's.
  if (p.kind === 'sight' && !session.state.sights.includes(p.id)) {
    const r = session.act({ t: 'sight', id: p.id, total: state.sights.length });
    const f = r.events.find((e) => e.t === 'sightFound');
    if (f) status.toast(`Du hittade ${p.name}! ${f.found} av ${f.total} sevärdheter.`, 'level', 4000);
    if (r.events.some((e) => e.t === 'sightsAll')) status.celebrate('Alla sevärdheter!', 'Du kan stan utan och innan');
  }
  // A hidden vehicle stopped at for the first time is found: its achievement unlocks it at the dealer.
  if (p.kind === 'hidden' && !session.state.found.includes(p.model)) {
    const r = session.act({ t: 'found', id: p.model });
    const f = r.events.find((e) => e.t === 'foundHidden');
    if (f) status.toast(`Du hittade en ${CAR_BY_ID[p.model].name.toLowerCase()}! ${f.found} av ${f.total} gömda fordon.`, 'level', 5000);
  }
  placePanel.show(p, rowsFor(p, session.state, doors, placeCtx()));
  sound.ui('door');
}

function placeAction(key, p) {
  if (['refuel', 'wash', 'snack', 'repair', 'hotel'].includes(key)) {
    const r = session.act({ t: key });
    const ok = !r.events.some((e) => e.t === 'refused');
    if (ok && key === 'hotel') status.toast('God morgon! Klockan är sju.', 'level', 3000);
    if (ok && key === 'snack') status.toast('Mums! Bilen känns piggare en minut.', 'level', 2600);
    if (ok) effectivePhysics();
    placePanel.update(rowsFor(p, session.state, doors, placeCtx()));
    return;
  }
  // Home: sleep to one of four hours, the garage, Blocket, the rent (groups 5 and 6 of Robin's second list).
  const again = () => placePanel.update(rowsFor(p, session.state, doors, placeCtx()));
  if (key === 'back') return again();
  if (key === 'sleep') return placePanel.update(sleepRows());
  if (key.startsWith('sleep:')) {
    const until = Number(key.slice(6));
    const r = session.act({ t: 'sleep', until, rented: !!p.rented });
    if (!r.events.some((e) => e.t === 'refused')) status.toast(`${until === 6 ? 'God morgon' : until === 12 ? 'Utvilad' : until === 18 ? 'God kväll' : 'Midnatt'}! Klockan är ${String(until % 24).padStart(2, '0')}:00.`, 'level', 3000);
    return again();
  }
  if (key === 'meal') return placePanel.update(mealRows(session.state));
  if (key.startsWith('meal:')) {
    const r = session.act({ t: 'meal', id: key.slice(5) });
    if (!r.events.some((e) => e.t === 'refused')) effectivePhysics();
    return again();
  }
  if (key === 'rent') {
    session.act({ t: 'payRent' });
    return again();
  }
  if (key === 'endRental') {
    const r = session.act({ t: 'endRental' });
    if (!r.events.some((e) => e.t === 'refused')) {
      status.toast('Lägenheten är uppsagd. Ingen mer hyra.', 'level', 3500);
      refreshPlaces();
    }
    return again();
  }
  if (key === 'blocket') {
    placePanel.hide();
    state.blocketPlace = p;
    blocket.show();
    return;
  }
  if (key === 'homeGarage') {
    placePanel.hide();
    closePlace(p);
    openShop('home');
    return;
  }
  if (key === 'buyHouse') {
    if (buyHouse(p)) {
      const np = state.places.find((x) => x.id === p.id);
      placePanel.show(np, rowsFor(np, session.state, doors, placeCtx()));
    }
    return;
  }
  if (key === 'setHome') {
    session.act({ t: 'setHome', id: p.id });
    refreshPlaces();
    const np = state.places.find((x) => x.id === p.id);
    status.toast('Här startar du nästa gång.', 'level', 2600);
    placePanel.show(np, rowsFor(np, session.state, doors, placeCtx()));
    return;
  }
  if (key === 'cars') {
    placePanel.hide();
    closePlace(p);
    openShop('cars');
    return;
  }
  if (key.startsWith('train:')) {
    const to = placeCtx().towns.find((t) => t.id === key.slice(6));
    if (!to) return;
    const r = session.act({ t: 'travel', town: to.id, far: to.far });
    if (r.events.some((e) => e.t === 'refused')) return;
    placePanel.hide();
    // (By air he comes out at the town's airport, or its own start; by train at its station.)
    startTown(to.id, { at: to.far ? 'airport' : 'station' });
    return;
  }
  if (key.startsWith('road:')) {
    const from = state.town.id;
    const r = session.act({ t: 'travel', town: p.to, road: true });
    if (r.events.some((e) => e.t === 'refused')) return;
    placePanel.hide();
    startTown(p.to, { at: `road:${from}` });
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
  if (state.afloat) {
    status.toast('Jobben väntar på land. Gå iland vid en brygga först.', 'info', 3000);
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
  // On the test ground and in the skate park: back to the start, which faces the place (Robin, 2026-12-22: after
  // a fall "the char started outside facing away from the park. He should face the park").
  if (state.town && state.town.range) {
    rangeRestart();
    state.stuckFor = 0;
    state.offFor = 0;
    rescueBtn.hidden = true;
    return true;
  }
  // In a boat: back to open water off the nearest jetty.
  if (state.afloat) {
    const all = (state.marinas || []).slice().sort((a, b) => Math.hypot(a.launch.x - state.car.x, a.launch.z - state.car.z) - Math.hypot(b.launch.x - state.car.x, b.launch.z - state.car.z));
    const m = all[0] || state.afloat.station;
    state.car = newCar(m.launch);
    state.stuckFor = 0;
    state.slowFor = 0;
    state.touchedAt = -99;
    controls.setNotch(0);
    chase.reset(state.car, view.portrait(), heightAt, ceilingAt, solidAt);
    rescueBtn.hidden = true;
    return true;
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
  // His rented flat is his home until he sets another.
  const rental = state.rental && session.state.rental.on ? [{ ...state.rental, home: !session.state.houses.some((h) => h.id === session.state.home && h.town === id), kindName: 'Din lägenhet · hyrd' }] : [];
  state.places = [...state.basePlaces, ...rental, ...houses];
  rings.setPlaces(state.places);
  const mapPlaces = [...(state.town.places || state.town.landmarks), ...houses.map((h) => ({ n: h.name, t: h.kind, x: h.x, z: h.z })), ...(state.meet ? [{ n: state.meet.spot.name, t: 'meet', x: state.meet.spot.x, z: state.meet.spot.z }] : [])];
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
  houseList.show(forSale, session.state.money, state.car, session.state.houses.length);
}

/** The traffic and the people moved (in steps of at most 1/30 s) and drawn. */
function updateStreetLife(dt) {
  if (!state.traffic) return;
  const car = state.car;
  // (A bicycle or a board throws nobody: people only jump out of its way.)
  state.people.setVehicle(driving.entry.shape.W, driving.entry.shape.L, !!driving.entry.ride);
  let rem = Math.min(dt, 1);
  // (The life of the sea knows a boat from a car: the dolphins run with one, a shark circles one.)
  const seen = state.afloat ? { x: car.x, z: car.z, speed: car.speed, heading: car.heading, afloat: true } : car;
  while (rem > 1e-6) {
    const h = Math.min(rem, 1 / 30);
    state.people.step(h, car);
    state.animals.step(h, seen);
    // (The traffic waits for an alligator crossing the road as it does for a person.)
    const gators = state.animals.onRoad();
    state.traffic.step(h, car, gators.length ? state.people.onRoad().concat(gators) : state.people.onRoad());
    state.trams.step(h, car);
    rem -= h;
  }
  // A car of the traffic going by the other way: a whoosh as it passes (Robin, 2026-12-22: "driving sounds").
  for (const t of state.traffic.cars) {
    const near = (t.x - car.x) ** 2 + (t.z - car.z) ** 2 < 81;
    if (near && !passing.has(t)) {
      const rel = Math.hypot(t.dx * t.v - Math.sin(car.heading) * car.speed, t.dz * t.v - Math.cos(car.heading) * car.speed);
      if (rel > 14) sound.passby(Math.min(1, (rel - 14) / 30));
    }
    if (near) passing.add(t);
    else passing.delete(t);
  }
  // The cars of the traffic, and a race's rivals with them.
  const carHeight = (c) => (c.rival ? state.world.groundAt(c.x, c.z) : roadHeight(c.x, c.z, state.graph.edges[c.e].road));
  let onStreet = state.rivals ? state.traffic.cars.concat(state.rivals.cars) : state.traffic.cars;
  if (state.meet) onStreet = onStreet.concat(state.meet.cars);
  streetLife.cars(onStreet, carHeight);
  streetLife.lights(onStreet, carHeight, view.light() ? view.light().night : 0);
  tramView.update(state.trams.trams, state.world.heightAt);
  thingsView.update(state.things, car.x, car.z, state.world.groundAt, state.time);
  coinsView.update(state.coins, car.x, car.z, state.time, state.world.groundAt);
  thingsView.signals(state.signals, state.traffic.time, car.x, car.z, state.world.groundAt);
  // Somebody thrown by the car: a thump and a small shake (the sound is the bump's, quieter; mine, Arthur, GD).
  for (const hit of state.people.takeHits()) {
    sound.crash(Math.min(0.4, 0.12 + hit.v * 0.012));
    chase.shake(Math.min(0.16, 0.04 + hit.v * 0.004));
    fx.sparks(hit.x, state.world.groundAt(hit.x, hit.z) + 0.9, hit.z, 0, 0, 0.1);
  }
  streetLife.people(state.people.people, state.world.groundAt, dt, view.camera.position);
  animalsView.update(state.animals, view.camera.position, state.world.groundAt, leapSplash);
  updateSeaLife();
}

/** Where a leaping dolphin breaks the water: white water flies. */
function leapSplash(x, y, z, k) {
  for (let i = 0; i < 4; i++) fx.spray(x + (Math.random() - 0.5) * 0.9, y, z + (Math.random() - 0.5) * 0.9, 0.9 * k, 0.5 + Math.random() * 0.8);
}

// The first time he is near the dolphins and near a shark in a town, a word about them (Robin, 2026-11-30: "Add
// some life in the water like dolphins and sharks").
const seaScratch = [];
function updateSeaLife() {
  const told = state.seaTold;
  if (!told || !state.car || (told.dolphin && told.shark && told.circle)) return;
  state.seaLook = (state.seaLook || 0) + 1;
  if (state.seaLook % 20) return;
  for (const a of state.animals.near(state.car.x, state.car.z, 70, seaScratch)) {
    if (a.k === 'dolphin' && !told.dolphin && a.alt > 0) {
      told.dolphin = true;
      status.toast(state.afloat ? 'Delfiner! Kör fort, så simmar de med båten och hoppar.' : 'Delfiner i vattnet! I en båt som kör fort simmar de med.', 'level', 5200);
      return;
    }
    if (a.k !== 'shark' || a.depth > 0.4) continue;
    const d = Math.hypot(a.x - state.car.x, a.z - state.car.z);
    if (!told.shark && d < 45) {
      told.shark = true;
      status.toast('En haj! Fenan skär genom vattnet.', 'level', 4200);
      return;
    }
    if (!told.circle && a.state === 'circle' && d < 16) {
      told.circle = true;
      status.toast('Hajen cirklar runt båten…', 'warn', 4200);
      return;
    }
  }
}

function openMap() {
  if (!state.car) return;
  state.running = false;
  controls.clear();
  mapScreen.show(state.car, nav.route, nav.target);
}

function resumeFromMap() {
  mapScreen.hide();
  controls.clear();
  state.running = true;
}

function step(input) {
  const before = state.car;
  // Off a bicycle, a board or a moped after a hard hit: a moment on the ground, then up again.
  if (state.fallUntil) {
    if (state.time < state.fallUntil) input = { ...input, steer: 0, cruise: 0, stop: true };
    else {
      state.fallUntil = 0;
      carMesh.fall(false);
    }
  }
  // The race's countdown: the car stands at the start.
  if (jobs.holdCar) input = { ...input, cruise: 0, stop: true };
  state.cruise = input.cruise;
  // A boat: the water is its road, the shores its walls; nothing of the street reaches it.
  if (state.afloat) {
    state.car = stepCar(before, input, DT, state.worldB, driving.P);
    if (state.car.crash > before.crash + 0.12 && state.time - state.lastCrash > 0.6) {
      state.lastCrash = state.time;
      sound.crash(state.car.crash * 0.6);
      chase.shake(Math.min(0.2, 0.04 + state.car.crash * 0.2));
    }
    const asksB = Math.abs(input.cruise || 0) > 0.5 && !input.stop;
    state.stuckFor = asksB && Math.abs(state.car.speed) < 0.3 ? (state.stuckFor || 0) + DT : 0;
    state.offFor = 0;
    // (The coins on the water are taken as the road's are.)
    if (state.coins) {
      const got = state.coins.collect(state.car.x, state.car.z, COIN.reach * 1.4, state.time);
      if (got.length) {
        state.purse.kr += worth(got);
        state.purse.n += got.length;
        state.purse.at = state.time;
        sound.ui(got.some((c) => c.big) ? 'coinBig' : 'coin');
      }
      if (state.purse.kr && (state.time - state.purse.at > 0.45 || state.purse.n >= 20)) {
        session.act({ t: 'loot', amount: state.purse.kr, coins: state.purse.n });
        state.purse = { kr: 0, n: 0, at: state.time };
      }
    }
    return;
  }
  state.car = stepCar(before, input, DT, state.worldR || state.worldT || state.world, driving.P);
  // On the sand in a car that is not made for it: he is told once a town what is.
  if (state.car.sand && !state.sandTold && !driving.test && driving.P.sandFactor < driving.P.offRoadFactor * 0.8 && Math.abs(state.car.speed) > 1) {
    state.sandTold = true;
    status.toast('Sanden är tung för den här bilen. En strandbuggy, fyrhjuling eller jeep flyger fram här: hyr en buggy vid en båtstation på stranden.', 'info', 6000);
  }
  // An alligator run into turns its jaws to the car; he is told once what moves it.
  const bit = state.animals ? state.animals.takeHit() : null;
  if (bit && Math.abs(before.speed) > 2.5 && state.time - (state.bitAt ?? -9) > 5) {
    state.bitAt = state.time;
    status.toast(bit.croc ? '🐊 Krokodilen högg efter bilen! Tuta, så flyttar den sig.' : '🐊 Alligatorn högg efter bilen! Tuta, så flyttar den sig.', 'warn', 3000);
  }
  rampRules(before);
  grind();
  // The street's furniture (Robin, 2026-11-20: "street details you can knock down"): a cone flies, a lamp post
  // comes down and costs speed; slowly, a post stands and stops the car.
  if (state.things && !(driving.P.hops && carMesh.flying)) {
    const th = state.things.hit(state.car, driving.P);
    state.car = th.car;
    const down = th.hits.filter((h) => !h.stood).length;
    if (down && !driving.test) session.act({ t: 'knocked', n: down });
    for (const h of th.hits) {
      if (h.stood) continue;
      if (h.k === 'lamp') hideLamp(state.group, h.id);
      // What a thing drops (Robin, 2026-11-23: "Make them occasionally drop money").
      if (h.money) {
        session.act({ t: 'loot', amount: h.money });
        fx.sparks(h.x, heightAt(h.x, h.z) + 0.8, h.z, 0, 0, 0.25);
      }
      if (!THINGS[h.k].falls) sound.knock(h.k);
      else fx.sparks(h.x, heightAt(h.x, h.z) + 0.6, h.z, Math.sin(state.car.heading), -Math.cos(state.car.heading), h.k === 'lamp' ? 0.7 : 0.3);
    }
    state.things.step(DT, state.world.collide);
  }
  // The coins along the road: taken by driving through them; paid a row at a time.
  if (state.coins) {
    const got = state.coins.collect(state.car.x, state.car.z, COIN.reach, state.time);
    if (got.length) {
      state.purse.kr += worth(got);
      state.purse.n += got.length;
      state.purse.at = state.time;
      sound.ui(got.some((c) => c.big) ? 'coinBig' : 'coin');
    }
    if (state.purse.kr && (state.time - state.purse.at > 0.45 || state.purse.n >= 20)) {
      session.act({ t: 'loot', amount: state.purse.kr, coins: state.purse.n });
      state.purse = { kr: 0, n: 0, at: state.time };
    }
  }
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
    // A small vehicle's own crash (Robin, 2026-11-20: "their own type of ... crash physics"): a hard hit and the
    // rider is off, the vehicle on its side, for a second and a half.
    if (driving.P.light && state.car.crash > 0.3 && !state.fallUntil) {
      state.fallUntil = state.time + 1.5;
      state.car = { ...state.car, speed: 0 };
      controls.setNotch(0);
      carMesh.fall(true);
      status.toast('Aj! Du ramlade.', 'warn', 1800);
    }
  }
}

/** Once a second: the distance driven to the rules (fuel, dirt, km), the car's state into its physics and its paint. */
function everySecond() {
  if (state.metres > 0.5) {
    if (!borrowed()) session.act({ t: 'drove', m: state.metres, fuelWear: settings.fuelWear });
    state.metres = 0;
  }
  // The game's clock: the hours driven go to the rules (the rent's weeks), a few times a minute.
  state.clockOwed = (state.clockOwed || 0) + 1 / 120;
  state.meetCheck = (state.meetCheck || 0) + 1;
  if (state.meetCheck % 60 === 0) updateMeet();
  if (state.town && state.town.range) state.clockOwed = 0; // the game's clock stands still on the test ground
  if (state.clockOwed >= 0.04) {
    session.act({ t: 'tick', hours: state.clockOwed });
    state.clockOwed = 0;
  }
  effectivePhysics();
  const c = session.car;
  if (!borrowed()) carMesh.setWear(c.dirt, c.condition);
  status.show(session.state, c);
  showClock();
}

/** The small clock: the day, the time, and a meal's minutes left. */
function showClock() {
  const h = Math.floor(state.hour);
  const m = Math.floor((state.hour - h) * 60);
  const meal = buffNow(session.state, Date.now());
  const fed = meal ? ` · ${MEAL_BY_ID[meal.meal].icon} ${Math.max(1, Math.ceil((meal.until - Date.now()) / 60000))} min` : '';
  status.clock(`Dag ${gameDay(session.state) + 1} · ${String(h).padStart(2, '0')}:${String(m - (m % 5)).padStart(2, '0')}${fed}`);
}

/** The time of day: one game hour every two real minutes; the sky, the light, the windows and lamps, the headlights. */
function updateDay(dt) {
  state.hour = state.skyHold !== null && state.skyHold !== undefined ? state.skyHold : (state.hour + dt / 120) % 24;
  state.time += dt;
  const light = view.setDay(state.hour, dt);
  setTownNight(state.kit, light.night, state.time);
  // The weather: a shower on some days, wet roads a while after (looks only; `dev.rain(k)` and ?rain=1 force it).
  const weather = state.rainForced !== undefined ? { rain: state.rainForced, wet: state.rainForced > 0 ? 1 : 0 } : weatherAt(gameDay(session.state), state.hour);
  setTownWeather(weather.wet, light.horizon);
  rain.update(dt, view.camera, weather.rain);
  view.setRain(Math.max(weather.rain, weather.wet * 0.35));
  state.wet = weather.wet;
  carMesh.setNight(light.night);
  state.night = light.night;
  // The lights' button is only there when the lights matter: from dusk to dawn.
  document.body.classList.toggle('dark', light.night > 0.3);
  sound.setDay(light.night < 0.5);
}

/** The juice each frame: marks and smoke in a slide, a thump and a shake on a hard landing. */
function updateFx(dt, landed) {
  const car = state.car;
  // The cigars at the domino tables near him smoke: a wisp from one of them every third of a second.
  if (state.tables && state.tables.length) {
    state.smokeAt = (state.smokeAt || 0) + dt;
    if (state.smokeAt > 0.33) {
      state.smokeAt = 0;
      state.smokeN = (state.smokeN || 0) + 1;
      for (const t of state.tables) {
        if (Math.abs(t.x - car.x) > 55 || Math.abs(t.z - car.z) > 55) continue;
        const c = t.cigars[state.smokeN % t.cigars.length];
        fx.smoke(c[0], state.world.groundAt(t.x, t.z) + c[1] + 0.06, c[2]);
      }
      // (And the cigars of the walkers near him.)
      if (state.people && state.smokeN % 2 === 0) {
        for (const p of state.people.people) {
          if (Math.abs(p.x - car.x) > 32 || Math.abs(p.z - car.z) > 32) continue;
          const l = streetLife.look(p.id);
          if (l && l.cigar) fx.smoke(p.x + Math.sin(p.heading) * 0.3, state.world.groundAt(p.x, p.z) + 1.5 * (l.h || 1), p.z - Math.cos(p.heading) * 0.3);
        }
      }
    }
  }
  const sh = driving.entry.shape;
  // A boat leaves white water: foam off its stern, and spray off its bow when it is fast.
  if (state.afloat) {
    fx.update(dt, [], 0, 0, false);
    const v = Math.abs(car.speed);
    state.wakeAt = (state.wakeAt || 0) + dt * Math.min(1, v / 6);
    if (v > 1 && state.wakeAt > 0.07) {
      state.wakeAt = 0;
      const fxh = Math.sin(car.heading);
      const fzh = -Math.cos(car.heading);
      const y = state.afloat.level + 0.12;
      const k = Math.min(2.2, 0.5 + v / 12) * Math.min(1.6, 0.6 + sh.W / 3);
      for (const s of [-1, 1]) fx.spray(car.x - fxh * sh.L * 0.48 + Math.cos(car.heading) * s * sh.W * 0.3, y, car.z - fzh * sh.L * 0.48 + Math.sin(car.heading) * s * sh.W * 0.3, k * 0.8, 0.08);
      if (v > 12) for (const s of [-1, 1]) fx.spray(car.x + fxh * sh.L * 0.2 + Math.cos(car.heading) * s * sh.W * 0.5, y + 0.1, car.z + fzh * sh.L * 0.2 + Math.sin(car.heading) * s * sh.W * 0.5, k * 0.35, 0.7);
    }
    return;
  }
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
  // The longer and the faster the slide, the more dust (Robin, 2026-11-20: "The longer and faster you drift, the
  // more dust is created").
  state.driftFor = slide > 0.15 ? (state.driftFor || 0) + dt : Math.max(0, (state.driftFor || 0) - dt * 3);
  const power = slide * (0.55 + Math.min(1.6, state.driftFor * 0.55) * Math.min(1.2, Math.abs(car.speed) / 18));
  // A hard stop from speed locks the wheels for a moment: marks and a little smoke (mine, Arthur, GD).
  const skid = !carMesh.flying && car.speed > 12 && carMesh.accel < -10.5 && !driving.entry.ride;
  fx.update(dt, wheels, Math.max(slide, skid ? 0.3 : 0), Math.max(power, skid ? 0.4 : 0), !car.onRoad);
  fx.drive(dt, {
    x: car.x, y: heightAt(car.x, car.z), z: car.z, heading: car.heading, speed: car.speed, W: sh.W, L: sh.L,
    lampY: sh.tail ? sh.tail - 0.1 : Math.min(0.8, (sh.H || 1) * 0.5), night: state.night || 0, offRoad: !car.onRoad, flying: carMesh.flying,
    accel: carMesh.accel, pipe: !driving.entry.ride && driving.entry.cls !== 'electric', green: state.town && state.town.look === 'miami' ? 0.2 : 0.5, camera: view.camera,
  });
  // A trick done: its name; one not done when the wheels touch: off he comes.
  const did = carMesh.takeTrick();
  if (did) {
    status.toast(`${did}!`, 'level', 1300);
    if (!driving.test) session.act({ t: 'trick', name: did });
  }
  // How long he was in the air, for the longest jump (kept only when it beats his best).
  if (carMesh.flying) state.airT = (state.airT || 0) + dt;
  else if (state.airT) {
    const sec = Math.round(state.airT * 10) / 10;
    state.airT = 0;
    if (!driving.test && sec >= 0.8 && sec > (session.state.stats.bestAir || 0)) {
      session.act({ t: 'air', seconds: sec });
      status.toast(`Längsta hoppet: ${String(sec).replace('.', ',')} s i luften!`, 'level', 2200);
    }
  }
  if (carMesh.takeBotch() && !state.fallUntil) {
    state.fallUntil = state.time + 1.5;
    carMesh.fall(true);
    sound.crash(0.25);
    status.toast('Aj! Du landade mitt i tricket.', 'warn', 2200);
  }
  if (landed > (driving.P.hops ? 5 : 3)) {
    chase.shake(Math.min(0.25, landed * 0.04));
    sound.land(Math.min(0.45, landed * 0.07));
  }
}

function update(dt) {
  updateDay(dt);
  state.tick += dt;
  if (state.tick >= 1) {
    state.tick = 0;
    everySecond();
  }
  state.frameNo++;
  updateStreetLife(dt);
  const c = state.car;
  // (Driven by the keys, the engine is in the gear he chose: its top is the gear's speed, or the car's own.)
  const gearTop = controls.keyDriving() ? Math.min(KEY_GEARS[controls.gear()] / 3.6, driving.P.maxSpeed) : null;
  sound.drive({ speed: c.speed, top: driving.P.maxSpeed, pull: Math.max(0, Math.min(1, ((state.cruise || 0) - c.speed) / 4)), drift: c.drift || 0, offRoad: !c.onRoad, running: true, grind: state.grind && state.grind.landed ? state.grind.v : 0, gearTop, gas: gearTop ? controls.pressed().gas : false });
  // The music while driving (Robin, 2026-11-23): the song of the settings, unless the radio plays.
  const song = radio.on || settings.song === 'off' ? null : settings.song || 'solsken';
  if (sound.songPlaying !== song) sound.song(song);
  // "🛟 Till vägen" (Robin, 2026-11-05: "a button to get you back on the road, if you have hit a wall and feel
  // stuck"): after a hit while the car stands or crawls (8 s after it, from half a second slow); the pedals asking
  // for speed and nothing moving; a long while slow off the roads. Always in the pause menu too.
  if (c.blocked || c.crash > 0.02) state.touchedAt = state.time;
  state.slowFor = Math.abs(c.speed) < 2 ? (state.slowFor || 0) + dt : 0;
  const afterHit = state.time - (state.touchedAt ?? -99) < 8 && state.slowFor > 0.5;
  rescueBtn.hidden = jobs.holdCar || !(afterHit || state.stuckFor > 2.5 || state.offFor > 10);
  const rescueText = state.afloat ? '🛟 Ut på vattnet' : '🛟 Till vägen';
  if (rescueBtn.textContent !== rescueText) rescueBtn.textContent = rescueText;
  if (driving.test && driving.test.from === 'range') {
    // On the test ground a vehicle is tried for as long as he likes: no clock, no card.
  } else if (driving.test) {
    const left = driving.test.until - state.time;
    if (driving.test.from === 'beach') jobUi.card('🏖️', 'Hyrd strandbuggy', 'Går tillbaka till stationen när tiden är slut', left, left < 20);
    else jobUi.card('🔑', `Provkör ${CAR_BY_ID[driving.test.model].name}`, 'Tillbaka till bilhallen när tiden är slut', left, left < 10);
    if (left <= 0) endTestDrive();
  }
  updateNav(dt);
  jobs.update(dt);
  updatePlaces(dt);
  updateGators(dt);
  updateSafari(dt);
  updateBridgeRecord();
  if (state.frameNo % 2 === 0) minimap.draw(state.car, nav.route, nav.along, nav.target);
  // (The car and the camera where it is between its steps: smooth on a fast screen.)
  const seen = state.drawCar || state.car;
  const landed = carMesh.update(seen, dt, heightAt, state.time < (state.stickUntil || 0) && !state.vert);
  updateFx(dt, landed);
  chase.setBodyY(carMesh.group.position.y);
  chase.update(seen, dt, view.portrait(), heightAt, ceilingAt, solidAt);
  view.followLight(seen.x, seen.z);
  state.shown = state.chunks.update(view.camera.position.x, view.camera.position.z, view.drawDistance());
  hud.update(state.car, state.world, frames(), controls.notch());
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) state.away = true;
});

function frame(now) {
  requestAnimationFrame(frame);
  // (The game's time moves a tenth of a second a picture at the most; the log and the quality's watch get the
  // picture's real time, or a computer at two pictures a second reads as ten.)
  const real = state.last ? now - state.last : 0;
  const dt = Math.min(0.1, real / 1000);
  state.last = now;
  if (!state.running) {
    // Paused (a menu, a shop, a panel): the car hushes.
    sound.drive({ speed: 0, top: 1, pull: 0, drift: 0, offRoad: false, running: false });
    return;
  }
  // (The first picture after the page was away is not a slow picture.)
  if (state.away) state.away = false;
  else {
    frameLog.times[frameLog.at] = real;
    frameLog.at = (frameLog.at + 1) % frameLog.times.length;
    frameLog.n = Math.min(frameLog.n + 1, frameLog.times.length);
    const verdict = forced ? null : auto.frame(real);
    if (shrink && auto.watches > shrink.at) judgeShrink();
    else if (verdict) stepDown(verdict === 'far', auto.early);
  }
  const input = controls.read();
  // The steering's sensitivity (a setting): more turns the wheel further for the same finger or lean.
  input.steer = Math.max(-1, Math.min(1, input.steer * (settings.sensitivity || 1)));
  state.acc += dt;
  let steps = 0;
  while (state.acc >= DT && steps < 4) {
    state.prevCar = state.car;
    step(input);
    state.acc -= DT;
    steps++;
  }
  if (steps === 4) state.acc = 0;
  // The car is drawn between its last two steps (Robin, 2026-12-01: "Its also very laggy on pc for some reason,
  // very low fps"): the game steps sixty times a second, and a computer's screen often shows 144 pictures or more,
  // so most pictures had no step and the car stood still in them, then jumped: it juddered however fast the
  // computer. Now each picture shows it where it is between the steps.
  state.drawCar = carBetween(state.prevCar, state.car, state.acc / DT);
  update(dt);
  view.render();
  state.drawCar = null;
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

/** The graphics card the browser draws with, as the browser names it (a software one means no card is used). */
function gpuName() {
  try {
    const gl = view.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 90);
  } catch {
    return 'okänd';
  }
}

/**
 * What in the browser makes the game slow, when something does: 'graphics' (it draws without the graphics card)
 * or 'script' (its fast script engine is off); null when all is well.
 */
function slowReason() {
  if (softwareGraphics(gpuName())) return 'graphics';
  return script && script.slow ? 'script' : null;
}
const SLOW_TEXT = {
  graphics: '⚠️ Webbläsaren ritar spelet utan datorns grafikkort, så det går mycket långsamt. Slå på ”Använd grafikacceleration” i webbläsarens inställningar (under System) och starta om webbläsaren.',
  script: '⚠️ Webbläsaren kör spelet i ett långsamt läge, så det går trögare och hackar. Stäng av webbläsarens extra säkerhetsläge för den här sidan (i Edge: ”Förbättra din säkerhet på webben”, under Sekretess, sökning och tjänster) och ladda om sidan.',
};
/** Says on the start screen what is wrong with the browser, when something is. */
function showSlowNote() {
  const why = slowReason();
  const note = document.getElementById('slowNote');
  if (!note || !why) return;
  note.textContent = SLOW_TEXT[why];
  note.hidden = false;
}
/**
 * The script's speed, measured just after the start (the page is up first). A slow reading is asked again, twice,
 * a second and a half apart: while a page loads, the browser's fast script engine can be late with its work on a
 * busy computer, and one reading then says "slow" of a browser that is not (the test suite, all cores busy, read
 * it so). A browser with the engine off reads slow every time.
 */
function measureScript(tries = 3) {
  const s = scriptSpeed(() => performance.now());
  if (s.slow && tries > 1) {
    setTimeout(() => measureScript(tries - 1), 1500);
    return;
  }
  script = s;
  showSlowNote();
}
setTimeout(() => {
  showSlowNote();
  measureScript();
}, 300);

/** The text of the log panel: what Robin can copy and send. */
function report() {
  const f = frames();
  const info = view.renderer.info.render;
  const s = state.group ? state.group.userData.stats : null;
  const lines = [
    `MrDriver ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
    `Skärm: ${innerWidth} × ${innerHeight}, pixeltäthet ${devicePixelRatio}`,
    `Kvalitet: ${QUALITY[level].name}${forced ? ' (vald)' : ' (automatisk)'}${scale < 1 ? `, bilden ${Math.round(scale * 100)} %` : ''}`,
    f ? `Bilder/s: ${f.fps} (medel ${f.avgMs} ms, sämsta ${f.worstMs} ms)` : 'Bilder/s: ingen körning än',
    `Ritat: ${info.calls} anrop, ${info.triangles} trianglar`,
    `Grafik: ${gpuName()}${softwareGraphics(gpuName()) ? ' (UTAN GRAFIKKORT: webbläsarens grafikacceleration är av)' : ''}`,
    script ? `Skript: ${Math.round(script.loopMs * 10) / 10} ms mot ${Math.round(script.ownMs * 10) / 10}${script.slow ? ' (LÅNGSAMT: webbläsarens snabba läge för skript är av)' : ' (snabbt)'}` : 'Skript: inte mätt än',
    s ? `Stad: ${state.town.name}, ${s.tiles} rutor (${state.shown} synliga), ${s.meshes} delar, ${s.triangles} trianglar, byggd på ${state.buildMs} ms` : 'Stad: ingen laddad',
    `Fel: ${errors.length ? '' : 'inga'}`,
    ...errors.slice(-20).map((e) => `  ${e}`),
  ];
  return lines.join('\n');
}

// The page's handle for the browser pane and for a curious player: step the game, read the car, load a town.
// The top of the screen is one stack beside the minimap (index.html, #topStack): the GPS and the gauges in a row,
// then the metres left, the job, the news and the hint, each pushing the next down.
{
  const stack = document.getElementById('topStack');
  const row = document.getElementById('topRow');
  const q = (sel) => document.querySelector(sel);
  for (const sel of ['#nav', '#wallet .gauges']) if (q(sel)) row.appendChild(q(sel));
  const hintAt = document.getElementById('hint');
  for (const sel of ['#navLeft', '#jobCard', '#wallet .toasts']) if (q(sel)) stack.insertBefore(q(sel), hintAt);
  // A tap puts a thing away (Robin, 2026-11-21: "tap the notifications to minimize them"): news and the hint go,
  // the GPS card and the job's card shrink to their sign and open again on a tap. What is small stays small (it
  // is remembered on this phone), so the top is as quiet as he left it.
  const small = { nav: false, job: false };
  try {
    Object.assign(small, JSON.parse(localStorage.getItem('mrdriver.small') || '{}'));
  } catch {
    // no storage: nothing is remembered
  }
  const showSmall = () => {
    if (q('#nav')) q('#nav').classList.toggle('mini', !!small.nav);
    stack.classList.toggle('navMini', !!small.nav);
    if (q('#jobCard')) q('#jobCard').classList.toggle('mini', !!small.job);
  };
  showSmall();
  for (const sel of ['#nav', '#hint', '#topStack .toasts']) if (q(sel)) q(sel).dataset.ui = '';
  stack.addEventListener('pointerdown', (e) => {
    const t = e.target;
    if (t.closest('.jx')) return; // the job's own cross
    const toast = t.closest('.toast');
    const which = toast ? 'toast' : t.closest('#hint') ? 'hint' : t.closest('#nav') ? 'nav' : t.closest('#jobCard') ? 'job' : null;
    if (!which) return;
    e.preventDefault();
    e.stopPropagation();
    if (which === 'toast') toast.remove();
    else if (which === 'hint') hintAt.classList.remove('on');
    else {
      small[which] = !small[which];
      showSmall();
      try {
        localStorage.setItem('mrdriver.small', JSON.stringify(small));
      } catch {
        // no storage
      }
    }
  }, true); // on the way down: the job's card keeps its own taps to itself
}

window.dev = {
  flags,
  errors,
  CAR,
  car: () => state.car,
  // The body's flight: the nose's angle, how fast it rises, whether it is in the air.
  notch: (n) => controls.setNotch(n),
  body: () => ({ pitch: carMesh.pitch, vy: carMesh.vy, flying: carMesh.flying, height: carMesh.height, vert: !!state.vert }),
  town: () => state.town,
  things: () => state.things,
  signals: () => state.signals,
  traffic: () => state.traffic,
  people: () => state.people,
  beam: (full) => {
    fullBeam = !!full;
    showBeam();
    carMesh.setBeam(fullBeam);
  },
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
  carMesh,
  chase,
  setView: (v) => {
    applySetting({ view: v });
    applyView();
    if (state.car) chase.reset(state.car, view.portrait(), heightAt, ceilingAt, solidAt);
  },
  jump: () => jumpOrTrick(),
  ramps: () => state.ramps,
  grinding: () => state.grind,
  /**
   * The sounds checked without a speaker (the pane is muted): `what` a song's id, 'drift', 'grind' or 'knocks',
   * rendered offline for `seconds`; gives the level (RMS) and the peak.
   */
  async soundCheck(what, seconds = 8) {
    const off = new OfflineAudioContext(2, 44100 * seconds, 44100);
    const s = createSound({ volume: settings.volume, context: off });
    s.unlock();
    let recorded;
    // ('car:passat': the car's recorded engine and the recorded hits, fetched and played by this browser, unheard.)
    if (what.startsWith('car:')) {
      const e = CAR_BY_ID[what.slice(4)];
      s.setEngine(engineOf(e), { horn: hornOf(e), pops: 1, turbo: TURBO.has(e.id) }, soundOf(e, defaultLook(e)));
      await s.loaded();
      recorded = !!s.recorded;
      s.drive({ speed: 20, top: 50, pull: 1, drift: 0.5, offRoad: false, running: true });
      s.horn();
      s.crash(0.9);
    } else
    if (what === 'drift') s.drive({ speed: 16, top: 40, pull: 0.5, drift: 0.4, offRoad: false, running: true });
    else if (what === 'grind') s.drive({ speed: 5, top: 8, pull: 0, drift: 0, offRoad: false, running: true, grind: 5 });
    else if (what === 'knocks') for (const k of ['box', 'barrel', 'sack', 'pot', 'crate', 'bin', 'cone']) s.knock(k);
    else if (what === 'ui') for (const k of ['coin', 'coinBig', 'bonus', 'hop', 'trick']) s.ui(k);
    else {
      s.song(what);
      s.scheduleSong(seconds);
    }
    const buf = await off.startRendering();
    let peak = 0;
    let sum = 0;
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      peak = Math.max(peak, Math.abs(d[i]));
      sum += d[i] * d[i];
    }
    return { what, seconds, rms: Math.round(Math.sqrt(sum / d.length) * 1000) / 1000, peak: Math.round(peak * 1000) / 1000, ...(recorded === undefined ? {} : { recorded }) };
  },
  coins: () => state.coins,
  /** The boat stations; the nearest one's shelf opened; a boat put in the water there; back ashore. */
  marinas: () => state.marinas,
  /** A warm town's life (sim/florida.js): the flamingos, alligators, mangroves and domino tables. */
  wild: () => state.wild,
  thicket: () => state.thicket,
  animals: () => state.animals,
  /** What is in the camera's view now, by name: [[name, batches, triangles], …], the most batches first. */
  drawnBy: () => {
    view.render();
    const cam = view.camera;
    const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const by = new Map();
    const sphere = new THREE.Sphere();
    const walk = (o) => {
      if (!o.visible) return;
      if ((o.isMesh || o.isPoints || o.isSprite) && o.geometry) {
        let inView = true;
        if (o.frustumCulled && !o.isSprite) {
          if (o.isInstancedMesh) {
            if (!o.boundingSphere) o.computeBoundingSphere();
            sphere.copy(o.boundingSphere).applyMatrix4(o.matrixWorld);
          } else {
            if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
            sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
          }
          inView = fr.intersectsSphere(sphere);
        }
        const n = o.isInstancedMesh ? o.count : 1;
        if (inView && n > 0) {
          const pos = o.geometry.attributes.position;
          const tri = pos ? ((o.geometry.index ? o.geometry.index.count : pos.count) / 3) * n : 0;
          const e = by.get(o.name || o.type) || [0, 0];
          e[0]++;
          e[1] += tri;
          by.set(o.name || o.type, e);
        }
      }
      for (const c of o.children) walk(c);
    };
    walk(view.scene);
    return [...by].map(([k, [b, t]]) => [k, b, Math.round(t)]).sort((a, b) => b[1] - a[1]);
  },
  /** What the graphics card drew in the last picture: { calls, triangles }, after drawing one now. */
  drawn: () => {
    view.render();
    const i = view.renderer.info.render;
    return { calls: i.calls, triangles: i.triangles };
  },
  safari: () => state.safari,
  startSafari: (i = 0, kind = 'safari') => startSafari(state.marinas[i], kind),
  afloat: () => state.afloat,
  boats: () => {
    const c = state.car;
    state.boatPlace = (state.marinas || []).slice().sort((a, b) => Math.hypot(a.sx - c.x, a.sz - c.z) - Math.hypot(b.sx - c.x, b.sz - c.z))[0];
    if (state.boatPlace) openShop('boats');
    return state.boatPlace ? state.boatPlace.name : null;
  },
  launch: (model = 'vattenskoter', i = null) => {
    const c = state.car;
    const m = i !== null ? state.marinas[i] : (state.marinas || []).slice().sort((a, b) => Math.hypot(a.sx - c.x, a.sz - c.z) - Math.hypot(b.sx - c.x, b.sz - c.z))[0];
    if (m) launchBoat(model, m, true);
    return m ? m.name : null;
  },
  ashore: () => goAshore(),
  /** A picture from anywhere, for the docs: the camera at (x, y, z) looking at (tx, ty, tz), seeing `reach` metres; the game stands still. */
  shot: (x, y, z, tx, ty, tz, reach = 760) => {
    state.running = false;
    const cam = view.camera;
    const fog = view.scene.fog;
    const keep = [fog.near, fog.far, cam.far];
    fog.near = reach * 0.45;
    fog.far = reach * 1.15;
    cam.far = reach * 1.3;
    cam.updateProjectionMatrix();
    cam.position.set(x, y, z);
    cam.lookAt(tx, ty, tz);
    state.shown = state.chunks.ensure((x + tx) / 2, (z + tz) / 2, reach);
    view.render();
    [fog.near, fog.far, cam.far] = keep;
    cam.updateProjectionMatrix();
    return state.shown;
  },
  meet: () => state.meet,
  meetSpots: () => state.meetSpots,
  updateMeet: () => updateMeet(),
  enterRange: () => enterRange(),
  rangePanel: () => openRangePanel(),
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
  race: (i = 0, mode = 'clock') => jobs.startRace(state.races[i], mode),
  rivals: () => state.rivals,
  trams: () => state.trams,
  villa: () => state.villa,
  sights: () => state.sights,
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
  /** Forces the rain (0..1), or gives the weather back to the day with no argument. */
  rain: (k) => {
    state.rainForced = k;
    return state.wet;
  },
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
