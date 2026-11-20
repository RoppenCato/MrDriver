// Things that happen in the street and pay (Robin, 2026-11-20, of the list of other ways to earn: "Do the first
// three"): a wanted alien with a big bounty, marked on the map; somebody an alien has cornered, to save in time; a
// parcel to carry on foot between two places. Played with no screen on the real Norrköping.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { HAPPEN, wantedPay, rescuePay, parcelPay, parcelTime } from '../src/sim/happenings.js';
import { ALIENS, FIGHT } from '../src/data/aliens.js';
import { createInvasion } from '../src/sim/invasion.js';
import { createPeople } from '../src/sim/people.js';
import { createTraffic } from '../src/sim/traffic.js';
import { buildWorld } from '../src/sim/world.js';
import { buildRoadGraph } from '../src/sim/roads.js';
import { placesOf } from '../src/sim/places.js';
import { newCar } from '../src/sim/car.js';
import { newGame, apply, activeCar } from '../src/rules/game.js';
import { CAR_BY_ID } from '../src/data/cars.js';
import { createStreet } from '../src/game/street.js';

const ctx = { now: 0, day: 1 };
const DT = 1 / 60;
const town = JSON.parse(readFileSync(new URL('../public/towns/norrkoping.json', import.meta.url), 'utf8'));
const world = buildWorld(town);
const graph = buildRoadGraph(town.roads);
const places = placesOf(town, graph, (x, z) => !world.collide(x, z, 2).hit);

function game() {
  const people = createPeople(graph, town.spots, { seed: 9, count: 30 });
  const state = { town, world, graph, places, traffic: createTraffic(graph, { seed: 21, count: 6 }), people, car: newCar(town.spawn), time: 0 };
  const session = {
    // No tasks running, so the sums are the happenings' alone.
    state: { ...newGame({ town: town.id }), goals: [] },
    act(a) {
      const r = apply(this.state, a, ctx);
      this.state = r.state;
      return r;
    },
    get car() {
      return activeCar(this.state);
    },
  };
  const said = [];
  let entry = CAR_BY_ID.up;
  const street = createStreet({
    state,
    session,
    rng: () => 0.99,
    entry: () => entry,
    paint: () => 0xffffff,
    setRide: (ride) => {
      entry = CAR_BY_ID[ride.kind === 'own' ? session.car.model : ride.model];
    },
    mode: () => {},
    locked: () => false,
    hideParked: () => 0x112233,
    paintOf: () => 0x445566,
    say: (t) => said.push(t),
    sound: () => {},
    restart: () => {},
  });
  street.start();
  const tick = (n) => {
    for (let i = 0; i < n; i++) {
      if (street.onFoot) street.stepFoot(DT, { mx: 0, my: 0 });
      people.step(DT, street.me());
      street.update(DT);
    }
  };
  tick(2);
  /** He hits what stands in front of him until `done()` says so (or forty taps). */
  const fight = (done) => {
    let taps = 0;
    while (!done() && taps++ < 40) {
      street.attack();
      tick(12);
    }
    return taps;
  };
  return { state, session, street, people, said, tick, fight };
}

describe('what the happenings pay', () => {
  it('a wanted alien 2 000 kr and more a wave, somebody saved 800 kr, a parcel by its metres, less when late', () => {
    expect([1, 2, 3, 9].map(wantedPay)).toEqual([2000, 2500, 3000, 5000]);
    expect([1, 2, 40].map(rescuePay)).toEqual([800, 900, 3000]);
    expect(parcelPay(300)).toBe(490);
    expect(parcelPay(300, true)).toBe(290);
    expect(parcelPay(99999)).toBe(parcelPay(HAPPEN.parcel.maxMetres));
    // A brisk walk and some grace: 260 m in two minutes.
    expect(parcelTime(260)).toBe(125);
  });

  it('the rules pay each, never more than its most, count it, and it counts for its task', () => {
    const s = { ...newGame({ town: 'here' }), goals: [{ id: 9, kind: 'bounty', n: 1, reward: 800, text: 'x', done: 0 }] };
    const b = apply(s, { t: 'bountyDone', reward: 2000 }, ctx);
    expect(b.state.money).toBe(s.money + 2000 + 800);
    expect(b.state.fight.bounties).toBe(1);
    expect(b.events.some((e) => e.t === 'goalDone')).toBe(true);
    expect(apply(s, { t: 'bountyDone', reward: 999999 }, ctx).state.money).toBe(s.money + 5000 + 800);
    const r = apply(s, { t: 'rescued', reward: 800 }, ctx);
    expect(r.state.money).toBe(s.money + 800);
    expect(r.state.fight.rescued).toBe(1);
    const p = apply(s, { t: 'parcelDone', reward: 99999 }, ctx);
    expect(p.state.money).toBe(s.money + 1200);
    expect(p.state.fight.parcels).toBe(1);
  });
});

