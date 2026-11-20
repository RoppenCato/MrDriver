// Things that happen in the street and pay (Robin, 2026-11-20, of a list of "other ways" to earn: "Do the first
// three"): a wanted alien (a stronger one, marked on the map, with a big bounty), somebody in trouble (an alien has
// cornered a person: get there in time and beat it), and a parcel to carry on foot between two places. One at a
// time. The first two come by themselves, a while after the last; a parcel he takes at a place. Pure and seeded:
// this file says what is on, where, and when it is won or lost; the aliens are sim/invasion.js's, the money the
// rules', the words game/street.js's. All numbers are mine (Arthur, GD).

import { mulberry32 } from './rand.js';
import { ALIENS } from '../data/aliens.js';

export const HAPPEN = {
  first: 35, // seconds after a start before the first one
  gap: [50, 85], // seconds of quiet after one, before the next
  // The wanted alien: where it waits, how much stronger it is, when it wakes.
  wanted: { min: 140, max: 380, hp: 2.2, power: 1.3, appear: 80, wake: 16, big: 1.2, tone: 0x9b5de5, pay: 1500, payWave: 500, payMax: 5000 },
  // Somebody in trouble: how near, how long he has, when the alien turns on him.
  rescue: { min: 60, max: 180, time: 60, wake: 9, pay: 700, payWave: 100, payMax: 3000 },
  // A parcel: how far, the pay, the pace it is timed at (a brisk walk), the grace on top.
  parcel: { min: 140, max: 480, base: 250, perMetre: 0.8, pace: 2.6, grace: 25, late: 0.6, reach: 4.2, maxMetres: 800 },
};

/** What a wanted alien of a wave pays: 2 000 kr at the first wave, 500 more a wave, 5 000 at most. */
export function wantedPay(wave) {
  return Math.min(HAPPEN.wanted.payMax, HAPPEN.wanted.pay + HAPPEN.wanted.payWave * Math.max(1, wave));
}
/** What a person saved pays. */
export function rescuePay(wave) {
  return Math.min(HAPPEN.rescue.payMax, HAPPEN.rescue.pay + HAPPEN.rescue.payWave * Math.max(1, wave));
}
/** What a parcel carried `metres` pays: in time, or late. */
export function parcelPay(metres, late = false) {
  const m = Math.max(0, Math.min(HAPPEN.parcel.maxMetres, metres));
  const full = Math.round((HAPPEN.parcel.base + m * HAPPEN.parcel.perMetre) / 10) * 10;
  return late ? Math.round((full * HAPPEN.parcel.late) / 10) * 10 : full;
}
/** The seconds a parcel over `metres` may take. */
export const parcelTime = (metres) => Math.round(metres / HAPPEN.parcel.pace + HAPPEN.parcel.grace);

/**
 * `people` the town's people, `invasion` its aliens. `spots()` gives places where a walker can stand (the hidden
 * cash's spots serve), `wave()` the wave's number.
 */
