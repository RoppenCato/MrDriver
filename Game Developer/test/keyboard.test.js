// Driving on a computer (Robin, 2026-11-30): "When playing on PC. Driving should be with aswd, and you shift gear
// with shift, going faster up. drifting with spacebar". A small stand-in for the page, as in drift.test.js.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createControls, KEY_GEARS } from '../src/ui/controls.js';
import { stepCar, newCar, CAR } from '../src/sim/car.js';

function fakePage() {
  const listeners = {};
  const on = (type, fn) => {
    (listeners[type] = listeners[type] || []).push(fn);
  };
  const el = () => ({ classList: { toggle() {}, add() {}, remove() {} }, style: { setProperty() {} }, hidden: false, querySelector: () => null, querySelectorAll: () => [] });
  const overlay = { ...el(), querySelector: () => el(), querySelectorAll: () => [] };
  const surface = { addEventListener: on, querySelector: () => overlay };
  globalThis.window = { addEventListener: on, innerWidth: 400, innerHeight: 900 };
  globalThis.document = { body: el() };
  globalThis.screen = {};
  const fire = (type, e) => (listeners[type] || []).forEach((fn) => fn({ preventDefault() {}, target: { closest: () => null }, ...e }));
  const down = (code) => fire('keydown', { code });
  const up = (code) => fire('keyup', { code });
  return { surface, fire, down, up };
}

describe('the keyboard', () => {
  let page;
  let controls;
  let gears;
  beforeEach(() => {
    page = fakePage();
    controls = createControls(page.surface, { now: () => 1000 });
    gears = [];
    controls.onGear((g) => gears.push(g));
  });
  afterEach(() => {
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.screen;
  });

  it('W held drives up to the gear\'s speed; let go, the car rolls', () => {
    page.down('KeyW');
    expect(controls.keyDriving()).toBe(true);
    expect(controls.read()).toMatchObject({ cruise: KEY_GEARS[0] / 3.6, brake: 0, stop: false });
    page.up('KeyW');
    expect(controls.read()).toMatchObject({ cruise: null, gas: 0, brake: 0, stop: false });
  });
  it('Shift shifts up a gear and each goes faster; Q shifts down; neither goes past the ends', () => {
    page.down('KeyW');
    for (let i = 1; i < KEY_GEARS.length + 2; i++) {
      page.down('ShiftLeft');
      page.up('ShiftLeft');
    }
    expect(controls.gear()).toBe(KEY_GEARS.length - 1);
    expect(controls.read().cruise).toBe(KEY_GEARS[KEY_GEARS.length - 1] / 3.6);
    for (let i = 1; i < KEY_GEARS.length; i++) expect(KEY_GEARS[i]).toBeGreaterThan(KEY_GEARS[i - 1]);
    page.down('KeyQ');
    page.up('KeyQ');
    expect(controls.gear()).toBe(KEY_GEARS.length - 2);
    for (let i = 0; i < 10; i++) page.down('KeyQ');
    expect(controls.gear()).toBe(0);
    expect(gears.length).toBeGreaterThan(3);
    // A held key that repeats shifts once.
    page.fire('keydown', { code: 'ShiftRight', repeat: true });
    expect(controls.gear()).toBe(0);
  });
  it('S is the brake, held; A and D steer; the arrows do the same', () => {
    page.down('KeyS');
    expect(controls.read()).toMatchObject({ brake: 1, cruise: null });
    page.up('KeyS');
    page.down('KeyA');
    expect(controls.read().steer).toBe(-1);
    page.up('KeyA');
    page.down('ArrowRight');
    expect(controls.read().steer).toBe(1);
    page.up('ArrowRight');
    page.down('ArrowUp');
    expect(controls.read().cruise).toBeGreaterThan(0);
  });
  it('Space held is the drift; Shift is not', () => {
    page.down('KeyW');
    page.down('ShiftLeft');
    expect(controls.read().handbrake).toBe(false);
    page.down('Space');
    expect(controls.read()).toMatchObject({ handbrake: true, drifting: true });
    page.up('Space');
    expect(controls.read().handbrake).toBe(false);
  });
  it('drives the car: faster in a higher gear, braked and backed with S, rolling when let go', () => {
    const run = (s) => {
      let c = newCar({ x: 0, z: 0, heading: 0 });
      for (let i = 0; i < s * 60; i++) c = stepCar(c, controls.read(), 1 / 60, null, CAR);
      return c;
    };
    page.down('KeyW');
    const low = run(20).speed;
    expect(low * 3.6).toBeCloseTo(KEY_GEARS[0], -1);
    for (let i = 0; i < 3; i++) page.down('ShiftLeft');
    const high = run(20).speed;
    expect(high).toBeGreaterThan(low * 2);
    page.up('KeyW');
    page.down('KeyS');
    expect(run(8).speed).toBeLessThan(0); // stopped, then backing
  });
  it('a finger takes the driving back from the keys', () => {
    page.down('KeyW');
    page.up('KeyW');
    page.fire('pointerdown', { pointerId: 1, clientX: 350, clientY: 850, pointerType: 'touch' });
    expect(controls.keyDriving()).toBe(false);
    expect(controls.read().cruise).not.toBe(null);
  });
});
