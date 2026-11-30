// The controls (Robin, 2026-11-04): touch the left or right part of the screen to steer, the bottom for gas and
// brake. After his first drive (same day: "You cant gas and steer at the same time ... just tap the break or gas a
// number of times to increase/decrease speed"): the pedals are tapped, not held. A tap on GAS steps the speed up
// one notch, a tap on BRAKE steps it down; below 0 is backing up; holding BRAKE stops the car and clears the notch.
// The car holds the notch by itself, so both thumbs are free to steer: the upper left half steers left, the upper
// right half steers right, as many fingers as he likes.
//
// On a computer (Robin, 2026-11-30: "When playing on PC. Driving should be with aswd, and you shift gear with shift,
// going faster up. drifting with spacebar"): W is the gas, held; S the brake, held (and, stopped, it backs up); A
// and D steer. Shift shifts up a gear: each gear lets the car go faster (`KEY_GEARS`); Q shifts down. Let go of W
// and the car rolls. Space held is the drift (the handbrake). The arrows do as W, A, S, D.
//
// The stick ("Spak", Robin, 2026-11-05: "gas and steering when touching, bottom fourth screen controls, touching
// further up in that area increases speed, touching left and right at the same time with the same finger steers,
// kind of like a joystick"): one thumb in the bottom band does both. How high it is sets the speed, in rows (BACKA,
// STOPP, 15, 30, 50, 70, 90); how far from the middle it is steers. Let go and the car slows to a stop. Two quick
// taps pull the handbrake. A setting chooses stick or pedals. Because a screen cannot be felt (Robin, same day:
// "you cant actually feel it. So it needs to have some help"), the rows hold the thumb a little past their edges, a
// new row buzzes the phone (where the browser allows: Android, not iPhone) and clicks, the rows are drawn with the
// lit one bright, a ring sits under the thumb, and the middle is a wide straight-ahead. Then (same day: "its too
// big area to steer. It needs to be more practical. Also maybe you should be able to move it to left, middle or
// right in menu"): the stick is a pad about half the screen wide, full lock 85% of the way to its own edge, at the
// left, the middle or the right (a setting); a thumb starting outside it does nothing, one starting on it may slide
// off it and keeps steering.

const ZONES = ['left', 'right', 'brake', 'gas', 'stick'];
/** The gears on a keyboard: the speed each lets W reach, km/h (the last is the car's own top). Mine until felt. */
export const KEY_GEARS = [30, 50, 70, 100, 140, 190, 400];
const GAS_KEYS = ['KeyW', 'ArrowUp'];
const BRAKE_KEYS = ['KeyS', 'ArrowDown'];
/** The speed notches in km/h; one below 0 backs up. Mine until felt. */
export const NOTCHES = [0, 15, 30, 50, 70, 90];
export const REVERSE_KMH = -10;
const HOLD_MS = 350;
// A second finger held this long while another steers is the drift (Robin, 2026-11-20: "you should be able to press
// a second finger down to drift"); shorter, it is the other thumb taking over the steering. Mine.
export const DRIFT_MS = 150;
// A touch shorter than this that hardly moved is a tap: the jump. Mine.
export const TAP_MS = 240;

/** The stick's rows from the bottom, km/h: back up, stand still, then the pedals' notches. Mine until felt. */
export const STICK_ROWS = [REVERSE_KMH, 0, 15, 30, 50, 70, 90];
const STICK_HOLD = 0.3; // how far past its edge (a share of a row) the thumb stays in its row

/**
 * The row for a thumb `f` of the way up the band (0 the bottom, 1 the top), given the row it was in (`prev`, or
 * null): the thumb has to go a third of a row past the edge to change row, so a wobble keeps the speed.
 */
export function stickRow(f, prev = null) {
  const n = STICK_ROWS.length;
  const raw = Math.max(0, Math.min(n - 1e-6, f * n));
  if (prev !== null && raw > prev - STICK_HOLD && raw < prev + 1 + STICK_HOLD) return prev;
  return Math.floor(raw);
}

/**
 * The stick's steering for a thumb `dx` of the way from the middle to the edge (-1..1): straight ahead within 12%
 * of the way, then gently at first and full lock at 85%.
 */