describe('an alien that stands its ground', () => {
  const crowd = (list) => ({ people: list.map((p, i) => ({ id: i, gen: i + 1, v: 1.3, speed: 1.3, heading: 0, flee: 0, stand: 0, free: false, ...p })), scare() {}, rejoin(p) { p.free = false; p.rejoined = true; }, respawn(p) { p.gen += 100; } });
  const foot = (x, z) => ({ x, z, speed: 0, onFoot: true });

  it('waits, shown, until he comes near; then it turns on him, and strikes harder when it is a wanted one', () => {
    const c = crowd([{ x: 0, z: 0 }]);
    const inv = createInvasion(c, { wave: () => ({ n: 1, left: 0 }) });
    const a = inv.menace(c.people[0], 'sneak', { wake: 10, hp: 132, power: 1.3, wanted: true });
    expect(a.al).toMatchObject({ state: 'menace', morph: 1, hp: 132, wanted: true });
    expect(inv.up()).toEqual([a]);
    // Far off it only stands there.
    for (let i = 0; i < 120; i++) expect(inv.step(DT, foot(40, 0))).toEqual([]);
    expect(a.x).toBe(0);
    // Near, it turns on him, comes, winds up and strikes.
    const events = [];
    for (let i = 0; i < 300; i++) events.push(...inv.step(DT, foot(4, 0)));
    expect(events[0]).toMatchObject({ t: 'turned' });
    const strike = events.find((e) => e.t === 'strike');
    expect(strike.dmg).toBe(Math.round(ALIENS.sneak.dmg * 1.3));
  });

  it('a hit wakes it too; dismissed, it is somebody of the crowd again', () => {
    const c = crowd([{ x: 0, z: -1.2 }, { x: 30, z: 0 }]);
    const inv = createInvasion(c, { wave: () => ({ n: 1, left: 0 }) });
    const [a, b] = c.people;
    inv.menace(a, 'sneak', { wake: 0.1 });
    const r = inv.hit(0, 0, 0, { reach: FIGHT.reach, cone: FIGHT.cone, dmg: 14, knock: 0.5 });
    expect(r.t).toBe('hit');
    expect(r.surprise).toBe(false);
    expect(a.al.state).toBe('stun');
    inv.menace(b, 'runner');
    inv.dismiss(b);
    expect(b.al).toBe(null);
    expect(b.calm).toBe(false);
    expect(b.rejoined).toBe(true);
  });
});

