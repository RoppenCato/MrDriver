// The map select screen: one card per town from towns/index.json; a tap starts the drive. A new town is one
// line in tools/towns.config.mjs and `npm run town <id>`; this screen reads whatever the index lists. A button opens
// the log panel (frames and errors) for Robin's phone.

export function createMenu(root, { onPick, onLog, onContinue, onCars, onSettings }) {
  const list = root.querySelector('#towns');
  const status = root.querySelector('#menuStatus');
  const logBtn = root.querySelector('#logBtn');
  if (logBtn && onLog) logBtn.addEventListener('click', onLog);
  // The start screen (step 10): drive on where you were, your cars, the settings.
  const cont = root.querySelector('#continueBtn');
  if (cont && onContinue) cont.addEventListener('click', onContinue);
  const cars = root.querySelector('#carsBtn');
  if (cars && onCars) cars.addEventListener('click', onCars);
  const settingsBtn = root.querySelector('#settingsBtn');
  if (settingsBtn && onSettings) settingsBtn.addEventListener('click', onSettings);

  return {
    /** The big button's words ("Kör i Norrköping", "Fortsätt köra"). */
    setContinue(text) {
      if (cont) cont.textContent = text;
    },
    setTowns(towns) {
      list.textContent = '';
      for (const t of towns) {
        // (A part of another town, Key West of Miami, is not listed: he drives there from the town.)
        if (t.of) continue;
        const parts = towns.filter((o) => o.of === t.id).map((o) => o.name);
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'town';
        card.dataset.ui = '';
        const km2 = ((t.radius * 2) ** 2 / 1e6).toFixed(1).replace('.', ',');
        card.innerHTML = `<span class="name"></span><span class="meta"></span>`;
        card.querySelector('.name').textContent = t.name;
        card.querySelector('.meta').textContent = parts.length ? `Med ${parts.slice(0, -1).join(', ')}${parts.length > 1 ? ' och ' : ''}${parts[parts.length - 1]}: välj var du börjar, eller kör dit på vägen` : `${km2} km² · ${t.stats.roads} gator · ${t.stats.buildings} hus`;
        card.addEventListener('click', () => onPick(t.id));
        list.appendChild(card);
        // A town with parts: under its card, where to start (Robin, 2026-11-30: "Maybe you can choose in the menu?").
        if (parts.length) {
          const row = document.createElement('div');
          row.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin:-4px 0 10px;';
          for (const o of [t, ...towns.filter((x) => x.of === t.id)]) {
            const b = document.createElement('button');
            b.type = 'button';
            b.dataset.ui = '';
            b.className = 'town-part';
            b.textContent = o.name;
            b.style.cssText = 'flex:1 1 40%;padding:10px 8px;border:0;border-radius:12px;background:rgba(255,255,255,0.14);color:#fff;font:600 15px system-ui,sans-serif;';
            b.addEventListener('click', () => onPick(o.id));
            row.appendChild(b);
          }
          list.appendChild(row);
        }
      }
      if (!towns.length) status.textContent = 'Inga städer än: kör `npm run towns` i Game Developer-mappen.';
    },
    show() {
      root.hidden = false;
    },
    hide() {
      root.hidden = true;
    },
    say(text) {
      status.textContent = text;
    },
  };
}
