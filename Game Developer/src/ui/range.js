// The test ground's panel (Robin, 2026-11-21: a driving range "to test your vehicles", with "options with some
// ramps and stuff to jump or skate"; 2026-12-22: the vehicles "cathegoriesed and easy to browse through"): which
// layout stands on the ground, which vehicle he drives there, and the way out. Opened by the ground's own button.
// The vehicles are in groups, one group on screen at a time, picked from a row of tabs; it opens on the group of
// the vehicle he is in. The groups and their order are mine. The words are Swedish.
import { RANGE_LAYOUTS } from '../sim/range.js';
import { CAR_CLASSES } from '../data/cars.js';

/** The groups of the picker: [id, name, the classes in it]. "Mina" is what he owns. */
export const RANGE_GROUPS = [
  ['mine', '⭐ Mina', null],
  ['daily', '🚗 Vardag', ['small', 'hatch', 'hot', 'estate', 'electric']],
  ['classic', '🕰️ Klassiker', ['classic']],
  ['sport', '🏎️ Sport', ['sports', 'race', 'rocket']],
  ['super', '🔥 Superbilar', ['super']],
  ['big', '🚙 Stora', ['suv', 'jeep', 'van', 'bus', 'limo', 'monster', 'tractor', 'police']],
  ['two', '🏍️ Två hjul', ['mc', 'moped', 'spyder', 'trike', 'bike', 'kick', 'board']],
  ['fun', '🎉 Skoj', ['kart', 'quad', 'buggy', 'slingshot', 'golf', 'mower', 'cart']],
];

/** The skate park's groups (Robin, 2026-12-22: there "only what makes sense, like skate, bike etc"). */
export const SKATE_GROUPS = [
  ['mine', '⭐ Mina', null],
  ['board', '🛹 Brädor', ['board']],
  ['bike', '🚲 Cyklar', ['bike']],
  ['kick', '🛴 Sparkcyklar', ['kick']],
];

/** The vehicles of a group, and the group a vehicle is shown in first (its own; "Mina" holds it too if owned). */
export function rangeGroupOf(v, groups = RANGE_GROUPS) {
  const g = groups.find(([, , cls]) => cls && cls.includes(v.cls));
  return g ? g[0] : groups[groups.length - 1][0];
}
export function rangeGroup(vehicles, group, groups = RANGE_GROUPS) {
  return vehicles.filter((v) => (group === 'mine' ? v.owned : rangeGroupOf(v, groups) === group));
}

const groupOf = rangeGroupOf;
const groupIn = rangeGroup;

export function createRangeUi({ onLayout, onVehicle, onRestart, onLeave, onClose } = {}) {
  const el = document.createElement('div');
  el.id = 'rangePanel';
  el.className = 'sheet';
  el.dataset.ui = '';
  el.hidden = true;
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.body.appendChild(el);
  let group = null;

  return {
    /** `vehicles`: [{ id, name, cls, owned }]; `layout` and `vehicle` what is on now. */
    show({ vehicles, layout, vehicle, skate = false }) {
      const groups = skate ? SKATE_GROUPS : RANGE_GROUPS;
      const rangeGroupOf = (v) => groupOf(v, groups);
      const rangeGroup = (list, g) => groupIn(list, g, groups);
      if (group && !groups.some((g) => g[0] === group)) group = null;
      const now = vehicles.find((v) => v.id === vehicle);
      if (!group || !rangeGroup(vehicles, group).length) group = now ? rangeGroupOf(now) : 'mine';
      const row = (v) => `<button type="button" class="rv ${v.id === vehicle ? 'on' : ''}" data-v="${v.id}"><b>${v.name}</b><small>${CAR_CLASSES[v.cls].name}${v.owned ? ' · din' : ''}</small></button>`;
      const tabs = groups.map(([id, name]) => [id, name, rangeGroup(vehicles, id).length]).filter((t) => t[2] > 0);
      el.innerHTML = `
        <div class="sh"><b>${skate ? 'Skateparken' : 'Testbanan'}</b><button type="button" class="x">Stäng</button></div>
        <p class="rsum">Här kostar inget: ingen bensin, inga skador, ingen klocka.</p>
        ${skate ? '' : `<h4>Banan</h4>
        <div class="seg">${Object.entries(RANGE_LAYOUTS).map(([k, n]) => `<button type="button" data-l="${k}" class="${k === layout ? 'on' : ''}">${n}</button>`).join('')}</div>`}
        <h4>Fordon${now ? `: <span class="rnow">${now.name}</span>` : ''}</h4>
        <div class="rtabs">${tabs.map(([id, name, n]) => `<button type="button" data-g="${id}" class="${id === group ? 'on' : ''}">${name} <i>${n}</i></button>`).join('')}</div>
        <div class="rgrid"></div>
        <div class="rbtns"><button type="button" class="restart">↩︎ Tillbaka till starten</button><button type="button" class="leave">${skate ? 'Lämna parken' : 'Lämna testbanan'}</button></div>`;
      const grid = el.querySelector('.rgrid');
      const fill = () => {
        grid.innerHTML = rangeGroup(vehicles, group).map(row).join('');
        grid.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => {
          el.hidden = true;
          if (onVehicle) onVehicle(b.dataset.v);
        }));
        el.querySelectorAll('[data-g]').forEach((b) => b.classList.toggle('on', b.dataset.g === group));
      };
      fill();
      el.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => {
        group = b.dataset.g;
        fill();
      }));
      const on = el.querySelector('.rtabs .on');
      if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' });
      const close = () => {
        el.hidden = true;
        if (onClose) onClose();
      };
      el.querySelector('.x').addEventListener('click', close);
      el.querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => {
        el.hidden = true;
        if (onLayout) onLayout(b.dataset.l);
      }));
      el.querySelector('.restart').addEventListener('click', () => {
        el.hidden = true;
        if (onRestart) onRestart();
      });
      el.querySelector('.leave').addEventListener('click', () => {
        el.hidden = true;
        if (onLeave) onLeave();
      });
      el.hidden = false;
      el.scrollTop = 0;
    },
    hide() {
      el.hidden = true;
    },
    get open() {
      return !el.hidden;
    },
  };
}
