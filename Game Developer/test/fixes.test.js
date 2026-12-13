// Three things Robin ran into (2026-11-20): "When i entered a race, the race was actually going the other
// direction", "it says i have 2 cars but i cant seem to switch to any other than my volkswagen up", and "when
// driving with steering by tilting phone, it needs to account for the way you're holding the phone".
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildRoadGraph } from '../src/sim/roads.js';
import { raceCourses, raceStart } from '../src/sim/jobs.js';
import { newGame as newGameWithBike, apply, activeCar, garageSlots } from '../src/rules/game.js';

// The rules of the cars are tried from a game without the bicycle a new player also has (test/rides.test.js).
const newGame = (o = {}) => newGameWithBike({ ...o, bike: false });
import { tiltLean } from '../src/ui/controls.js';

describe('a race starts facing along its course', () => {
  for (const id of ['norrkoping', 'knivsta']) {
    it(`${id}: every race's start is on its first checkpoint and points at the road ahead`, () => {
      const town = JSON.parse(readFileSync(new URL(`../public/towns/${id}.json`, import.meta.url), 'utf8'));
      const races = raceCourses(town, buildRoadGraph(town.roads));
      expect(races.length).toBeGreaterThan(0);
      for (const race of races) {
        const s = raceStart(race);
        expect(s.x).toBe(race.checkpoints[0].x);
        expect(s.z).toBe(race.checkpoints[0].z);
        // Ten metres the way it faces is nearer the course's point 25 m on than the start is.
        const p = race.route.points;
        let i = 2;
        let run = 0;
        while (i + 2 < p.length && run < 25) {
          run += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
          i += 2;
        }
        const ahead = { x: s.x + Math.sin(s.heading) * 10, z: s.z - Math.cos(s.heading) * 10 };
        expect(Math.hypot(ahead.x - p[i - 2], ahead.z - p[i - 1])).toBeLessThan(Math.hypot(s.x - p[i - 2], s.z - p[i - 1]));
      }
    });
  }
});

describe('his cars', () => {
  it('a new game has one car and room for two; a second bought, he can drive either', () => {
    let s = { ...newGame({ town: 'x' }), money: 100000 };
    expect(s.cars.length).toBe(1);
    expect(garageSlots(s)).toBe(2);
    s = apply(s, { t: 'buyCar', model: 'v240' }, { now: 0, day: 1 }).state;
    expect(s.cars.length).toBe(2);
    expect(activeCar(s).model).toBe('v240');
    const back = apply(s, { t: 'selectCar', uid: s.cars[0].uid }, { now: 0, day: 1 });
    expect(back.events.some((e) => e.t === 'selected')).toBe(true);
    expect(activeCar(back.state).model).toBe('passat');
    expect(apply(s, { t: 'selectCar', uid: 'nope' }, { now: 0, day: 1 }).events[0].t).toBe('refused');
  });
});

describe('tilt steering, however the phone is held', () => {
  it('upright it is the lean left to right; on its side the other axis; upside down turned round', () => {
    expect(tiltLean(40, 12, 0)).toBe(12);
    expect(tiltLean(15, 80, 90)).toBe(15);
    expect(tiltLean(15, 80, 270)).toBe(-15);
    expect(tiltLean(15, 80, -90)).toBe(-15);
    expect(tiltLean(40, 12, 180)).toBe(-12);
    expect(tiltLean(40, 12, 360)).toBe(12);
  });
});
