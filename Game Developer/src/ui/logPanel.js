// The frame log and the error log, readable on the phone (step 2 of the plan): frames per second (average and the
// worst frame), the quality level, what the GPU drew last frame, the tiles shown, the errors; "Kopiera" copies a
// text report to send. Opened from the start screen.

export function createLogPanel(root, { report }) {
  const el = document.createElement('div');
  el.id = 'logPanel';
  el.hidden = true;
  el.dataset.ui = '';
  el.innerHTML = `
    <div class="sheet">
      <h2>Logg och prestanda</h2>
      <pre class="body"></pre>
      <div class="row">
        <button type="button" class="copy">Kopiera</button>
        <button type="button" class="close">Stäng</button>
      </div>
    </div>`;
  root.appendChild(el);
  const body = el.querySelector('.body');
  let timer = null;
  const render = () => {
    body.textContent = report();
  };
  el.querySelector('.close').addEventListener('click', () => api.hide());
  el.querySelector('.copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(report());
      el.querySelector('.copy').textContent = 'Kopierat';
    } catch {
      el.querySelector('.copy').textContent = 'Gick inte';
    }
    setTimeout(() => (el.querySelector('.copy').textContent = 'Kopiera'), 1500);
  });
  const api = {
    show() {
      el.hidden = false;
      render();
      timer = setInterval(render, 500);
    },
    hide() {
      el.hidden = true;
      clearInterval(timer);
    },
  };
  return api;
}
