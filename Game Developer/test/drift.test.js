// The drift (Robin, 2026-11-20: "you should be able to press a second finger down to drift"; "when you press the
// honk button, it shouldn't make the car drift"): one finger steers, a second one held is the handbrake for as long
// as it is down. A small stand-in for the page, so the controls can be read without a browser.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createControls, DRIFT_MS } from '../src/ui/controls.js';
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
  const fire = (type, e) => (listeners[type] || []).forEach((fn) => fn({ preventDefault() {}, target: { closest: () => (e.ui ? {} : null) }, ...e }));
  return { surface, fire };
}

describe('a second finger drifts', () => {
  let page;
  let t;
  let controls;
  beforeEach(() => {
    page = fakePage();
    t = 1000;
    controls = createControls(page.surface, { now: () => t });
  });
  afterEach(() => {
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.screen;
  });

  it('with the pedals: the first finger steers, the second held is the handbrake, and lifting it ends it', () => {
    page.fire('pointerdown', { pointerId: 1, clientX: 350, clientY: 300 }); // right half: steer right
    expect(controls.read()).toMatchObject({ handbrake: false });
    expect(controls.read().steer).toBeGreaterThan(0.5);
    page.fire('pointerdown', { pointerId: 2, clientX: 60, clientY: 300 }); // a second finger, on the left half
    t += DRIFT_MS - 40;
    // Just down: the other thumb taking over the steering, perhaps. No drift yet, and the steering keeps its way.
    expect(controls.read().handbrake).toBe(false);
    expect(controls.read().steer).toBeGreaterThan(0.5);
    t += 80;
    const r = controls.read();
    expect(r.handbrake).toBe(true);
    expect(r.drifting).toBe(true);
    expect(r.steer).toBeGreaterThan(0.5); // the second finger does not steer against the first
    page.fire('pointerup', { pointerId: 2 });
    expect(controls.read().handbrake).toBe(false);
  });

  it('the other thumb takes over the steering when the first lifts at once', () => {
    page.fire('pointerdown', { pointerId: 1, clientX: 350, clientY: 300 });
    page.fire('pointerdown', { pointerId: 2, clientX: 60, clientY: 300 });
    t += 60;
    page.fire('pointerup', { pointerId: 1 });
    t += 500;
    const r = controls.read();
    expect(r.handbrake).toBe(false);
    expect(r.steer).toBeLessThan(-0.5);
  });

  it('with the stick: the thumb on it drives, a finger on the picture drifts', () => {
    controls.setMode('stick');
    controls.setStickSide('right');
    page.fire('pointerdown', { pointerId: 1, clientX: 300, clientY: 800 }); // on the pad
    t += 400;
    expect(controls.read().handbrake).toBe(false);
    page.fire('pointerdown', { pointerId: 2, clientX: 100, clientY: 300 }); // the picture
    t += DRIFT_MS + 10;
    expect(controls.read().handbrake).toBe(true);
    // A finger on the picture alone (no thumb on the stick) is nothing.
    page.fire('pointerup', { pointerId: 1 });
    expect(controls.read().handbrake).toBe(false);
  });

  it('a button (the horn) is no finger of the controls: it never drifts', () => {
    page.fire('pointerdown', { pointerId: 1, clientX: 350, clientY: 300 });
    page.fire('pointerdown', { pointerId: 2, clientX: 40, clientY: 600, ui: true });
    t += 600;
    expect(controls.read().handbrake).toBe(false);
  });

  it('held, the drift is a long slide: the tail hangs out and the car keeps most of its speed for a second', () => {
    let car = { ...newCar(), speed: 20 };
    for (let i = 0; i < 60; i++) car = stepCar(car, { steer: 1, cruise: 20, handbrake: true }, 1 / 60, null, CAR);
    expect(Math.abs(car.drift)).toBeGreaterThan(0.5);
    expect(car.speed).toBeGreaterThan(13);
    expect(car.speed).toBeLessThan(19);
  });
});
