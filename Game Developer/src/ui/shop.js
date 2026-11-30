// The shops (steps 9 and 10 of the plan): one screen over the showroom's turntable, three ways in.
// - The car dealer: the line-up by price, swiped through; each car's class, price, level and stat bars; a test drive
//   round the block; buy it, or trade in the car you drive; sell a car you have.
// - The garage (verkstad): the car you drive, every change previewed live on the turntable before you pay: paint and
//   its finish, rims and their colour, spoiler, lowering, tinted glass, stripes, a roof box, the number plate; the
//   engine, tyres, brakes and weight in levels with the stat bars moving.
// - Your cars: swipe between them, pick the one to drive, sell one.
// The money moves only through the rules (`session.act`). The words are Swedish.
import { createShowroom } from '../view/showroom.js';
import { unlockedBy } from '../data/achievements.js';
import { EXHAUSTS, KITS, NEONS } from '../data/cars.js';
import { CAR_CATS, BOAT_CATS, BOATS, catOf } from '../data/cars.js';
import { CARS, ALL_RIDES, CAR_BY_ID, CAR_CLASSES, RIMS, SPOILERS, DECALS, OWNED_PARTS, OWNED_PERF, stockPart, defaultLook, physicsOf } from '../data/cars.js';
import { CAR } from '../sim/car.js';
import { partPrice, upgradePrice, activeCar, garageSlots, carCount } from '../rules/game.js';
import { carValue } from '../data/economy.js';
import { kr } from './status.js';

const PAINTS = [0xf2f3f0, 0xc9ccd1, 0x5a6470, 0x15171a, 0xc8102e, 0x8a1f1f, 0xf97316, 0xf2b705, 0x84cc16, 0x166534, 0x0f766e, 0x38bdf8, 0x1d4ed8, 0x1f2f4a, 0x7c3aed, 0xec4899];
const RIM_COLORS = [0xc9ccd1, 0x17191c, 0xd4a017, 0xf2f3f0, 0x4b5563, 0xc8102e];
const STRIPES = [null, 0xffffff, 0x111111, 0xc8102e, 0xf2b705, 0x1d4ed8];
const FINISH = { gloss: 'Blank', metallic: 'Metallic', matte: 'Matt' };
const RIM_NAMES = { steel: 'Stål', five: 'Femekrad', mesh: 'Nät', turbine: 'Turbin', split: 'Delad', aero: 'Aero' };
const SPOILER_NAMES = { none: 'Ingen', lip: 'Läpp', wing: 'Vinge', gt: 'GT-vinge' };
const DECAL_NAMES = { flames: 'Flammor', star: 'Stjärna', seven: 'Nummer 7', checker: 'Rutor', bolt: 'Blixt' };
const PERF = { engine: { name: 'Motor', icon: '⚙️' }, tyres: { name: 'Däck', icon: '🛞' }, brakes: { name: 'Bromsar', icon: '🛑' }, weight: { name: 'Vikt', icon: '🪶' } };
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

// The stat bars: each against the best any car can reach, fully upgraded.
const STATS = [
  { key: 'top', name: 'Toppfart', get: (p) => p.maxSpeed * 3.6, unit: ' km/h' },
  { key: 'accel', name: 'Acceleration', get: (p) => p.accel },
  { key: 'grip', name: 'Väggrepp', get: (p) => p.grip },
  { key: 'brake', name: 'Bromsar', get: (p) => p.brake },
];
const FULL = { engine: 3, tyres: 3, brakes: 3, weight: 3 };
const MAX = Object.fromEntries(STATS.map((s) => [s.key, Math.max(...CARS.filter((c) => !c.unlock).map((c) => s.get(physicsOf(c, FULL, CAR))))]));

function statBars(model, perf, preview = null) {
  const p = physicsOf(model, perf, CAR);
  const q = preview ? physicsOf(model, preview, CAR) : null;
  return STATS.map((s) => {
    const v = s.get(p);
    const w = Math.min(100, (v / MAX[s.key]) * 100);
    const w2 = q ? Math.min(100, (s.get(q) / MAX[s.key]) * 100) : w;
    return `<div class="stat"><span>${s.name}</span><i><em class="next" style="width:${w2}%"></em><em style="width:${w}%"></em></i><small>${s.unit ? Math.round(v) + s.unit : ''}</small></div>`;
  }).join('');
}

