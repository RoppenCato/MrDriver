// The maps (step 5 of the plan): the town drawn once from above into a picture (the roads, the buildings, the water,
// the parks), then shown two ways. The minimap, top left while driving: a round window on that picture, turning with
// the car so ahead is up, with the GPS route and the target on it; a tap opens the map. The map screen: the whole
// town, dragged and pinched, with the places that matter as icons; a tap on a place or a street, then "Kör dit",
// sets the GPS. The words are Swedish.

// The places worth a trip, as the map shows them: the word, the colour, the icon.
export const PLACE_KINDS = {
  fuel: { name: 'Bensin', near: 'Närmaste mack', color: '#ff8a1f', icon: '⛽' },
  dealer: { name: 'Bilhandlare', near: 'Bilhandlare', color: '#ffd400', icon: '🚗' },
  garage: { name: 'Verkstad', near: 'Verkstad', color: '#94a3b8', icon: '🔧' },
  carwash: { name: 'Biltvätt', near: 'Biltvätt', color: '#38bdf8', icon: '🫧' },
  estate: { name: 'Mäklare', near: 'Mäklare', color: '#e07a3f', icon: '🏠' },
  station: { name: 'Station', near: 'Stationen', color: '#3b82f6', icon: '🚆' },
  food: { name: 'Mat', near: 'Mat', color: '#f2a007', icon: '🍔' },
  supermarket: { name: 'Butik', near: 'Butik', color: '#ef4444', icon: '🛒' },
  hotel: { name: 'Hotell', near: 'Hotell', color: '#14b8a6', icon: '🛏️' },
};

const COLORS = {
  ground: '#26323b',
  park: '#2f5a3e',
  paved: '#33404a',
  water: '#2b6c99',
  building: '#46525d',
  landmark: '#5d6a76',
  path: 'rgba(220, 228, 235, 0.25)',
  service: '#a9b4bf',
  street: '#dfe5ea',
  major: '#f2c14e',
  route: '#38a0ff',
};
const GREEN = new Set(['park', 'grass', 'forest', 'garden', 'pitch', 'cemetery', 'playground', 'meadow', 'scrub', 'wood', 'allotments', 'golf', 'recreation', 'village_green', 'track']);

/** The town from above, drawn once: { canvas, mpp (metres per pixel), minX, minZ, size }. Null without a DOM. */
export function bakeTownMap(town) {
  if (typeof document === 'undefined') return null;
  const b = town.bounds;
  const extent = Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
  const mpp = Math.max(1.2, extent / 1300);
  const size = Math.ceil(extent / mpp);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const X = (x) => (x - b.minX) / mpp;
  const Z = (z) => (z - b.minZ) / mpp;
  const poly = (p) => {
    g.moveTo(X(p[0]), Z(p[1]));
    for (let i = 2; i < p.length; i += 2) g.lineTo(X(p[i]), Z(p[i + 1]));
    g.closePath();
  };
  g.fillStyle = COLORS.ground;
  g.fillRect(0, 0, size, size);
  for (const a of town.areas || []) {
    const water = a.k === 'water';
    const paved = a.k === 'parking' || a.k === 'plaza';
    if (!water && !paved && !GREEN.has(a.k)) continue;
    g.beginPath();
    poly(a.p);
    for (const h of a.i || []) poly(h);
    g.fillStyle = water ? COLORS.water : paved ? COLORS.paved : COLORS.park;
    g.fill('evenodd');
  }
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const line = (p) => {
    g.beginPath();
    g.moveTo(X(p[0]), Z(p[1]));
    for (let i = 2; i < p.length; i += 2) g.lineTo(X(p[i]), Z(p[i + 1]));
    g.stroke();
  };
  for (const r of town.roads) {
    if (r.d) continue;
    g.strokeStyle = COLORS.path;
    g.lineWidth = Math.max(1, r.w / mpp);
    line(r.p);
  }
  for (const bd of town.buildings) {
    g.beginPath();
    poly(bd.p);
    g.fillStyle = bd.n ? COLORS.landmark : COLORS.building;
    g.fill();
  }
  // The roads in three passes, the big ones last so they run over the small ones at a crossing.
  for (const kind of ['service', 'street', 'major']) {
    g.strokeStyle = COLORS[kind];
    for (const r of town.roads) {
      if (!r.d || r.k !== kind) continue;
      g.lineWidth = Math.max(1.5, (r.w * 0.8) / mpp);
      line(r.p);
    }
  }
  return { canvas: c, mpp, minX: b.minX, minZ: b.minZ, size };
}