export function createHappenings({ people, invasion, spots = () => [], wave = () => 1, seed = 17 } = {}) {
  const rng = mulberry32(seed);
  let quiet = HAPPEN.first;
  let on = null; // the one that is on: { kind: 'wanted' | 'rescue' | 'parcel', x, z, ... }
  let turn = 0; // wanted and rescue in turn

  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const rest = () => HAPPEN.gap[0] + rng() * (HAPPEN.gap[1] - HAPPEN.gap[0]);

  /** Somebody out of the crowd to play a part: not an alien, not crossing, the one furthest from the player. */
  function extra(player, not = null) {
    let best = null;
    for (const p of people.people) {
      if (!p.gen || p.al || p.free || p.crossing || p === not) continue;
      const d = dist(p, player);
      if (!best || d > best.d) best = { p, d };
    }
    return best ? best.p : null;
  }

  function end(events, event) {
    if (event) events.push(event);
    on = null;
    quiet = rest();
  }

  function startWanted(player, events) {
    const list = spots();
    if (!list.length) return false;
    const W = HAPPEN.wanted;
    const start = Math.floor(rng() * list.length);
    for (let k = 0; k < list.length; k++) {
      const s = list[(start + k) % list.length];
      const d = dist(s, player);
      if (d < W.min || d > W.max) continue;
      // Big ones from the second wave; before that the usual kind, only stronger.
      const kind = wave() >= 2 && rng() < 0.5 ? 'brute' : 'sneak';
      on = { kind: 'wanted', x: s.x, z: s.z, alien: kind, reward: wantedPay(wave()), p: null, gen: 0 };
      events.push({ t: 'wantedCalled', x: s.x, z: s.z, alien: kind, reward: on.reward });
      return true;
    }
    return false;
  }

  function startRescue(player, events) {
    const R = HAPPEN.rescue;
    const victims = people.people.filter((p) => p.gen && !p.al && !p.free && !p.crossing && dist(p, player) >= R.min && dist(p, player) <= R.max);
    if (!victims.length) return false;
    const v = victims[Math.floor(rng() * victims.length)];
    const a = extra(player, v);
    if (!a) return false;
    // The alien stands in front of them, a step and a half away.
    a.free = true;
    a.x = v.x + (v.dx || 0) * 1.6;
    a.z = v.z + (v.dz || 0) * 1.6;
    a.heading = Math.atan2(v.x - a.x, -(v.z - a.z));
    invasion.menace(a, wave() >= 3 && rng() < 0.3 ? 'runner' : 'sneak', { victim: v, wake: R.wake });
    on = { kind: 'rescue', x: v.x, z: v.z, victim: v, vgen: v.gen, p: a, gen: a.gen, left: R.time, reward: rescuePay(wave()) };
    events.push({ t: 'rescueCalled', x: v.x, z: v.z, reward: on.reward });
    return true;
  }

  return {
    /** What is on now, for the screen: { kind, x, z, reward, left (seconds, or null), label } or null. */
    get on() {
      return on;
    },
    /** One step. `player`: { x, z, onFoot }. Returns what happened. */
    step(dt, player) {
      const events = [];
      if (!on) {
        quiet -= dt;
        if (quiet <= 0) {
          // In turn; when one cannot be set up here, the other; else a little later.
          const order = turn++ % 2 === 0 ? [startWanted, startRescue] : [startRescue, startWanted];
          if (!order[0](player, events) && !order[1](player, events)) quiet = 15;
        }
        return events;
      }
      if (on.kind === 'wanted') {
        const W = HAPPEN.wanted;
        // It is somebody of the crowd only while he is near: far off it is a mark on the map.
        if (on.p && (on.p.gen !== on.gen || !on.p.al)) on.p = null;
        if (!on.p && dist(on, player) < W.appear) {
          const a = extra(player);
          if (a) {
            a.free = true;
            a.x = on.x;
            a.z = on.z;
            a.heading = Math.atan2(player.x - a.x, -(player.z - a.z));
            invasion.menace(a, on.alien, { wake: W.wake, hp: ALIENS[on.alien].hp * W.hp, power: W.power, wanted: true });
            on.p = a;
            on.gen = a.gen;
            events.push({ t: 'wantedNear', p: a });
          }
        }
      } else if (on.kind === 'rescue') {
        const v = on.victim;
        // The one in trouble stands frozen, hands up, looking at it.
        if (v.gen === on.vgen && on.p.gen === on.gen && on.p.al) {
          v.stand = 0.5;
          v.cower = true;
          v.headTo = Math.atan2(on.p.x - v.x, -(on.p.z - v.z));
          on.x = v.x;
          on.z = v.z;
          on.left -= dt;
          if (on.left <= 0) {
            // Too late: they run, and it is somebody in the crowd again.
            v.cower = false;
            people.scare(v, on.p.x, on.p.z, 6);
            invasion.dismiss(on.p);
            end(events, { t: 'rescueFailed', why: 'late' });
          }
        } else {
          // One of the two is gone (far behind him): nothing to save any more.
          if (v.gen === on.vgen) v.cower = false;
          end(events, { t: 'rescueFailed', why: 'gone' });
        }
      } else if (on.kind === 'parcel') {
        on.left -= dt;
        on.walked = dist(on.from, player);
        if (!player.onFoot) end(events, { t: 'parcelLost', why: 'car' });
        else if (dist(on, player) < HAPPEN.parcel.reach) {
          const late = on.left < 0;
          end(events, { t: 'parcelDone', metres: on.metres, late, reward: parcelPay(on.metres, late), name: on.name });
        }
      }
      return events;
    },
    /**
     * An alien fell (`p`): the wanted one, or the one that had cornered somebody. Returns what that was worth:
     * { t: 'bountyDone' | 'rescued', reward } or null.
     */
    down(p) {
      if (!on || on.p !== p) return null;
      const out = { t: on.kind === 'wanted' ? 'bountyDone' : 'rescued', reward: on.reward };
      if (on.kind === 'rescue' && on.victim.gen === on.vgen) {
        on.victim.cower = false;
        on.victim.hop = 0.3;
        on.victim.stand = 1.2;
      }
      end([], null);
      return out;
    },
    /** An alien gave up the chase (`p`): the wanted one waits at its spot again; the one cornering somebody is lost. */
    gotAway(p) {
      if (!on || on.p !== p) return null;
      if (on.kind === 'wanted') {
        invasion.dismiss(p);
        people.respawn(p, { x: on.x, z: on.z });
        on.p = null;
        return { t: 'wantedBack' };
      }
      if (on.victim.gen === on.vgen) on.victim.cower = false;
      invasion.dismiss(p);
      const events = [];
      end(events, { t: 'rescueFailed', why: 'left' });
      return events[0];
    },
    /**
     * A parcel taken at a place: from { x, z } to { x, z, name }. False when something else is on.
     */
    parcel(from, to) {
      if (on) return false;
      const metres = Math.round(dist(from, to));
      on = { kind: 'parcel', x: to.x, z: to.z, name: to.name, from: { x: from.x, z: from.z }, metres, left: parcelTime(metres), reward: parcelPay(metres) };
      return true;
    },
    /** A new start (he fainted, another town): whatever was on is off, without a word. */
    clear() {
      if (on && on.kind === 'rescue' && on.victim) on.victim.cower = false;
      if (on && on.p && on.p.al) invasion.dismiss(on.p);
      on = null;
      quiet = HAPPEN.first;
    },
    /** For the tests and the pane: the next one comes now (`kind`: 'wanted' or 'rescue', else whichever is next). */
    now(kind = null) {
      quiet = 0;
      if (kind) turn = kind === 'wanted' ? 0 : 1;
    },
  };
}