export function createShop({ view, session, onClose, onTestDrive }) {
  let room = null;
  let mode = null;
  let raf = 0;
  let last = 0;
  // The dealer's and the garage's state.
  let di = 0; // the dealer's car
  let cat = null; // the dealer's shelf (null: every vehicle)
  let tab = 'paint';
  let draft = null; // the look as previewed
  let pending = null; // { kind, value, price, label } the change on the turntable, not paid for
  let ci = 0; // your cars
  let finish = 'gloss';
  let sellOpen = false;
  // At home (Robin, 2026-11-20: "It should be possible to modify vehicles in your home"): the parts he owns go on
  // and off for nothing; what he does not own is bought in the workshop.
  let atHome = false;

  const el = document.createElement('div');
  el.id = 'shop';
  el.dataset.ui = '';
  el.hidden = true;
  el.innerHTML = `
    <div class="top"><button type="button" class="back">‹ Tillbaka</button><b class="title"></b><span class="money"></span></div>
    <div class="head"><button type="button" class="prev" aria-label="Förra">‹</button><div class="name"><b></b><small></small></div><button type="button" class="next" aria-label="Nästa">›</button></div>
    <div class="panel"></div>`;
  document.body.appendChild(el);
  const panel = el.querySelector('.panel');
  const title = el.querySelector('.title');
  const money = el.querySelector('.money');
  const nameB = el.querySelector('.name b');
  const nameS = el.querySelector('.name small');
  el.querySelector('.back').addEventListener('click', () => api.close());
  el.querySelector('.prev').addEventListener('click', () => step(-1));
  el.querySelector('.next').addEventListener('click', () => step(1));
  // Dragging on the open part of the screen turns the car.
  const canvas = view.renderer.domElement;
  const down = (e) => {
    if (!mode || e.target.closest('.panel, .top, .head button')) return;
    room.pointerDown(e.clientX);
  };
  el.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', (e) => mode && room && room.pointerMove(e.clientX));
  window.addEventListener('pointerup', () => mode && room && room.pointerUp());
  // A swipe on the car changes it (dealer and your cars).
  let swipe = null;
  el.addEventListener('touchstart', (e) => {
    if (e.target.closest('.panel, .top')) return;
    swipe = { x: e.touches[0].clientX, t: performance.now() };
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (!swipe) return;
    const dx = e.changedTouches[0].clientX - swipe.x;
    // (Among his own cars the garage itself follows the finger from bay to bay.)
    if (Math.abs(dx) > 70 && performance.now() - swipe.t < 400 && mode !== 'garage' && mode !== 'cars') step(dx < 0 ? 1 : -1);
    swipe = null;
  }, { passive: true });

  const state = () => session.state;
  const car = () => activeCar(session.state);
  // The hall sells the small vehicles too, the cheapest first (bikes, boards, scooters, mopeds, then the cars).
  // (A vehicle of one town, `town` in the catalog, is sold at that town's dealers; his own he sees anywhere.
  // The boats are sold and hired at the boat stations, `store` 'boats'.)
  let store = 'cars';
  let townId = null;
  let onlyBoats = null; // a swamp's station: the ids of the boats it has
  const here = (c) => !c.town || c.town === townId || state().cars.some((x) => x.model === c.id);
  const allCars = () => (store === 'boats' ? BOATS.filter((b) => !onlyBoats || onlyBoats.includes(b.id)).sort((a, b) => a.price - b.price) : [...ALL_RIDES, ...CARS.filter((c) => c.price > 0)].filter((c) => !c.water && here(c)).sort((a, b) => (a.ride ? 0 : 1) - (b.ride ? 0 : 1) || a.price - b.price));
  // What he has for the road (his boats lie at the stations).
  const myCars = () => state().cars.filter((c) => !CAR_BY_ID[c.model].water);
  // One shelf at a time (Robin, 2026-11-21: "vehicle cathegories in the stores so you dont have to flip through
  // everything"); "Alla" is still there.
  const dealerCars = () => allCars().filter((c) => !cat || catOf(c) === cat);

  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0);
    last = now;
    room.resize(canvas.clientWidth, canvas.clientHeight, 0.1);
    room.update(dt);
    view.render(room);
  }

  function open(m) {
    if (!room) room = createShowroom(view.renderer, view.envMap);
    mode = m;
    el.hidden = false;
    el.dataset.mode = m;
    pending = null;
    sellOpen = false;
    last = 0;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
    render();
  }

  function step(d) {
    if (mode === 'dealer') {
      const list = dealerCars();
      di = (di + d + list.length) % list.length;
    } else if (mode === 'cars') {
      const n = myCars().length;
      ci = (ci + d + n) % n;
    }
    render();
  }

  function act(action) {
    const r = session.act(action);
    const refused = r.events.find((e) => e.t === 'refused');
    if (refused) toast(refused.reason, 'warn');
    return !refused;
  }

  let toastTimer = 0;
  function toast(text, kind = 'ok') {
    let t = el.querySelector('.toast');
    if (!t) {
      t = document.createElement('div');
      t.className = 'toast';
      el.appendChild(t);
    }
    t.textContent = text;
    t.className = `toast ${kind}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), 2600);
  }

  // ---- the dealer ----------------------------------------------------------------------------------------------

  function renderDealer() {
    const list = dealerCars();
    if (di >= list.length) di = 0;
    const m = list[di];
    const afloat = store === 'boats';
    title.textContent = `${afloat ? 'Båtstationen' : 'Bilhallen'} · ${di + 1} av ${list.length}`;
    room.show(m, defaultLook(m));
    nameB.textContent = `${m.name}`;
    nameS.textContent = `${m.year} · ${CAR_CLASSES[m.cls].name}`;
    const s = state();
    const mine = car();
    // His own of this model (Robin, 2026-11-21: "You should see if you already own the vehicle in the shop so you
    // dont buy it twice"): marked, and the button drives it instead of selling him a second one (mine).
    const own = s.cars.find((c) => c.model === m.id);
    const has = (id) => s.cars.some((c) => c.model === id);
    const locked = s.level < m.level;
    const full = !m.ride && carCount(s) >= garageSlots(s);
    const value = carValue(mine);
    const tradeNet = m.price - value;
    // A vehicle an achievement gives: locked until it is done (or, for a hidden one, found in the town).
    const ach = m.unlock && !(s.unlocked || []).includes(m.id) ? unlockedBy(m.id) : null;
    let buttons;
    // At a boat station: his own boat is put in the water; any other is hired for a trip, or bought.
    if (afloat) buttons = own ? '<button type="button" class="buy launch">⛵ Sjösätt din båt</button>' : `<button type="button" class="buy rent" ${s.money < m.rent ? 'disabled' : ''}>Hyr en tur <small>${kr(m.rent)}</small></button>${locked ? `<button type="button" class="trade alt" disabled>🔒 Köp på nivå ${m.level}</button>` : `<button type="button" class="trade alt own" ${s.money < m.price ? 'disabled' : ''}>Köp <small>${kr(m.price)}</small></button>`}`;
    else if (own) buttons = own.uid === s.active ? '<button type="button" class="buy" disabled>✓ Du kör den här</button>' : '<button type="button" class="buy pick">✓ Din · Kör den här</button>';
    else if (ach) buttons = `<button type="button" class="buy" disabled>🔒 ${ach.text}</button>`;
    else if (locked) buttons = `<button type="button" class="buy" disabled>🔒 Öppnas på nivå ${m.level}</button>`;
    else if (full) buttons = `<button type="button" class="trade" ${s.money < tradeNet ? 'disabled' : ''}>Byt in din ${CAR_BY_ID[mine.model].name.split(' ').slice(-1)[0]} <small>du betalar ${kr(Math.max(0, tradeNet))}</small></button>`;
    else buttons = `<button type="button" class="buy" ${s.money < m.price ? 'disabled' : ''}>Köp för ${kr(m.price)}</button>${s.cars.length && !m.ride ? `<button type="button" class="trade alt" ${s.money < tradeNet ? 'disabled' : ''}>Byt in din bil <small>${kr(Math.max(0, tradeNet))}</small></button>` : ''}`;
    const shelf = (k, n) => {
      const all = allCars().filter((c) => !k || catOf(c) === k);
      return `<button type="button" data-cat="${k || ''}" class="${cat === k ? 'on' : ''}">${n} <small>${all.filter((c) => has(c.id)).length}/${all.length}</small></button>`;
    };
    panel.innerHTML = `
      <div class="tabs cats">${shelf(null, 'Alla')}${(afloat ? BOAT_CATS : CAR_CATS).map(([k, n]) => shelf(k, n)).join('')}</div>
      <div class="price"><b>${own ? '✓ Du äger den' : afloat ? `${kr(m.rent)} en tur` : kr(m.price)}</b><span>${own ? (afloat ? 'din egen' : `värd ${kr(carValue(own))}`) : afloat ? `eller köp för ${kr(m.price)}` : ach ? 'utmaning' : locked ? `nivå ${m.level}` : full ? 'garaget är fullt' : ''}</span></div>
      ${statBars(m, {})}
      ${ach ? `<small class="hint">${ach.hint || 'Se Utmaningar i menyn.'}</small>` : ''}
      ${afloat ? '<small class="hint">Kör tillbaka till en brygga och tryck på ⚓ när du vill gå iland.</small>' : ''}
      <div class="btns">${own || afloat ? '' : `<button type="button" class="drive" ${ach ? 'disabled' : ''}>🔑 Provkör</button>`}${buttons}</div>
      ${afloat ? '' : '<button type="button" class="link sell">Sälj en av dina bilar ›</button>'}
      ${sellOpen && !afloat ? sellList() : ''}`;
    el.classList.toggle('owned', !!own);
    panel.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => {
      cat = b.dataset.cat || null;
      di = 0;
      render();
    }));
    const on = panel.querySelector('.cats .on');
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    const drive = panel.querySelector('.drive');
    if (drive) drive.addEventListener('click', () => {
      if (ach) return;
      api.close();
      if (onTestDrive) onTestDrive(m.id);
    });
    const pickOwn = panel.querySelector('.pick');
    if (pickOwn) pickOwn.addEventListener('click', () => {
      if (act({ t: 'selectCar', uid: own.uid })) api.close({ drive: m.name });
    });
    const launch = panel.querySelector('.launch');
    if (launch) launch.addEventListener('click', () => api.close({ launch: m.id }));
    const rent = panel.querySelector('.rent:not([disabled])');
    if (rent) rent.addEventListener('click', () => {
      if (act({ t: 'rentBoat', model: m.id })) api.close({ launch: m.id, rented: true });
    });
    const ownIt = panel.querySelector('.own:not([disabled])');
    if (ownIt) ownIt.addEventListener('click', () => {
      if (act({ t: 'buyCar', model: m.id })) {
        toast(`Grattis! ${m.name} är din.`);
        render();
      }
    });
    const buy = panel.querySelector('.buy:not([disabled]):not(.pick):not(.launch):not(.rent)');
    if (buy) buy.addEventListener('click', () => {
      if (act({ t: 'buyCar', model: m.id })) {
        toast(`Grattis! ${m.name} är din.`);
        render();
      }
    });
    const trade = panel.querySelector('.trade:not([disabled])');
    if (trade) trade.addEventListener('click', () => {
      if (act({ t: 'tradeIn', model: m.id })) {
        toast(`Inbytt! ${m.name} är din.`);
        render();
      }
    });
    const sellLink = panel.querySelector('.sell');
    if (sellLink) sellLink.addEventListener('click', () => {
      sellOpen = !sellOpen;
      render();
    });
    panel.querySelectorAll('[data-sell]').forEach((b) => b.addEventListener('click', () => {
      if (act({ t: 'sellCar', uid: b.dataset.sell })) {
        toast('Såld!');
        render();
      }
    }));
  }

  function sellList() {
    const s = state();
    return `<div class="sells">${s.cars.map((c) => `<div class="sellrow"><span>${CAR_BY_ID[c.model].name}${c.uid === s.active ? ' (kör nu)' : ''}</span><button type="button" data-sell="${c.uid}" ${!CAR_BY_ID[c.model].water && myCars().length <= 1 ? 'disabled' : ''}>Sälj ${kr(carValue(c))}</button></div>`).join('')}</div>`;
  }

  // ---- the garage ----------------------------------------------------------------------------------------------

  /** A part of a kind he owns and moves: 'on' this car, 'own' (in his store, or the car's own), or null. */
  function owns(kind, value) {
    const c = car();
    if (!OWNED_PARTS.includes(kind)) return null;
    if (c.look[kind] === value) return 'on';
    if (stockPart(CAR_BY_ID[c.model], kind, value) || state().parts.some((p) => p.k === kind && p.v === value)) return 'own';
    return null;
  }
  /** The small line under a part's name: his, owned, its price, or locked at home. */
  const tag = (kind, value) => {
    const o = owns(kind, value);
    if (o === 'on' || (!OWNED_PARTS.includes(kind) && car().look[kind] === value)) return 'din';
    if (o === 'own') return 'äger';
    return atHome ? '🔒 verkstan' : kr(partPrice(kind, value));
  };

  function preview(kind, value, label) {
    const c = car();
    const own = owns(kind, value) === 'own';
    if (atHome && !own && c.look[kind] !== value) {
      toast('Den delen äger du inte. Köp den i en verkstad.', 'warn');
      return;
    }
    const price = own ? 0 : partPrice(kind, value);
    draft = { ...c.look };
    if (kind === 'paint') {
      draft.paint = value.color;
      draft.finish = value.finish;
    } else draft[kind] = value;
    const same = kind === 'paint' ? c.look.paint === value.color && c.look.finish === value.finish : c.look[kind] === value;
    pending = same ? null : { kind, value, price, label, own };
    render();
  }

  function renderGarage() {
    const c = car();
    const m = CAR_BY_ID[c.model];
    title.textContent = atHome ? 'Garaget hemma' : 'Verkstan';
    if (!draft) draft = { ...c.look };
    room.show(m, draft);
    room.car.setDirt(c.dirt);
    room.car.setCondition(c.condition);
    nameB.textContent = m.name;
    nameS.textContent = `${c.look.plate} · skick ${Math.round(c.condition * 100)}%`;
    // A bicycle, a board or a moped is only painted: no rims, no spoiler, no engine work.
    const tabs = m.ride ? { paint: 'Färg' } : atHome ? { rims: 'Fälgar', body: 'Delar', perf: 'Däck & bromsar' } : { paint: 'Lack', rims: 'Fälgar', body: 'Kaross', plate: 'Skylt', perf: 'Motor' };
    if (!tabs[tab]) tab = Object.keys(tabs)[0];
    if (m.ride && atHome) {
      panel.innerHTML = '<small class="hint">Här finns inget att skruva på. Måla om den i en verkstad om du vill.</small>';
      return;
    }
    let body = '';
    if (tab === 'paint') {
      body = `<div class="seg">${Object.entries(FINISH).map(([k, n]) => `<button type="button" data-finish="${k}" class="${finish === k ? 'on' : ''}">${n}<small>${kr(partPrice('paint', { color: 0, finish: k }))}</small></button>`).join('')}</div>
        <div class="swatches">${PAINTS.map((p) => `<button type="button" data-paint="${p}" style="background:${hex(p)}" class="${draft.paint === p ? 'on' : ''}"></button>`).join('')}</div>
        <label class="anycolor">Egen färg: välj vilken du vill <input type="color" value="${hex(draft.paint)}"></label>`;
    } else if (tab === 'rims') {
      body = `<div class="opts">${RIMS.map((r) => `<button type="button" data-rim="${r}" class="${draft.rim === r ? 'on' : ''}">${RIM_NAMES[r]}<small>${tag('rim', r)}</small></button>`).join('')}</div>`
        + (atHome ? '<small class="hint">Fälgar du äger flyttar du fritt mellan dina bilar. Nya köper du i en verkstad.</small>' : `<h5>Fälgfärg · ${kr(partPrice('rimColor', 0))}</h5>
        <div class="swatches small">${RIM_COLORS.map((p) => `<button type="button" data-rimcolor="${p}" style="background:${hex(p)}" class="${draft.rimColor === p ? 'on' : ''}"></button>`).join('')}</div>`);
    } else if (tab === 'body') {
      const row = (label, kind, values, names) => `<h5>${label}</h5><div class="opts">${values.map((v, i) => `<button type="button" data-kind="${kind}" data-i="${i}" class="${draft[kind] === v ? 'on' : ''}">${names[i]}<small>${tag(kind, v)}</small></button>`).join('')}</div>`;
      if (atHome) body = row('Spoiler', 'spoiler', SPOILERS, SPOILERS.map((s) => SPOILER_NAMES[s])) + row('Takbox', 'roofbox', [false, true], ['Nej', 'Ja']) + `<small class="hint">${state().parts.length ? `I förrådet: ${state().parts.map((p) => (p.k === 'rim' ? `${RIM_NAMES[p.v]}-fälgar` : p.k === 'spoiler' ? SPOILER_NAMES[p.v].toLowerCase() : p.k === 'tyres' ? `däck nivå ${p.v}` : p.k === 'brakes' ? `bromsar nivå ${p.v}` : 'takbox')).join(', ')}.` : 'Förrådet är tomt. Delar du köper i en verkstad och sedan tar av hamnar här.'}</small>`;
      else body = row('Spoiler', 'spoiler', SPOILERS, SPOILERS.map((s) => SPOILER_NAMES[s]))
        + row('Dekal på taket', 'decal', [null, ...DECALS], ['Ingen', ...DECALS.map((d) => DECAL_NAMES[d])])
        + row('Avgassystem', 'exhaust', EXHAUSTS, ['Original', 'Sport', 'Race'])
        + '<small class="hint">Ett sportavgas låter mer och ger lite mer drag.</small>'
        + row('Kjolpaket', 'kit', KITS, ['Inget', 'Street', 'Bredbygge'])
        + row('Sänkning', 'lower', [0, 1, 2, 3], ['Ingen', 'Lite', 'Mer', 'Mest'])
        + '<small class="hint">Sänkt bil har bättre grepp och svänger snabbare, men är sämre på gräs.</small>'
        + `<h5>Ljus under bilen · ${kr(partPrice('neon', NEONS[1]))}</h5><div class="swatches small">${NEONS.map((p, i) => `<button type="button" data-kind="neon" data-i="${i}" style="background:${p === null ? 'transparent' : hex(p)}" class="${(draft.neon ?? null) === p ? 'on' : ''} ${p === null ? 'none' : ''}">${p === null ? '✕' : ''}</button>`).join('')}</div>`
        + row('Tonade rutor', 'tint', [0, 1, 2, 3], ['Inga', 'Ljusa', 'Mörka', 'Svarta'])
        + `<h5>Ränder</h5><div class="swatches small">${STRIPES.map((p, i) => `<button type="button" data-kind="stripes" data-i="${i}" style="background:${p === null ? 'transparent' : hex(p)}" class="${draft.stripes === p ? 'on' : ''} ${p === null ? 'none' : ''}">${p === null ? '✕' : ''}</button>`).join('')}</div>`
        + row('Takbox', 'roofbox', [false, true], ['Nej', 'Ja']);
    } else if (tab === 'plate') {
      body = `<h5>Registreringsskylt · ${kr(partPrice('plate', 'AB'))}</h5>
        <div class="plate"><input type="text" maxlength="7" value="${draft.plate}" autocomplete="off" autocapitalize="characters" spellcheck="false"><button type="button" class="setplate">Visa</button></div>
        <small class="hint">2 till 7 tecken: A–Ö, 0–9 och mellanslag.</small>`;
    } else if (tab === 'perf') {
      const s = state();
      // The sets of tyres and brakes in his store (and the car's own back on): fitted for nothing, here and at home.
      const store = (k) => {
        if (!OWNED_PERF.includes(k)) return '';
        const lvl = c.perf[k] || 0;
        const levels = [...new Set(s.parts.filter((x) => x.k === k).map((x) => x.v))].sort();
        const btns = levels.map((v) => `<button type="button" data-fit="${k}:${v}">Montera nivå ${v} <small>äger</small></button>`);
        if (lvl > 0) btns.push(`<button type="button" data-fit="${k}:0">Ta av <small>till förrådet</small></button>`);
        return btns.length ? `<div class="prow fit">${btns.join('')}</div>` : '';
      };
      body = `${statBars(m, c.perf, atHome ? null : pendingPerf(c))}<div class="perf">${Object.entries(PERF).filter(([k]) => !atHome || OWNED_PERF.includes(k)).map(([k, p]) => {
        const u = upgradePrice(s, k);
        const lvl = c.perf[k] || 0;
        const pips = [1, 2, 3].map((i) => `<i class="${i <= lvl ? 'on' : ''}"></i>`).join('');
        let btn;
        if (atHome) btn = '<button type="button" disabled>köps i verkstan</button>';
        else if (u.next > 3) btn = '<button type="button" disabled>Max</button>';
        else if (s.level < u.need) btn = `<button type="button" disabled>🔒 nivå ${u.need}</button>`;
        else btn = `<button type="button" data-up="${k}" ${s.money < u.price ? 'disabled' : ''}>${kr(u.price)}</button>`;
        return `<div class="prow" data-hover="${k}"><span>${p.icon} ${p.name}</span><span class="pips">${pips}</span>${btn}</div>${store(k)}`;
      }).join('')}</div><small class="hint">Däck och bromsar är dina: de flyttar du mellan bilarna. Motorns trim och viktminskningen sitter kvar i bilen.</small>`;
    }
    const bar = pending
      ? `<div class="pay"><span>${pending.label}</span><button type="button" class="undo">Ångra</button><button type="button" class="paybtn" ${state().money < pending.price ? 'disabled' : ''}>${pending.own ? 'Montera (gratis)' : pending.price ? `Köp ${kr(pending.price)}` : 'Ta bort'}</button></div>`
      : '';
    panel.innerHTML = `<div class="tabs">${Object.entries(tabs).map(([k, n]) => `<button type="button" data-tab="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div><div class="tabbody">${body}</div>${bar}`;

    panel.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
      tab = b.dataset.tab;
      draft = { ...car().look };
      pending = null;
      render();
    }));
    panel.querySelectorAll('[data-finish]').forEach((b) => b.addEventListener('click', () => {
      finish = b.dataset.finish;
      preview('paint', { color: draft.paint, finish }, `${FINISH[finish]} lack`);
    }));
    panel.querySelectorAll('[data-paint]').forEach((b) => b.addEventListener('click', () => preview('paint', { color: Number(b.dataset.paint), finish }, `${FINISH[finish]} lack`)));
    // Any colour at all (Robin, 2026-11-20: "paint parts, by choosing a color").
    const any = panel.querySelector('.anycolor input');
    if (any) any.addEventListener('change', () => preview('paint', { color: parseInt(any.value.slice(1), 16), finish }, `${FINISH[finish]} lack, egen färg`));
    panel.querySelectorAll('[data-rim]').forEach((b) => b.addEventListener('click', () => preview('rim', b.dataset.rim, `Fälgar: ${RIM_NAMES[b.dataset.rim]}`)));
    panel.querySelectorAll('[data-rimcolor]').forEach((b) => b.addEventListener('click', () => preview('rimColor', Number(b.dataset.rimcolor), 'Fälgfärg')));
    panel.querySelectorAll('[data-kind]').forEach((b) => b.addEventListener('click', () => {
      const kind = b.dataset.kind;
      const i = Number(b.dataset.i);
      const values = { spoiler: SPOILERS, lower: [0, 1, 2, 3], tint: [0, 1, 2, 3], stripes: STRIPES, roofbox: [false, true], decal: [null, ...DECALS], exhaust: EXHAUSTS, kit: KITS, neon: NEONS }[kind];
      const names = { spoiler: 'Spoiler', lower: 'Sänkning', tint: 'Tonade rutor', stripes: 'Ränder', roofbox: 'Takbox', decal: 'Dekal', exhaust: 'Avgassystem', kit: 'Kjolpaket', neon: 'Ljus under bilen' };
      preview(kind, values[i], names[kind]);
    }));
    const plateBtn = panel.querySelector('.setplate');
    if (plateBtn) plateBtn.addEventListener('click', () => {
      const v = panel.querySelector('.plate input').value.toUpperCase().replace(/[^A-ZÅÄÖ0-9 ]/g, '').slice(0, 7);
      if (partPrice('plate', v) === null) toast('2 till 7 tecken: A–Ö, 0–9 och mellanslag', 'warn');
      else preview('plate', v, `Skylt: ${v}`);
    });
    panel.querySelectorAll('[data-fit]').forEach((b) => b.addEventListener('click', () => {
      const [k, v] = b.dataset.fit.split(':');
      if (act({ t: 'fitPart', kind: k, value: Number(v) })) {
        toast(Number(v) ? `${PERF[k].name} nivå ${v} monterade.` : `${PERF[k].name} avtagna.`);
        render();
      }
    }));
    panel.querySelectorAll('[data-up]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.up;
      if (act({ t: 'upgrade', part: k })) {
        toast(`${PERF[k].name} uppgraderad!`);
        render();
      }
    }));
    const undo = panel.querySelector('.undo');
    if (undo) undo.addEventListener('click', () => {
      draft = { ...car().look };
      pending = null;
      render();
    });
    const pay = panel.querySelector('.paybtn:not([disabled])');
    if (pay) pay.addEventListener('click', () => {
      if (act(pending.own ? { t: 'fitPart', kind: pending.kind, value: pending.value } : { t: 'buyPart', kind: pending.kind, value: pending.value })) {
        toast(pending.own ? 'Monterad!' : 'Klart! Snyggt.');
        draft = { ...car().look };
        pending = null;
        render();
      }
    });
  }

  // The next level of every part, for the stat bars' pale "after" part.
  function pendingPerf(c) {
    const p = { ...c.perf };
    for (const k of Object.keys(PERF)) p[k] = Math.min(3, (p[k] || 0) + 1);
    return p;
  }

  // ---- your cars -----------------------------------------------------------------------------------------------

  function renderCars() {
    // (His boats are not here: they lie at the boat stations.)
    const s = { ...state(), cars: myCars() };
    if (ci >= s.cars.length) ci = 0;
    const c = s.cars[ci];
    const m = CAR_BY_ID[c.model];
    // How many he has, then how many he has room for: "1 av 2 platser" read as two cars (Robin, 2026-11-20).
    title.textContent = s.cars.length === 1 ? `Ditt garage · plats för ${garageSlots(s)}` : `Ditt garage · ${ci + 1} av ${s.cars.length}`;
    // His garage: every vehicle in its bay; a drag along the row walks to another.
    room.showRow(s.cars.map((x) => ({ key: x.uid, entry: CAR_BY_ID[x.model], look: x.look, dirt: x.dirt, condition: x.condition })), ci, (i) => {
      if (mode !== 'cars') return;
      ci = i;
      render();
    });
    nameB.textContent = m.name;
    nameS.textContent = `${c.look.plate} · ${m.year}`;
    const driving = c.uid === s.active;
    panel.innerHTML = `
      <div class="facts"><span>⛽ ${Math.round(c.fuel * 100)}%</span><span>🔧 ${Math.round(c.condition * 100)}%</span><span>🫧 ${c.dirt > 0.3 ? 'smutsig' : 'ren'}</span><span>💰 ${kr(carValue(c))}</span></div>
      ${statBars(m, c.perf)}
      <div class="btns">${driving ? '<button type="button" class="buy" disabled>Du kör den här</button>' : '<button type="button" class="buy pick">Kör den här</button>'}</div>
      ${s.cars.length === 1 ? `<small class="hint">Du har en bil och plats för ${garageSlots(s) - 1} till. Köp fler i Bilhallen, så byter du mellan dem här med pilarna.</small>` : `<div class="dots">${s.cars.map((x, i) => `<button type="button" class="dot${i === ci ? ' on' : ''}" data-ci="${i}" aria-label="Bil ${i + 1}">${CAR_BY_ID[x.model].name.split(' ').pop()}${x.uid === s.active ? ' ✓' : ''}</button>`).join('')}</div>`}`;
    panel.querySelectorAll('[data-ci]').forEach((b) => b.addEventListener('click', () => {
      ci = Number(b.dataset.ci);
      render();
    }));
    const pick = panel.querySelector('.pick');
    if (pick) pick.addEventListener('click', () => {
      // Picked is driven (Robin, 2026-11-21: "when you choose vehicle in your garage, you should go to driving that
      // immideitly instead of staying in the menu").
      if (act({ t: 'selectCar', uid: c.uid })) api.close({ drive: m.name });
    });
  }

  function render() {
    money.textContent = kr(state().money);
    // No arrows where there is nothing to step to: the garage, and a single car.
    el.querySelector('.head').classList.toggle('single', mode === 'garage' || (mode === 'cars' && myCars().length < 2));
    if (mode === 'dealer') renderDealer();
    else if (mode === 'garage') renderGarage();
    else if (mode === 'cars') renderCars();
  }

  const api = {
    /** The boat station's shelf (`town`: the town's id). */
    openBoats({ town = null, only = null } = {}) {
      if (store !== 'boats' || String(only) !== String(onlyBoats)) {
        cat = null;
        di = 0;
      }
      store = 'boats';
      townId = town;
      onlyBoats = only;
      open('dealer');
    },
    openDealer(modelId = null, { town = null } = {}) {
      if (store !== 'cars') {
        cat = null;
        di = 0;
        api.seen = false;
      }
      store = 'cars';
      townId = town;
      // The shelf of the asked-for vehicle, or of what he drives the first time; then where he left it.
      if (modelId) {
        cat = catOf(CAR_BY_ID[modelId]);
        const i = dealerCars().findIndex((c) => c.id === modelId);
        if (i >= 0) di = i;
      } else if (cat === null && !api.seen) {
        cat = catOf(CAR_BY_ID[car().model]);
        di = 0;
      }
      api.seen = true;
      open('dealer');
    },
    openGarage({ home = false } = {}) {
      atHome = home;
      draft = null;
      tab = home ? 'rims' : 'paint';
      finish = car().look.finish || 'gloss';
      open('garage');
    },
    openCars() {
      ci = Math.max(0, myCars().findIndex((c) => c.uid === state().active));
      open('cars');
    },
    /**
     * `drive`: the name of the vehicle just picked, when the way out is straight to the road. `launch`: the boat
     * to put in the water (its id), `rented` when it is hired for the trip.
     */
    close({ drive = null, launch = null, rented = false } = {}) {
      if (!mode) return;
      mode = null;
      el.hidden = true;
      el.classList.remove('owned');
      cancelAnimationFrame(raf);
      draft = null;
      pending = null;
      if (onClose) onClose(drive, launch ? { launch, rented } : null);
    },
    get open() {
      return !!mode;
    },
    /** For the pane: draw one frame now (a hidden pane does not run the loop). */
    frame() {
      if (!mode) return;
      room.resize(canvas.clientWidth, canvas.clientHeight, 0.1);
      room.update(0);
      view.render(room);
    },
  };
  return api;
}
