// The estate agent's list (step 11 of the plan): the houses and flats for sale in town, with their size, how far
// away, the rent a day and the price; "Visa vägen" sets the GPS there, "Köp" buys it on the spot. Swedish words.
import { kr } from './status.js';
import { houseIncome } from '../data/economy.js';

export function createHouseList({ onRoute, onBuy, onClose }) {
  const el = document.createElement('div');
  el.id = 'houseList';
  el.className = 'sheet';
  el.dataset.ui = '';
  el.hidden = true;
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.body.appendChild(el);

  return {
    /** Shows the houses for sale (places of kind 'house'), the money, and the car (for the distance). */
    show(houses, money, car, owned) {
      const near = houses.slice().sort((a, b) => Math.hypot(a.sx - car.x, a.sz - car.z) - Math.hypot(b.sx - car.x, b.sz - car.z));
      const dist = (h) => {
        const d = Math.hypot(h.sx - car.x, h.sz - car.z);
        return d > 950 ? `${(d / 1000).toFixed(1).replace('.', ',')} km bort` : `${Math.round(d / 50) * 50} m bort`;
      };
      el.innerHTML = `
        <div class="sh"><b>Till salu</b><button type="button" class="x">Stäng</button></div>
        <p class="note">Ett hem ger dig en startplats, två garageplatser till och lite hyra varje dag. Du äger ${owned} ${owned === 1 ? 'hem' : 'hem'}.</p>
        ${near.map((h, i) => `<div class="house"><div class="hi">${h.flat ? '🏢' : '🏡'}</div><div class="ht"><b>${h.name}</b><small>${h.flat ? 'Lägenhet' : 'Hus'} · ${h.area} m² · ${dist(h)} · ${kr(houseIncome(h.price))}/dag</small></div><div class="hp">${kr(h.price)}</div><div class="hb"><button type="button" data-route="${i}">Visa vägen</button><button type="button" data-buy="${i}" ${money < h.price ? 'disabled' : ''}>Köp</button></div></div>`).join('') || '<p class="empty">Inget till salu just nu.</p>'}`;
      el.querySelector('.x').addEventListener('click', () => {
        el.hidden = true;
        if (onClose) onClose();
      });
      el.querySelectorAll('[data-route]').forEach((b) => b.addEventListener('click', () => {
        el.hidden = true;
        onRoute(near[Number(b.dataset.route)]);
      }));
      el.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => {
        el.hidden = true;
        onBuy(near[Number(b.dataset.buy)]);
      }));
      el.hidden = false;
    },
    hide() {
      el.hidden = true;
    },
  };
}
