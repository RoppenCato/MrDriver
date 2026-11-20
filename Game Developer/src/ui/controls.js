// The controls (Robin, 2026-11-04): touch the left or right part of the screen to steer, the bottom for gas and
// brake. After his first drive (same day: "You cant gas and steer at the same time ... just tap the break or gas a
// number of times to increase/decrease speed"): the pedals are tapped, not held. A tap on GAS steps the speed up
// one notch, a tap on BRAKE steps it down; below 0 is backing up; holding BRAKE stops the car and clears the notch.
// The car holds the notch by itself, so both thumbs are free to steer: the upper left half steers left, the upper
// right half steers right, as many fingers as he likes. Keys for a computer: arrows or WASD, Space to stop.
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

// On foot ("På gatan", Robin, 2026-11-20: "Walking around with a character", and "look at my new Drok game for some
// handling ideas to control character"): Drok's stick. It appears where the thumb comes down, anywhere under the top
// of the screen; pushing it walks him that way, a full push runs; past its reach the stick comes along with the
// thumb, so turning back never has to cross the whole stick; the thumb lifting stops him dead. Keys: arrows or WASD.

const ZONES = ['left', 'right', 'brake', 'gas', 'stick'];
/** The foot stick's reach and its dead middle, in pixels. Mine until felt (Drok's are 46 and 7 of its own units). */
export const FOOT_STICK = { reach: 58, dead: 8, top: 120 };

/**
 * The foot stick's push for a thumb at (x, y) with the stick standing at `base` ({ x, y }, moved along when the
 * thumb is past the reach): { mx, my } with a length of 0..1, x to the right and y down the screen.
 */
export function footPush(base, x, y) {
  let dx = x - base.x;
  let dy = y - base.y;
  let d = Math.hypot(dx, dy);
  if (d > FOOT_STICK.reach) {
    base.x = x - (dx / d) * FOOT_STICK.reach;
    base.y = y - (dy / d) * FOOT_STICK.reach;
    dx = x - base.x;
    dy = y - base.y;
    d = FOOT_STICK.reach;
  }
  if (d < FOOT_STICK.dead) return { mx: 0, my: 0 };
  return { mx: dx / FOOT_STICK.reach, my: dy / FOOT_STICK.reach };
}
/** The speed notches in km/h; one below 0 backs up. Mine until felt. */
export const NOTCHES = [0, 15, 30, 50, 70, 90];
export const REVERSE_KMH = -10;
const HOLD_MS = 350;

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
  // On foot: the thumb on the foot stick, and where the stick stands.
  let foot = false;
  let footId = null;
  const footBase = { x: 0, y: 0 };
  const footEl = overlay.querySelector('.footStick');
  let row = null; // the stick's row under the thumb
  let rowChanged = null; // a listener (the click)
  const knob = overlay.querySelector('.stick .knob');
  const rowEls = [...overlay.querySelectorAll('.stick .row')].reverse(); // bottom first, as STICK_ROWS
  // Tilt steering (step 10, a setting): the phone's left-right lean, held upright; null until the phone tells it.
  let tilt = false;
  let gamma = null;
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma !== null && e.gamma !== undefined) gamma = e.gamma;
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
    if (foot) return y >= FOOT_STICK.top ? 'foot' : 'view';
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
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, zone });
    if (zone === 'gas' || zone === 'brake') pedalDown(zone);
    if (zone === 'foot' && footId === null) {
      footId = e.pointerId;
      footBase.x = e.clientX;
      footBase.y = e.clientY;
    }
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
    if (e.pointerId === stickId) {
      stickId = null;
      latch = 0;
    }
    if (e.pointerId === footId) footId = null;
    pointers.delete(e.pointerId);
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', () => {
    pointers.clear();
    keys.clear();
    pedalUp();
    stickId = null;
    footId = null;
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
    if (foot) return readFoot();
    for (const z of ZONES) on[z] = false;
    let steer = 0;
    for (const p of pointers.values()) {
      // A steering finger counts for where it is now; a pedal finger counts for the pedal it pressed.
      const zone = ['gas', 'brake', 'stick', 'view'].includes(p.zone) ? p.zone : zoneOf(p.x, p.y);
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
    asked = kmh;
    const handbrake = now() < handbrakeUntil || keys.has('KeyX') || keys.has('ShiftLeft');
    return { steer: Math.max(-1, Math.min(1, steer)), cruise: kmh / 3.6, stop: stopping, handbrake };
  }

  /** On foot: the push of the foot stick (and the keys), as { foot: true, mx, my } on the screen's axes. */
  function readFoot() {
    let mx = 0;
    let my = 0;
    const p = footId !== null ? pointers.get(footId) : null;
    if (p) ({ mx, my } = footPush(footBase, p.x, p.y));
    if (keys.has('ArrowLeft') || keys.has('KeyA')) mx -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) mx += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) my -= 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) my += 1;
    const l = Math.hypot(mx, my);
    if (l > 1) {
      mx /= l;
      my /= l;
    }
    if (footEl) {
      footEl.hidden = !p;
      if (p) {
        footEl.style.transform = `translate(${footBase.x}px, ${footBase.y}px)`;
        footEl.firstElementChild.nextElementSibling.style.transform = `translate(${p.x - footBase.x}px, ${p.y - footBase.y}px)`;
      }
    }
    return { foot: true, mx, my, steer: 0, cruise: 0, stop: true, handbrake: false };
  }

  return {
    read,
    /** On foot or in a car: the foot stick, or the pedals or the driving stick. */
    setFoot(v) {
      foot = !!v;
      overlay.classList.toggle('footMode', foot);
      document.body.classList.toggle('onFoot', foot);
      pointers.clear();
      stickId = null;
      footId = null;
      latch = 0;
      setNotch(0);
      if (footEl) footEl.hidden = true;
    },
    foot: () => foot,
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
      stickId = null;
      footId = null;
      latch = 0;
      if (footEl) footEl.hidden = true;
    },
  };
}