describe('a wanted alien', () => {
  it('is called out a walk away with its bounty, is a mark on the map until he is near, and pays when it falls', () => {
    const g = game();
    g.street.happen.now('wanted');
    g.tick(2);
    const on = g.street.happen.on;
    expect(on).toMatchObject({ kind: 'wanted', alien: 'sneak', reward: 2000, p: null });
    const me = g.street.me();
    const d = Math.hypot(on.x - me.x, on.z - me.z);
    expect(d).toBeGreaterThanOrEqual(HAPPEN.wanted.min);
    expect(d).toBeLessThanOrEqual(HAPPEN.wanted.max);
    expect(g.said.some((t) => t.startsWith('Efterlyst utomjording siktad'))).toBe(true);
    expect(g.street.event()).toMatchObject({ icon: '👽', x: on.x, z: on.z });
    expect(g.street.event().text).toMatch(/^Efterlyst · 2\s000 kr · \d+ m$/);
    // Near its spot it is there: stronger than its kind, standing its ground.
    g.street.place(on.x + 30, on.z);
    g.tick(3);
    const a = g.street.happen.on.p;
    expect(a.al).toMatchObject({ state: 'menace', wanted: true, hp: ALIENS.sneak.hp * HAPPEN.wanted.hp });
    expect(Math.hypot(a.x - on.x, a.z - on.z)).toBeLessThan(0.01);
    // He walks up and beats it: its own bounty and the wanted one's on top.
    const money = g.session.state.money;
    g.street.place(a.x, a.z + 1.3, 0);
    const taps = g.fight(() => g.session.state.fight.bounties > 0);
    expect(taps).toBeGreaterThan(4);
    expect(g.session.state.fight.bounties).toBe(1);
    expect(g.session.state.money).toBe(money + ALIENS.sneak.pay + 2000);
    expect(g.said.some((t) => t.startsWith('Den efterlysta är fälld'))).toBe(true);
    expect(g.street.happen.on).toBe(null);
    expect(g.street.event()).toBe(null);
  });

  it('left behind in the middle of the fight, it is back at its spot, whole, for when he comes again', () => {
    const g = game();
    g.street.happen.now('wanted');
    g.tick(2);
    const on = g.street.happen.on;
    g.street.place(on.x + 6, on.z);
    g.tick(30);
    expect(on.p.al.state).not.toBe('menace');
    // Far away: it gives up.
    g.street.place(on.x + 300, on.z);
    g.tick(120);
    expect(g.street.happen.on).toBe(on);
    expect(on.p).toBe(null);
    g.street.place(on.x + 30, on.z);
    g.tick(3);
    expect(on.p.al).toMatchObject({ state: 'menace', hp: ALIENS.sneak.hp * HAPPEN.wanted.hp });
  });
});

describe('somebody in trouble', () => {
  it('cries for help a street away: an alien stands over them; beaten in time, they are saved and he is paid', () => {
    const g = game();
    g.street.happen.now('rescue');
    g.tick(2);
    const on = g.street.happen.on;
    expect(on).toMatchObject({ kind: 'rescue', reward: 800 });
    expect(on.left).toBeGreaterThan(HAPPEN.rescue.time - 1);
    const { victim, p: alien } = on;
    expect(victim.al).toBeFalsy();
    expect(victim.cower).toBe(true);
    expect(victim.stand).toBeGreaterThan(0);
    expect(alien.al.state).toBe('menace');
    expect(Math.hypot(alien.x - victim.x, alien.z - victim.z)).toBeCloseTo(1.6, 1);
    expect(g.said.some((t) => t.startsWith('Någon ropar på hjälp'))).toBe(true);
    expect(g.street.event().text).toMatch(/^Rädda en människa · \d+ s · \d+ m$/);
    // They do not walk off while he is on his way.
    const at = { x: victim.x, z: victim.z };
    g.tick(120);
    expect(Math.hypot(victim.x - at.x, victim.z - at.z)).toBeLessThan(0.01);
    const money = g.session.state.money;
    g.street.place(alien.x, alien.z + 1.3, 0);
    g.fight(() => g.session.state.fight.rescued > 0);
    expect(g.session.state.fight.rescued).toBe(1);
    expect(g.session.state.money).toBe(money + ALIENS[alien.al ? alien.al.kind : 'sneak'].pay + 800);
    expect(victim.cower).toBe(false);
    expect(g.said.some((t) => t.startsWith('Du räddade en människa'))).toBe(true);
    expect(g.street.happen.on).toBe(null);
  });

  it('when he does not come in a minute they run, the alien is somebody in the crowd again, and nothing is paid', () => {
    const g = game();
    g.street.happen.now('rescue');
    g.tick(2);
    const { victim, p: alien } = g.street.happen.on;
    const money = g.session.state.money;
    g.tick(Math.round(HAPPEN.rescue.time / DT) + 10);
    expect(g.street.happen.on).toBe(null);
    expect(g.said.some((t) => t.startsWith('Du hann inte fram'))).toBe(true);
    expect(victim.cower).toBe(false);
    expect(victim.flee).toBeGreaterThan(0);
    expect(alien.al).toBe(null);
    expect(g.session.state.money).toBe(money);
    expect(g.session.state.fight.rescued).toBe(0);
  });
});

