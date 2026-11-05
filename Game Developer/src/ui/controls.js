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
  // Tilt steering (step 10, a setting): the phone's left-right lean, held upright; null until the phone tells it.
  let tilt = false;
  let gamma = null;
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma !== null && e.gamma !== undefined) gamma = e.gamma;
  });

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

  // The handbrake (step 15): two quick taps on BRAKE pull it for a moment and keep the speed you had.
  let lastBrake = null;
  let handbrakeUntil = 0;
  function pedalDown(zone) {
    // Backing up, a tap on GAS goes forward at once (two taps, through the stop, was slow out of a wall: Robin,
    // 2026-11-05, "its hard to move"). Mine.
    if (zone === 'gas') setNotch(notch < 0 ? 1 : notch + 1);
    if (zone === 'brake') {
      const t = now();
      if (lastBrake && t - lastBrake.at < 300) {
        setNotch(lastBrake.notch);
        handbrakeUntil = t + 650;
        lastBrake = null;
      } else {
        lastBrake = { at: t, notch };
        setNotch(notch - 1);
      }
      brakeHeldSince = t;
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

  /**
   * The input for this frame: steer -1..1, the cruise speed in m/s, stop while the brake is held. The steering is
   * by how far from the middle the thumb is: a touch near the middle steers a little, the screen's edge is full
   * lock (Robin, 2026-11-04: "make it feel nicer"); a key is full lock.
   */
  function read() {
    for (const z of ZONES) on[z] = false;
    let steer = 0;
    for (const p of pointers.values()) {
      // A steering finger counts for where it is now; a pedal finger counts for the pedal it pressed.
      const zone = p.zone === 'gas' || p.zone === 'brake' ? p.zone : zoneOf(p.x, p.y);
      on[zone] = true;
      if (zone === 'left' || zone === 'right') {
        const half = window.innerWidth / 2;
        const amount = Math.min(1, Math.max(0.25, Math.abs(p.x - half) / (half * 0.85)));
        steer += zone === 'right' ? amount : -amount;
      }
    }
    if (keys.has('ArrowLeft') || keys.has('KeyA')) {
      on.left = true;
      steer -= 1;
    }
    if (keys.has('ArrowRight') || keys.has('KeyD')) {
      on.right = true;
      steer += 1;
    }
    // Tilted: 3° of lean does nothing, 25° is full lock; fingers still steer on top.
    if (tilt && gamma !== null) {
      const g = Math.abs(gamma) < 3 ? 0 : gamma - Math.sign(gamma) * 3;
      steer += Math.max(-1, Math.min(1, g / 22));
    }
    if (keys.has('ArrowUp') || keys.has('KeyW')) on.gas = true;
    if (keys.has('ArrowDown') || keys.has('KeyS')) on.brake = true;
    if (brakeHeldSince !== null && now() - brakeHeldSince >= HOLD_MS) {
      stopping = true;
      setNotch(0);
    }
    for (const z of ZONES) zoneEls[z].classList.toggle('on', on[z]);
    const kmh = notch < 0 ? REVERSE_KMH : NOTCHES[notch];
    const handbrake = now() < handbrakeUntil || keys.has('KeyX') || keys.has('ShiftLeft');
    return { steer: Math.max(-1, Math.min(1, steer)), cruise: kmh / 3.6, stop: stopping, handbrake };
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
    /** Tilt steering on or off. On iPhones the page must ask first, from a tap (`requestTilt`). */
    setTilt(v) {
      tilt = !!v;
    },
    async requestTilt() {
      try {
        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
          return (await DeviceOrientationEvent.requestPermission()) === 'granted';
        }
      } catch {
        return false;
      }
      return true;
    },
    setVisible(v) {
      overlay.style.display = v ? '' : 'none';
    },
    /** A pedal flashes a few times: the one to tap now (BRAKE to back out of a wall). */
    nudge(zone) {
      const el = zoneEls[zone];
      if (!el) return;
      el.classList.remove('nudge');
      void el.offsetWidth; // restarts the flashing
      el.classList.add('nudge');
      clearTimeout(el.nudgeTimer);
      el.nudgeTimer = setTimeout(() => el.classList.remove('nudge'), 1600);
    },
    clear() {
      pointers.clear();
      keys.clear();
      pedalUp();
      setNotch(0);
    },
  };
}
