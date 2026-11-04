// The map select screen: one card per town from towns/index.json; a tap starts the drive. A new town is one
// line in tools/towns.config.mjs and `npm run town <id>`; this screen reads whatever the index lists. A button opens
// the log panel (frames and errors) for Robin's phone.

export function createMenu(root, { onPick, onLog }) {
  const list = root.querySelector('#towns');
  const status = root.querySelector('#status');
  const logBtn = root.querySelector('#logBtn');
  if (logBtn && onLog) logBtn.addEventListener('click', onLog);

  return {
    setTowns(towns) {
      list.textContent = '';
      for (const t of towns) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'town';
        card.dataset.ui = '';
        const km2 = ((t.radius * 2) ** 2 / 1e6).toFixed(1).replace('.', ',');
        card.innerHTML = `<span class="name"></span><span class="meta"></span>`;
        card.querySelector('.name').textContent = t.name;
        card.querySelector('.meta').textContent = `${km2} km² · ${t.stats.roads} gator · ${t.stats.buildings} hus`;
        card.addEventListener('click', () => onPick(t.id));
        list.appendChild(card);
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
