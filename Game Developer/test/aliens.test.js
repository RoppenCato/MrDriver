// "På gatan", the second round (Robin, 2026-11-20: "there needs to be some sort of fighting. Im thinking skip the
// police for now and add some sort of monsters in the world ... make a nicer character model and better models for
// people walking around. Maybe its a secret alien invasion where some pedestrians are hidden aliens"): the looks,
// the figure's pose, the aliens' ways, the rules of the fight, and whole rounds on the real town with no screen.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { lookOf, HERO_LOOK, HAIR_STYLES, LEGS } from '../src/data/looks.js';
import { ALIENS, INVASION, FIGHT, FIGHT_MONEY, waveSize, waveMix, faintBill } from '../src/data/aliens.js';
import { poseOf, createFigures, FIGURE_STYLES, FIGURE_STYLE_NAMES } from '../src/view/figures.js';
import { createInvasion } from '../src/sim/invasion.js';
import { createPeople } from '../src/sim/people.js';
import { createTraffic } from '../src/sim/traffic.js';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph } from '../src/sim/roads.js';
import { newCar } from '../src/sim/car.js';
import { newGame, apply, readSave, invasionOf, STATE_VERSION } from '../src/rules/game.js';
import { CAR_BY_ID } from '../src/data/cars.js';
import { createStreet, STREET } from '../src/game/street.js';

const DT = 1 / 60;
const town = JSON.parse(readFileSync(new URL('../public/towns/norrkoping.json', import.meta.url), 'utf8'));
const world = buildWorld(town);
const graph = buildRoadGraph(town.roads);

describe('the people’s looks', () => {
  it('are the same for the same number, and many', () => {
    expect(lookOf(7)).toEqual(lookOf(7));
    const seen = new Set();
    const styles = new Set();
    const legs = new Set();
    for (let i = 0; i < 300; i++) {
      const l = lookOf(i);
      seen.add(`${l.skin}:${l.hair}:${l.top}:${l.bottom}:${l.hairStyle}`);
      styles.add(l.hairStyle);
      legs.add(l.legs);
      expect(l.h).toBeGreaterThanOrEqual(0.9);
      expect(l.h).toBeLessThanOrEqual(1.1);
      expect(l.w).toBeGreaterThanOrEqual(0.88);
      expect(l.w).toBeLessThanOrEqual(1.18);
    }
    expect(seen.size).toBeGreaterThan(250);
    expect([...styles].sort()).toEqual([...HAIR_STYLES].sort());
    expect([...legs].sort()).toEqual([...LEGS].sort());
  });

  it('the hero has his own: the yellow jacket, the red cap and a bag', () => {
    expect(HERO_LOOK.top).toBe(0xf2b705);
    expect(HERO_LOOK.hairStyle).toBe('cap');
    expect(HERO_LOOK.pack).toBe(true);
  });
});

