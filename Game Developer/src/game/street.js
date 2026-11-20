// "På gatan" (Robin, 2026-11-20: "the playstyle should be more like gta. Walking around with a character, stealing
// cars etc."): the player on foot, getting in and out of cars, taking cars that are not his, the wanted stars and the
// police after him. This is the controller between the pure pieces (sim/walker.js, sim/wanted.js, sim/police.js,
// sim/standing.js, the rules) and the game's hub (main.js), which gives it what it cannot reach itself (`deps`). It
// touches no screen: the hub draws from what it says. Mine, all of it, until Robin has played it:
//   - nobody is hurt and there are no weapons: people jump aside as before, a driver thrown out runs off;
//   - a parked car takes a moment to open and its alarm goes off about every other time (a star);
//   - a car in traffic must have stopped (stand in its way); its driver calls the police (a star);
//   - the police catch a player who stands still beside them, or is within their reach on foot.
//
// The second round (Robin, same day: "there needs to be some sort of fighting. Im thinking skip the police for now
// and add some sort of monsters in the world ... Maybe its a secret alien invasion where some pedestrians are hidden
// aliens"): the police are switched off (`STREET.police`; their code and tests stay), some of the people are aliens
// (sim/invasion.js), and the player has fists, feet and health. Mine: a hit on a real person only costs money, a
// car alarm brings the aliens, and out of health he faints and wakes at his start.
import { newWalker, stepWalker, WALK } from '../sim/walker.js';
import { blendPose, blendAngle } from '../sim/blend.js';
import { newWanted, addCrime, stepWanted, fading, WANTED } from '../sim/wanted.js';
import { createPolice } from '../sim/police.js';
import { createStanding } from '../sim/standing.js';
import { withTraffic } from '../sim/traffic.js';
import { newCar } from '../sim/car.js';
import { CAR_BY_ID } from '../data/cars.js';
import { CRIME, stolenValue, keepPrice } from '../data/economy.js';
import { createInvasion } from '../sim/invasion.js';
import { ALIENS, FIGHT, INVASION, BUMPER } from '../data/aliens.js';
import { invasionOf } from '../rules/game.js';
import { lookOf } from '../data/looks.js';
import { createCash } from '../sim/cash.js';
import { createHappenings, parcelPay, parcelTime, HAPPEN } from '../sim/happenings.js';

export const STREET = {
  police: false, // Robin, 2026-11-20: "skip the police for now". True brings the stars and the police cars back.
  reach: 1.5, // metres from a car's body the player can get into it from
  exitSpeed: 2.5, // m/s: slower than this the player can get out
  steal: { parked: 1.5, traffic: 0.8 }, // seconds to open a parked car, to pull a driver out
  alarm: 0.45, // the share of parked cars whose alarm goes off
  stopped: 1.6, // m/s: a car in traffic slower than this can be taken
  seePolice: 40, // metres: no respray with a police car this near
  camTurn: 1.1, // radians a second the camera swings round behind the walker (1.7 spun him on a sideways push)
  resprays: [0xc8102e, 0x1d4ed8, 0x166534, 0xf2b705, 0x15171a, 0xf2f3f0, 0x7a5c3e, 0x0f766e],
};

