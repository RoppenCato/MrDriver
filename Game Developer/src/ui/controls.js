// The controls (Robin, 2026-11-04): touch the left or right part of the screen to steer, the bottom for gas and
// brake. After his first drive (same day: "You cant gas and steer at the same time ... just tap the break or gas a
// number of times to increase/decrease speed"): the pedals are tapped, not held. A tap on GAS steps the speed up
// one notch, a tap on BRAKE steps it down; below 0 is backing up; holding BRAKE stops the car and clears the notch.
// The car holds the notch by itself, so both thumbs are free to steer: the upper left half steers left, the upper
// right half steers right, as many fingers as he likes. Keys for a computer: arrows or WASD, Space to stop.

const ZONES = ['left', 'right', 'brake', 'gas'];
/** The speed notches in km/h; one below 0 backs up. Mine until felt. */
export const NOTCHES = [0, 15, 30, 50, 70, 90];
export const REVERSE_KMH = -10;
const HOLD_MS = 350;

export function createControls(surface, { now = () => performance.now() } = {}) {
  const pointers = new Map();
  const keys = new Set();
  const overlay = surface.querySelector('#touch');
  const zoneEls = Object.fromEntries(ZONES.map((z) => [z, overlay.querySelector(`.zone.${z}`)]));
  const on = { left: false, right: false, brake: false, gas: false };
  let notch = 0; // -1 backs up
  let brakeHeldSince = null; // the time the brake went down, until it comes up
  let stopping = false;
  let changed = null; // a listener for the HUD

  function zoneOf(x, y) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pedalTop = h - Math.max(110, h * 0.28);
    if (y >= pedalTop) return x < w / 2 ? 'brake' : 'gas';
    return x < w / 2 ? 'left' : 'right';
  }

  function setNotch(n) {
    const next = Math.max(-1, Math.min(NOTCHES.length - 1, n));
    if (next !== notch) {
      notch = next;
      if (changed) changed(notch);
    }
  }

  function pedalDown(zone) {
    if (zone === 'gas') setNotch(notch + 1);
    if (zone === 'brake') {
      setNotch(notch - 1);
      brakeHeldSince = now();
    }
  }

  function pedalUp() {
    brakeHeldSince = null;
    stopping = false;
  }

  surface.addEventListener('pointerdown', (e) => {
    if (e.target.closest('[data-ui]')) return;
    const zone = zoneOf(e.clientX, e.clientY);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, zone });
    if (zone === 'gas' || zone === 'brake') pedalDown(zone);
    e.preventDefault();
  });
  window.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (p) {
      p.x = e.clientX;
      p.y = e.clientY;
    }
  });
  const release = (e) => {
    const p = pointers.get(e.pointerId);
    if (p && p.zone === 'brake') pedalUp();
    pointers.delete(e.pointerId);
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', () => {
    pointers.clear();
    keys.clear();
    pedalUp();
  });
  surface.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'ArrowUp' || e.code === 'KeyW') pedalDown('gas');
    if (e.code === 'ArrowDown' || e.code === 'KeyS') pedalDown('brake');
    if (e.code === 'Space') {
      setNotch(0);
      stopping = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'Space') pedalUp();
  });

  /** The input for this frame: steer -1..1, the cruise speed in m/s, stop while the brake is held. */
  function read() {
    for (const z of ZONES) on[z] = false;
    for (const p of pointers.values()) {
      // A steering finger counts for where it is now; a pedal finger counts for the pedal it pressed.
      const zone = p.zone === 'gas' || p.zone === 'brake' ? p.zone : zoneOf(p.x, p.y);
      if (zone === 'left' || zone === 'right') on[zone] = true;
      else on[zone] = true;
    }
    if (keys.has('ArrowLeft') || keys.has('KeyA')) on.left = true;
    if (keys.has('ArrowRight') || keys.has('KeyD')) on.right = true;
    if (keys.has('ArrowUp') || keys.has('KeyW')) on.gas = true;
    if (keys.has('ArrowDown') || keys.has('KeyS')) on.brake = true;
    if (brakeHeldSince !== null && now() - brakeHeldSince >= HOLD_MS) {
      stopping = true;
      setNotch(0);
    }
    for (const z of ZONES) zoneEls[z].classList.toggle('on', on[z]);
    const kmh = notch < 0 ? REVERSE_KMH : NOTCHES[notch];
    return { steer: (on.right ? 1 : 0) - (on.left ? 1 : 0), cruise: kmh / 3.6, stop: stopping };
  }

  return {
    read,
    NOTCHES,
    notch: () => notch,
    setNotch,
    onNotch(fn) {
      changed = fn;
    },
    pressed: () => ({ ...on, notch, stopping }),
    setVisible(v) {
      overlay.style.display = v ? '' : 'none';
    },
    clear() {
      pointers.clear();
      keys.clear();
      pedalUp();
      setNotch(0);
    },
  };
}
