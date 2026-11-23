// The jobs on screen (step 8 of the plan): the job button (left, under the minimap), the job board (jobs near you,
// the street races, the day's challenges), the job card while a job runs (top right: what to do, the clock), the
// countdown before a race, and the job-done sheet with its stars and its pay. The words are Swedish.
import { JOB_KINDS, RACE, TOUR_KINDS } from '../sim/jobs.js';
import { kr } from './status.js';

export const clock = (s) => {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

function sheet(id) {
  const el = document.createElement('div');
  el.id = id;
  el.className = 'sheet';
  el.dataset.ui = '';
  el.hidden = true;
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.body.appendChild(el);
  return el;
}

export function createJobUi(hudRoot, { onOpenBoard, onTake, onRace, onCancel, onCloseBoard, onDoneClose, onMore } = {}) {
  // The button.
  const button = document.createElement('button');
  button.id = 'jobBtn';
  button.type = 'button';
  button.dataset.ui = '';
  button.innerHTML = '<span>💼</span><small>Jobb</small>';
  button.addEventListener('pointerdown', (e) => e.stopPropagation());
  button.addEventListener('click', () => onOpenBoard && onOpenBoard());
  hudRoot.appendChild(button);

  // The card while a job runs.
  const card = document.createElement('div');
  card.id = 'jobCard';
  card.dataset.ui = '';
  card.hidden = true;
  card.innerHTML = '<span class="ji"></span><div class="jt"><b></b><small></small></div><span class="jc"></span><button type="button" class="jx" aria-label="Avbryt">✕</button>';
  card.addEventListener('pointerdown', (e) => e.stopPropagation());
  hudRoot.appendChild(card);
  let cancelArmed = 0;
  card.querySelector('.jx').addEventListener('click', () => {
    // Two taps to cancel: the first asks.
    if (Date.now() - cancelArmed < 2500) {
      cancelArmed = 0;
      if (onCancel) onCancel();
    } else {
      cancelArmed = Date.now();
      card.querySelector('small').textContent = 'Tryck ✕ igen för att avbryta';
    }
  });

  const count = document.createElement('div');
  count.id = 'countdown';
  count.hidden = true;
  hudRoot.appendChild(count);

  const board = sheet('jobBoard');
  const done = sheet('jobDone');

  return {
    /** The board: the jobs near the car, the races with the best times, the day's challenges, the locked kinds. */
    showBoard({ jobs, races, best, daily, level }) {
      const rows = jobs.map((j, i) => {
        const K = JOB_KINDS[j.kind] || TOUR_KINDS[j.kind];
        if (j.tour) return `<button type="button" class="row" data-job="${i}"><span class="ri">${K.icon}</span><span class="rt"><b>${K.name}</b><small>${j.kind === 'mow' ? `${j.metres} m gräs i ${j.from.name}` : `${j.stops.length} stopp, först ${j.from.name}`} · ${String(j.km).replace('.', ',')} km</small></span><span class="rp">≈ ${kr(j.pay)}</span></button>`;
        const what = j.kind === 'taxi' ? `${j.who} till ${j.to.name}` : j.kind === 'cardelivery' ? `En kunds bil till ${j.to.name}` : `Till ${j.to.name}`;
        return `<button type="button" class="row" data-job="${i}"><span class="ri">${K.icon}</span><span class="rt"><b>${K.name}: ${what}</b><small>Från ${j.from.name || ''} · ${String(j.km).replace('.', ',')} km · ${clock(j.limit)}</small></span><span class="rp">≈ ${kr(j.pay)}</span></button>`;
      });
      // A course in three kinds (Robin, 2026-11-20): against the clock, against one car, against five.
      const raceRows = races.map((r, i) => {
        const b = best[r.id];
        const locked = level < RACE.level;
        const off = locked ? 'disabled' : '';
        return `<div class="race"><b>${RACE.icon} ${r.name}</b><small>${String(Math.round(r.length / 100) / 10).replace('.', ',')} km · ${locked ? `öppnas på nivå ${RACE.level}` : b ? `ditt bästa ${clock(b)} · mål ${clock(r.par)}` : `mål ${clock(r.par)}`}</small><div class="modes"><button type="button" data-race="${i}" data-mode="clock" ${off}>⏱ Mot klockan<small>ditt spöke</small></button><button type="button" data-race="${i}" data-mode="duel" ${off}>🚗 Duell<small>en bil · lön +30 %</small></button><button type="button" data-race="${i}" data-mode="pack" ${off}>🏁 Fem bilar<small>lön +60 %</small></button></div></div>`;
      });
      const locked = Object.entries(JOB_KINDS).filter(([, K]) => K.level > level).map(([, K]) => `${K.icon} ${K.name} på nivå ${K.level}`);
      const dailyRows = (daily || []).map((d) => `<div class="daily ${d.claimed ? 'done' : ''}"><span>${d.claimed ? '✅' : '🎯'} ${d.text}</span><i><em style="width:${Math.min(100, (d.done / d.n) * 100)}%"></em></i><small>${d.claimed ? 'Klar!' : `+${kr(d.reward)}`}</small></div>`);
      board.innerHTML = `
        <div class="sh"><b>Jobb</b><button type="button" class="x">Stäng</button></div>
        <h4>Nära dig</h4>${rows.join('') || '<p class="empty">Inga jobb just nu. Kör en bit och titta igen.</p>'}
        ${locked.length ? `<p class="locked">${locked.join(' · ')}</p>` : ''}
        <h4>Gatulopp</h4>${raceRows.join('')}
        <h4>Dagens utmaningar</h4>${dailyRows.join('')}`;
      board.querySelector('.x').addEventListener('click', () => {
        board.hidden = true;
        if (onCloseBoard) onCloseBoard();
      });
      board.querySelectorAll('[data-job]').forEach((b) => b.addEventListener('click', () => {
        board.hidden = true;
        if (onTake) onTake(jobs[Number(b.dataset.job)]);
      }));
      board.querySelectorAll('[data-race]').forEach((b) => b.addEventListener('click', () => {
        board.hidden = true;
        if (onRace) onRace(races[Number(b.dataset.race)], b.dataset.mode || 'clock');
      }));
      board.hidden = false;
    },
    hideBoard() {
      board.hidden = true;
    },
    get boardOpen() {
      return !board.hidden;
    },
    /** The card: icon, what to do, a smaller line, the clock (red when over the time). */
    card(icon, title, sub, seconds, over) {
      card.hidden = false;
      card.querySelector('.ji').textContent = icon;
      card.querySelector('b').textContent = title;
      if (!cancelArmed || Date.now() - cancelArmed > 2500) {
        cancelArmed = 0;
        card.querySelector('small').textContent = sub;
      }
      const c = card.querySelector('.jc');
      c.textContent = seconds == null ? '' : clock(seconds);
      c.classList.toggle('over', !!over);
    },
    hideCard() {
      card.hidden = true;
    },
    countdown(text) {
      count.hidden = !text;
      count.textContent = text || '';
    },
    /** The sheet after a job: the stars, the pay, the time, the hits; "Fler jobb" and "Kör vidare". */
    showDone({ icon, title, stars, amount, tip, xp, seconds, limit, hits, best, note, fast }) {
      const starHtml = [0, 1, 2].map((i) => `<span class="star ${i < stars ? 'on' : ''}" style="animation-delay:${0.15 + i * 0.22}s">★</span>`).join('');
      done.innerHTML = `
        <div class="dh">${icon} ${title}</div>
        <div class="stars">${starHtml}</div>
        <div class="pay">+${kr(amount)}</div>
        ${fast ? '<div class="tip fast">⚡ Bonus +50 %: framme på halva tiden!</div>' : ''}
        ${tip ? `<div class="tip">varav dricks ${kr(tip)}</div>` : ''}
        <div class="facts"><span>⏱ ${clock(seconds)}${limit ? ` av ${clock(limit)}` : ''}</span><span>⭐ +${xp} XP</span></div>
        ${best ? `<div class="best">${best}</div>` : ''}
        ${note ? `<div class="note">${note}</div>` : ''}
        <div class="btns"><button type="button" class="more">Fler jobb</button><button type="button" class="go">Kör vidare</button></div>`;
      done.querySelector('.more').addEventListener('click', () => {
        done.hidden = true;
        if (onMore) onMore();
      });
      done.querySelector('.go').addEventListener('click', () => {
        done.hidden = true;
        if (onDoneClose) onDoneClose();
      });
      done.hidden = false;
    },
    get doneOpen() {
      return !done.hidden;
    },
    showButton(on) {
      button.hidden = !on;
    },
  };
}
