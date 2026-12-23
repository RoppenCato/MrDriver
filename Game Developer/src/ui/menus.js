// The menus (step 10 of the plan): the pause menu behind the ☰ button, and the settings. Big buttons, a few things
// a screen, made for a thumb. The words are Swedish.
import { QUALITY } from '../view/quality.js';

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

/** The pause menu: back to the road, onto the road when stuck, the map, the jobs, your cars, the settings, the start screen. */
export function createPauseMenu(handlers) {
  const el = sheet('pauseMenu');
  const items = [
    ['resume', '▶️', 'Fortsätt köra'],
    ['rescue', '🛟', 'Till vägen'],
    ['map', '🗺️', 'Karta'],
    ['jobs', '💼', 'Jobb och gatulopp'],
    ['cars', '🚗', 'Dina bilar'],
    ['achievements', '🏆', 'Utmaningar'],
    ['range', '🧪', 'Testbanan'],
    ['settings', '⚙️', 'Inställningar'],
    ['start', '🏠', 'Till startskärmen'],
  ];
  el.innerHTML = `<div class="sh"><b>Paus</b></div><div class="grid">${items.map(([k, i, n]) => `<button type="button" data-k="${k}"><span>${i}</span>${n}</button>`).join('')}</div>`;
  el.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
    el.hidden = true;
    const fn = handlers[b.dataset.k];
    if (fn) fn();
  }));
  return {
    show() {
      el.hidden = false;
    },
    hide() {
      el.hidden = true;
    },
    get open() {
      return !el.hidden;
    },
  };
}

/**
 * The settings: the sound's three volumes, the quality, touch or tilt steering and how sensitive, fuel and wear on
 * or off, the backup code out and in, starting over, the log. `get()` gives the settings, `set(patch)` saves a change;
 * `session` for the backup code and the reset.
 */
/**
 * The sky held at an hour, to show the town by day, evening or night (Robin, 2026-12-23: "I wanna show what it looks
 * like in the night. Can you add to the settings so i can jump to day/night?"). Only what is seen: the game's own
 * clock (the rent, the days) runs on, and the hold is not saved. The hours are mine.
 */
export const SKY_HOURS = [['clock', 'Klockan'], ['13', 'Dag'], ['20.5', 'Kväll'], ['23.5', 'Natt']];