describe('the figure’s pose', () => {
  const stride = (phase, amt, run) => ({ phase, amt, run, breath: 0 });

  it('stands with straight legs and arms at his sides', () => {
    const p = poseOf(stride(1, 0, 0));
    expect(Math.abs(p.hipL)).toBeLessThan(0.01);
    expect(p.kneeL).toBeLessThan(0.01);
    expect(Math.abs(p.shL)).toBeLessThan(0.01);
  });

  it('walks with the legs against each other, the arms against the legs, and a knee that bends only as it swings forward', () => {
    for (let phase = 0; phase < 6.3; phase += 0.3) {
      const p = poseOf(stride(phase, 1, 0), {}, {});
      expect(p.hipL).toBeCloseTo(-p.hipR, 6);
      expect(Math.sign(p.shL) === -Math.sign(p.hipL) || Math.abs(p.hipL) < 1e-6).toBe(true);
      expect(p.kneeL).toBeGreaterThanOrEqual(0);
      // The left leg swings forward while the phase's cosine is positive: only then is its knee well bent.
      if (Math.cos(phase) < -0.2) expect(p.kneeL).toBeLessThan(0.1);
      for (const v of Object.values(p)) expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('runs with a longer stride, bent arms and a lean', () => {
    const w = poseOf(stride(Math.PI / 2, 1, 0), {}, {});
    const r = poseOf(stride(Math.PI / 2, 1, 1), {}, {});
    expect(r.hipL).toBeGreaterThan(w.hipL * 1.5);
    expect(r.elL).toBeGreaterThan(1);
    expect(r.spine).toBeGreaterThan(w.spine + 0.1);
  });

  it('punches with one arm out straight and kicks with a leg up', () => {
    const jab = poseOf(stride(0, 0, 0), { act: 'jabR', actT: 0.38, guard: true }, {});
    expect(jab.shR).toBeGreaterThan(1.4);
    expect(jab.elR).toBeLessThan(0.2);
    expect(jab.elL).toBeGreaterThan(1.5); // the other fist stays up
    const kick = poseOf(stride(0, 0, 0), { act: 'kick', actT: 0.4 }, {});
    expect(kick.hipR).toBeGreaterThan(1.3);
    expect(kick.spine).toBeLessThan(0);
  });

  it('an alien winds up with both arms high, and a scared person runs with hands in the air', () => {
    const w = poseOf(stride(0, 0, 0), { act: 'windup', actT: 1, morph: 1 }, {});
    expect(w.shL).toBeGreaterThan(2.5);
    expect(w.shR).toBeGreaterThan(2.5);
    const s = poseOf(stride(1, 1, 1), { panic: true }, {});
    expect(s.shL).toBeGreaterThan(2);
  });

  // Robin, 2026-11-20, of the first figures: "Can you choose some more interesting art direction for characters?
  // It looks very old time computer graphics now". Three looks; the toy is the pick the game starts with.
  const crowdOf = () => {
    const list = [];
    for (let i = 0; i < 40; i++) list.push({ id: i, x: i * 2, z: 0, heading: i, speed: i % 3 ? 1.4 : 0, look: lookOf(i), lift: 0.15, panic: i === 7 });
    list.push({ id: 'hero', x: 0, z: 5, heading: 0, speed: 6, look: HERO_LOOK, act: 'jabR', actT: 0.4, guard: true });
    for (const [i, kind] of Object.keys(ALIENS).entries()) list.push({ id: `a${i}`, x: 5 + i, z: 5, heading: 1, speed: 3, look: lookOf(90 + i), kind, morph: 1, act: 'windup', actT: 0.5 });
    list.push({ id: 'down', x: 9, z: 9, heading: 1, speed: 0, look: lookOf(5), kind: 'sneak', morph: 1, down: 1, melt: 0.6 });
    return list;
  };

  for (const style of FIGURE_STYLES) {
    it(`the look "${FIGURE_STYLE_NAMES[style]}" draws forty people, the hero and the aliens with a draw a part, every part in its place`, () => {
      const scene = new THREE.Scene();
      const figures = createFigures(scene, { style });
      const list = crowdOf();
      for (let k = 0; k < 5; k++) figures.draw(list, 1 / 60, () => 3);
      expect(figures.style).toBe(style);
      // Seventeen kinds of part; the looks with a dark line draw thirteen of them once more.
      expect(scene.children.length).toBe(style === 'facet' ? 17 : 30);
      expect(figures.parts.torso.mesh.count).toBe(list.length);
      expect(figures.parts.limb.mesh.count).toBe(list.length * 8);
      expect(figures.parts.alienHead.mesh.count).toBe(4);
      // A face for everybody who is not an alien.
      expect(figures.parts.face.mesh.count).toBe(list.length - 4);
      const m = new THREE.Matrix4();
      let top = 0;
      for (const part of Object.values(figures.parts)) {
        for (let i = 0; i < part.mesh.count; i++) {
          part.mesh.getMatrixAt(i, m);
          for (const v of m.elements) expect(Number.isFinite(v)).toBe(true);
          // Nothing is drawn under the ground or over a tall alien's head.
          expect(m.elements[13]).toBeGreaterThan(2.9);
          expect(m.elements[13]).toBeLessThan(3 + 3.6);
          top = Math.max(top, m.elements[13]);
        }
      }
      expect(top).toBeGreaterThan(3 + 1.2);
    });
  }

  it('the toy is small with a big head; the comic and the angular are a man’s height', () => {
    const height = (style) => {
      const scene = new THREE.Scene();
      const figures = createFigures(scene, { style });
      figures.draw([{ id: 1, x: 0, z: 0, heading: 0, speed: 0, look: { ...HERO_LOOK, h: 1, w: 1 } }], 1 / 60, () => 0);
      // The head's joint is the chin; its part is as tall as its scale says.
      const m = new THREE.Matrix4();
      figures.parts.head.mesh.getMatrixAt(0, m);
      return { chin: m.elements[13], head: m.elements[5] };
    };
    const toy = height('toy');
    const comic = height('comic');
    expect(toy.chin).toBeLessThan(1.05);
    expect(comic.chin).toBeGreaterThan(1.4);
    expect(toy.head / toy.chin).toBeGreaterThan(0.5);
    expect(comic.head / comic.chin).toBeLessThan(0.3);
  });

  it('changes its look at once, leaves the line out when asked, and draws far figures without it', () => {
    const scene = new THREE.Scene();
    const figures = createFigures(scene, { style: 'toy' });
    const near = { id: 'n', x: 0, z: 0, heading: 0, speed: 0, look: lookOf(1) };
    const far = { id: 'f', x: 200, z: 0, heading: 0, speed: 0, look: lookOf(2) };
    figures.draw([near, far], 1 / 60, () => 0, { x: 0, z: 0 });
    expect(figures.parts.torso.mesh.count).toBe(2);
    expect(figures.parts.torso.line.count).toBe(1);
    figures.setStyle('facet');
    expect(figures.style).toBe('facet');
    expect(scene.children.length).toBe(17);
    expect(figures.parts.torso.line).toBe(null);
    figures.draw([near, far], 1 / 60, () => 0, { x: 0, z: 0 });
    expect(figures.parts.torso.mesh.count).toBe(2);
    figures.setStyle('comic', false);
    expect(scene.children.length).toBe(17);
    figures.setStyle('nonsense');
    expect(figures.style).toBe('toy');
    figures.clear();
    expect(figures.parts.torso.mesh.count).toBe(0);
  });
});

// ---- the aliens' ways, on a crowd made by hand --------------------------------------------------------------------

function crowd(list) {
  const people = list.map((p, i) => ({ id: i, gen: i + 1, v: 1.3, speed: 1.3, heading: 0, flee: 0, stand: 0, free: false, ...p }));
  return {
    people,
    scare(p) {
      p.flee = 6;
    },
    rejoin(p) {
      p.free = false;
      p.rejoined = true;
    },
    respawn(p) {
      p.gen += 100;
      p.free = false;
      p.x += 900;
    },
  };
}
const foot = (x, z) => ({ x, z, speed: 0, onFoot: true });
const run = (inv, n, player, each = () => {}) => {
  const all = [];
  for (let i = 0; i < n; i++) {
    const ev = inv.step(DT, typeof player === 'function' ? player(i) : player, null);
    all.push(...ev);
    each(ev, i);
  }
  return all;
};

describe('the hidden aliens', () => {
  it('are about a quarter of the people, never more than the wave has left, and none appears beside the player', () => {
    const many = [];
    for (let i = 0; i < 40; i++) many.push({ x: 20 + i * 5, z: 0 });
    const c = crowd(many);
    const inv = createInvasion(c, { seed: 3, wave: () => ({ n: 1, left: 10 }) });
    inv.step(DT, foot(0, 0));
    expect(inv.alive()).toBe(Math.min(10, Math.round(INVASION.share * 40)));
    const few = crowd(many);
    const inv2 = createInvasion(few, { seed: 3, wave: () => ({ n: 1, left: 3 }) });
    inv2.step(DT, foot(0, 0));
    expect(inv2.alive()).toBe(3);
    const calm = createInvasion(crowd(many), { seed: 3, wave: () => ({ n: 1, left: 0 }) });
    calm.step(DT, foot(0, 0));
    expect(calm.alive()).toBe(0);
    // After the start a new one comes only among those far from him.
    const c3 = crowd([{ x: 5, z: 0 }, { x: 10, z: 0 }, { x: 60, z: 0 }]);
    const inv3 = createInvasion(c3, { seed: 1, wave: () => ({ n: 1, left: 0 }) });
    inv3.step(DT, foot(0, 0));
    const inv4 = createInvasion(c3, { seed: 1, wave: () => ({ n: 1, left: 5 }) });
    inv4.step(DT, foot(0, 0)); // its first step fills from those over 14 m off
    expect(c3.people[0].al).toBeFalsy();
    expect(c3.people[1].al).toBeFalsy();
  });

  it('one stops and watches a player on foot who comes near: the tell; a person does not, and a car is not watched', () => {
    const c = crowd([{ x: 5, z: 0 }, { x: -5, z: 0 }]);
    const inv = createInvasion(c, { wave: () => ({ n: 1, left: 0 }) });
    const [alien, person] = c.people;
    inv.plant(alien);
    run(inv, 10, foot(0, 0));
    expect(alien.stand).toBeGreaterThan(0);
    expect(alien.headTo).toBeCloseTo(-Math.PI / 2, 5); // it looks west, at him
    expect(person.stand).toBe(0);
    expect(inv.scan(0, 0)).toEqual({ d: 5, watching: true });
    // Further off than it notices, it walks on; a man in a car is nothing to it.
    alien.stand = 0;
    run(inv, 10, foot(-20, 0));
    expect(alien.stand).toBe(0);
    expect(inv.scan(-20, 0).watching).toBe(false);
    run(inv, 10, { x: 0, z: 0, speed: 0, onFoot: false });
    expect(alien.stand).toBe(0);
  });

  it('watched from close for long enough it shows itself, comes at him, winds up and strikes', () => {
    const c = crowd([{ x: 2.5, z: 0 }]);
    const inv = createInvasion(c, { wave: () => ({ n: 1, left: 0 }) });
    const alien = inv.plant(c.people[0]);
    const order = [];
    const ev = run(inv, Math.round((INVASION.stare + INVASION.reveal + 2) / DT), foot(0, 0), (e) => order.push(...e.map((x) => x.t)));
    expect(order.slice(0, 3)).toEqual(['reveal', 'windup', 'strike']);
    expect(ev.find((e) => e.t === 'reveal').why).toBe('ambush');
    const strike = ev.find((e) => e.t === 'strike');
    expect(strike.hit).toBe(true);
    expect(strike.dmg).toBe(ALIENS.sneak.dmg);
    expect(alien.free).toBe(true);
    expect(alien.al.morph).toBe(1);
    // It did not show itself before its time.
    const early = createInvasion(crowd([{ x: 2.5, z: 0 }]), { wave: () => ({ n: 1, left: 0 }) });
    expect(order.indexOf('reveal')).toBe(0);
    expect(run(early, Math.round((INVASION.stare - 0.3) / DT), foot(0, 0)).length).toBe(0);
  });

  it('a step aside after the blow is set saves him', () => {
    const c = crowd([{ x: 1.2, z: 0 }]);
    const inv = createInvasion(c, { wave: () => ({ n: 1, left: 0 }) });
    inv.plant(c.people[0]);
    inv.noise(0, 0);
    let windupAt = -1;
    const ev = run(inv, 400, (i) => (windupAt >= 0 && i > windupAt + Math.round((ALIENS.sneak.windup * 0.7) / DT) ? foot(0, 4) : foot(0, 0)), (e, i) => {
      if (windupAt < 0 && e.some((x) => x.t === 'windup')) windupAt = i;
    });
    const strike = ev.find((e) => e.t === 'strike');
    expect(windupAt).toBeGreaterThan(0);
    expect(strike.hit).toBe(false);
  });

  it('a first hit on one that hides counts double and brings it out; hit until its health is gone it falls and is replaced by somebody', () => {
    const c = crowd([{ x: 0, z: -1.2 }]);
    const inv = createInvasion(c, { wave: () => ({ n: 1, left: 0 }) });
    const alien = inv.plant(c.people[0]);
    const blow = { reach: FIGHT.reach, cone: FIGHT.cone, dmg: FIGHT.combo[0].dmg, knock: 0.5 };
    const first = inv.hit(0, 0, 0, blow);
    expect(first.t).toBe('hit');
    expect(first.surprise).toBe(true);
    expect(alien.al.hp).toBe(ALIENS.sneak.hp - blow.dmg * INVASION.surprise);
    expect(first.events.map((e) => e.t)).toEqual(['reveal']);
    let n = 1;
    let last = first;
    while (last.t !== 'down' && n < 20) {
      run(inv, 5, foot(0, 0));
      last = inv.hit(0, 0, Math.atan2(alien.x, -alien.z), { ...blow, reach: 9 });
      n++;
    }
    // 60 health: 28 for the surprise, then 14 a punch: four blows.
    expect(n).toBe(4);
    expect(last.kind).toBe('sneak');
    expect(inv.up().length).toBe(0);
    const gen = alien.gen;
    run(inv, Math.round(INVASION.downFor / DT) + 2, foot(0, 0));
    expect(alien.gen).toBeGreaterThan(gen);
    expect(alien.al).toBe(null);
  });

  it('a hit on a real person only makes them run; a hit at nobody is a miss; one behind his back is not hit', () => {
    const c = crowd([{ x: 0, z: -1.2 }, { x: 0, z: 30 }]);
    const inv = createInvasion(c, { wave: () => ({ n: 1, left: 0 }) });
    const blow = { reach: FIGHT.reach, cone: FIGHT.cone, dmg: 14, knock: 0.5 };
    expect(inv.hit(0, 0, Math.PI, blow).t).toBe('miss'); // facing south, the person is to the north
    const r = inv.hit(0, 0, 0, blow);
    expect(r.t).toBe('person');
    expect(c.people[0].flee).toBeGreaterThan(0);
    expect(c.people[0].al).toBeFalsy();
    expect(inv.hit(100, 100, 0, blow).t).toBe('miss');
  });

  it('he turns by himself to an alien that has shown itself, before a person who stands nearer', () => {
    const c = crowd([{ x: 0, z: -1 }, { x: 2.5, z: 2 }]);
    const inv = createInvasion(c, { wave: () => ({ n: 1, left: 0 }) });
    expect(inv.aim(0, 0, 0, FIGHT.aim)).toMatchObject({ x: 0, z: -1, alien: false });
    inv.plant(c.people[1]);
    inv.noise(0, 0);
    expect(inv.aim(0, 0, 0, FIGHT.aim)).toMatchObject({ x: 2.5, z: 2, alien: true });
    expect(inv.aim(50, 50, 0, FIGHT.aim)).toBe(null);
  });

  it('a car at speed throws one that has shown itself and hurts it by its speed; a crawling car does not, nor one still hiding', () => {
    const c = crowd([{ x: 0, z: -3 }, { x: 1, z: -40 }]);
    const inv = createInvasion(c, { wave: () => ({ n: 1, left: 0 }) });
    const [shown, hidden] = c.people;
    inv.plant(shown, 'brute');
    inv.plant(hidden, 'brute');
    inv.noise(0, -3, 5);
    run(inv, 60, { x: 0, z: 20, speed: 0, onFoot: false });
    expect(inv.up().length).toBe(1);
    const at = (z, speed) => ({ x: 0, z, heading: 0, speed });
    expect(inv.car(at(shown.z + 2, 2), 1.8)).toEqual([]);
    const hit = inv.car(at(shown.z + 2, 14), 1.8);
    expect(hit.map((e) => e.t)).toEqual(['rammed']);
    expect(shown.al.hp).toBe(ALIENS.brute.hp - (14 - 2) * INVASION.carDamage);
    // Not twice in the same moment; and the one still hiding is not touched.
    expect(inv.car(at(shown.z + 2, 14), 1.8)).toEqual([]);
    expect(inv.car(at(hidden.z + 2, 14), 1.8)).toEqual([]);
    // Fast enough, a car alone is the end of a Bjässe.
    run(inv, 60, { x: 0, z: 20, speed: 0, onFoot: false });
    const end = inv.car(at(shown.z + 2, 25), 1.8);
    expect(end.map((e) => e.t)).toEqual(['down']);
    expect(end[0].byCar).toBe(true);
  });

  it('left far behind it gives up and is somebody on the pavement again; a car alarm brings the hidden ones near', () => {
    const c = crowd([{ x: 5, z: 0 }, { x: 20, z: 0 }, { x: 90, z: 0 }]);
    const inv = createInvasion(c, { wave: () => ({ n: 1, left: 0 }) });
    for (const p of c.people) inv.plant(p);
    const came = inv.noise(0, 0);
    expect(came.map((e) => e.why)).toEqual(['noise', 'noise']);
    expect(c.people[2].al.state).toBe('hidden');
    const ev = run(inv, 120, foot(0, INVASION.farGiveUp + 40));
    expect(ev.filter((e) => e.t === 'gotAway').length).toBe(2);
    expect(c.people[0].rejoined).toBe(true);
    expect(c.people[0].al.state).toBe('hidden');
    expect(inv.up().length).toBe(0);
  });
});

describe('the people of the town, with the aliens among them', () => {
  it('a scared person runs away from what scared them, along the street, and walks again after', () => {
    const people = createPeople(graph, town.spots, { seed: 4, count: 20 });
    const me = { x: town.spawn.x, z: town.spawn.z, speed: 0, onFoot: true };
    people.step(DT, me);
    const p = people.people[0];
    const from = { x: p.x + p.dx * 2, z: p.z + p.dz * 2 }; // just ahead of them
    people.scare(p, from.x, from.z, 3);
    const d0 = Math.hypot(p.x - from.x, p.z - from.z);
    for (let i = 0; i < 120; i++) people.step(DT, me);
    expect(p.speed).toBeGreaterThan(4);
    expect(Math.hypot(p.x - from.x, p.z - from.z)).toBeGreaterThan(d0 + 6);
    for (let i = 0; i < 120; i++) people.step(DT, me);
    expect(p.speed).toBe(p.v);
  });

  it('a car coming makes them hop aside; a man running by does not', () => {
    const people = createPeople(graph, town.spots, { seed: 4, count: 20 });
    people.step(DT, { x: town.spawn.x, z: town.spawn.z, speed: 0, onFoot: true });
    const p = people.people[0];
    people.step(DT, { x: p.x + 1, z: p.z, speed: 6, onFoot: true });
    expect(p.hop).toBe(0);
    people.step(DT, { x: p.x + 1, z: p.z, speed: 6 });
    expect(p.hop).toBeGreaterThan(0);
  });

  it('one that went its own way comes back to the nearest pavement', () => {
    const people = createPeople(graph, town.spots, { seed: 4, count: 20 });
    const me = { x: town.spawn.x, z: town.spawn.z, speed: 0, onFoot: true };
    people.step(DT, me);
    const p = people.people[3];
    const was = { x: p.x, z: p.z };
    p.free = true;
    p.x += 3;
    p.z += 3;
    people.rejoin(p);
    expect(p.free).toBe(false);
    expect(Math.hypot(p.x - was.x, p.z - was.z)).toBeLessThan(25);
    for (let i = 0; i < 30; i++) people.step(DT, me);
    expect(Number.isFinite(p.x + p.z + p.heading)).toBe(true);
  });
});

// ---- the rules of the fight -----------------------------------------------------------------------------------------

describe('the rules of the fight', () => {
  const ctx = { now: 0, day: 1 };

  it('the kinds, the waves and the bill are what the data says', () => {
    expect(ALIENS.runner.speed).toBeGreaterThan(6.2); // faster than his run
    expect(ALIENS.sneak.speed).toBeLessThan(6.2); // slower: he can get away
    expect(ALIENS.brute.hp).toBeGreaterThan(ALIENS.sneak.hp * 2);
    expect([1, 2, 3, 9, 30].map(waveSize)).toEqual([10, 14, 18, 42, 42]);
    expect(waveMix(1).brute).toBe(0);
    expect(waveMix(3).brute).toBeGreaterThan(0);
    expect(faintBill(1500)).toBe(200);
    expect(faintBill(20000)).toBe(2000);
    expect(faintBill(900000)).toBe(FIGHT_MONEY.billMax);
    expect(faintBill(50)).toBe(50);
  });

  it('an alien beaten pays its bounty and counts towards the map’s wave; the last one of a wave pays a bonus and the next is bigger', () => {
    let s = { ...newGame({ town: 'here' }), goals: [] }; // no tasks running: the sums are the bounties' alone
    expect(invasionOf(s)).toEqual({ wave: 1, down: 0, size: 10, left: 10 });
    const r = apply(s, { t: 'alienDown', kind: 'sneak', town: 'here' }, ctx);
    expect(r.state.money).toBe(s.money + ALIENS.sneak.pay);
    expect(r.events.find((e) => e.t === 'alienDown')).toMatchObject({ pay: 250, wave: 1, left: 9 });
    s = r.state;
    let cleared = null;
    for (let i = 0; i < 9; i++) {
      const x = apply(s, { t: 'alienDown', kind: 'runner', town: 'here', byCar: i < 2 }, ctx);
      s = x.state;
      cleared = x.events.find((e) => e.t === 'waveCleared') || cleared;
    }
    expect(cleared).toEqual({ t: 'waveCleared', wave: 1, bonus: FIGHT_MONEY.waveBonus });
    expect(invasionOf(s, 'here')).toEqual({ wave: 2, down: 0, size: 14, left: 14 });
    expect(s.fight).toMatchObject({ down: 10, byCar: 2, waves: 1 });
    expect(s.money).toBe(1500 + 250 + 9 * 200 + 1500);
    // Each map has its own wave.
    expect(invasionOf(s, 'elsewhere').wave).toBe(1);
    expect(apply(s, { t: 'alienDown', kind: 'ghost' }, ctx).events[0].t).toBe('refused');
  });

  it('a wrong hit costs 100 kr and fainting a tenth, never more than he has', () => {
    const s = newGame();
    const r = apply(s, { t: 'sorry' }, ctx);
    expect(r.state.money).toBe(s.money - 100);
    expect(r.state.fight.sorry).toBe(1);
    expect(apply({ ...s, money: 30 }, { t: 'sorry' }, ctx).state.money).toBe(0);
    const f = apply({ ...s, money: 20000 }, { t: 'fainted' }, ctx);
    expect(f.state.money).toBe(18000);
    expect(f.events.find((e) => e.t === 'fainted').bill).toBe(2000);
    expect(apply({ ...s, money: 0 }, { t: 'fainted' }, ctx).state.money).toBe(0);
  });

  it('an older save gets the fight’s counts and keeps everything else', () => {
    expect(STATE_VERSION).toBe(4);
    const old = { ...newGame({ town: 'here' }), v: 2, money: 4321 };
    delete old.fight;
    delete old.invasion;
    const s = readSave(JSON.stringify(old));
    expect(s.v).toBe(4);
    expect(s.money).toBe(4321);
    expect(s.fight).toEqual({ down: 0, byCar: 0, waves: 0, sorry: 0, fainted: 0, cash: 0, bounties: 0, rescued: 0, parcels: 0 });
    expect(s.invasion).toEqual({});
    expect(readSave(JSON.stringify({ ...newGame(), v: 1 })).v).toBe(4);
  });
});

// ---- whole rounds with no screen: the street's controller on the real town ---------------------------------------

function game({ alarm = false } = {}) {
  const people = createPeople(graph, town.spots, { seed: 9, count: 30 });
  const state = { town, world, graph, traffic: createTraffic(graph, { seed: 21, count: 6 }), people, car: newCar(town.spawn), time: 0 };
  const session = {
    state: newGame({ town: town.id }),
    act(a) {
      const r = apply(this.state, a, { now: 0, day: 1 });
      this.state = r.state;
      return r;
    },
  };
  const said = [];
  const sounds = [];
  let entry = CAR_BY_ID.up;
  let restarts = 0;
  const street = createStreet({
    state,
    session,
    rng: () => (alarm ? 0 : 0.99),
    entry: () => entry,
    paint: () => 0xffffff,
    setRide: (ride) => {
      entry = CAR_BY_ID[ride.kind === 'own' ? 'up' : ride.model];
    },
    mode: () => {},
    locked: () => false,
    hideParked: () => 0x112233,
    paintOf: () => 0x445566,
    say: (text) => said.push(text),
    sound: (name) => sounds.push(name),
    restart: () => {
      restarts++;
      state.car = newCar(town.spawn);
      street.start();
    },
  });
  street.start();
  const tick = (n, input = { mx: 0, my: 0 }) => {
    for (let i = 0; i < n; i++) {
      if (street.onFoot) street.stepFoot(DT, input);
      people.step(DT, street.me());
      street.update(DT);
    }
  };
  tick(2);
  return { state, session, street, people, said, sounds, tick, restarts: () => restarts };
}
/** The walker put `d` metres south of somebody, facing them. */
function standBy(g, p, d = 1.2) {
  g.street.place(p.x, p.z + d, 0);
}

describe('a round among the aliens, played with no screen', () => {
  it('the police are off for now: an alarm gives no star and no police car', () => {
    expect(STREET.police).toBe(false);
    const g = game({ alarm: true });
    expect(g.street.withPolice).toBe(false);
    expect(g.street.policeCars()).toEqual([]);
    expect(g.street.policeNear(0, 0)).toBe(Infinity);
    const parked = world.parkedNear(g.street.foot.x, g.street.foot.z, 400);
    g.street.place(parked.car.x + 1.9, parked.car.z);
    g.tick(10);
    g.street.action();
    g.tick(Math.round(STREET.steal.parked / DT) + 5);
    expect(g.street.onFoot).toBe(false);
    expect(g.street.wanted.stars).toBe(0);
    expect(g.said.some((t) => t.startsWith('Larmet går!'))).toBe(true);
    g.tick(600);
    expect(g.street.wanted.stars).toBe(0);
  });

  it('three taps are a punch, a punch and a kick; after a pause it starts again with a punch', () => {
    const g = game();
    const acts = [];
    for (let k = 0; k < 3; k++) {
      expect(g.street.attack()).toBe(true);
      acts.push(g.street.pose().act);
      g.tick(Math.round(FIGHT.combo[k].time / DT) + 2);
    }
    expect(acts).toEqual(['jabR', 'jabL', 'kick']);
    expect(g.street.pose().guard).toBe(true);
    g.tick(Math.round(FIGHT.chain / DT) + 5);
    g.street.attack();
    expect(g.street.pose().act).toBe('jabR');
    // A tap during a blow waits its turn: the next blow follows by itself.
    g.tick(Math.round((FIGHT.combo[0].time * 0.6) / DT));
    expect(g.street.attack()).toBe(false);
    g.tick(Math.round((FIGHT.combo[0].time * 0.5) / DT));
    expect(g.street.pose().act).toBe('jabL');
  });

  it('he finds a hidden one, hits it until it falls, and is paid; the wave’s count goes up', () => {
    const g = game();
    const alien = g.people.people.find((p) => p.al);
    expect(alien).toBeTruthy();
    standBy(g, alien);
    const money = g.session.state.money;
    let taps = 0;
    while (g.session.state.fight.down === 0 && taps < 30) {
      g.street.attack();
      g.tick(12);
      taps++;
    }
    const K = ALIENS[alien.al ? alien.al.kind : 'sneak'];
    expect(g.session.state.fight.down).toBe(1);
    expect(g.session.state.money).toBeGreaterThanOrEqual(money + 200);
    expect(g.street.scan()).toMatchObject({ wave: 1, down: 1, size: 10 });
    expect(g.said.some((t) => t.includes('besegrad'))).toBe(true);
    expect(g.sounds).toContain('punch');
    expect(g.sounds).toContain('down');
    expect(K).toBeTruthy();
    expect(taps).toBeLessThan(12);
  });

  it('a hit on a real person costs 100 kr, and they run', () => {
    const g = game();
    const person = g.people.people.find((p) => !p.al && !p.crossing);
    standBy(g, person);
    const money = g.session.state.money;
    g.street.attack();
    g.tick(20);
    expect(g.session.state.money).toBe(money - FIGHT_MONEY.sorry);
    expect(person.flee).toBeGreaterThan(0);
    expect(g.said.some((t) => t.includes('förlåt'))).toBe(true);
    expect(g.session.state.fight.down).toBe(0);
  });

  it('he stands beside a hidden one too long: it shows itself and strikes; his health drops, and comes back when it is calm', () => {
    const g = game();
    const alien = g.people.people.find((p) => p.al && p.al.kind === 'sneak');
    standBy(g, alien, 2.2);
    expect(g.street.health.hp).toBe(FIGHT.health);
    g.tick(Math.round((INVASION.stare + INVASION.reveal + ALIENS.sneak.windup + 1.2) / DT));
    expect(g.street.health.hp).toBeLessThan(FIGHT.health);
    expect(g.sounds).toContain('reveal');
    expect(g.sounds).toContain('hurt');
    expect(g.street.scan().up.length).toBeGreaterThan(0);
    // Far away from it (it gives up and hides again), his health comes back after a calm while.
    const low = g.street.health.hp;
    g.street.place(alien.x + 160, alien.z);
    g.tick(60 * 3);
    expect(g.street.health.hp).toBe(low);
    expect(g.street.scan().up.length).toBe(0);
    g.tick(Math.round((FIGHT.regenAfter + (FIGHT.health - low) / FIGHT.regen) / DT) + 10);
    expect(g.street.health.hp).toBe(FIGHT.health);
  });

  it('out of health he faints: the ambulance is paid, he wakes at his start on foot, whole, and they hide again', () => {
    const g = game();
    g.session.state = { ...g.session.state, money: 10000 };
    const alien = g.people.people.find((p) => p.al && p.al.kind === 'sneak');
    let guard = 0;
    while (g.restarts() === 0 && guard++ < 60 * 90) {
      // He keeps standing right in front of it.
      g.street.place(alien.x, alien.z + 1.3);
      g.tick(1);
    }
    expect(g.restarts()).toBe(1);
    expect(g.session.state.money).toBe(9000);
    expect(g.session.state.fight.fainted).toBe(1);
    expect(g.street.health.hp).toBe(FIGHT.health);
    expect(g.street.onFoot).toBe(true);
    expect(g.street.scan().up.length).toBe(0);
    expect(g.said.some((t) => t.startsWith('Du svimmade'))).toBe(true);
  });

  it('in a car he runs one down and is paid; a blow at the car costs it some of its worth, not his health', () => {
    const g = game();
    const alien = g.people.people.find((p) => p.al && p.al.kind === 'sneak');
    // Into his own car (he starts beside it), and the car put a little way from a hidden one. An alarm brings it out.
    g.street.action();
    expect(g.street.onFoot).toBe(false);
    const hp = g.street.health.hp;
    g.state.car = { ...g.state.car, x: alien.x, z: alien.z + 9, heading: 0, speed: 0 };
    g.street.invasion.noise(alien.x, alien.z, 3);
    // It comes at the standing car and strikes it: the car is knocked, he is not.
    g.tick(Math.round((INVASION.reveal + 9 / ALIENS.sneak.speed + ALIENS.sneak.windup + 1) / DT));
    expect(g.sounds).toContain('swipe');
    expect(g.street.health.hp).toBe(hp);
    // Then the car at it, at speed: a Smygare does not get up again.
    g.state.car = { ...g.state.car, x: alien.x, z: alien.z + 2.5, heading: 0, speed: 26 };
    const money = g.session.state.money;
    g.tick(1);
    expect(g.session.state.fight.down).toBe(1);
    expect(g.session.state.fight.byCar).toBe(1);
    expect(g.session.state.money).toBe(money + ALIENS.sneak.pay);
    expect(g.state.car.speed).toBeLessThan(26);
    expect(g.street.health.hp).toBe(hp);
  });

  it('the last one of a wave gives a calm with no new aliens, then the next wave is said', () => {
    const g = game();
    // Nine already beaten: the next is the wave's last.
    g.session.state = { ...g.session.state, invasion: { [town.id]: { wave: 1, down: 9 } } };
    const alien = g.people.people.find((p) => p.al);
    standBy(g, alien);
    let taps = 0;
    while (invasionOf(g.session.state, town.id).wave === 1 && taps++ < 30) {
      g.street.attack();
      g.tick(12);
    }
    expect(invasionOf(g.session.state, town.id)).toMatchObject({ wave: 2, down: 0, size: 14 });
    expect(g.said.some((t) => t.startsWith('Våg 1 är slagen'))).toBe(true);
    expect(g.street.scan().calm).toBe(true);
    expect(g.sounds).toContain('wave');
    g.tick(Math.round(INVASION.calm / DT) + 30);
    expect(g.street.scan().calm).toBe(false);
    expect(g.said.some((t) => t.startsWith('Våg 2'))).toBe(true);
  });
});
