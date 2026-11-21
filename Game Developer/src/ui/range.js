// The test ground's panel (Robin, 2026-11-21: a driving range "to test your vehicles", with "options with some
// ramps and stuff to jump or skate"): which layout stands on the ground, which vehicle he drives there, and the
// way out. Opened by the ground's own button. The words are Swedish.
import { RANGE_LAYOUTS } from '../sim/range.js';
import { CAR_CLASSES } from '../data/cars.js';

export function createRangeUi({ onLayout, onVehicle, onRestart, onLeave, onClose } = {}) {
  const el = document.createElement('div');
  el.id = 'rangePanel';
  el.className = 'sheet';
  el.dataset.ui = '';
  el.hidden = true;
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.body.appendChild(el);

  return {
    /** `vehicles`: [{ id, name, cls, owned }]; `layout` and `vehicle` what is on now. */
    show({ vehicles, layout, vehicle }) {
      const row = (v) => `<button type="button" class="rv ${v.id === vehicle ? 'on' : ''}" data-v="${v.id}"><b>${v.name}</b><small>${CAR_CLASSES[v.cls].name}${v.owned ? ' · din' : ''}</small></button>`;
      el.innerHTML = `
        <div class="sh"><b>Testbanan</b><button type="button" class="x">Stäng</button></div>
        <p class="rsum">Här kostar inget: ingen bensin, inga skador, ingen klocka.</p>
        <h4>Banan</h4>
        <div class="seg">${Object.entries(RANGE_LAYOUTS).map(([k, n]) => `<button type="button" data-l="${k}" class="${k === layout ? 'on' : ''}">${n}</button>`).join('')}</div>
        <h4>Fordon</h4>
        <div class="rgrid">${vehicles.map(row).join('')}</div>
        <div class="rbtns"><button type="button" class="restart">↩︎ Tillbaka till starten</button><button type="button" class="leave">Lämna testbanan</button></div>`;
      const close = () => {
        el.hidden = true;
        if (onClose) onClose();
      };
      el.querySelector('.x').addEventListener('click', close);
      el.querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => {
        el.hidden = true;
        if (onLayout) onLayout(b.dataset.l);
      }));
      el.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', () => {
        el.hidden = true;
        if (onVehicle) onVehicle(b.dataset.v);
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
