// The panel of a place (step 7 of the plan): it opens when the car stops in a place's ring. The place's icon, name
// and kind at the top ("påhittad" for a made-up one), then a button per thing it sells or offers with its price,
// and "Kör vidare" to drive on. Big buttons for a thumb; the words are Swedish.
import { PLACE_KINDS } from '../data/places.js';
import { kr } from './status.js';

export function createPlacePanel(root, { onAction, onClose } = {}) {
  const el = document.createElement('div');
  el.id = 'placePanel';
  el.dataset.ui = '';
  el.hidden = true;
  el.innerHTML = `
    <div class="head"><span class="icon"></span><div><b class="name"></b><small class="kind"></small></div></div>
    <div class="rows"></div>
    <button type="button" class="close">Kör vidare</button>`;
  root.appendChild(el);
  const icon = el.querySelector('.icon');
  const name = el.querySelector('.name');
  const kind = el.querySelector('.kind');
  const rowsEl = el.querySelector('.rows');
  let place = null;
  el.querySelector('.close').addEventListener('click', () => {
    api.hide();
    if (onClose) onClose(place);
  });
  // A finger on the panel never steers.
  el.addEventListener('pointerdown', (e) => e.stopPropagation());

  const api = {
    /**
     * Shows a place with its rows: { key, icon, label, note, price, disabled }. A tap on a row calls
     * onAction(key, place).
     */
    show(p, rows) {
      place = p;
      const info = PLACE_KINDS[p.kind] || { name: '', color: '#888', icon: '' };
      icon.textContent = info.icon;
      icon.style.background = info.color;
      name.textContent = p.name || info.name;
      kind.textContent = p.kindName || (p.madeUp ? `${info.name} · påhittad plats` : info.name);
      api.update(rows);
      el.hidden = false;
    },
    update(rows) {
      rowsEl.innerHTML = '';
      for (const r of rows) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'row';
        b.disabled = !!r.disabled;
        b.innerHTML = `<span class="ri"></span><span class="rt"><b></b><small></small></span><span class="rp"></span>`;
        b.querySelector('.ri').textContent = r.icon || '';
        b.querySelector('b').textContent = r.label;
        b.querySelector('small').textContent = r.note || '';
        // `gain`: money the row pays the player (the scrapyard), shown with a plus.
        b.querySelector('.rp').textContent = r.gain != null ? `+${kr(r.gain)}` : r.price != null ? kr(r.price) : r.go ? '›' : '';
        b.addEventListener('click', () => onAction && onAction(r.key, place));
        rowsEl.appendChild(b);
      }
    },
    hide() {
      el.hidden = true;
    },
    get open() {
      return !el.hidden;
    },
    get place() {
      return place;
    },
  };
  return api;
}