export function createStreet(deps) {
  const { state, session } = deps;
  const withPolice = deps.police ?? STREET.police;
  const standing = createStanding();
  let police = null;
  // The aliens and the fight.
  let invasion = null;
  let invasionFor = null; // the people the invasion was made for
  let cash = null; // the hidden bundles of notes of this town
  let cashFor = null;
  let happen = null; // what happens in the street and pays: a wanted alien, somebody in trouble, a parcel
  let parcelSeq = 0;
  let hp = FIGHT.health;
  let sinceHurt = 99;
  let hurtFlash = 0;
  let swing = null; // a blow under way: { n (0, 1 punches, 2 the kick), t, landed }
  let chain = 0; // seconds left in which the next blow of the three may follow
  let lastN = -1;
  let guard = 0; // seconds his fists stay up after a blow
  let clock = 0;
  let calmUntil = 0; // no new aliens before this (a wave was just beaten)
  let nextWaveSaid = true;
  let hints = 0;
  let foot = null;
  let camYaw = 0;
  // The walker and the camera's bearing one step back: the picture is drawn between the two (sim/blend.js).
  let prevFoot = null;
  let prevYaw = 0;
  let ride = { kind: 'own' };
  let wanted = newWanted();
  let near = null; // the car the action button would act on: { type, d, ... }
  let nearIn = 0;
  let steal = null; // a car being opened: { cand, t, need }
  const victims = []; // drivers thrown out, running off
  // The player's car while he is on foot: it stops him like any other standing car.
  const own = {
    pushOut(x, z, r) {
      if (!foot || !state.car) return { x, z, hit: false, nx: 0, nz: 0 };
      const car = state.car;
      const dx = Math.sin(car.heading);
      const dz = -Math.cos(car.heading);
      const half = Math.max(0.6, deps.entry().shape.L / 2 - 0.9);
      const rx = x - car.x;
      const rz = z - car.z;
      const a = Math.max(-half, Math.min(half, rx * dx + rz * dz));
      const qx = rx - dx * a;
      const qz = rz - dz * a;
      const d = Math.hypot(qx, qz);
      const want = 0.9 + r;
      if (d >= want) return { x, z, hit: false, nx: 0, nz: 0 };
      const ux = d > 1e-4 ? qx / d : -dz;
      const uz = d > 1e-4 ? qz / d : dx;
      return { x: x + ux * (want - d), z: z + uz * (want - d), hit: true, nx: ux, nz: uz };
    },
  };
  let carWorld = null;
  let walkWorld = null;

  const me = () => (foot ? { x: foot.x, z: foot.z, heading: camYaw, speed: foot.speed, steer: 0, onRoad: foot.onRoad, deck: foot.deck, onFoot: true } : state.car);

  /** The metres from (x, z) to a car's body: its middle line `half` long each way from (cx, cz) along `heading`. */
  function toBody(x, z, cx, cz, heading, half) {
    const dx = Math.sin(heading);
    const dz = -Math.cos(heading);
    const a = Math.max(-half, Math.min(half, (x - cx) * dx + (z - cz) * dz));
    return Math.hypot(x - cx - dx * a, z - cz - dz * a) - 0.9;
  }

  /** The car nearest the walker that he could get into, the player's own first when two are as near. */
  function findNear() {
    if (!foot) return null;
    const { x, z } = foot;
    const reach = STREET.reach + WALK.radius;
    let best = null;
    const take = (c) => {
      if (c.d <= reach && (!best || c.d < best.d - (c.type === 'current' ? -0.3 : 0))) best = c;
    };
    const car = state.car;
    take({ type: 'current', d: toBody(x, z, car.x, car.z, car.heading, Math.max(0.6, deps.entry().shape.L / 2 - 0.9)), ride });
    const s = standing.near(x, z, reach + 0.9);
    if (s) take({ type: 'standing', d: s.d - 0.9, car: s.car, ride: s.car.ride });
    const p = state.world.parkedNear(x, z, reach + 0.9);
    if (p) take({ type: 'parked', d: p.d - 0.9, i: p.i, car: p.car, model: p.car.m });
    const t = state.traffic.near(x, z, reach + 0.9, STREET.stopped);
    if (t) take({ type: 'traffic', d: t.d - 0.9, car: t.car, model: t.car.model });
    return best;
  }

  /** Where the walker stands after getting out: by the driver's door (the left), else the other side, else behind. */
  function doorSpot(car) {
    const rx = Math.cos(car.heading);
    const rz = Math.sin(car.heading);
    const fx = Math.sin(car.heading);
    const fz = -Math.cos(car.heading);
    const side = deps.entry().shape.W / 2 + 0.75;
    const back = deps.entry().shape.L / 2 + 0.8;
    const spots = [[-rx * side, -rz * side], [rx * side, rz * side], [-fx * back, -fz * back], [fx * back, fz * back]];
    for (const [ox, oz] of spots) {
      const x = car.x + ox;
      const z = car.z + oz;
      if (!carWorld.collide(x, z, WALK.radius + 0.1).hit) return { x, z };
    }
    return { x: car.x + spots[0][0], z: car.z + spots[0][1] };
  }

  function setFoot(w) {
    foot = w;
    prevFoot = null;
    near = null;
    steal = null;
    deps.mode(!!foot);
  }

  /** Out of the car he sits in. False when it goes too fast. */
  function getOut() {
    const car = state.car;
    // Not at speed, and not out of a car that is on a job or a test drive (`locked`).
    if (foot || Math.abs(car.speed) > STREET.exitSpeed || deps.locked()) return false;
    state.car = { ...car, speed: 0, steer: 0, drift: 0, crash: 0, blocked: 0 };
    const at = doorSpot(car);
    camYaw = car.heading;
    setFoot(newWalker({ x: at.x, z: at.z, heading: car.heading }));
    deps.sound('door');
    return true;
  }

  /** The car he is in (or just left) is left standing where it is, and `next` becomes the car he drives. */
  function swap(pose, nextRide) {
    const car = state.car;
    const e = deps.entry();
    standing.add({ x: car.x, z: car.z, heading: car.heading, model: e.id, paint: deps.paint(), length: e.shape.L, ride });
    ride = nextRide;
    state.car = newCar(pose);
    deps.setRide(ride);
  }

  /** Into a car: his own or one he left (at once), or a car that is not his (after the moment it takes). */
  function getIn(c) {
    if (c.type === 'current') {
      // Nothing changes hands.
    } else if (c.type === 'standing') {
      standing.remove(c.car);
      swap({ x: c.car.x, z: c.car.z, heading: c.car.heading }, c.car.ride || { kind: 'own' });
    } else if (c.type === 'parked') {
      const p = state.world.takeParked(c.i);
      if (!p) return false;
      const paint = deps.hideParked(p.x, p.z);
      swap({ x: p.x, z: p.z, heading: p.heading }, { kind: 'stolen', model: p.m, paint: paint ?? CAR_BY_ID[p.m].paint, condition: 1 });
      session.act({ t: 'stole', from: 'parked' });
      if (deps.rng() < STREET.alarm) {
        crime('alarm');
        deps.sound('alarm');
        // The noise brings the hidden aliens near; with the police on, them too.
        const came = invasion ? invasion.noise(p.x, p.z) : [];
        deps.say(withPolice ? 'Larmet går! Polisen är på väg.' : came.length ? 'Larmet går! Det lockar hit dem.' : 'Larmet går! Kör härifrån.', 'warn', 3500);
        hints = Math.max(hints, came.length ? 3 : hints);
        onAliens(came);
      } else deps.say(`Du tog en ${CAR_BY_ID[p.m].name}. Ingen såg dig.`, 'info', 3000);
    } else if (c.type === 'traffic') {
      const was = state.traffic.take(c.car, me());
      // The driver stands in the street a moment, then runs off.
      const rx = Math.cos(was.heading);
      const rz = Math.sin(was.heading);
      victims.push({ id: `v${Math.floor(deps.rng() * 1e6)}`, look: lookOf(Math.floor(deps.rng() * 1e9)), speed: 0, x: was.x - rx * 1.6, z: was.z - rz * 1.6, heading: was.heading - Math.PI / 2, dx: -rx, dz: -rz, shirt: Math.floor(deps.rng() * 10), walking: true, phase: 0, hop: 0.3, life: 9 });
      swap({ x: was.x, z: was.z, heading: was.heading }, { kind: 'stolen', model: was.model, paint: deps.paintOf(was.color), condition: 1 });
      session.act({ t: 'stole', from: 'traffic' });
      crime('carjack');
      deps.say(withPolice ? 'Du tog bilen! Föraren ringer polisen.' : 'Du tog bilen! Föraren springer.', 'warn', 3000);
    }
    setFoot(null);
    deps.sound('door');
    return true;
  }

  /** What the invasion's events mean for the player: his health, the screen's words, the sounds. */
  function onAliens(events) {
    for (const e of events) {
      if (e.t === 'reveal') {
        deps.sound('reveal');
        if (deps.fx) deps.fx('reveal', e.p);
        if (hints < 3 && e.why !== 'hit') {
          hints++;
          deps.say(e.why === 'noise' ? 'Larmet lockar hit dem! Slå eller spring.' : 'En utomjording! Slå den, eller spring.', 'warn', 3500);
        }
      } else if (e.t === 'windup') deps.sound('growl');
      else if (e.t === 'strike') {
        deps.sound('swipe');
        if (!e.hit) continue;
        if (foot) {
          hp -= e.dmg;
          sinceHurt = 0;
          hurtFlash = 1;
          // Knocked back a step, never into a wall.
          const c = walkWorld.collide(foot.x + e.kx * 0.9, foot.z + e.kz * 0.9, WALK.radius);
          foot = { ...foot, x: c.x, z: c.z };
          deps.sound('hurt');
          if (deps.fx) deps.fx('hurt', e);
          if (hp <= 0) faint();
        } else {
          // In a car the car takes it.
          if (ride.kind === 'stolen') ride.condition = Math.max(0.1, ride.condition - INVASION.carKnock);
          deps.sound('thud');
          if (deps.fx) deps.fx('carStruck', e);
        }
      } else if (e.t === 'turned') deps.sound('growl');
      else if (e.t === 'gotAway' && happen && happen.gotAway(e.p)) {
        // The wanted one is back at its spot; the one that had cornered somebody is gone with them.
        if (!happen.on) deps.say('Den försvann. Det var för sent att hjälpa.', 'info', 3000);
      } else if (e.t === 'gotAway') {
        if (invasion.up().length === 0) deps.say('Den gav upp och gömmer sig igen.', 'info', 2500);
      } else if (e.t === 'rammed') {
        deps.sound('thud');
        if (deps.fx) deps.fx('rammed', e);
      } else if (e.t === 'down') down(e);
    }
  }

  /** What the street's happenings say (sim/happenings.js): a call, a parcel there, a loss. */
  function onHappen(events) {
    for (const e of events) {
      if (e.t === 'wantedCalled') {
        deps.sound('reveal');
        deps.say(`Efterlyst utomjording siktad! Belöning ${e.reward.toLocaleString('sv-SE')} kr. Följ pricken på kartan.`, 'warn', 5500);
      } else if (e.t === 'rescueCalled') {
        deps.sound('hurt');
        deps.say('Någon ropar på hjälp! Skynda dig dit: följ pricken på kartan.', 'warn', 5000);
      } else if (e.t === 'rescueFailed') deps.say(e.why === 'late' ? 'Du hann inte fram. Människan sprang sin väg.' : 'Det var för sent att hjälpa.', 'info', 3500);
      else if (e.t === 'parcelLost') deps.say('Du satte dig i en bil: paketet lämnades tillbaka.', 'warn', 3500);
      else if (e.t === 'parcelDone') {
        session.act({ t: 'parcelDone', reward: e.reward });
        deps.sound('escaped');
        deps.say(`Paketet är framme${e.late ? ', men sent' : ' i tid'}! +${e.reward.toLocaleString('sv-SE')} kr`, 'level', 4000);
      }
    }
  }

  /** The place a parcel taken at `place` goes to: one of the nearest three a walk away, in turn. */
  function parcelTo(place) {
    const P = HAPPEN.parcel;
    const list = (state.places || [])
      .filter((q) => q.always && q.id !== place.id && q.kind !== 'house' && q.kind !== 'myhouse')
      .map((q) => ({ q, d: Math.hypot(q.sx - place.sx, q.sz - place.sz) }))
      .filter((c) => c.d >= P.min && c.d <= P.max)
      .sort((a, b) => a.d - b.d);
    return list.length ? list[parcelSeq % Math.min(3, list.length)] : null;
  }

  /** An alien beaten: its bounty, the wave's count, and a calm after the wave's last one. */
  function down(e) {
    // The wanted one, or the one that had cornered somebody: its own reward on top.
    const extra = happen ? happen.down(e.p) : null;
    if (extra) {
      session.act({ t: extra.t, reward: extra.reward });
      deps.sound('wave');
      deps.say(extra.t === 'bountyDone' ? `Den efterlysta är fälld! +${extra.reward.toLocaleString('sv-SE')} kr` : `Du räddade en människa! +${extra.reward.toLocaleString('sv-SE')} kr`, 'level', 4500);
    }
    const r = session.act({ t: 'alienDown', kind: e.kind, town: state.town.id, byCar: !!e.byCar, surprise: !!e.surprised });
    deps.sound('down');
    if (deps.fx) deps.fx('down', e);
    const got = r.events.find((x) => x.t === 'alienDown');
    const cleared = r.events.find((x) => x.t === 'waveCleared');
    if (cleared) {
      calmUntil = clock + INVASION.calm;
      nextWaveSaid = false;
      deps.sound('wave');
      deps.say(`Våg ${cleared.wave} är slagen! +${cleared.bonus.toLocaleString('sv-SE')} kr`, 'level', 5000);
    } else if (got && !extra) deps.say(`${ALIENS[e.kind].name} besegrad! +${got.pay.toLocaleString('sv-SE')} kr`, 'level', 2200);
  }

  /** Out of health: the ambulance's bill, and he wakes at his start with the aliens hidden again. */
  function faint() {
    const r = session.act({ t: 'fainted' });
    const bill = (r.events.find((x) => x.t === 'fainted') || {}).bill || 0;
    hp = FIGHT.health;
    sinceHurt = 99;
    swing = null;
    if (happen) happen.clear();
    invasion.calm();
    deps.restart();
    deps.sound('busted');
    deps.say(`Du svimmade. Ambulansen kostade ${bill.toLocaleString('sv-SE')} kr.`, 'warn', 5000);
  }

  /** The hit button: punch, punch, kick. He turns to the nearest alien by himself and steps in. */
  function attack() {
    if (!foot || !invasion) return false;
    if (swing) {
      // Tapped a little early: the next blow follows this one.
      if (swing.t > FIGHT.combo[swing.n].time * 0.45) swing.next = true;
      return false;
    }
    const n = chain > 0 && lastN < 2 ? lastN + 1 : 0;
    const aim = invasion.aim(foot.x, foot.z, foot.heading, FIGHT.aim);
    if (aim) {
      const heading = Math.atan2(aim.x - foot.x, -(aim.z - foot.z));
      let { x, z } = foot;
      if (aim.d > 1.15) {
        const by = Math.min(FIGHT.lunge, aim.d - 1.0);
        const c = walkWorld.collide(x + Math.sin(heading) * by, z - Math.cos(heading) * by, WALK.radius);
        x = c.x;
        z = c.z;
      }
      foot = { ...foot, x, z, heading };
    }
    swing = { n, t: 0, landed: false, next: false };
    lastN = n;
    guard = 1.6;
    deps.sound('whoosh');
    return true;
  }

  function stepFight(dt) {
    clock += dt;
    sinceHurt += dt;
    hurtFlash = Math.max(0, hurtFlash - dt * 4);
    chain = Math.max(0, chain - dt);
    guard = Math.max(0, guard - dt);
    if (hp < FIGHT.health && sinceHurt > FIGHT.regenAfter) hp = Math.min(FIGHT.health, hp + FIGHT.regen * dt);
    if (!nextWaveSaid && clock >= calmUntil) {
      nextWaveSaid = true;
      deps.say(`Våg ${invasionOf(session.state, state.town.id).wave}: fler är på väg …`, 'warn', 4000);
    }
    if (swing && foot) {
      const blow = FIGHT.combo[swing.n];
      swing.t += dt;
      if (!swing.landed && swing.t >= blow.at) {
        swing.landed = true;
        const r = invasion.hit(foot.x, foot.z, foot.heading, { reach: FIGHT.reach, cone: FIGHT.cone, dmg: blow.dmg, knock: blow.knock });
        onAliens(r.events);
        if (r.t === 'person') {
          // A real person: nobody is hurt, he says sorry and pays.
          const cost = (session.act({ t: 'sorry' }).events.find((x) => x.t === 'sorry') || {}).cost || 0;
          deps.sound('sorry');
          deps.say(`Oj, förlåt! Det var en människa.${cost ? ` −${cost} kr` : ''}`, 'warn', 3000);
        } else if (r.t === 'hit') {
          deps.sound('punch');
          if (deps.fx) deps.fx('hit', r);
        } else if (r.t === 'down') {
          deps.sound('punch');
          down(r);
        }
      }
      if (swing.t >= blow.time) {
        const again = swing.next;
        swing = null;
        chain = FIGHT.chain;
        if (again) attack();
      }
    } else if (swing) swing = null;
  }

  function crime(kind) {
    if (!withPolice) return;
    const before = wanted.stars;
    wanted = addCrime(wanted, kind);
    if (wanted.stars > before) deps.sound('siren');
  }

  /** Caught: the fine, the car that was not his is gone, and he is back at his start on foot. */
  function busted() {
    const events = session.act({ t: 'busted' }).events || [];
    const fine = (events.find((e) => e.t === 'busted') || {}).fine || 0;
    wanted = newWanted();
    if (police) police.clear();
    const stolen = ride.kind === 'stolen';
    deps.restart();
    deps.sound('busted');
    deps.say(`Gripen! Böter ${fine.toLocaleString('sv-SE')} kr.${stolen ? ' Bilen är beslagtagen.' : ''}`, 'warn', 5000);
  }

  return {
    /** A town starts (or the player is put back at his start): on foot beside his own car, nobody after him. */
    start({ keepWanted = false } = {}) {
      standing.clear();
      victims.length = 0;
      if (withPolice && (!police || police.graph !== state.graph)) {
        police = createPolice(state.graph, { seed: 77 });
        police.graph = state.graph;
      }
      if (!keepWanted) {
        wanted = newWanted();
        if (police) police.clear();
      }
      // The aliens among this town's people; a wave just beaten leaves a calm before the next.
      if (state.people && invasionFor !== state.people) {
        invasionFor = state.people;
        invasion = createInvasion(state.people, {
          seed: 31,
          wave: () => {
            const inv = invasionOf(session.state, state.town.id);
            return { n: inv.wave, left: clock < calmUntil ? 0 : inv.left };
          },
        });
        calmUntil = 0;
        nextWaveSaid = true;
        happen = createHappenings({
          people: state.people,
          invasion,
          spots: () => (cash ? cash.spots : []),
          wave: () => invasionOf(session.state, state.town.id).wave,
          seed: 17,
        });
      }
      // The hidden cash of this town (Robin, 2026-11-20: "Finding hidden cash at random areas when walking").
      if (state.town && state.town.roads && cashFor !== state.town) {
        cashFor = state.town;
        cash = createCash(state.town, state.world, { seed: 11 });
      }
      hp = FIGHT.health;
      swing = null;
      ride = { kind: 'own' };
      deps.setRide(ride);
      const pushers = police ? [police, standing] : [standing];
      carWorld = withTraffic(state.world, state.traffic, pushers);
      walkWorld = withTraffic(state.world, state.traffic, [...pushers, own]);
      foot = null;
      const at = doorSpot(state.car);
      camYaw = state.car.heading;
      setFoot(newWalker({ x: at.x, z: at.z, heading: state.car.heading }));
    },
    /** The world the player's car drives in: the town, the traffic, the police cars, the cars left standing. */
    get carWorld() {
      return carWorld;
    },
    get onFoot() {
      return !!foot;
    },
    get foot() {
      return foot;
    },
    get ride() {
      return ride;
    },
    get wanted() {
      return wanted;
    },
    get police() {
      return police;
    },
    get standing() {
      return standing;
    },
    me,
    /** The walker as drawn, a share `alpha` of the way from the step before to the last one. */
    shownFoot(alpha = 1) {
      return blendPose(prevFoot, foot, alpha);
    },
    /** What the camera follows on foot, drawn the same way: the walker's place and the camera's own bearing. */
    shown(alpha = 1) {
      const f = blendPose(prevFoot, foot, alpha);
      return { ...me(), x: f.x, z: f.z, heading: prevFoot ? blendAngle(prevYaw, camYaw, Math.min(1, Math.max(0, alpha))) : camYaw };
    },
    /** One step of the walker: `input` is the foot stick's push on the screen ({ mx, my }); up is away from the camera. */
    stepFoot(dt, input) {
      if (!foot) return;
      // The screen's up is the way the camera looks; its right is the camera's right.
      const fx = Math.sin(camYaw);
      const fz = -Math.cos(camYaw);
      const rx = Math.cos(camYaw);
      const rz = Math.sin(camYaw);
      const mx = rx * (input.mx || 0) + fx * -(input.my || 0);
      const mz = rz * (input.mx || 0) + fz * -(input.my || 0);
      prevFoot = foot;
      prevYaw = camYaw;
      foot = stepWalker(foot, { mx, mz }, dt, walkWorld);
      // The camera swings round behind him as he goes, unless he comes straight at it.
      if (foot.speed > 0.1) {
        let d = foot.heading - camYaw;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        if (Math.abs(d) < 2.5) {
          const turn = STREET.camTurn * dt * Math.min(1, Math.abs(d) / 0.6 + 0.15);
          camYaw += Math.abs(d) <= turn ? d : Math.sign(d) * turn;
        }
      }
    },
    /** Once a frame: the car within reach, a car being opened, the police and the stars, the drivers running off. */
    update(dt) {
      const p = me();
      nearIn -= dt;
      if (foot && nearIn <= 0) {
        near = findNear();
        nearIn = 0.12;
      }
      if (steal) {
        // He must stay by the car, and a car in traffic must stay put.
        const c = steal.cand;
        const d = c.type === 'parked' ? toBody(foot.x, foot.z, c.car.x, c.car.z, c.car.heading, 1.3) : toBody(foot.x, foot.z, c.car.x, c.car.z, c.car.heading, 1.2);
        if (!foot || d > STREET.reach + WALK.radius + 0.6) steal = null;
        else {
          if (c.type === 'traffic') {
            c.car.wait = Math.max(c.car.wait, 0.6);
            c.car.v = 0;
          }
          steal.t += dt;
          if (steal.t >= steal.need) {
            steal = null;
            getIn(c);
          }
        }
      }
      // The hidden cash: found by walking onto it.
      if (cash) {
        for (const e of cash.step(dt, { x: p.x, z: p.z, onFoot: !!foot })) {
          session.act({ t: 'foundCash', amount: e.amount });
          deps.sound('cash');
          deps.say(`Du hittade en sedelbunt! +${e.amount.toLocaleString('sv-SE')} kr`, 'level', 2600);
        }
      }
      // The aliens: they move, he fights, a car runs them down.
      if (invasion) {
        stepFight(dt);
        const now = me();
        onAliens(invasion.step(dt, { x: now.x, z: now.z, speed: now.speed, onFoot: !!foot }, state.world));
        if (happen) onHappen(happen.step(dt, { x: now.x, z: now.z, onFoot: !!foot }));
        if (!foot) {
          // His own car's bull bar: a harder hit, and less of the speed lost in it.
          const bar = ride.kind === 'own' ? Math.max(0, Math.min(3, (session.car && session.car.perf && session.car.perf.bumper) || 0)) : 0;
          const hits = invasion.car(state.car, deps.entry().shape.L / 2, BUMPER.dmg[bar]);
          if (hits.length) {
            // The bump takes some of the car's speed, and a car that is not his some of its worth.
            state.car = { ...state.car, speed: state.car.speed * BUMPER.keep[bar] };
            if (ride.kind === 'stolen') ride.condition = Math.max(0.1, ride.condition - 0.02 * hits.length);
            onAliens(hits);
          }
        }
      }
      // The police and the stars.
      if (police) {
        police.step(dt, p, WANTED.cars[wanted.stars], wanted.stars, state.world);
        const seen = police.nearest(p.x, p.z);
        const r = stepWanted(wanted, dt, { near: seen.near, sight: seen.sight, speed: p.speed, onFoot: !!foot });
        wanted = r.wanted;
        for (const e of r.events) {
          if (e.t === 'escaped') {
            session.act({ t: 'escaped', stars: e.stars });
            police.step(0, p, 0, 0, state.world);
            deps.sound('escaped');
            deps.say('Du kom undan! Polisen har tappat spåret.', 'level', 3500);
          } else if (e.t === 'busted') busted();
        }
      }
      for (let i = victims.length - 1; i >= 0; i--) {
        const v = victims[i];
        v.life -= dt;
        v.hop = Math.max(0, v.hop - dt * 1.5);
        if (v.life < 8.3) {
          // Off to the pavement and away, at a run.
          v.x += v.dx * 4.2 * dt;
          v.z += v.dz * 4.2 * dt;
          v.heading = Math.atan2(v.dx, -v.dz);
          v.speed = 4.2;
        }
        if (v.life <= 0) victims.splice(i, 1);
      }
    },
    /** The action button: into the car within reach (opening one that is not his takes a moment), or out of his car. */
    action() {
      if (!foot) return getOut();
      const c = near || findNear();
      if (!c || steal) return false;
      if (c.type === 'parked' || c.type === 'traffic') {
        steal = { cand: c, t: 0, need: STREET.steal[c.type] };
        deps.sound('steal');
        return true;
      }
      return getIn(c);
    },
    /** What the action button says now: { icon, label, progress (0..1 while a car is being opened) } or null. */
    button() {
      if (!foot) return Math.abs(state.car.speed) <= STREET.exitSpeed && !deps.locked() ? { icon: '🚪', label: 'Kliv ur', progress: 0 } : null;
      if (steal) return { icon: '🔓', label: 'Öppnar…', progress: Math.min(1, steal.t / steal.need) };
      if (!near) return null;
      if (near.type === 'current' || near.type === 'standing') {
        const stolen = near.ride && near.ride.kind === 'stolen';
        return { icon: '🚗', label: stolen ? 'Kliv in' : 'Din bil', progress: 0 };
      }
      return { icon: '🔓', label: 'Ta bilen', progress: 0 };
    },
    /** The walker put somewhere else (lifted back to a road when he is stuck). */
    place(x, z, heading = null) {
      if (foot) {
        foot = { ...foot, x, z, deck: null, heading: heading ?? foot.heading };
        prevFoot = null;
      }
    },
    /** A crime seen from outside this file (the player's car rammed a police car). */
    crime,
    /**
     * His own car brought to where he is (a car just bought in the shop, or another of his chosen there): beside
     * him on foot, or just behind the car he sits in when that is not his own. `spot(x, z, heading)` gives a free
     * place on a road near a point, or null.
     */
    deliver(spot, own = null) {
      const p = me();
      const ownCar = standing.cars.find((c) => c.ride && c.ride.kind === 'own');
      // Left standing somewhere, it is the car he owns now (`own`: its model, paint and length), whatever it was.
      if (ownCar && own) Object.assign(ownCar, own);
      if (!foot && ride.kind === 'own') return false; // he sits in it
      const at = spot(p.x, p.z, foot ? foot.heading : state.car.heading);
      if (!at) return false;
      if (ownCar) {
        Object.assign(ownCar, { x: at.x, z: at.z, heading: at.heading, dx: Math.sin(at.heading), dz: -Math.cos(at.heading) });
      } else if (foot) {
        state.car = newCar(at);
        // He is not under it.
        if (Math.hypot(foot.x - at.x, foot.z - at.z) < 2.2) {
          const side = doorSpot(state.car);
          foot = { ...foot, x: side.x, z: side.z };
          prevFoot = null;
        }
      } else return false;
      return true;
    },
    // ---- the aliens and the fight ---------------------------------------------------------------------------
    attack,
    get invasion() {
      return invasion;
    },
    /** What happens in the street (sim/happenings.js), for the tests and the pane. */
    get happen() {
      return happen;
    },
    /**
     * What is on, for the screen: { icon, text, x, z, color } or null. The text says what, what it pays or how
     * long is left, and how far off it is.
     */
    event() {
      const on = happen && happen.on;
      if (!on) return null;
      const p = me();
      const far = `${Math.max(1, Math.round(Math.hypot(on.x - p.x, on.z - p.z) / 5) * 5)} m`;
      const clock = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : `${Math.max(0, Math.ceil(s))} s`);
      if (on.kind === 'wanted') return { icon: '👽', text: `Efterlyst · ${on.reward.toLocaleString('sv-SE')} kr · ${far}`, x: on.x, z: on.z, color: '#b565ff' };
      if (on.kind === 'rescue') return { icon: '🆘', text: `Rädda en människa · ${clock(on.left)} · ${far}`, x: on.x, z: on.z, color: '#ff8a3d' };
      return { icon: '📦', text: `Paket till ${on.name} · ${on.left >= 0 ? clock(on.left) : 'sent'} · ${far}`, x: on.x, z: on.z, color: '#f5c542' };
    },
    /** The hidden bundles of notes (sim/cash.js), for the screen. */
    get cash() {
      return cash;
    },
    /** His health: { hp, max, hurt (0..1, just hit) }. */
    get health() {
      return { hp: Math.max(0, hp), max: FIGHT.health, hurt: hurtFlash };
    },
    /** Health given back (a snack). */
    heal(n) {
      hp = Math.min(FIGHT.health, hp + n);
    },
    /** How he stands for the figure: the blow under way and how far it has come, his fists up, a blow just taken. */
    pose() {
      if (swing) return { act: swing.n === 2 ? 'kick' : swing.n === 1 ? 'jabL' : 'jabR', actT: swing.t / FIGHT.combo[swing.n].time, guard: true, flash: hurtFlash };
      // A parcel is carried in both arms (until he has to put his fists up).
      return { act: hurtFlash > 0.2 ? 'hurt' : null, actT: 1 - hurtFlash, guard: guard > 0, flash: hurtFlash, carry: !!(happen && happen.on && happen.on.kind === 'parcel') && guard <= 0 };
    },
    /** For the screen: the finder's reading, the wave, the aliens in sight. */
    scan() {
      const p = me();
      const inv = invasionOf(session.state, state.town.id);
      const s = invasion ? invasion.scan(p.x, p.z) : { d: Infinity, watching: false };
      return { d: s.d, watching: s.watching, reach: INVASION.scan, wave: inv.wave, down: inv.down, size: inv.size, calm: clock < calmUntil, up: invasion ? invasion.up() : [] };
    },
    /** The police cars (none while the police are off), and how near the nearest is. */
    policeCars: () => (police ? police.cars : []),
    policeNear: (x, z) => (police ? police.nearest(x, z).near : Infinity),
    withPolice,
    /** The player's car hit something: a car that is not his loses condition (and so value). */
    hit(strength) {
      if (ride.kind === 'stolen') ride.condition = Math.max(0.1, ride.condition - strength * 0.14);
    },
    /** How far the hiding has come, 0..1 (the stars blink), and how near an arrest is, 0..1. */
    get fading() {
      return fading(wanted);
    },
    get bust() {
      return Math.min(1, wanted.bust / WANTED.bustTime);
    },
    /** For the screen: the cars left standing and the police cars, as the traffic's view draws cars. */
    drawn() {
      const out = [];
      for (const c of standing.cars) out.push({ model: c.model, paint: c.paint, x: c.x, z: c.z, heading: c.heading });
      if (police) for (const c of police.cars) out.push({ model: c.model, paint: 0xf4f6f8, x: c.x, z: c.z, heading: c.heading, police: true });
      return out;
    },
    /** The drivers thrown out, for the people's view. */
    get victims() {
      return victims;
    },
    /** What the traffic must not drive into: the cars left standing, and the player's own while he is on foot. */
    blocks() {
      const out = standing.cars.slice();
      if (foot) out.push(state.car);
      return out;
    },
    /** The people the traffic stops for: the walker himself, when he stands in the road. */
    inRoad() {
      return foot && foot.onRoad ? [foot] : [];
    },

    // ---- the places: the scrapyard, the respray, the player's own car brought to him ----------------------------

    /** The scrapyard's and the garage's rows for the car he sits in; `rows` are the place's own, to be cut down. */
    rows(place, rows) {
      const s = session.state;
      const out = [];
      const stolen = !foot && ride.kind === 'stolen';
      const model = stolen ? CAR_BY_ID[ride.model] : null;
      for (const r of rows) {
        // On foot there is nothing to fill, wash, mend or deliver; nor in a car that is not his.
        if (foot && ['refuel', 'wash', 'repair', 'shop', 'dealer', 'cardelivery', 'taxi', 'groceries', 'food', 'pharmacy', 'cars', 'respray', 'sellStolen', 'keepStolen'].includes(r.key)) continue;
        if (stolen && ['refuel', 'wash', 'repair', 'shop', 'dealer', 'cardelivery', 'cars'].includes(r.key)) continue;
        // Something to eat gives health back, too.
        out.push(r.key === 'snack' && hp < FIGHT.health ? { ...r, note: 'Ger hälsa tillbaka' } : r);
      }
      // On foot, a parcel to carry to a place a walk away (when nothing else is on).
      if (foot && happen) {
        const to = parcelTo(place);
        if (happen.on && happen.on.kind === 'parcel') out.push({ key: 'none', icon: '📦', label: `Du bär ett paket till ${happen.on.name}`, note: 'Lämna det först', disabled: true });
        else if (to && !happen.on) {
          const m = Math.round(to.d);
          out.push({ key: 'parcel', icon: '📦', label: `Bär ett paket till ${to.q.name}`, note: `${m} m till fots · i tid inom ${parcelTime(m)} s`, gain: parcelPay(m) });
        }
      }
      if (place.services.includes('orders')) {
        for (const o of s.orders) {
          const m = CAR_BY_ID[o.model];
          out.push({ key: 'order', icon: '📋', label: `Efterlyst: ${m.name}`, note: `Betalar ${stolenValue(m, 1, true).toLocaleString('sv-SE')} kr i gott skick`, disabled: true });
        }
        if (stolen) {
          const ordered = s.orders.some((o) => o.model === model.id);
          out.push({ key: 'sellStolen', icon: '💰', label: `Sälj ${model.name}`, note: ordered ? 'Den står på listan!' : 'Inte på listan: skrotpris', gain: stolenValue(model, ride.condition, ordered) });
          const price = keepPrice(model);
          out.push({ key: 'keepStolen', icon: '🪪', label: 'Nya skyltar: behåll bilen', note: 'Bilen blir din', price, disabled: s.money < price });
        } else if (!foot) out.push({ key: 'none', icon: '🚗', label: 'Det här är din egen bil', note: 'Kom hit med en bil som inte är din', disabled: true });
        else out.push({ key: 'none', icon: '🚶', label: 'Kom hit med en bil', note: 'Skroten köper bilar och frågar inget', disabled: true });
      }
      if (place.services.includes('respray') && !foot) {
        out.push({ key: 'respray', icon: '🎨', label: 'Lacka om bilen', note: wanted.stars ? 'Polisen tappar spåret' : 'Ny färg', price: CRIME.respray, disabled: s.money < CRIME.respray });
      }
      // His own car, brought to where he stands, when it is somewhere else.
      if (ride.kind !== 'own' || foot) {
        const away = foot && ride.kind === 'own' ? Math.hypot(state.car.x - foot.x, state.car.z - foot.z) > 25 : ride.kind !== 'own';
        if (away && (place.kind === 'scrap' || place.kind === 'garage' || place.kind === 'myhouse' || place.kind === 'station')) {
          out.push({ key: 'fetchCar', icon: '🚗', label: 'Hämta din egen bil hit', note: 'Den ställs här bredvid', price: CRIME.fetch, disabled: s.money < CRIME.fetch });
        }
      }
      return out;
    },
    /** A place's row tapped: true when this file dealt with it. `place` gives the spot. */
    placeAction(key, place) {
      const p = me();
      if (key === 'parcel' && foot && happen) {
        const to = parcelTo(place);
        if (!to || !happen.parcel({ x: place.sx, z: place.sz }, { x: to.q.sx, z: to.q.sz, name: to.q.name })) return true;
        parcelSeq++;
        deps.sound('door');
        deps.say(`Paket till ${to.q.name}: ${Math.round(to.d)} m. Följ pricken på kartan.`, 'info', 4000);
        return 'close';
      }
      if (key === 'sellStolen' && ride.kind === 'stolen' && !foot) {
        const r = session.act({ t: 'sellStolen', model: ride.model, condition: ride.condition });
        if (r.events.some((e) => e.t === 'refused')) return true;
        // The car is the scrapyard's now: he stands there on foot, his own car where he left it.
        const ownCar = standing.cars.find((c) => c.ride && c.ride.kind === 'own');
        if (ownCar) standing.remove(ownCar);
        const at = { x: state.car.x, z: state.car.z, heading: state.car.heading };
        ride = { kind: 'own' };
        state.car = newCar(ownCar ? { x: ownCar.x, z: ownCar.z, heading: ownCar.heading } : at);
        deps.setRide(ride);
        camYaw = at.heading;
        setFoot(newWalker(at));
        return true;
      }
      if (key === 'keepStolen' && ride.kind === 'stolen' && !foot) {
        const r = session.act({ t: 'keepStolen', model: ride.model, condition: ride.condition, paint: ride.paint });
        if (r.events.some((e) => e.t === 'refused')) return true;
        // It is his own car now; the one he had before waits in the garage (it leaves the street).
        const ownCar = standing.cars.find((c) => c.ride && c.ride.kind === 'own');
        if (ownCar) standing.remove(ownCar);
        ride = { kind: 'own' };
        deps.setRide(ride);
        deps.say('Nya skyltar på. Bilen är din!', 'level', 3500);
        return true;
      }
      if (key === 'respray' && !foot) {
        if (police && police.nearest(p.x, p.z).near < STREET.seePolice) {
          deps.say('Polisen ser dig! Skaka av dem först.', 'warn', 3000);
          return true;
        }
        const now = deps.paint();
        const colours = STREET.resprays.filter((c) => c !== now);
        const paint = colours[Math.floor(deps.rng() * colours.length)];
        const r = session.act({ t: 'respray', own: ride.kind === 'own', paint });
        if (r.events.some((e) => e.t === 'refused')) return true;
        if (ride.kind === 'stolen') ride.paint = paint;
        deps.setRide(ride);
        if (wanted.stars) {
          wanted = newWanted();
          if (police) police.step(0, p, 0, 0, state.world);
          deps.say('Ny färg. Polisen känner inte igen bilen.', 'level', 3500);
        }
        return true;
      }
      if (key === 'fetchCar') {
        const r = session.act({ t: 'fetchCar' });
        if (r.events.some((e) => e.t === 'refused')) return true;
        // Behind the car he sits in, or on the place's own spot when he stands there on foot.
        const back = foot ? 0 : 7;
        const spot = { x: place.sx - Math.sin(place.heading) * back, z: place.sz + Math.cos(place.heading) * back, heading: place.heading };
        const ownCar = standing.cars.find((c) => c.ride && c.ride.kind === 'own');
        if (ownCar) {
          ownCar.x = spot.x;
          ownCar.z = spot.z;
          ownCar.heading = spot.heading;
          ownCar.dx = Math.sin(spot.heading);
          ownCar.dz = -Math.cos(spot.heading);
        } else if (foot && ride.kind === 'own') {
          state.car = newCar(spot);
          // He steps aside so the car does not land on him.
          const at = doorSpot(state.car);
          foot = { ...foot, x: at.x, z: at.z };
        }
        deps.say('Din bil står här.', 'info', 2500);
        return true;
      }
      return key === 'order' || key === 'none';
    },
  };
}
