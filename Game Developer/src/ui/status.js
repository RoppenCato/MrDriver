// What the player owns and how the car is, on screen while driving (step 5 of the plan): the money (top right, with
// "+570 kr" rising from it when paid), the level with its bar, the fuel and the car's condition as two small gauges
// (top left, under the menu), and toasts for news: a level up, a low tank, a challenge done. The words are Swedish.
import { xpForLevel } from '../data/economy.js';

export const kr = (n) => `${Math.round(n).toLocaleString('sv-SE')} kr`;

export function createStatus(root) {
  const el = document.createElement('div');
  el.id = 'wallet';
  el.innerHTML = `
    <div class="wallet"><b class="money">0 kr</b><div class="lvl"><span class="n">Nivå 1</span><i><em></em></i></div></div>
    <div class="gauges">
      <div class="g fuel"><span>⛽</span><i><em></em></i></div>
      <div class="g cond"><span>🔧</span><i><em></em></i></div>
    </div>
    <div class="toasts"></div>`;
  root.appendChild(el);
  const money = el.querySelector('.money');
  const lvl = el.querySelector('.lvl .n');
  const bar = el.querySelector('.lvl em');
  const fuel = el.querySelector('.fuel em');
  const cond = el.querySelector('.cond em');
  const toasts = el.querySelector('.toasts');
  let shownMoney = null;
  let moneyWidth = 0;
  let shownXp = null;
  let lvlTimer = 0;
  const lvlRow = el.querySelector('.lvl');

  function pop(text, kind = 'plus') {
    const p = document.createElement('div');
    p.className = `pop ${kind}`;
    p.textContent = text;
    // Into the row kept for them at the foot of the right column, so a pop never lies over the money or the gauges.
    (el.querySelector('.pops') || el.querySelector('.wallet')).appendChild(p);
    setTimeout(() => p.remove(), 1600);
  }

  return {
    /** Shows the state: money, level, the active car's fuel and condition. */
    show(state, car) {
      if (shownMoney !== state.money) {
        money.textContent = kr(state.money);
        shownMoney = state.money;
      }
      // The street's name at the top keeps clear of the money, however many digits it has (measured while it
      // shows: hidden it has no width).
      const w = money.offsetWidth;
      if (w && w !== moneyWidth) {
        moneyWidth = w;
        document.documentElement.style.setProperty('--money-w', `${w}px`);
      }
      lvl.textContent = `Nivå ${state.level}`;
      const a = xpForLevel(state.level);
      const b = xpForLevel(state.level + 1);
      bar.style.width = `${Math.max(0, Math.min(100, ((state.xp - a) / Math.max(1, b - a)) * 100))}%`;
      // A tidy screen (Robin, 2026-11-10: "a bit cluttery"): the level shows for a few seconds when it moves, the
      // fuel and the wear only when they need looking at (under 30% and 60%).
      if (shownXp !== null && shownXp !== state.xp) {
        lvlRow.classList.add('show');
        clearTimeout(lvlTimer);
        lvlTimer = setTimeout(() => lvlRow.classList.remove('show'), 5000);
      }
      shownXp = state.xp;
      fuel.parentElement.parentElement.classList.toggle('need', car.fuel < 0.3);
      cond.parentElement.parentElement.classList.toggle('need', car.condition < 0.6);
      fuel.style.width = `${Math.round(car.fuel * 100)}%`;
      fuel.parentElement.parentElement.classList.toggle('low', car.fuel < 0.15);
      cond.style.width = `${Math.round(car.condition * 100)}%`;
      cond.parentElement.parentElement.classList.toggle('low', car.condition < 0.5);
    },
    pop,
    /** A short message in the middle of the screen's top, gone after a few seconds. */
    toast(text, kind = 'info', ms = 3200) {
      // Three at most: an older one makes room.
      while (toasts.children.length >= 3) toasts.firstChild.remove();
      const t = document.createElement('div');
      t.className = `toast ${kind}`;
      t.textContent = text;
      toasts.appendChild(t);
      setTimeout(() => t.classList.add('out'), ms - 400);
      setTimeout(() => t.remove(), ms);
    },
    /** The big moment (a level up): a banner in the middle that grows in, with confetti, gone after two seconds. */
    celebrate(title, sub) {
      const c = document.createElement('div');
      c.className = 'celebrate';
      c.innerHTML = `<div class="cb"><b></b><small></small></div>`;
      c.querySelector('b').textContent = title;
      c.querySelector('small').textContent = sub;
      const bits = ['🎉', '⭐', '✨', '🎊', '💰'];
      for (let i = 0; i < 18; i++) {
        const s = document.createElement('span');
        s.className = 'confetti';
        s.textContent = bits[i % bits.length];
        s.style.left = `${5 + Math.random() * 90}%`;
        s.style.animationDelay = `${Math.random() * 0.5}s`;
        s.style.fontSize = `${16 + Math.random() * 16}px`;
        c.appendChild(s);
      }
      el.appendChild(c);
      setTimeout(() => c.remove(), 2600);
    },
    /** The rules' events as pops and toasts. */
    events(events) {
      for (const e of events) {
        if (e.t === 'earned' && e.amount > 0) pop(`+${kr(e.amount)}`);
        if (e.t === 'paid' && e.amount > 0) pop(`−${kr(e.amount)}`, 'minus');
        if (e.t === 'levelUp') this.toast(`Nivå ${e.level}! Nya bilar och uppdrag väntar.`, 'level', 4000);
        if (e.t === 'fuelLow') this.toast('Bensinen tar snart slut. Kör till en bensinstation.', 'warn', 4500);
        if (e.t === 'fuelEmpty') this.toast('Tanken är tom! Bilen kryper fram till närmaste mack.', 'warn', 5000);
        if (e.t === 'dailyDone') this.toast(`Dagens utmaning klar: ${e.text}`, 'level', 4000);
        if (e.t === 'goalDone') this.toast(`Uppdrag klart: ${e.text}. +${kr(e.reward)}`, 'level', 4000);
        if (e.t === 'refused') this.toast(e.reason, 'warn');
      }
    },
  };
}