export function stickSteer(dx) {
  const a = Math.abs(dx) / 0.85;
  if (a < 0.12) return 0;
  const t = Math.min(1, (a - 0.12) / 0.88);
  return Math.sign(dx) * (0.45 * t + 0.55 * t * t);
}

/**
 * The phone's lean to the right, in degrees, whichever way it is held: `beta` (front to back) and `gamma` (left to
 * right) as the phone gives them, `angle` how the screen is turned (0 upright, 90 and 270 on its side, 180 upside
 * down). Leaning the top of the picture to the right is positive, always.
 */
export function tiltLean(beta, gamma, angle = 0) {
  const a = ((Math.round(angle / 90) * 90) % 360 + 360) % 360;
  if (a === 90) return beta;
  if (a === 270) return -beta;
  if (a === 180) return -gamma;
  return gamma;
}

export function createControls(surface, { now = () => performance.now() } = {}) {
  const pointers = new Map();
  const keys = new Set();
  const overlay = surface.querySelector('#touch');
  const zoneEls = Object.fromEntries(ZONES.map((z) => [z, overlay.querySelector(`.zone.${z}`)]));
  const on = { left: false, right: false, brake: false, gas: false, stick: false };
  let notch = 0; // -1 backs up
  let brakeHeldSince = null; // the time the brake went down, until it comes up
  let stopping = false;
  let changed = null; // a listener for the HUD
  // The stick (a setting): the thumb on it, its last two taps for the handbrake, the speed it asks for, and a latch
  // that holds a way the car was blocked in (a hit nose first) until the thumb asks for the stop or the other way.
  let mode = 'pedals';
  let stickId = null;
  let lastStickTap = -1e9;
  let asked = 0;
  let latch = 0;
  let row = null; // the stick's row under the thumb
  let rowChanged = null; // a listener (the click)
  let tapped = null; // a listener: a short tap of the left thumb on the picture
  // The keyboard: the gear (an index of KEY_GEARS), whether the keys drive now (the last thing that drove was a
  // key, not a finger), and a listener for the gear (the HUD).
  let gear = 0;
  let keyDriving = false;
  let gearChanged = null;
  const setGear = (g) => {
    const next = Math.max(0, Math.min(KEY_GEARS.length - 1, g));
    if (next === gear) return;
    gear = next;
    if (gearChanged) gearChanged(gear);
  };
  const knob = overlay.querySelector('.stick .knob');
  const rowEls = [...overlay.querySelectorAll('.stick .row')].reverse(); // bottom first, as STICK_ROWS
  // Tilt steering (step 10, a setting): the phone's left-right lean, held upright; null until the phone tells it.
  // The lean is read for the way the phone is held (Robin, 2026-11-20: "it needs to account for the way you're
  // holding the phone (horizontal or not)"): upright it is the left-right lean, on its side the other axis.
  let tilt = false;
  let gamma = null;
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma === null || e.gamma === undefined) return;
    const angle = (screen.orientation && typeof screen.orientation.angle === 'number' ? screen.orientation.angle : Number(window.orientation) || 0);
    gamma = tiltLean(e.beta || 0, e.gamma, angle);
  });

  /** The bottom band (the pedals, or the stick): its height in pixels. */
  function band() {
    return Math.max(110, window.innerHeight * 0.28);
  }

  /** The stick's pad: its left edge, width and middle in pixels, where the setting puts it. Mine: 48% of the width. */
  let side = 'right';
  function pad() {
    const w = window.innerWidth;
    const width = Math.max(170, Math.min(240, w * 0.48));
    const left = side === 'left' ? 10 : side === 'middle' ? (w - width) / 2 : w - width - 10;
    return { left, width, cx: left + width / 2 };
  }

  /** The pad on the screen, and where the speed is shown beside it (body's `--padL`, `--padW`, `pad-<side>`). */
  function layout() {
    const p = pad();
    const el = zoneEls.stick;
    if (el) {
      el.style.left = `${p.left}px`;
      el.style.width = `${p.width}px`;
    }
    const b = document.body;
    b.style.setProperty('--padL', `${p.left}px`);
    b.style.setProperty('--padW', `${p.width}px`);
    for (const s of ['left', 'middle', 'right']) b.classList.toggle(`pad-${s}`, side === s);
  }
  window.addEventListener('resize', layout);

  function zoneOf(x, y) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pedalTop = h - band();
    if (mode === 'stick') {
      const p = pad();
      return y >= pedalTop && x >= p.left - 16 && x <= p.left + p.width + 16 ? 'stick' : 'view';
    }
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
    // (A finger drives now; a mouse click on the picture leaves the keys driving.)
    if (e.pointerType !== 'mouse') keyDriving = false;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, zone, at: now() });
    if (zone === 'gas' || zone === 'brake') pedalDown(zone);
    if (zone === 'stick') {
      // The newest thumb on the stick drives; two quick taps pull the handbrake.
      stickId = e.pointerId;
      const t = now();
      if (t - lastStickTap < 300) handbrakeUntil = t + 650;
      lastStickTap = t;
    }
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
    // A short tap on the picture with the left thumb (anywhere off the stick; with the pedals, the left half): a
    // jump, for what can jump (Robin, 2026-11-21). Shorter than the drift's hold, and hardly moved.
    if (p && tapped && e.type === 'pointerup' && now() - p.at < TAP_MS && Math.hypot(p.x - p.x0, p.y - p.y0) < 24 && (p.zone === 'view' || p.zone === 'left')) tapped();
    if (e.pointerId === stickId) {
      stickId = null;
      latch = 0;
    }
    pointers.delete(e.pointerId);
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', () => {
    pointers.clear();
    keys.clear();
    pedalUp();
    stickId = null;
  });
  surface.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (GAS_KEYS.includes(e.code) || BRAKE_KEYS.includes(e.code)) {
      if (!keyDriving) {
        keyDriving = true;
        setNotch(0);
        if (gearChanged) gearChanged(gear);
      }
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') setGear(gear + 1);
    if (e.code === 'KeyQ') setGear(gear - 1);
    if (e.code === 'KeyJ' && tapped) tapped();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  /**
   * The input for this frame: steer -1..1, the cruise speed in m/s, stop while the brake is held. The steering is
   * by how far from the middle the thumb is: a touch near the middle steers a little, the screen's edge is full
   * lock (Robin, 2026-11-04: "make it feel nicer"); a key is full lock.
   */
  function read() {
    for (const z of ZONES) on[z] = false;
    let steer = 0;
    // The first finger down steers; a second one held is the drift (the handbrake for as long as it is down). With
    // the stick, the thumb on it drives and a finger anywhere else on the picture drifts.
    let first = null;
    let drifting = false;
    const t = now();
    for (const p of pointers.values()) {
      const steers = mode === 'stick' ? p.zone === 'stick' : !['gas', 'brake', 'stick', 'view'].includes(p.zone);
      if (steers && (!first || p.at < first.at)) first = p;
    }
    for (const p of pointers.values()) {
      // A steering finger counts for where it is now; a pedal finger counts for the pedal it pressed.
      const zone = ['gas', 'brake', 'stick', 'view'].includes(p.zone) ? p.zone : zoneOf(p.x, p.y);
      const second = first && p !== first && (mode === 'stick' ? p.zone === 'view' : zone === 'left' || zone === 'right');
      if (second) {
        if (t - p.at >= DRIFT_MS) drifting = true;
        continue;
      }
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
    const keyGas = GAS_KEYS.some((k) => keys.has(k));
    const keyBrake = BRAKE_KEYS.some((k) => keys.has(k));
    if (keyGas) on.gas = true;
    if (keyBrake) on.brake = true;
    if (brakeHeldSince !== null && now() - brakeHeldSince >= HOLD_MS) {
      stopping = true;
      setNotch(0);
    }
    for (const z of ZONES) if (zoneEls[z]) zoneEls[z].classList.toggle('on', on[z]);
    let kmh = notch < 0 ? REVERSE_KMH : NOTCHES[notch];
    // The stick: the thumb's height is the speed, its distance from the middle the steering; no thumb, no speed
    // (the keys' notch still drives a computer).
    const p = mode === 'stick' && stickId !== null ? pointers.get(stickId) : null;
    if (p) {
      const pd = pad();
      steer += stickSteer((p.x - pd.cx) / (pd.width / 2));
      const r = stickRow((window.innerHeight - p.y) / band(), row);
      if (r !== row) {
        if (row !== null) {
          try {
            if (navigator.vibrate) navigator.vibrate(12);
          } catch {
            // no buzz on this phone
          }
          if (rowChanged) rowChanged(r);
        }
        row = r;
      }
      kmh = STICK_ROWS[row];
      if (latch) {
        if (Math.sign(kmh) === latch) kmh = 0;
        else latch = 0;
      }
    }
    if (!p) row = null;
    rowEls.forEach((el, i) => el.classList.toggle('lit', i === row));
    if (knob) {
      knob.hidden = !p;
      if (p) knob.style.transform = `translate(${p.x - pad().left}px, ${p.y - (window.innerHeight - band())}px)`;
    }
    const handbrake = now() < handbrakeUntil || drifting || keys.has('KeyX') || keys.has('Space');
    document.body.classList.toggle('drifting', drifting);
    document.body.classList.toggle('keys', keyDriving && !p);
    // The keyboard drives (no finger on the stick): W up to the gear's speed, S the brake (and back), neither rolls.
    if (keyDriving && !p) {
      const out = { steer: Math.max(-1, Math.min(1, steer)), cruise: null, gas: 0, brake: 0, stop: false, handbrake, drifting: drifting || keys.has('Space') };
      if (keyBrake) out.brake = 1;
      else if (keyGas) out.cruise = KEY_GEARS[gear] / 3.6;
      asked = keyBrake ? -1 : keyGas ? KEY_GEARS[gear] : 0;
      return out;
    }
    asked = kmh;
    return { steer: Math.max(-1, Math.min(1, steer)), cruise: kmh / 3.6, stop: stopping, handbrake, drifting };
  }

  return {
    read,
    NOTCHES,
    notch: () => notch,
    setNotch,
    onNotch(fn) {
      changed = fn;
    },
    /** The keyboard's gear (an index of KEY_GEARS), and whether the keys drive now. */
    gear: () => gear,
    keyDriving: () => keyDriving,
    setGear,
    /** `fn(gear)` when the keyboard's gear changes, or the keys take over the driving. */
    onGear(fn) {
      gearChanged = fn;
    },
    /** `fn()` on a short tap of the left thumb on the picture (the jump, and the trick in the air). */
    onTap(fn) {
      tapped = fn;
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
    /** 'stick' or 'pedals' (a setting). */
    setMode(m) {
      mode = m === 'stick' ? 'stick' : 'pedals';
      overlay.classList.toggle('stickMode', mode === 'stick');
      document.body.classList.toggle('stick', mode === 'stick');
      layout();
      pointers.clear();
      stickId = null;
      latch = 0;
      setNotch(0);
    },
    mode: () => mode,
    /** Where the stick's pad sits: 'left', 'middle' or 'right' (a setting). */
    setStickSide(s) {
      side = ['left', 'middle', 'right'].includes(s) ? s : 'right';
      layout();
    },
    /** A listener for the stick's thumb going into another row (the game clicks). */
    onStickRow(fn) {
      rowChanged = fn;
    },
    /**
     * The car was stopped by a hit nose first (`dir` 1) or tail first (-1): the speed the player asked for that way
     * comes off (the notch to 0, or the stick latched until the thumb asks for the stop or the other way), and the
     * control that gets it out flashes. Returns the line to show, or null when the player was not asking that way.
     */
    blocked(dir) {
      if (mode === 'stick') {
        if (!(Math.sign(asked) === dir && stickId !== null)) return null;
        latch = dir;
        this.nudge(dir > 0 ? 'back' : 'stick');
        return dir > 0 ? 'Stopp! Dra ner tummen till BACKA.' : 'Stopp! Flytta upp tummen för att köra framåt.';
      }
      if (keyDriving) return null;
      if (notch === 0 || Math.sign(notch) !== dir) return null;
      setNotch(0);
      this.nudge(dir > 0 ? 'brake' : 'gas');
      return dir > 0 ? 'Stopp! Tryck BROMS en gång för att backa.' : 'Stopp! Tryck GAS en gång för att köra framåt.';
    },
    /** A pedal flashes a few times: the one to tap now (BRAKE to back out of a wall). */
    nudge(zone) {
      const el = zone === 'back' ? rowEls[0] : zoneEls[zone];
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
      setGear(0);
      stickId = null;
      latch = 0;
    },
  };
}
