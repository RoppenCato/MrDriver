// "Butik": the shop that is always there (Robin, 2026-11-20: "you have a shop you can always access to buy cars, or
// upgrade parts of the cars you own"), and the tasks that pay ("There needs to be a good gameloop. That you get
// money doing things."). One sheet, opened from the money top right, from ☰ and with the B key, wherever he is, on
// foot or in any car: the three doors (the dealer, the garage, his cars: the showrooms the places open too), the
// three tasks running with how far each has come and what it pays, and a line on what else pays. Swedish.
import { kr } from './status.js';

export function createStore({ onPick, onClose } = {}) {
  const el = document.createElement('div');
  el.id = 'store';
  el.className = 'sheet';
  el.dataset.ui = '';
  el.hidden = true;
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.body.appendChild(el);
  const close = () => {
    el.hidden = true;
    if (onClose) onClose();
  };

  return {
    /**
     * Shows the shop for a save: its money, level and tasks. `car` names the car the garage works on (the active
     * one); `note` is a line under the doors (where a bought car turns up).
     */
    show(state, car, note = '') {
      const doors = [
        ['dealer', '🚗', 'Bilhallen', 'Köp en ny bil'],
        ['garage', '🔧', 'Verkstan', `Motor, däck, bromsar, kofångare, lack och fälgar${car ? ` till din ${car}` : ''}`],
        ['cars', '🅿️', 'Dina bilar', `Byt bil eller sälj · du har ${state.cars.length}`],
        ['jobs', '💼', 'Jobb och lopp', 'Kör taxi och bud som betalar per resa, och gatulopp på tid. Du behöver sitta i en bil'],
      ];
      el.innerHTML = `
        <div class="sh"><b>Butik</b><button type="button" class="x">Tillbaka</button></div>
        <div class="have"><b>${kr(state.money)}</b><span>Nivå ${state.level}</span></div>
        <div class="doors">${doors.map(([k, icon, name, text]) => `<button type="button" class="door" data-k="${k}"><span class="di">${icon}</span><span class="dt"><b>${name}</b><small>${text}</small></span><span class="dg">›</span></button>`).join('')}</div>
        ${note ? `<p class="note">${note}</p>` : ''}
        <h4>Uppdrag som ger pengar</h4>
        <div class="goals">${(state.goals || []).map((g) => `<div class="goal"><div class="gl"><span>${g.text}</span><b>+${kr(g.reward)}</b></div><i><em style="width:${Math.round((g.done / g.n) * 100)}%"></em></i><small>${g.done} av ${g.n}</small></div>`).join('')}</div>
        <p class="note">Så tjänar du pengar: slå utomjordingar (en slagen våg ger bonus), kör taxi och bud, vinn gatulopp på tid, hitta gömda sedelbuntar till fots i parker och på gångvägar, och sälj bilar på Skroten.</p>`;
      el.querySelector('.x').addEventListener('click', close);
      el.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
        el.hidden = true;
        if (onPick) onPick(b.dataset.k);
      }));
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

/** The task to show on the screen while playing: the one nearest done (the first of them when none is begun). */
export function nearestGoal(goals = []) {
  let best = null;
  for (const g of goals) if (!best || g.done / g.n > best.done / best.n) best = g;
  return best;
}