function drawRoute(g, route, from, toPx, width) {
  if (!route) return;
  const p = route.points;
  g.strokeStyle = COLORS.route;
  g.lineWidth = width;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  let started = false;
  const cum = route.cum;
  for (let i = 0; i < p.length; i += 2) {
    if (cum && cum[i / 2 + 1] !== undefined && cum[i / 2 + 1] < from) continue;
    const [x, y] = toPx(p[i], p[i + 1]);
    if (!started) g.moveTo(x, y);
    else g.lineTo(x, y);
    started = true;
  }
  g.stroke();
}

function drawPin(g, x, y, s = 1) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = '#ff4d6d';
  g.strokeStyle = '#fff';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, -14, 8, Math.PI, 0);
  g.lineTo(0, 0);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(0, -14, 3, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function drawCarArrow(g, x, y, angle, s = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.scale(s, s);
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#1e3a5f';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, -9);
  g.lineTo(7, 7);
  g.lineTo(0, 3);
  g.lineTo(-7, 7);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
}

/** The minimap: a round window on the town, ahead up. `onTap` opens the map screen. */
export function createMinimap(root, { onTap } = {}) {
  const el = document.createElement('div');
  el.id = 'minimap';
  el.dataset.ui = '';
  const canvas = document.createElement('canvas');
  el.appendChild(canvas);
  root.appendChild(el);
  const g = canvas.getContext('2d');
  let baked = null;
  let places = [];
  let px = 0;
  el.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (onTap) onTap();
  });
  function resize() {
    const css = el.clientWidth || 104;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    px = Math.round(css * dpr);
    canvas.width = px;
    canvas.height = px;
  }
  return {
    el,
    setTown(b, pl) {
      baked = b;
      places = pl || [];
      resize();
    },
    /** Draws the window round the car: 1 px of the minimap ≈ `metres` / size; the route and the target on it. */
    draw(car, route, along, target, metres = 260) {
      if (!baked || !px) return;
      const s = px / metres; // pixels per metre
      const k = s * baked.mpp; // pixels per baked pixel
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = COLORS.ground;
      g.fillRect(0, 0, px, px);
      g.save();
      g.translate(px / 2, px * 0.58);
      g.rotate(-car.heading);
      g.scale(k, k);
      g.translate(-(car.x - baked.minX) / baked.mpp, -(car.z - baked.minZ) / baked.mpp);
      g.imageSmoothingEnabled = true;
      g.drawImage(baked.canvas, 0, 0);
      g.restore();
      // The route and the places in screen space, through the same turn.
      const cos = Math.cos(-car.heading);
      const sin = Math.sin(-car.heading);
      const toPx = (x, z) => {
        const dx = (x - car.x) * s;
        const dz = (z - car.z) * s;
        return [px / 2 + dx * cos - dz * sin, px * 0.58 + dx * sin + dz * cos];
      };
      drawRoute(g, route, along - 5, toPx, Math.max(3, px / 30));
      const dpr = px / (el.clientWidth || 104);
      g.font = `${Math.round(11 * dpr)}px system-ui, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const p of places) {
        const kind = PLACE_KINDS[p.t];
        if (!kind || p.t === 'food' || p.t === 'supermarket' || p.t === 'hotel') continue;
        const [x, y] = toPx(p.x, p.z);
        if (x < -10 || y < -10 || x > px + 10 || y > px + 10) continue;
        g.fillStyle = kind.color;
        g.beginPath();
        g.arc(x, y, 7 * dpr, 0, Math.PI * 2);
        g.fill();
        g.fillText(kind.icon, x, y + dpr);
      }
      if (target) {
        let [x, y] = toPx(target.x, target.z);
        // A target outside the window sits on its edge, pointing the way.
        const cx = px / 2;
        const cy = px / 2;
        const r = Math.hypot(x - cx, y - cy);
        const max = px / 2 - 10 * dpr;
        if (r > max) {
          x = cx + ((x - cx) / r) * max;
          y = cy + ((y - cy) / r) * max;
        }
        drawPin(g, x, y + 6 * dpr, dpr * 0.9);
      }
      drawCarArrow(g, px / 2, px * 0.58, 0, dpr * 0.9);
    },
    show(on) {
      el.hidden = !on;
    },
  };
}

/**
 * The map screen: the whole town, the car, the places, the route. `onPick({ x, z, name })` when the player chose
 * "Kör dit"; `onClose` when they went back to the road.
 */
export function createMapScreen(root, { onPick, onClose, nearestRoad } = {}) {
  const el = document.createElement('div');
  el.id = 'mapScreen';
  el.dataset.ui = '';
  el.hidden = true;
  el.innerHTML = `
    <canvas></canvas>
    <div class="bar"><button class="back" type="button">‹ Tillbaka</button><b>Karta</b><span></span></div>
    <div class="chips"></div>
    <div class="zoom"><button type="button" class="in">+</button><button type="button" class="out">−</button></div>
    <div class="pick" hidden><div><b class="name"></b><small class="dist"></small></div><button type="button" class="go">Kör dit</button></div>`;
  root.appendChild(el);
  const canvas = el.querySelector('canvas');
  const g = canvas.getContext('2d');
  const chips = el.querySelector('.chips');
  const pick = el.querySelector('.pick');
  let baked = null;
  let places = [];
  let car = null;
  let route = null;
  let target = null;
  let chosen = null;
  // The view: the centre in world metres and the pixels per metre.
  const view = { x: 0, z: 0, s: 0.3 };
  let W = 0;
  let H = 0;
  let dpr = 1;

  const toPx = (x, z) => [W / 2 + (x - view.x) * view.s, H / 2 + (z - view.z) * view.s];
  const toWorld = (px, py) => [view.x + (px - W / 2) / view.s, view.z + (py - H / 2) / view.s];

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = el.clientWidth * dpr;
    H = el.clientHeight * dpr;
    canvas.width = W;
    canvas.height = H;
  }

  function draw() {
    if (!baked || el.hidden) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#1b242b';
    g.fillRect(0, 0, W, H);
    const k = view.s * baked.mpp;
    const [ox, oy] = toPx(baked.minX, baked.minZ);
    g.imageSmoothingEnabled = true;
    g.drawImage(baked.canvas, ox, oy, baked.size * k, baked.size * k);
    drawRoute(g, route, 0, toPx, Math.max(4, 5 * dpr));
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const r = 11 * dpr;
    g.font = `${Math.round(13 * dpr)}px system-ui, sans-serif`;
    const showFood = view.s / dpr >= 1.5;
    for (const p of places) {
      const kind = PLACE_KINDS[p.t];
      if (!kind) continue;
      if ((p.t === 'food' || p.t === 'supermarket' || p.t === 'hotel') && !showFood) continue;
      const [x, y] = toPx(p.x, p.z);
      if (x < -r || y < -r || x > W + r || y > H + r) continue;
      g.fillStyle = kind.color;
      g.strokeStyle = 'rgba(0,0,0,0.5)';
      g.lineWidth = 1.5 * dpr;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillText(kind.icon, x, y + dpr);
    }
    if (target) {
      const [x, y] = toPx(target.x, target.z);
      drawPin(g, x, y, dpr * 1.3);
    }
    if (chosen && chosen !== target) {
      const [x, y] = toPx(chosen.x, chosen.z);
      drawPin(g, x, y, dpr * 1.1);
    }
    if (car) {
      const [x, y] = toPx(car.x, car.z);
      drawCarArrow(g, x, y, car.heading, dpr * 1.3);
    }
  }

  function choose(c) {
    chosen = c;
    if (!c) {
      pick.hidden = true;
    } else {
      pick.hidden = false;
      pick.querySelector('.name').textContent = c.name;
      const d = car ? Math.hypot(c.x - car.x, c.z - car.z) : 0;
      pick.querySelector('.dist').textContent = d > 950 ? `${(d / 1000).toFixed(1).replace('.', ',')} km fågelvägen` : `${Math.round(d / 10) * 10} m fågelvägen`;
    }
    draw();
  }

  function tapAt(px, py) {
    const [wx, wz] = toWorld(px, py);
    // A place within the icon's reach first, then a street.
    let best = null;
    let bestD = 22 * dpr;
    for (const p of places) {
      const kind = PLACE_KINDS[p.t];
      if (!kind) continue;
      if ((p.t === 'food' || p.t === 'supermarket' || p.t === 'hotel') && view.s / dpr < 1.5) continue;
      const [x, y] = toPx(p.x, p.z);
      const d = Math.hypot(x - px, y - py);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) return choose({ x: best.x, z: best.z, name: best.n || PLACE_KINDS[best.t].name, place: best });
    const road = nearestRoad ? nearestRoad(wx, wz, 40) : null;
    if (road) return choose({ x: road.x, z: road.z, name: road.name || 'Hit' });
    choose(null);
  }

  // Dragging, pinching, the wheel; a short touch that hardly moved is a tap.
  const pointers = new Map();
  let downAt = null;
  let pinch = null;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX * dpr, y: e.clientY * dpr });
    if (pointers.size === 1) downAt = { x: e.clientX * dpr, y: e.clientY * dpr, t: performance.now(), moved: 0 };
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: view.s };
      downAt = null;
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const nx = e.clientX * dpr;
    const ny = e.clientY * dpr;
    if (pointers.size === 1) {
      view.x -= (nx - p.x) / view.s;
      view.z -= (ny - p.y) / view.s;
      if (downAt) downAt.moved += Math.hypot(nx - p.x, ny - p.y);
    }
    p.x = nx;
    p.y = ny;
    if (pointers.size === 2 && pinch) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      zoomTo(pinch.s * (d / pinch.d));
    }
    draw();
  });
  const up = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (downAt && pointers.size === 0 && downAt.moved < 10 * dpr && performance.now() - downAt.t < 600) tapAt(downAt.x, downAt.y);
    if (pointers.size === 0) downAt = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomTo(view.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2));
    draw();
  }, { passive: false });
  function zoomTo(s) {
    view.s = Math.max(0.12 * dpr, Math.min(3 * dpr, s));
  }
  el.querySelector('.in').addEventListener('click', () => {
    zoomTo(view.s * 1.4);
    draw();
  });
  el.querySelector('.out').addEventListener('click', () => {
    zoomTo(view.s / 1.4);
    draw();
  });
  el.querySelector('.back').addEventListener('click', () => {
    api.hide();
    if (onClose) onClose();
  });
  el.querySelector('.go').addEventListener('click', () => {
    if (!chosen) return;
    const c = chosen;
    api.hide();
    if (onPick) onPick(c);
  });

  function nearestOf(kind) {
    let best = null;
    let bestD = Infinity;
    for (const p of places) {
      if (p.t !== kind) continue;
      const d = car ? Math.hypot(p.x - car.x, p.z - car.z) : 0;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  const api = {
    el,
    setTown(b, pl) {
      baked = b;
      places = pl || [];
      // The chips: the nearest of each kind the town has, one tap away.
      chips.innerHTML = '';
      for (const [kind, info] of Object.entries(PLACE_KINDS)) {
        if (kind === 'food' || kind === 'supermarket' || kind === 'hotel') continue;
        if (!places.some((p) => p.t === kind)) continue;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.innerHTML = `<span style="background:${info.color}">${info.icon}</span>${info.near}`;
        btn.addEventListener('click', () => {
          const p = nearestOf(kind);
          if (!p) return;
          view.x = p.x;
          view.z = p.z;
          zoomTo(Math.max(view.s, 0.8 * dpr));
          choose({ x: p.x, z: p.z, name: p.n || info.name, place: p });
        });
        chips.appendChild(btn);
      }
    },
    /** Opens on the car, with the route and the target shown. */
    show(c, r, t) {
      el.hidden = false;
      resize();
      car = c;
      route = r;
      target = t;
      view.x = c.x;
      view.z = c.z;
      view.s = 0.8 * dpr;
      choose(null);
    },
    hide() {
      el.hidden = true;
      chosen = null;
      pick.hidden = true;
    },
    get open() {
      return !el.hidden;
    },
  };
  return api;
}
