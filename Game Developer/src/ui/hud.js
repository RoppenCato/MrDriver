// The HUD while driving: the menu button, the town's name, the street under the car, the landmark passed, the
// speed in km/h with the notch set by the pedals, and a hint on the first drive. The words are in docs/names.md.
import { NOTCHES, KEY_GEARS } from './controls.js';

export function createHud(root, { onMenu }) {
  const menuBtn = root.querySelector('#menuBtn');
  const townEl = root.querySelector('#townName');
  const streetEl = root.querySelector('#street');
  const placeEl = root.querySelector('#place');
  const speedEl = root.querySelector('#speed b');
  const notchEl = root.querySelector('#notch');
  const fpsEl = root.querySelector('#fps');
  const hintEl = root.querySelector('#hint');
  menuBtn.addEventListener('click', onMenu);
  let lastStreet = null;
  let lastPlace = null;
  let lastNotch = null;
  let tick = 0;
  let hintTimer = null;

  // One pip per notch; the first lights for "R" when backing up.
  notchEl.textContent = '';
  const pips = NOTCHES.map(() => {
    const el = document.createElement('i');
    notchEl.appendChild(el);
    return el;
  });

  function showNotch(notch) {
    if (notch === lastNotch) return;
    lastNotch = notch;
    pips.forEach((el, i) => {
      el.className = notch < 0 ? (i === 0 ? 'rev' : '') : i <= notch && i > 0 ? 'on' : '';
    });
  }

  return {
    show: () => (root.hidden = false),
    hide: () => (root.hidden = true),
    setTown(name) {
      townEl.textContent = name;
    },
    showFps(v) {
      fpsEl.hidden = !v;
    },
    showNotch,
    /** On a keyboard: the gear under the speed, and how fast it goes ("Växel 3 · 70"; the last "topp"). */
    showGear(gear) {
      let el = root.querySelector('#gear');
      if (!el) {
        el = document.createElement('div');
        el.id = 'gear';
        root.querySelector('#speed').appendChild(el);
      }
      const top = gear === KEY_GEARS.length - 1;
      el.textContent = `Växel ${gear + 1} · ${top ? 'topp' : KEY_GEARS[gear]}`;
    },
    /** A line of help that fades after a few seconds. */
    hint(text, ms = 6000) {
      hintEl.textContent = text;
      hintEl.classList.add('on');
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => hintEl.classList.remove('on'), ms);
    },
    update(car, world, frames, notch) {
      speedEl.textContent = String(Math.round(Math.abs(car.speed) * 3.6));
      if (notch !== undefined) showNotch(notch);
      if (tick++ % 10 === 0) {
        const road = world.roadAt(car.x, car.z);
        const street = road && road.n ? road.n : car.onRoad ? '' : car.sand ? 'på stranden' : 'utanför vägen';
        if (street !== lastStreet) {
          streetEl.textContent = street;
          lastStreet = street;
        }
        const near = world.landmarkNear(car.x, car.z);
        const place = near ? near.n : '';
        if (place !== lastPlace) {
          placeEl.textContent = place;
          lastPlace = place;
        }
        if (!fpsEl.hidden && frames) fpsEl.textContent = `${frames.fps} fps · ${frames.worstMs} ms worst`;
      }
    },
  };
}