export function createSettings({ get, set, session, onLog, onClose, onTilt, sky, onSky }) {
  const el = sheet('settings');
  let resetArmed = 0;

  function render() {
    const s = get();
    const seg = (key, options, value) => `<div class="seg">${options.map(([v, n]) => `<button type="button" data-set="${key}" data-v="${v}" class="${String(value) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    const slider = (key, label, value, min = 0, max = 1, stepV = 0.05) => `<label class="slider"><span>${label}</span><input type="range" data-slide="${key}" min="${min}" max="${max}" step="${stepV}" value="${value}"></label>`;
    el.innerHTML = `
      <div class="sh"><b>Inställningar</b><button type="button" class="x">Klar</button></div>
      <h4>Ljud</h4>
      ${slider('volume.master', 'Allt ljud', s.volume.master)}
      ${slider('volume.music', 'Musik', s.volume.music)}
      ${slider('volume.sfx', 'Bilen och stan', s.volume.sfx)}
      <p class="note">Musik när du kör:</p>
      ${seg('song', [['solsken', 'Solsken'], ['kvall', 'Kvällstur'], ['landsvag', 'Landsväg'], ['off', 'Av']], s.song || 'solsken')}
      <h4>Grafik</h4>
      ${seg('quality', [['auto', 'Auto'], ...Object.keys(QUALITY).map((k) => [k, QUALITY[k].name])], s.quality)}
      <h4>Tid på dygnet</h4>
      <div class="seg">${SKY_HOURS.map(([v, n]) => `<button type="button" data-sky="${v}" class="${String(sky ? sky() : 'clock') === v ? 'on' : ''}">${n}</button>`).join('')}</div>
      <p class="note">Hoppa till dag, kväll eller natt för att se hur stan ser ut. Klockan står still där tills du väljer Klockan igen.</p>
      <h4>Kontroller</h4>
      ${seg('controls', [['stick', 'Spak'], ['pedals', 'Pedaler']], s.controls)}
      <p class="note">Spak: en tumme på spaken längst ner. Högre upp kör fortare, längst ner backar du, åt sidan svänger du. Pedaler: tryck GAS och BROMS, styr med resten av skärmen.</p>
      <p class="note">Spakens plats:</p>
      ${seg('stickSide', [['left', 'Vänster'], ['middle', 'Mitten'], ['right', 'Höger']], s.stickSide)}
      <h4>Navigering</h4>
      ${seg('navMode', [['full', 'Hel'], ['simple', 'Enkel'], ['off', 'Av']], s.navMode)}
      <p class="note">Hel: blå linje på vägen och svängskylt. Enkel: bara skylten när du ska svänga. Av: ingen hjälp, målet lyser ändå.</p>
      <h4>Styrning</h4>
      ${seg('steering', [['touch', 'Med fingret'], ['tilt', 'Luta telefonen']], s.steering)}
      ${slider('sensitivity', 'Känslighet', s.sensitivity, 0.5, 1.5, 0.05)}
      <h4>Bensin och slitage</h4>
      ${seg('fuelWear', [['true', 'På'], ['false', 'Av']], s.fuelWear)}
      <p class="note">Av: tanken tar aldrig slut och bilen blir aldrig smutsig eller skadad.</p>
      <h4>Spara och flytta</h4>
      <div class="row2"><button type="button" class="export">📋 Visa sparkod</button><button type="button" class="import">📥 Läs in sparkod</button></div>
      <textarea class="code" hidden rows="4" spellcheck="false" placeholder="Klistra in en sparkod här (MRD1:…)"></textarea>
      <button type="button" class="doImport" hidden>Läs in</button>
      <p class="note">Med sparkoden kan du flytta spelet till en annan telefon.</p>
      <h4>Annat</h4>
      <div class="row2"><button type="button" class="log">Logg och prestanda</button><button type="button" class="reset">Börja om</button></div>`;
    el.querySelector('.x').addEventListener('click', () => {
      el.hidden = true;
      if (onClose) onClose();
    });
    el.querySelectorAll('[data-set]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.set;
      let v = b.dataset.v;
      if (key === 'fuelWear') v = v === 'true';
      if (key === 'steering' && v === 'tilt' && onTilt) onTilt();
      set({ [key]: v });
      render();
    }));
    el.querySelectorAll('[data-sky]').forEach((b) => b.addEventListener('click', () => {
      if (onSky) onSky(b.dataset.sky);
      render();
    }));
    el.querySelectorAll('[data-slide]').forEach((inp) => inp.addEventListener('input', () => {
      const key = inp.dataset.slide;
      const v = Number(inp.value);
      if (key.startsWith('volume.')) set({ volume: { ...get().volume, [key.slice(7)]: v } });
      else set({ [key]: v });
    }));
    const code = el.querySelector('.code');
    const doImport = el.querySelector('.doImport');
    el.querySelector('.export').addEventListener('click', async () => {
      code.hidden = false;
      doImport.hidden = true;
      code.value = session.exportCode();
      code.select();
      try {
        await navigator.clipboard.writeText(code.value);
        el.querySelector('.export').textContent = '✅ Kopierad';
      } catch {
        // No clipboard: the code stands selected in the box to copy by hand.
      }
    });
    el.querySelector('.import').addEventListener('click', () => {
      code.hidden = false;
      doImport.hidden = false;
      code.value = '';
      code.focus();
    });
    doImport.addEventListener('click', () => {
      if (session.importCode(code.value.trim())) {
        doImport.textContent = '✅ Inläst';
      } else doImport.textContent = 'Fel kod: försök igen';
    });
    el.querySelector('.log').addEventListener('click', () => onLog && onLog());
    el.querySelector('.reset').addEventListener('click', (e) => {
      if (Date.now() - resetArmed < 3000) {
        session.reset();
        e.target.textContent = 'Nytt spel';
        resetArmed = 0;
      } else {
        resetArmed = Date.now();
        e.target.textContent = 'Säker? Tryck igen';
      }
    });
  }

  return {
    show() {
      render();
      el.hidden = false;
    },
    hide() {
      el.hidden = true;
    },
    get open() {
      return !el.hidden;
    },
  };
}
