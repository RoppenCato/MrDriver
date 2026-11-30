// The test page `?page=cars` (step 4 of the plan): every car of the line-up on the turntable, for the Game Developer,
// the Art Director and Robin to look at. Arrows change the car; the buttons try the rims, the finishes, a spoiler,
// stripes, dirt and scuffs. Nothing here is saved.
import { createShowroom } from '../view/showroom.js';
import { CARS, RIMS, SPOILERS, CAR_CLASSES, CAR_BY_ID, defaultLook } from '../data/cars.js';

export function startCarsPage(view) {
  document.getElementById('menu').hidden = true;
  document.getElementById('game').querySelector('#touch').style.display = 'none';
  const room = createShowroom(view.renderer, view.envMap);
  let i = 0;
  let look = defaultLook(CARS[0]);
  let dirt = 0;
  let wear = 1;

  const ui = document.createElement('div');
  ui.id = 'carsPage';
  ui.dataset.ui = '';
  ui.innerHTML = `
    <div class="top"><b class="name"></b><span class="meta"></span></div>
    <div class="nav"><button data-a="prev">◀</button><button data-a="next">▶</button></div>
    <div class="row">
      <button data-a="rim">Fälg</button><button data-a="finish">Lack</button><button data-a="spoiler">Spoiler</button>
      <button data-a="stripes">Ränder</button><button data-a="lower">Sänk</button><button data-a="dirt">Smuts</button><button data-a="wear">Skador</button>
    </div>`;
  document.body.appendChild(ui);
  const style = document.createElement('style');
  style.textContent = `
    #carsPage { position: fixed; inset: 0; pointer-events: none; font-family: system-ui, sans-serif; color: #fff; }
    #carsPage .top { position: absolute; top: 16px; left: 0; right: 0; text-align: center; }
    #carsPage .top b { display: block; font-size: 22px; }
    #carsPage .top .meta { font-size: 13px; opacity: .8; }
    #carsPage .nav { position: absolute; top: 45%; left: 8px; right: 8px; display: flex; justify-content: space-between; }
    #carsPage .row { position: absolute; bottom: 18px; left: 8px; right: 8px; display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
    #carsPage button { pointer-events: auto; border: 0; border-radius: 12px; padding: 12px 14px; font: inherit; font-weight: 700; background: rgba(255,255,255,.14); color: #fff; }
    #carsPage .nav button { font-size: 22px; width: 52px; height: 52px; }`;
  document.head.appendChild(style);

  const show = () => {
    const c = CARS[i];
    const car = room.show(c, look);
    car.setDirt(dirt);
    car.setCondition(wear);
    ui.querySelector('.name').textContent = `${c.name} ${c.year}`;
    ui.querySelector('.meta').textContent = `${CAR_CLASSES[c.cls].name} · ${c.stats.top} km/h · ${c.price.toLocaleString('sv-SE')} kr · nivå ${c.level}`;
  };
  const cycle = (list, v) => list[(list.indexOf(v) + 1) % list.length];
  ui.addEventListener('click', (e) => {
    const a = e.target.dataset && e.target.dataset.a;
    if (!a) return;
    if (a === 'next' || a === 'prev') {
      i = (i + (a === 'next' ? 1 : CARS.length - 1)) % CARS.length;
      look = defaultLook(CARS[i]);
    }
    if (a === 'rim') look.rim = cycle(RIMS, look.rim);
    if (a === 'finish') look.finish = cycle(['gloss', 'metallic', 'matte'], look.finish);
    if (a === 'spoiler') look.spoiler = cycle(SPOILERS, look.spoiler);
    if (a === 'stripes') look.stripes = look.stripes === null ? 0xffffff : look.stripes === 0xffffff ? 0x111111 : null;
    if (a === 'lower') look.lower = (look.lower + 1) % 4;
    if (a === 'dirt') dirt = dirt > 0 ? 0 : 1;
    if (a === 'wear') wear = wear < 1 ? 1 : 0.2;
    show();
  });
  const canvas = view.renderer.domElement;
  canvas.addEventListener('pointerdown', (e) => room.pointerDown(e.clientX));
  window.addEventListener('pointermove', (e) => room.pointerMove(e.clientX));
  window.addEventListener('pointerup', () => room.pointerUp());

  show();
  let last = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0);
    last = now;
    room.resize(canvas.clientWidth, canvas.clientHeight);
    room.update(dt);
    view.render(room);
  };
  requestAnimationFrame(frame);
  // For the pane: pick a car and draw one frame.
  window.dev = { ...(window.dev || {}), carsPage: { show: (k, l) => ((i = k), (look = { ...defaultLook(CARS[k]), ...(l || {}) }), show(), room.resize(canvas.clientWidth, canvas.clientHeight), room.update(0), view.render(room)), room } };
  // A sheet of pictures of one vehicle (any id of the catalog, the small ones and the boats too), for judging a
  // model against photographs: it from six sides in one picture laid over the page. `views`: [angle, near, up].
  let sheetEl = null;
  window.dev.carsPage.sheet = (id, views = null, cols = 3) => {
    if (!CAR_BY_ID[id]) return `no ${id}`;
    const list = views || [[Math.PI - 0.7, 0.8, 0], [Math.PI, 0.8, -0.6], [Math.PI / 2, 0.8, -0.5], [0.7, 0.8, 0], [0, 0.8, -0.6], [Math.PI - 0.5, 0.9, 3.2]];
    return window.dev.carsPage.grid(list.map((v) => [id, ...v]), cols);
  };
  /** Many vehicles in one picture: `items` [[id, angle, near, up], …], `cols` across. */
  window.dev.carsPage.grid = (items, cols = 3) => {
    ui.style.display = 'none';
    const list = items;
    const rows = Math.ceil(list.length / cols);
    const W = canvas.width;
    const H = canvas.height;
    if (!sheetEl) {
      sheetEl = document.createElement('canvas');
      sheetEl.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:99;background:#222';
      document.body.appendChild(sheetEl);
    }
    sheetEl.width = W;
    sheetEl.height = H;
    const g = sheetEl.getContext('2d');
    const cw = W / cols;
    const ch = H / rows;
    let shown = null;
    list.forEach(([id, a, near = 0.8, up = 0], n) => {
      if (id !== shown) {
        room.show(CAR_BY_ID[id], defaultLook(CAR_BY_ID[id]));
        shown = id;
      }
      room.pose(a, near, up);
      room.resize(Math.round(cw), Math.round(ch));
      room.update(0);
      view.render(room);
      // The renderer draws to its whole canvas; the middle of it, cut to the cell's shape, goes into the sheet.
      g.drawImage(canvas, 0, 0, W, H, (n % cols) * cw, Math.floor(n / cols) * ch, cw, ch);
    });
    return `${list.length} views`;
  };
  window.dev.carsPage.sheetOff = () => {
    if (sheetEl) sheetEl.remove();
    sheetEl = null;
    ui.style.display = '';
  };
}