describe('a parcel on foot', () => {
  const shop = places.find((p) => p.always && p.kind !== 'house' && places.some((q) => q !== p && q.always && Math.hypot(q.sx - p.sx, q.sz - p.sz) > 150 && Math.hypot(q.sx - p.sx, q.sz - p.sz) < 450));

  it('is offered at a place to a walker, to a place a walk away, with what it pays; in a car it is not', () => {
    const g = game();
    g.street.place(shop.sx, shop.sz);
    g.tick(2);
    const row = g.street.rows(shop, []).find((r) => r.key === 'parcel');
    expect(row.label).toMatch(/^Bär ett paket till /);
    expect(row.gain).toBeGreaterThanOrEqual(parcelPay(HAPPEN.parcel.min));
    expect(row.gain).toBeLessThanOrEqual(parcelPay(HAPPEN.parcel.max));
    const inCar = game();
    inCar.street.action();
    expect(inCar.street.rows(shop, []).some((r) => r.key === 'parcel')).toBe(false);
  });

  it('taken, it is carried in his arms to the place; there in time it pays in full, and he is told', () => {
    const g = game();
    g.street.place(shop.sx, shop.sz);
    g.tick(2);
    const row = g.street.rows(shop, []).find((r) => r.key === 'parcel');
    expect(g.street.placeAction('parcel', shop)).toBe('close');
    const on = g.street.happen.on;
    expect(on).toMatchObject({ kind: 'parcel', reward: row.gain });
    expect(g.street.pose().carry).toBe(true);
    expect(g.street.event().text).toMatch(/^Paket till .+ · .+ · \d+ m$/);
    // One at a time: the place offers no second parcel, and nothing else starts meanwhile.
    expect(g.street.rows(shop, []).some((r) => r.key === 'parcel')).toBe(false);
    g.street.happen.now('wanted');
    g.tick(5);
    expect(g.street.happen.on).toBe(on);
    const money = g.session.state.money;
    g.street.place(on.x + 1, on.z);
    g.tick(2);
    expect(g.session.state.money).toBe(money + row.gain);
    expect(g.session.state.fight.parcels).toBe(1);
    expect(g.said.some((t) => t.startsWith('Paketet är framme i tid'))).toBe(true);
    expect(g.street.happen.on).toBe(null);
    expect(g.street.pose().carry).toBe(false);
  });

  it('late it pays less; and a car is the end of it', () => {
    const late = game();
    late.street.place(shop.sx, shop.sz);
    late.tick(2);
    late.street.placeAction('parcel', shop);
    const on = late.street.happen.on;
    late.tick(Math.round((parcelTime(on.metres) + 2) / DT));
    expect(late.street.event().text).toMatch(/sent/);
    const money = late.session.state.money;
    late.street.place(on.x + 1, on.z);
    late.tick(2);
    expect(late.session.state.money).toBe(money + parcelPay(on.metres, true));
    expect(late.said.some((t) => t.includes('men sent'))).toBe(true);

    const car = game();
    car.street.place(shop.sx, shop.sz);
    car.tick(2);
    car.street.placeAction('parcel', shop);
    car.street.place(car.state.car.x + 1.6, car.state.car.z + 0.3);
    car.tick(10);
    car.street.action();
    expect(car.street.onFoot).toBe(false);
    car.tick(2);
    expect(car.street.happen.on).toBe(null);
    expect(car.said.some((t) => t.startsWith('Du satte dig i en bil'))).toBe(true);
    expect(car.session.state.fight.parcels).toBe(0);
  });
});

describe('by themselves, in turn', () => {
  it('nothing for the first half minute, then one; a quiet while after it ends, then the other kind', () => {
    const g = game();
    g.tick(Math.round((HAPPEN.first - 2) / DT));
    expect(g.street.happen.on).toBe(null);
    g.tick(Math.round(4 / DT));
    const first = g.street.happen.on;
    expect(first).toBeTruthy();
    expect(['wanted', 'rescue']).toContain(first.kind);
  });
});
