// The secret invasion ("På gatan"; Robin, 2026-11-20: "add some sort of monsters in the world ... Maybe its a secret
// alien invasion where some pedestrians are hidden aliens"). Some of the people of sim/people.js are aliens. Hidden,
// one walks the pavement like anybody; the tell is that it stops and watches a player on foot who comes near. Watched
// from close for long enough, or hit, or reached by a car alarm, it shows itself: it leaves the pavement and comes
// at the player, winds up (the warning) and strikes. Hit until its health is gone it falls apart; left far behind
// it hides again as somebody on the nearest street. A hit on a real person only makes them run.
// Pure and seeded: this file moves the aliens and says what happened (events); the player's health, the money and
// the screen are the controller's (game/street.js) and the rules'. All numbers are in data/aliens.js.

import { mulberry32 } from './rand.js';
import { sees } from './police.js';
import { ALIENS, ALIEN_KINDS, INVASION, waveMix } from '../data/aliens.js';

const wrap = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};
const turnTo = (from, to, most) => {
  const d = wrap(to - from);
  return from + (Math.abs(d) <= most ? d : Math.sign(d) * most);
};

/**
 * `people` is the town's people (createPeople). `wave()` gives the wave now: { n (its number), left (aliens of it
 * not yet beaten) }; no alien is made beyond `left`.
 */
