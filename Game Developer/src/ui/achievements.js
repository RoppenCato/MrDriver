// The achievements' screen (Robin, 2026-11-21: goals and challenges, some of which give vehicles): every goal in
// its group with how far he is, what it gives, and for a hidden vehicle a hint of where to look. Opened from the
// pause menu and from the start screen. The words are Swedish; the goals are data/achievements.js.
import { achievementProgress } from '../data/achievements.js';
import { CAR_BY_ID } from '../data/cars.js';

const kr = (n) => `${Math.round(n).toLocaleString('sv-SE')} kr`;
const num = (n) => Math.round(n).toLocaleString('sv-SE');

export function createAchievementsUi({ session, onClose } = {}) {
  const el = document.createElement('div');
  el.id = 'achievements';
  el.className = 'sheet';
  el.dataset.ui = '';
  el.hidden = true;
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.body.appendChild(el);

  function render() {
    const list = achievementProgress(session.state);
    const done = list.filter((a) => a.done).length;
    const groups = [...new Set(list.map((a) => a.group))];
    const row = (a) => {
      const car = a.unlock ? CAR_BY_ID[a.unlock] : null;
      const name = a.name || (car ? car.name : '');
      const reward = car ? `🔓 ${car.name}` : `+${kr(a.money)}`;
      const sub = a.done ? (car ? `Finns i bilhallen för ${kr(car.price)}` : 'Klar!') : a.hint ? `${a.text}. ${a.hint}` : a.text;
      return `<div class="ach ${a.done ? 'done' : ''}">
        <span class="ai">${a.done ? '✅' : a.icon}</span>
        <span class="at"><b>${name}</b><small>${sub}</small><i><em style="width:${Math.min(100, (a.n / a.goal) * 100)}%"></em></i></span>
        <span class="ar"><b>${reward}</b><small>${num(a.n)} / ${num(a.goal)}</small></span>
      </div>`;
    };
    el.innerHTML = `
      <div class="sh"><b>Utmaningar</b><button type="button" class="x">Stäng</button></div>
      <p class="achSum">${done} av ${list.length} klara. Fordon du låser upp köper du sedan i bilhallen.</p>
      ${groups.map((g) => `<h4>${g}</h4>${list.filter((a) => a.group === g).map(row).join('')}`).join('')}`;
    el.querySelector('.x').addEventListener('click', () => {
      el.hidden = true;
      if (onClose) onClose();
    });
  }

  return {
    show() {
      render();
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
