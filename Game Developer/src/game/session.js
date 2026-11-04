// The game being played (step 5 of the plan): the rules' state, kept on the phone and changed only through the rules
// (`src/rules/game.js`). Every action goes through `act`; the events go to whoever listens (the HUD, the shops, the
// sound). The save is written a few seconds after a change, and at once after a purchase.

import { newGame, apply, readSave, saveCode, readCode, activeCar } from '../rules/game.js';

const KEY = 'mrdriver.save';

/** Today's number, counted in the phone's own time zone (a new day at local midnight). */
export function dayNumber(now = Date.now()) {
  const offset = new Date(now).getTimezoneOffset() * 60000;
  return Math.floor((now - offset) / 86400000);
}

function storage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function createSession({ store = storage(), fresh = false } = {}) {
  let state = (!fresh && store && readSave(store.getItem(KEY))) || newGame();
  const listeners = new Set();
  let dirty = false;
  let lastWrite = 0;

  function write() {
    dirty = false;
    lastWrite = Date.now();
    try {
      if (store) store.setItem(KEY, JSON.stringify(state));
    } catch {
      // A full or blocked storage: the game goes on; the next write tries again.
      dirty = true;
    }
  }

  const api = {
    get state() {
      return state;
    },
    get car() {
      return activeCar(state);
    },
    /** One action through the rules; the events to every listener; the save soon after. */
    act(action) {
      const r = apply(state, action, { now: Date.now(), day: dayNumber() });
      if (r.state !== state) {
        state = r.state;
        dirty = true;
        const money = r.events.some((e) => e.t === 'paid' || e.t === 'boughtCar' || e.t === 'boughtHouse' || e.t === 'sold');
        if (money || Date.now() - lastWrite > 4000) write();
      }
      for (const fn of listeners) fn(r.events, state);
      return r;
    },
    /** Saves now if anything changed (on leaving the page, every few seconds). */
    flush() {
      if (dirty) write();
    },
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /** A new day if the calendar moved on: the day's challenges, the houses' rent. */
    checkDay() {
      return api.act({ t: 'newDay', day: dayNumber() });
    },
    exportCode() {
      return saveCode(state);
    },
    /** Takes a backup code from another phone; false if it is not a save. */
    importCode(code) {
      const s = readCode(code);
      if (!s) return false;
      state = s;
      write();
      for (const fn of listeners) fn([{ t: 'loaded' }], state);
      return true;
    },
    reset() {
      state = newGame();
      write();
      for (const fn of listeners) fn([{ t: 'loaded' }], state);
    },
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => api.flush());
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && api.flush());
  }
  return api;
}