export function createInvasion(people, { seed = 5, wave = () => ({ n: 1, left: 10 }) } = {}) {
  const rng = mulberry32(seed);
  let refill = 0;
  let first = true;
  let crowd = null; // the first of the people when the aliens were last topped up: another one means a new crowd

  const isUp = (p) => !!p.al && p.al.state !== 'hidden' && p.al.state !== 'dead';
  const alive = () => people.people.reduce((n, p) => n + (p.al && p.al.state !== 'dead' ? 1 : 0), 0);

  function pickKind(n) {
    const mix = waveMix(n);
    let r = rng() * ALIEN_KINDS.reduce((t, k) => t + (mix[k] || 0), 0);
    for (const k of ALIEN_KINDS) {
      r -= mix[k] || 0;
      if (r < 0) return k;
    }
    return ALIEN_KINDS[0];
  }

  const newAlien = (kind) => ({ kind, hp: ALIENS[kind].hp, state: 'hidden', t: 0, morph: 0, stare: 0, watching: false, cool: 0, aim: 0, best: 0, bestT: 0, kx: 0, kz: 0, flash: 0, carT: 0, surprised: false });

  function reveal(p, why, events) {
    const a = p.al;
    if (!a || a.state !== 'hidden') return;
    a.state = 'reveal';
    a.t = 0;
    a.watching = false;
    p.free = true;
    p.stand = 0;
    p.flee = 0;
    p.crossing = false;
    p.headTo = null;
    p.speed = 0;
    events.push({ t: 'reveal', p, kind: a.kind, why });
  }

  function hide(p) {
    const a = p.al;
    a.state = 'hidden';
    a.morph = 0;
    a.stare = 0;
    a.hp = Math.max(a.hp, ALIENS[a.kind].hp * 0.5);
    a.surprised = false;
    people.rejoin(p);
  }

  function move(p, x, z, r, world) {
    if (world) {
      const c = world.collide(x, z, r);
      p.x = c.x;
      p.z = c.z;
    } else {
      p.x = x;
      p.z = z;
    }
  }

  /** One step. `player`: { x, z, speed, onFoot }. Returns what happened: reveal, windup, strike, gotAway. */
  function step(dt, player, world = null) {
    const events = [];
    // The wave's aliens, topped up from the people who are not near (nobody turns alien in front of him).
    refill -= dt;
    // A new crowd (the town's people made again: another number of them): its aliens at once, as at a start.
    if (people.people.length && people.people[0] !== crowd) {
      crowd = people.people[0];
      first = true;
      refill = 0;
    }
    if (refill <= 0) {
      refill = 1;
      const w = wave();
      const want = Math.min(w.left, Math.round(INVASION.share * people.people.length));
      let have = alive();
      const far = first ? 14 : 38;
      const pool = people.people.filter((p) => !p.al && p.gen && Math.hypot(p.x - player.x, p.z - player.z) > far);
      while (have < want && pool.length) {
        const p = pool.splice(Math.floor(rng() * pool.length), 1)[0];
        p.al = newAlien(pickKind(w.n));
        p.calm = true; // it does not jump at a horn as people do
        p.roleGen = p.gen;
        have++;
        if (!first) break; // one a second after the start
      }
      if (people.people.length) first = false;
    }
    for (const p of people.people) {
      // Somebody new in this one's place is a person again.
      if (p.al && p.roleGen !== p.gen) {
        p.al = null;
        p.calm = false;
      }
      const a = p.al;
      if (!a) continue;
      const K = ALIENS[a.kind];
      const dx = player.x - p.x;
      const dz = player.z - p.z;
      const d = Math.hypot(dx, dz);
      const bearing = Math.atan2(dx, -dz);
      a.flash = Math.max(0, a.flash - dt * 5);
      a.carT = Math.max(0, a.carT - dt);
      // A car is bigger than a man: an alien reaches it from further off.
      const reach = K.reach + (player.onFoot ? 0 : 1.1);
      const radius = 0.3 * K.look.width;
      if (a.state === 'hidden') {
        if (player.onFoot && d < INVASION.notice && sees(world, p.x, p.z, player.x, player.z)) {
          // The tell: it stops and watches him.
          p.stand = 0.25;
          p.headTo = bearing;
          a.watching = true;
          if (d < INVASION.ambush) {
            a.stare += dt;
            if (a.stare >= INVASION.stare) reveal(p, 'ambush', events);
          } else a.stare = Math.max(0, a.stare - dt * 0.5);
        } else {
          a.watching = false;
          p.headTo = null;
          a.stare = Math.max(0, a.stare - dt);
        }
      } else if (a.state === 'menace') {
        // It has shown itself and stands its ground: over somebody it has cornered (`victim`), or waiting (a wanted
        // one). It turns on the player when he comes within `wake` metres in sight, or when it is hit.
        a.morph = 1;
        a.t += dt;
        p.speed = 0;
        const v = a.victim && a.victim.gen === a.victimGen ? a.victim : null;
        p.heading = turnTo(p.heading, v ? Math.atan2(v.x - p.x, -(v.z - p.z)) : bearing, 6 * dt);
        if (d < a.wake && sees(world, p.x, p.z, player.x, player.z)) {
          a.state = 'chase';
          a.best = d;
          a.bestT = 0;
          events.push({ t: 'turned', p, kind: a.kind });
        }
      } else if (a.state === 'reveal') {
        a.t += dt;
        a.morph = Math.min(1, a.t / INVASION.reveal);
        p.heading = turnTo(p.heading, bearing, 8 * dt);
        p.speed = 0;
        slide(p, a, dt, radius, world);
        if (a.t >= INVASION.reveal) {
          a.state = 'chase';
          a.best = d;
          a.bestT = 0;
        }
      } else if (a.state === 'chase') {
        a.morph = 1;
        a.cool = Math.max(0, a.cool - dt);
        if (d < a.best - 0.5) {
          a.best = d;
          a.bestT = 0;
        } else a.bestT += dt;
        if (d > INVASION.farGiveUp || (a.bestT > INVASION.stuckGiveUp && !sees(world, p.x, p.z, player.x, player.z))) {
          hide(p);
          events.push({ t: 'gotAway', p, kind: a.kind });
          continue;
        }
        p.heading = turnTo(p.heading, bearing, 7 * dt);
        if (d > reach * 0.8) {
          // Straight at him; the walls turn it aside. Others of its kind are not walked through.
          let nx = p.x + Math.sin(p.heading) * K.speed * dt;
          let nz = p.z - Math.cos(p.heading) * K.speed * dt;
          for (const q of people.people) {
            if (q === p || !isUp(q)) continue;
            const ox = nx - q.x;
            const oz = nz - q.z;
            const od = Math.hypot(ox, oz);
            const min = radius + 0.3 * ALIENS[q.al.kind].look.width + 0.25;
            if (od < min && od > 1e-3) {
              nx += (ox / od) * (min - od) * 0.5;
              nz += (oz / od) * (min - od) * 0.5;
            }
          }
          move(p, nx, nz, radius, world);
          p.speed = K.speed;
        } else p.speed = 0;
        // In reach and rested: the wind-up. A car going by is not struck at.
        if (d < reach && a.cool <= 0 && (player.onFoot || Math.abs(player.speed) < 5)) {
          a.state = 'windup';
          a.t = 0;
          a.aim = bearing;
          events.push({ t: 'windup', p, kind: a.kind });
        }
      } else if (a.state === 'windup') {
        a.t += dt;
        p.speed = 0;
        // It follows him for the first part of the wind-up; then the blow is set, and a step aside saves him.
        if (a.t < K.windup * 0.6) a.aim = bearing;
        p.heading = turnTo(p.heading, a.aim, 9 * dt);
        if (a.t >= K.windup) {
          const hit = d < reach + 0.45 && Math.abs(wrap(bearing - a.aim)) < 0.9;
          events.push({ t: 'strike', p, kind: a.kind, hit, dmg: Math.round(K.dmg * (a.power || 1)), kx: Math.sin(a.aim), kz: -Math.cos(a.aim) });
          a.state = 'strike';
          a.t = 0;
        }
      } else if (a.state === 'strike') {
        a.t += dt;
        p.speed = 0;
        if (a.t >= 0.24) {
          a.state = 'chase';
          a.cool = K.rest;
          a.best = d;
          a.bestT = 0;
        }
      } else if (a.state === 'stun') {
        a.t -= dt;
        p.speed = 0;
        slide(p, a, dt, radius, world);
        if (a.t <= 0) {
          a.state = 'chase';
          a.best = d;
          a.bestT = 0;
        }
      } else if (a.state === 'dead') {
        a.t += dt;
        p.speed = 0;
        slide(p, a, dt, radius, world);
        if (a.t >= INVASION.downFor) {
          p.al = null;
          people.respawn(p, player);
        }
      }
    }
    return events;
  }

  /** A knock still to be slid: most of it at once, the rest dying away. */
  function slide(p, a, dt, radius, world) {
    if (Math.abs(a.kx) + Math.abs(a.kz) < 0.01) return;
    const share = Math.min(1, dt * 9);
    move(p, p.x + a.kx * share, p.z + a.kz * share, radius, world);
    a.kx *= 1 - share;
    a.kz *= 1 - share;
  }

  function hurt(p, dmg, kx, kz, events, byCar) {
    const a = p.al;
    const K = ALIENS[a.kind];
    let took = dmg;
    let surprise = false;
    if (a.state === 'hidden') {
      // Caught unawares: the blow counts double and the disguise falls.
      surprise = true;
      a.surprised = true; // he found it and struck first: it counts for that when it falls
      took = dmg * INVASION.surprise;
      reveal(p, 'hit', events);
    }
    a.hp -= took;
    a.flash = 1;
    a.kx = kx;
    a.kz = kz;
    if (a.hp <= 0) {
      a.state = 'dead';
      a.t = 0;
      a.morph = 1;
      p.free = true;
      p.speed = 0;
      return { t: 'down', p, kind: a.kind, byCar, surprise, surprised: a.surprised };
    }
    // A blow stops it for a moment (a Bjässe winding up is not stopped), and a fallen disguise goes on falling.
    if (a.state !== 'reveal' && !(a.state === 'windup' && K.stun < 0.2)) {
      a.state = 'stun';
      a.t = K.stun;
    }
    return { t: 'hit', p, kind: a.kind, hp: a.hp, surprise };
  }

  return {
    step,
    /**
     * The player's blow from (x, z) the way he faces: it lands on the nearest one in reach in front of him, an alien
     * that has shown itself before anybody else. Returns { t: 'miss' | 'person' | 'hit' | 'down', p, kind, events }.
     */
    hit(x, z, heading, { reach, cone, dmg, knock }) {
      const events = [];
      let best = null;
      // In a fight (an alien that has shown itself within a few steps) a blow that misses it is a miss: it never
      // lands on a bystander. Nor on somebody an alien has cornered, ever.
      const fighting = people.people.some((p) => isUp(p) && Math.hypot(p.x - x, p.z - z) < 4.5);
      for (const p of people.people) {
        if (!p.gen || (p.al && p.al.state === 'dead')) continue;
        if (!p.al && (fighting || p.cower)) continue;
        const dx = p.x - x;
        const dz = p.z - z;
        const d = Math.hypot(dx, dz);
        const size = p.al && p.al.morph > 0.5 ? 0.3 * ALIENS[p.al.kind].look.width : 0.25;
        if (d - size > reach) continue;
        if (d > 0.6 && Math.abs(wrap(Math.atan2(dx, -dz) - heading)) > cone) continue;
        const score = d - (isUp(p) ? 3 : 0);
        if (!best || score < best.score) best = { p, score };
      }
      if (!best) return { t: 'miss', events };
      const p = best.p;
      if (!p.al) {
        people.scare(p, x, z, 6);
        return { t: 'person', p, events };
      }
      const r = hurt(p, dmg, Math.sin(heading) * knock, -Math.cos(heading) * knock, events, false);
      return { ...r, events };
    },
    /** Whom he turns to when he hits: an alien that has shown itself within `near`, else whoever stands just in front. */
    aim(x, z, heading, near) {
      let best = null;
      for (const p of people.people) {
        if (!p.gen || (p.al && p.al.state === 'dead')) continue;
        const dx = p.x - x;
        const dz = p.z - z;
        const d = Math.hypot(dx, dz);
        const up = isUp(p);
        // Somebody beside him counts too (he turns to them), only not one right behind his back.
        if (up ? d > near : d > 2.2 || Math.abs(wrap(Math.atan2(dx, -dz) - heading)) > 2.2) continue;
        const score = d - (up ? 10 : 0);
        if (!best || score < best.score) best = { x: p.x, z: p.z, d, score, alien: up };
      }
      return best;
    },
    /**
     * The player's car among the aliens that have shown themselves: one it runs into at speed is hurt and thrown
     * (events 'rammed' and 'down'). `half` is half the car's length; `power` how many times harder it hits (a bull bar).
     */
    car(car, half, power = 1) {
      const events = [];
      const v = Math.abs(car.speed);
      if (v < 3) return events;
      const fx = Math.sin(car.heading);
      const fz = -Math.cos(car.heading);
      const dir = car.speed >= 0 ? 1 : -1;
      for (const p of people.people) {
        if (!isUp(p) || p.al.carT > 0) continue;
        const rx = p.x - car.x;
        const rz = p.z - car.z;
        const along = Math.max(-half, Math.min(half, rx * fx + rz * fz));
        if (Math.hypot(rx - fx * along, rz - fz * along) > 0.95 + 0.3 * ALIENS[p.al.kind].look.width) continue;
        p.al.carT = 0.7;
        const throwBy = 1.5 + v * 0.3;
        const r = hurt(p, (v - 2) * INVASION.carDamage * power, fx * dir * throwBy, fz * dir * throwBy, events, true);
        events.push({ ...r, t: r.t === 'down' ? 'down' : 'rammed', speed: v });
      }
      return events;
    },
    /** A loud noise at (x, z) (a car alarm): the hidden ones within r show themselves and come. */
    noise(x, z, r = INVASION.alarm) {
      const events = [];
      for (const p of people.people) if (p.al && p.al.state === 'hidden' && Math.hypot(p.x - x, p.z - z) < r) reveal(p, 'noise', events);
      return events;
    },
    /** For the finder: the metres to the nearest hidden alien (Infinity when none), and whether one is watching him. */
    scan(x, z) {
      let d = Infinity;
      let watching = false;
      for (const p of people.people) {
        if (!p.al || p.al.state !== 'hidden') continue;
        d = Math.min(d, Math.hypot(p.x - x, p.z - z));
        if (p.al.watching) watching = true;
      }
      return { d, watching };
    },
    /**
     * This person is an alien that has shown itself and stands its ground where it is (sim/happenings.js): `victim`
     * somebody it has cornered, `wake` the metres from which it turns on the player, `hp` and `power` its strength
     * when it is more than its kind's, `wanted` a mark for the screen.
     */
    menace(p, kind = 'sneak', { victim = null, wake = 12, hp = null, power = 1, wanted = false } = {}) {
      p.al = newAlien(kind);
      p.calm = true;
      p.roleGen = p.gen;
      p.free = true;
      p.stand = 0;
      p.flee = 0;
      p.crossing = false;
      p.headTo = null;
      p.speed = 0;
      Object.assign(p.al, { state: 'menace', morph: 1, victim, victimGen: victim ? victim.gen : 0, wake, power, wanted });
      if (hp) p.al.hp = hp;
      return p;
    },
    /** This one is nobody special any more: a person of the crowd again, on the nearest pavement. */
    dismiss(p) {
      p.al = null;
      p.calm = false;
      if (p.free) people.rejoin(p);
    },
    /** This person is an alien (hidden) from now on: for the tests and the pane. */
    plant(p, kind = 'sneak') {
      p.al = newAlien(kind);
      p.calm = true;
      p.roleGen = p.gen;
      return p;
    },
    /** The aliens that have shown themselves and still stand. */
    up: () => people.people.filter(isUp),
    alive,
    /** A new start (he fainted, a new wave): those that had shown themselves hide again. */
    calm() {
      for (const p of people.people) if (isUp(p)) hide(p);
    },
  };
}
